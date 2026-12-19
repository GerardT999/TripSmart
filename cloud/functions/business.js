/**
 * Phase 4: the spec's business functions on the server.
 * generateItinerary, optimizeItinerary, calculateTripBudget, generatePackingList,
 * getTripSummary, sendPushNotification. (Also in other files: recommendAttractions,
 * checkWeather, convertCurrency in places.js; inviteTripMember in data.js.)
 * Every one checks trip ownership or membership (or the Admin role) first.
 */
const v = require('../lib/validate.js');
const { MK, wrap, requireUser, requireTripAccess, appKey, findByKey, logAdmin } = require('../lib/access.js');
const { ApiError } = require('../lib/callApi.js');
const planner = require('../lib/planner.js');
const { planPackingSync } = require('../lib/packing.js');
const { isRainy } = require('../lib/travelApis.js');
const { notifyUser } = require('../lib/push.js');
const places = require('./places.js');
const data = require('./data.js');
const { requireAdmin } = require('./admin.js');

const define = (name, handler) =>
  Parse.Cloud.define(
    name,
    wrap(async (request) => {
      try {
        return await handler(request);
      } catch (err) {
        if (err instanceof ApiError) throw new Parse.Error(Parse.Error.SCRIPT_FAILED, err.message);
        throw err;
      }
    }),
  );

const sim = (request) => request.params.simulateFailure === true;
const iso = (d) => v.toISODate(d);
const today = () => new Date().toISOString().slice(0, 10);

async function itineraryRows(trip) {
  return new Parse.Query('Activity').equalTo('trip', trip).include(['day', 'attraction']).limit(500).find(MK);
}

function activityShape(row) {
  return {
    clientId: row.get('clientId') || undefined,
    id: appKey(row),
    dayIndex: row.get('day').get('dayIndex'),
    attractionId: row.get('attraction').get('osmId'),
    startTime: row.get('startTime'),
    durationMin: row.get('durationMin'),
    order: row.get('order'),
    source: row.get('source'),
  };
}

const toSave = (a) => ({
  clientId: a.clientId,
  dayIndex: a.dayIndex,
  attractionKey: a.attractionId,
  startTime: a.startTime,
  durationMin: a.durationMin,
  order: a.order,
  source: a.source,
});

/** Spec: generateItinerary. Fetches and caches places, plans the days, saves them, sends "Itinerary ready". */
define('generateItinerary', async (request) => {
  const user = await requireUser(request);
  const { trip } = await requireTripAccess(user, v.key(request.params.tripId, 'trip id'));
  const dest = await trip.get('destination').fetch(MK);
  const { interests: prefInterests, favoriteIds } = await places.userInterestsAndFavorites(user);
  const interests =
    Array.isArray(request.params.interests) && request.params.interests.length
      ? v.interests(request.params.interests)
      : trip.get('interests') || prefInterests;
  const prefs = await new Parse.Query('UserPreferences').equalTo('user', user).first(MK);
  const dailyLimit = Number.isInteger(request.params.dailyLimit)
    ? Math.min(8, Math.max(1, request.params.dailyLimit))
    : (prefs && prefs.get('dailyActivityLimit')) || 4;

  const { rows } = await places.loadAttractions(dest, sim(request));
  const attractions = rows.map((r) => places.attrOut(r, dest.get('sourceId')));
  if (!attractions.length) v.fail('No places found for this city on OpenStreetMap yet.');
  const forecast = await places.forecastFor(dest, sim(request)).then((f) => f.days).catch(() => []);
  const keepManual = (await itineraryRows(trip)).map(activityShape).filter((a) => a.source === 'manual');

  const startDate = iso(trip.get('startDate'));
  const tripDays = planner.daysBetween(startDate, iso(trip.get('endDate'))) + 1;
  let n = 0;
  const plan = planner.generateItinerary({
    startDate,
    tripDays,
    attractions,
    interests,
    favoriteIds,
    dailyLimit,
    forecast,
    keepManual,
    makeId: () => `gen${Date.now().toString(36)}${(n++).toString(36)}`,
  });
  const saved = await data.replaceItinerary(trip, plan.map((a) => ({ ...toSave(a), clientId: a.clientId || a.id })));
  const rainyDays = forecast.filter((f) => f.date >= startDate && f.date <= iso(trip.get('endDate')) && isRainy(f)).length;

  const key = appKey(trip);
  await notifyUser(user, {
    type: 'itinerary',
    title: 'Itinerary ready',
    message: `${trip.get('title')}: ${saved} activities over ${tripDays} days.`,
    url: `/trips/${key}/itinerary`,
    trip,
  });
  return { activities: saved, days: tripDays, rainyDays, keptManual: keepManual.length };
});

/** Spec: optimizeItinerary. Reorders one day so each stop is the nearest to the last, then re-times it. */
define('optimizeItinerary', async (request) => {
  const user = await requireUser(request);
  const { trip } = await requireTripAccess(user, v.key(request.params.tripId, 'trip id'));
  const dayIndex = request.params.dayIndex;
  if (!Number.isInteger(dayIndex) || dayIndex < 1) v.fail('Pick a day.');
  const rows = await itineraryRows(trip);
  const all = rows.map(activityShape);
  const byId = new Map(
    rows.map((r) => {
      const loc = r.get('attraction').get('location');
      return [r.get('attraction').get('osmId'), { lat: loc.latitude, lon: loc.longitude }];
    }),
  );
  const day = all.filter((a) => a.dayIndex === dayIndex).sort((a, b) => a.order - b.order);
  const beforeKm = planner.dayDistanceKm(day, byId);
  const ordered = planner.orderByNearest(day, byId);
  // Re-time without dropping anything (the user chose these stops).
  let clock = planner.DAY_START;
  const retimed = ordered.map((a, i) => {
    const out = { ...a, startTime: clock, order: i + 1 };
    const total = planner.minutesOf(clock) + a.durationMin + 30;
    clock = `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    return out;
  });
  const afterKm = planner.dayDistanceKm(retimed, byId);
  if (afterKm < beforeKm) {
    await data.replaceItinerary(trip, [...all.filter((a) => a.dayIndex !== dayIndex), ...retimed].map(toSave));
  }
  return { dayIndex, beforeKm, afterKm, changed: afterKm < beforeKm };
});

/** Spec: calculateTripBudget. Totals in the trip currency, per category, remaining, pace, 80% flag. */
define('calculateTripBudget', async (request) => {
  const user = await requireUser(request);
  const { trip } = await requireTripAccess(user, v.key(request.params.tripId, 'trip id'));
  const rows = await new Parse.Query('Expense').equalTo('trip', trip).limit(1000).find(MK);
  const summary = planner.summarizeBudget(
    { budgetMinor: trip.get('budgetMinor') || 0, startDate: iso(trip.get('startDate')), endDate: iso(trip.get('endDate')) },
    rows.map((e) => ({ convertedMinor: e.get('convertedMinor'), category: e.get('category') })),
    today(),
  );
  return { currency: trip.get('currency'), budgetMinor: trip.get('budgetMinor') || 0, expenses: rows.length, ...summary };
});

/** Spec: generatePackingList. Suggestions by length, weather, interests and currency; keeps manual and ticked items. */
define('generatePackingList', async (request) => {
  const user = await requireUser(request);
  const { trip } = await requireTripAccess(user, v.key(request.params.tripId, 'trip id'));
  const dest = await trip.get('destination').fetch(MK);
  const startDate = iso(trip.get('startDate'));
  const endDate = iso(trip.get('endDate'));
  const forecast = (await places.forecastFor(dest, sim(request)).then((f) => f.days).catch(() => [])).filter(
    (d) => d.date >= startDate && d.date <= endDate,
  );
  const prefs = await new Parse.Query('UserPreferences').equalTo('user', user).first(MK);
  const suggestions = planner.suggestPacking({
    tripDays: planner.daysBetween(startDate, endDate) + 1,
    forecast,
    interests: trip.get('interests') || [],
    tripCurrency: trip.get('currency'),
    homeCurrency: (prefs && prefs.get('homeCurrency')) || 'USD',
  });
  const rows = await new Parse.Query('PackingItem').equalTo('trip', trip).limit(1000).find(MK);
  const plan = planPackingSync(
    rows.map((r) => ({ key: r.id, label: r.get('label'), source: r.get('source'), completed: !!r.get('completed') })),
    suggestions.map((s, i) => ({ key: `pk${Date.now().toString(36)}${i}`, label: s.label, reason: s.reason })),
  );
  const remove = new Set(plan.remove);
  const gone = rows.filter((r) => remove.has(r.id));
  if (gone.length) await Parse.Object.destroyAll(gone, MK);
  const acl = (await findByKey('Trip', appKey(trip))).getACL();
  const added = plan.add.map((s) => {
    const row = new Parse.Object('PackingItem');
    row.set({ clientId: s.key, trip, label: s.label, reason: s.reason, completed: false, source: 'suggested', addedBy: user });
    row.setACL(new Parse.ACL(acl.toJSON()));
    return row;
  });
  if (added.length) await Parse.Object.saveAll(added, MK);
  return { added: added.length, removed: gone.length, weatherUsed: forecast.length > 0 };
});

/** Spec: getTripSummary. One call with everything the trip pass and Home need. */
define('getTripSummary', async (request) => {
  const user = await requireUser(request);
  const { trip, role } = await requireTripAccess(user, v.key(request.params.tripId, 'trip id'));
  const [acts, members, packing, expenses] = await Promise.all([
    itineraryRows(trip),
    new Parse.Query('TripMember').equalTo('trip', trip).limit(100).find(MK),
    new Parse.Query('PackingItem').equalTo('trip', trip).limit(1000).find(MK),
    new Parse.Query('Expense').equalTo('trip', trip).limit(1000).find(MK),
  ]);
  const startDate = iso(trip.get('startDate'));
  const endDate = iso(trip.get('endDate'));
  const budget = planner.summarizeBudget(
    { budgetMinor: trip.get('budgetMinor') || 0, startDate, endDate },
    expenses.map((e) => ({ convertedMinor: e.get('convertedMinor'), category: e.get('category') })),
    today(),
  );
  const dest = await trip.get('destination').fetch(MK);
  const forecast = await places.forecastFor(dest, false).then((f) => f.days).catch(() => []);
  const tripForecast = forecast.filter((d) => d.date >= startDate && d.date <= endDate);
  const accepted = members.filter((m) => m.get('status') === 'accepted').length;
  const packed = packing.filter((p) => p.get('completed')).length;
  const readiness = Math.round(
    ((acts.length ? 1 : 0) + (packing.length ? packed / packing.length : 0) + ((trip.get('budgetMinor') || 0) > 0 ? 1 : 0) + (members.length ? accepted / members.length : 1)) / 4 * 100,
  );
  return {
    tripId: appKey(trip),
    title: trip.get('title'),
    destination: dest.get('name'),
    role,
    days: planner.daysBetween(startDate, endDate) + 1,
    daysUntil: planner.daysBetween(today(), startDate),
    activities: acts.length,
    members: { accepted, invited: members.filter((m) => m.get('status') === 'invited').length },
    packing: { packed, total: packing.length },
    budget: { currency: trip.get('currency'), budgetMinor: trip.get('budgetMinor') || 0, ...budget },
    rainyDates: tripForecast.filter(isRainy).map((d) => d.date),
    readiness,
  };
});

/** Spec: sendPushNotification. Admin only: authorized dispatch to one user, logged in AdminLog. */
define('sendPushNotification', async (request) => {
  const admin = await requireAdmin(request);
  const email = v.email(request.params.email);
  const title = v.text(request.params.title, 'a title', { max: 60 });
  const message = v.text(request.params.message, 'a message', { max: 180 });
  const target = await new Parse.Query(Parse.User).equalTo('email', email).first(MK);
  if (!target) throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'No user with that email.');
  const result = await notifyUser(target, { type: 'admin', title, message, url: '/alerts' });
  await logAdmin(admin, 'sendPushNotification', '_User', target.id, { title, status: result.status });
  return { status: result.status };
});

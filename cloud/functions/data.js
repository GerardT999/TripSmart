/**
 * Phase 2 data functions: load everything for the signed-in user and save each change
 * the app makes. Every function checks who is calling (lib/access.js) and saves with
 * the master key; trip classes are closed to direct client writes.
 *
 * The 8 business functions from the spec (generateItinerary, calculateTripBudget, ...)
 * come in the Cloud Functions phase and build on these.
 */
const v = require('../lib/validate.js');
const {
  MK,
  TRIP_CHILD_CLASSES,
  denied,
  wrap,
  requireUser,
  appKey,
  findByKey,
  requireTripAccess,
  requireTripOwner,
  tripAcl,
  refreshTripAcl,
} = require('../lib/access.js');
const out = require('../lib/serialize.js');
const { planPackingSync } = require('../lib/packing.js');
const places = require('./places.js');
const { notifyUser } = require('../lib/push.js');
const { ownerOnlyAcl } = require('../triggers/security.js');

const define = (name, handler) => Parse.Cloud.define(name, wrap(handler));

// ---------- helpers ----------

async function inviteNotification(member, trip, inviter) {
  const user = member.get('user');
  if (!user) return;
  await notifyUser(user, {
    type: 'invitation',
    title: 'Trip invitation',
    message: `${out.displayName(inviter)} invited you to “${trip.get('title')}”.`,
    url: '/alerts',
    trip,
    dedupeKey: `invite:${member.id}`,
  });
}

/** The owner and accepted members: who gets trip alerts. */
async function tripPeople(trip) {
  const rows = await new Parse.Query('TripMember').equalTo('trip', trip).equalTo('status', 'accepted').exists('user').include('user').limit(100).find(MK);
  const people = new Map(rows.map((m) => [m.get('user').id, m.get('user')]));
  const owner = trip.get('owner');
  if (!people.has(owner.id)) people.set(owner.id, owner);
  return [...people.values()];
}

/** Business rule: warn once, the first time spending reaches 80% of the budget. */
async function checkBudgetAlert(trip) {
  const budget = trip.get('budgetMinor') || 0;
  const spent = trip.get('spentMinor') || 0;
  if (budget <= 0 || spent < 0.8 * budget || trip.get('budgetWarningSentAt')) return false;
  trip.set('budgetWarningSentAt', new Date());
  await trip.save(null, MK);
  const key = appKey(trip);
  const pct = Math.round((spent / budget) * 100);
  for (const user of await tripPeople(trip)) {
    await notifyUser(user, {
      type: 'budget',
      title: 'Budget at 80%',
      message: `“${trip.get('title')}” has used ${pct}% of its budget.`,
      url: `/trips/${key}/budget`,
      trip,
      dedupeKey: `budget80:${key}`,
    });
  }
  return true;
}

/** Sum of expenses in the trip currency (calculateTripBudget builds on this later). */
async function recalcSpent(trip) {
  const rows = await new Parse.Query('Expense').equalTo('trip', trip).limit(1000).find(MK);
  trip.set('spentMinor', rows.reduce((sum, e) => sum + (e.get('convertedMinor') || 0), 0));
  await trip.save(null, MK);
}

async function destroyWhere(className, field, value) {
  const rows = await new Parse.Query(className).equalTo(field, value).limit(1000).find(MK);
  if (rows.length) await Parse.Object.destroyAll(rows, MK);
  return rows.length;
}

function attachAcl(objects, acl) {
  objects.forEach((o) => o.setACL(new Parse.ACL(acl.toJSON())));
}

// ---------- load ----------

define('getMyData', async (request) => {
  const user = await requireUser(request);
  const email = (user.get('email') || '').toLowerCase();

  // Invitations sent to this email before the account existed.
  if (email) {
    const waiting = await new Parse.Query('TripMember')
      .equalTo('invitedEmail', email)
      .doesNotExist('user')
      .include(['trip', 'invitedBy'])
      .find(MK);
    for (const m of waiting) {
      m.set('user', user);
      await m.save(null, MK);
      await refreshTripAcl(m.get('trip'));
      await inviteNotification(m, m.get('trip'), m.get('invitedBy'));
    }
  }

  const owned = await new Parse.Query('Trip').equalTo('owner', user).include('destination').limit(500).find(MK);
  const memberships = await new Parse.Query('TripMember')
    .equalTo('user', user)
    .equalTo('status', 'accepted')
    .include('trip.destination')
    .limit(500)
    .find(MK);
  const tripsById = new Map(owned.map((t) => [t.id, t]));
  memberships.forEach((m) => m.get('trip') && tripsById.set(m.get('trip').id, m.get('trip')));
  const trips = [...tripsById.values()];
  const keyOf = new Map(trips.map((t) => [t.id, appKey(t)]));
  const tripKey = (row) => keyOf.get(row.get('trip').id);

  const children = async (className, include = []) => {
    if (!trips.length) return [];
    const q = new Parse.Query(className).containedIn('trip', trips).limit(5000);
    include.forEach((f) => q.include(f));
    return q.find(MK);
  };
  const [members, activities, expenses, packing] = await Promise.all([
    children('TripMember', ['user']),
    children('Activity', ['day', 'attraction']),
    children('Expense', ['creator']),
    children('PackingItem'),
  ]);

  let prefs = await new Parse.Query('UserPreferences').equalTo('user', user).first(MK);
  if (!prefs) {
    prefs = new Parse.Object('UserPreferences');
    prefs.set({
      user,
      homeCurrency: 'USD',
      interests: ['history', 'food'],
      dailyActivityLimit: 4,
      alerts: { tripReminder: true, weather: true, budget: true, invitation: true, itinerary: true },
    });
    prefs.setACL(ownerOnlyAcl(user));
    await prefs.save(null, MK);
  }

  const favorites = await new Parse.Query('Favorite').equalTo('user', user).include(['destination', 'attraction.destination']).limit(500).find(MK);

  // Places the user's trips and favorites refer to, so screens can show them without a search.
  const tripDestinations = trips.map((t) => t.get('destination')).filter(Boolean);
  const favDestinations = favorites.map((f) => f.get('destination')).filter(Boolean);
  const destById = new Map([...tripDestinations, ...favDestinations].map((d) => [d.id, d]));
  const attractionRows = tripDestinations.length
    ? await new Parse.Query('Attraction').containedIn('destination', tripDestinations).include('destination').limit(2000).find(MK)
    : [];
  const attrById = new Map(attractionRows.map((a) => [a.id, a]));
  favorites.forEach((f) => {
    const a = f.get('attraction');
    if (a) {
      attrById.set(a.id, a);
      if (a.get('destination')) destById.set(a.get('destination').id, a.get('destination'));
    }
  });

  const notifications = await new Parse.Query('Notification')
    .equalTo('recipient', user)
    .descending('createdAt')
    .limit(100)
    .find(MK);
  const inviteIds = notifications
    .map((n) => (n.get('dedupeKey') || '').match(/^invite:(.+)$/))
    .filter(Boolean)
    .map((m) => m[1]);
  const openInvites = inviteIds.length
    ? await new Parse.Query('TripMember').containedIn('objectId', inviteIds).equalTo('status', 'invited').find(MK)
    : [];
  const open = new Set(openInvites.map((m) => m.id));

  return {
    user: out.userOut(user),
    preferences: out.preferencesOut(prefs),
    favorites: favorites.map((f) => (f.get('targetKey') || '').split(':')[1]).filter(Boolean),
    places: {
      destinations: [...destById.values()].map(places.destOut),
      attractions: [...attrById.values()].map((a) => places.attrOut(a)),
    },
    trips: trips.map(out.tripOut),
    members: members.map((m) => out.memberOut(m, tripKey(m))),
    activities: activities.map((a) => out.activityOut(a, tripKey(a))),
    expenses: expenses.map((e) => out.expenseOut(e, tripKey(e))),
    packing: packing.map((p) => out.packingOut(p, tripKey(p))),
    notifications: notifications.map((n) => {
      const m = (n.get('dedupeKey') || '').match(/^invite:(.+)$/);
      return out.notificationOut(n, m && open.has(m[1]) ? m[1] : undefined);
    }),
  };
});

// ---------- profile ----------

define('savePreferences', async (request) => {
  const user = await requireUser(request);
  const clean = v.preferencesInput(request.params.preferences || {});
  let prefs = await new Parse.Query('UserPreferences').equalTo('user', user).first(MK);
  if (!prefs) {
    prefs = new Parse.Object('UserPreferences');
    prefs.set('user', user);
    prefs.setACL(ownerOnlyAcl(user));
  }
  prefs.set(clean);
  await prefs.save(null, MK);
  return out.preferencesOut(prefs);
});

define('updateProfile', async (request) => {
  const user = await requireUser(request);
  const name = v.text(request.params.name, 'your name', { max: 60 });
  const email = v.email(request.params.email);
  if (email !== user.get('email')) {
    const taken = await new Parse.Query(Parse.User).equalTo('email', email).first(MK);
    if (taken && taken.id !== user.id) v.fail('That email is already used by another account.');
    user.set({ email, username: email });
  }
  user.set('displayName', name);
  await user.save(null, MK);
  return out.userOut(user);
});

define('toggleFavorite', async (request) => {
  const user = await requireUser(request);
  const keyValue = v.key(request.params.id, 'place');
  const dest = await new Parse.Query('Destination').equalTo('sourceId', keyValue).first(MK);
  const attr = dest ? null : await new Parse.Query('Attraction').equalTo('osmId', keyValue).first(MK);
  if (!dest && !attr) throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Place not found.');
  const targetKey = dest ? `destination:${keyValue}` : `attraction:${keyValue}`;
  const existing = await new Parse.Query('Favorite').equalTo('user', user).equalTo('targetKey', targetKey).first(MK);
  if (existing) {
    await existing.destroy(MK);
    return { saved: false };
  }
  const fav = new Parse.Object('Favorite');
  fav.set({ user, targetKey });
  if (dest) fav.set('destination', dest);
  else fav.set('attraction', attr);
  fav.setACL(ownerOnlyAcl(user));
  await fav.save(null, MK);
  return { saved: true };
});

// ---------- trips ----------

define('saveTrip', async (request) => {
  const user = await requireUser(request);
  const input = request.params.trip || {};
  const clean = v.tripInput(input);
  const destination = await new Parse.Query('Destination').equalTo('sourceId', clean.destinationKey).first(MK);
  if (!destination) v.fail('Pick a destination from the list.');

  const tripKey = v.key(input.id, 'trip id');
  let trip = await findByKey('Trip', tripKey);
  const isNew = !trip;
  if (trip) {
    if (trip.get('owner').id !== user.id) throw denied('Only the trip owner can edit it.');
  } else {
    trip = new Parse.Object('Trip');
    trip.set({ clientId: tripKey, owner: user, spentMinor: 0 });
  }
  const { destinationKey, ...fields } = clean;
  trip.set({ ...fields, destination });
  trip.setACL(await (isNew ? Promise.resolve(ownerReadAcl(user)) : tripAcl(trip)));
  await trip.save(null, MK);

  if (isNew) {
    const owner = new Parse.Object('TripMember');
    owner.set({ trip, user, invitedEmail: user.get('email'), role: 'owner', status: 'accepted', invitedBy: user });
    owner.setACL(ownerReadAcl(user));
    await owner.save(null, MK);
  } else {
    await recalcSpent(trip); // currency may have changed
  }
  await trip.fetchWithInclude(['destination'], MK);
  return out.tripOut(trip);
});

function ownerReadAcl(user) {
  const acl = new Parse.ACL();
  acl.setReadAccess(user.id, true);
  return acl;
}

define('deleteTrip', async (request) => {
  const user = await requireUser(request);
  const trip = await requireTripOwner(user, v.key(request.params.tripId, 'trip id'));
  for (const className of [...TRIP_CHILD_CLASSES, 'TripMember', 'Notification']) {
    await destroyWhere(className, 'trip', trip);
  }
  await trip.destroy(MK);
  return { deleted: true };
});

// ---------- itinerary ----------

/** Replaces a trip's itinerary with the activities the app sends (generated or edited). */
/**
 * Replaces a trip's itinerary. `activities`: [{ clientId?, dayIndex, attractionKey, startTime,
 * durationMin, order, source }] (already validated). Used by saveItinerary and generateItinerary.
 */
async function replaceItinerary(trip, activities) {
  const days = Math.round((trip.get('endDate') - trip.get('startDate')) / 86400000) + 1;
  if (activities.some((a) => a.dayIndex > days)) v.fail('An activity is outside the trip dates.');
  const attractionKeys = [...new Set(activities.map((a) => a.attractionKey))];
  const attractions = await new Parse.Query('Attraction').containedIn('osmId', attractionKeys).limit(500).find(MK);
  const byKey = new Map(attractions.map((a) => [a.get('osmId'), a]));
  if (attractionKeys.find((k) => !byKey.has(k))) v.fail('One of the places wasn’t found. Refresh and try again.');

  await destroyWhere('Activity', 'trip', trip);
  await destroyWhere('ItineraryDay', 'trip', trip);

  const acl = await tripAcl(trip);
  const dayRows = [];
  for (let i = 1; i <= days; i++) {
    const day = new Parse.Object('ItineraryDay');
    day.set({ trip, dayIndex: i, date: new Date(trip.get('startDate').getTime() + (i - 1) * 86400000) });
    dayRows.push(day);
  }
  attachAcl(dayRows, acl);
  await Parse.Object.saveAll(dayRows, MK);

  const rows = activities.map((a) => {
    const row = new Parse.Object('Activity');
    row.set({
      trip,
      day: dayRows[a.dayIndex - 1],
      attraction: byKey.get(a.attractionKey),
      startTime: a.startTime,
      durationMin: a.durationMin,
      order: a.order,
      source: a.source,
    });
    if (a.clientId) row.set('clientId', a.clientId);
    return row;
  });
  attachAcl(rows, acl);
  if (rows.length) await Parse.Object.saveAll(rows, MK);
  return rows.length;
}

/** Saves the activities the app sends (edited itinerary). */
define('saveItinerary', async (request) => {
  const user = await requireUser(request);
  const { trip } = await requireTripAccess(user, v.key(request.params.tripId, 'trip id'));
  const list = request.params.activities;
  if (!Array.isArray(list) || list.length > 200) v.fail('Invalid activity list.');
  return { saved: await replaceItinerary(trip, list.map(v.activityInput)) };
});

// ---------- budget ----------

define('saveExpense', async (request) => {
  const user = await requireUser(request);
  const input = request.params.expense || {};
  const { trip } = await requireTripAccess(user, v.key(input.tripId, 'trip id'));
  const clientId = v.key(input.id, 'expense id');
  const existing = await findByKey('Expense', clientId);
  if (existing) return out.expenseOut(existing, appKey(trip)); // retry of a save that already worked
  const clean = v.expenseInput(input);
  // convertCurrency: the rate on the day it was paid, from Frankfurter, stored with the expense.
  const spent = v.toISODate(clean.spentAt);
  let rate = 1;
  let rateDate = spent;
  if (clean.currency !== trip.get('currency')) {
    const r = await places.rateFor(clean.currency, trip.get('currency'), spent, request.params.simulateFailure === true);
    rate = r.rate;
    rateDate = r.date || spent;
  }
  const e = new Parse.Object('Expense');
  e.set({
    ...clean,
    rate,
    rateDate,
    clientId,
    trip,
    creator: user,
    convertedMinor: v.convertedMinor(clean.amountMinor, clean.currency, trip.get('currency'), rate),
  });
  e.setACL(await tripAcl(trip));
  await e.save(null, MK);
  await recalcSpent(trip);
  await checkBudgetAlert(trip);
  e.set('creator', user);
  return out.expenseOut(e, appKey(trip));
});

define('deleteExpense', async (request) => {
  const user = await requireUser(request);
  const e = await findByKey('Expense', v.key(request.params.expenseId, 'expense id'));
  if (!e) return { deleted: false };
  const trip = await e.get('trip').fetch(MK);
  const { role } = await requireTripAccess(user, appKey(trip));
  if (role !== 'owner' && e.get('creator').id !== user.id) throw denied('Only the person who added it or the trip owner can delete it.');
  await e.destroy(MK);
  await recalcSpent(trip);
  return { deleted: true };
});

// ---------- packing ----------

async function packingTrip(user, itemKey) {
  const item = await findByKey('PackingItem', v.key(itemKey, 'item id'));
  if (!item) throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Item not found.');
  const trip = await item.get('trip').fetch(MK);
  await requireTripAccess(user, appKey(trip));
  return item;
}

define('savePackingItem', async (request) => {
  const user = await requireUser(request);
  const input = request.params.item || {};
  const { trip } = await requireTripAccess(user, v.key(input.tripId, 'trip id'));
  const clientId = v.key(input.id, 'item id');
  const label = v.text(input.label, 'an item', { max: 60 });
  const rows = await new Parse.Query('PackingItem').equalTo('trip', trip).limit(1000).find(MK);
  const dup = rows.find((r) => r.get('clientId') === clientId || r.get('label').toLowerCase() === label.toLowerCase());
  if (dup) return out.packingOut(dup, appKey(trip));
  const item = new Parse.Object('PackingItem');
  item.set({
    clientId,
    trip,
    label,
    completed: !!input.completed,
    source: 'manual',
    reason: v.text(input.reason || `Added by ${out.displayName(user)}`, 'a note', { max: 80 }),
    addedBy: user,
  });
  item.setACL(await tripAcl(trip));
  await item.save(null, MK);
  return out.packingOut(item, appKey(trip));
});

define('setPackingCompleted', async (request) => {
  const user = await requireUser(request);
  const item = await packingTrip(user, request.params.itemId);
  item.set('completed', !!request.params.completed);
  await item.save(null, MK);
  return { completed: item.get('completed') };
});

define('deletePackingItem', async (request) => {
  const user = await requireUser(request);
  const item = await packingTrip(user, request.params.itemId);
  await item.destroy(MK);
  return { deleted: true };
});

/** Saves the app's suggested items for a trip. Never deletes manual or ticked items. */
define('syncPacking', async (request) => {
  const user = await requireUser(request);
  const { trip } = await requireTripAccess(user, v.key(request.params.tripId, 'trip id'));
  const items = request.params.items;
  if (!Array.isArray(items) || items.length > 200) v.fail('Invalid packing list.');
  const incoming = items
    .filter((i) => i && i.source === 'suggested')
    .map((i) => ({
      key: v.key(i.id, 'item id'),
      label: v.text(i.label, 'an item', { max: 60 }),
      reason: typeof i.reason === 'string' ? i.reason.slice(0, 80) : '',
      completed: !!i.completed,
    }));
  const rows = await new Parse.Query('PackingItem').equalTo('trip', trip).limit(1000).find(MK);
  const existing = rows.map((r) => ({
    key: r.id,
    label: r.get('label'),
    source: r.get('source'),
    completed: !!r.get('completed'),
  }));
  const plan = planPackingSync(existing, incoming);
  const removeSet = new Set(plan.remove);
  const toRemove = rows.filter((r) => removeSet.has(r.id));
  if (toRemove.length) await Parse.Object.destroyAll(toRemove, MK);
  const acl = await tripAcl(trip);
  const toAdd = plan.add.map((i) => {
    const row = new Parse.Object('PackingItem');
    row.set({ clientId: i.key, trip, label: i.label, reason: i.reason, completed: i.completed, source: 'suggested', addedBy: user });
    return row;
  });
  attachAcl(toAdd, acl);
  if (toAdd.length) await Parse.Object.saveAll(toAdd, MK);
  return { added: toAdd.length, removed: toRemove.length };
});

// ---------- companions ----------

/** Spec: inviteTripMember (the app calls it inviteMember; both names work). */
async function inviteTripMember(request) {
  const user = await requireUser(request);
  const input = request.params.member || {};
  const trip = await requireTripOwner(user, v.key(input.tripId, 'trip id'));
  const email = v.email(input.email);
  if (email === (user.get('email') || '').toLowerCase()) v.fail('You’re already on this trip.');
  const dup = await new Parse.Query('TripMember').equalTo('trip', trip).equalTo('invitedEmail', email).first(MK);
  if (dup) return out.memberOut(dup, appKey(trip));

  const invitee = await new Parse.Query(Parse.User).equalTo('email', email).first(MK);
  const member = new Parse.Object('TripMember');
  member.set({ clientId: v.key(input.id, 'member id'), trip, invitedEmail: email, role: 'member', status: 'invited', invitedBy: user });
  if (invitee) member.set('user', invitee);
  await member.save(null, MK);
  await refreshTripAcl(trip);
  await inviteNotification(member, trip, user);
  if (invitee) await member.fetchWithInclude(['user'], MK);
  return out.memberOut(member, appKey(trip));
}
define('inviteMember', inviteTripMember);
define('inviteTripMember', inviteTripMember);

define('removeMember', async (request) => {
  const user = await requireUser(request);
  const member = await findByKey('TripMember', v.key(request.params.memberId, 'member id'));
  if (!member) return { removed: false };
  const trip = await member.get('trip').fetch(MK);
  const isSelf = member.get('user') && member.get('user').id === user.id;
  if (!isSelf) await requireTripOwner(user, appKey(trip));
  if (member.get('role') === 'owner') v.fail('The owner can’t be removed. Delete the trip instead.');
  await member.destroy(MK);
  await refreshTripAcl(trip);
  return { removed: true };
});

define('respondInvite', async (request) => {
  const user = await requireUser(request);
  const member = await findByKey('TripMember', v.key(request.params.memberId, 'invitation id'));
  const email = (user.get('email') || '').toLowerCase();
  const mine = member && ((member.get('user') && member.get('user').id === user.id) || member.get('invitedEmail') === email);
  if (!mine) throw denied('This invitation isn’t for you.');
  if (member.get('status') !== 'invited') return { status: member.get('status') };
  member.set({ user, status: request.params.accept ? 'accepted' : 'declined' });
  await member.save(null, MK);
  const trip = await member.get('trip').fetch(MK);
  await refreshTripAcl(trip);
  const n = await new Parse.Query('Notification')
    .equalTo('recipient', user)
    .equalTo('dedupeKey', `invite:${member.id}`)
    .first(MK);
  if (n) {
    n.set({ readAt: new Date(), message: request.params.accept ? 'You joined this trip.' : 'You declined this invitation.' });
    await n.save(null, MK);
  }
  return { status: member.get('status') };
});

// ---------- alerts ----------

define('markRead', async (request) => {
  const user = await requireUser(request);
  const q = new Parse.Query('Notification').equalTo('recipient', user).doesNotExist('readAt');
  if (!request.params.all) q.equalTo('objectId', v.key(request.params.notificationId, 'alert id'));
  const rows = await q.limit(500).find(MK);
  const now = new Date();
  rows.forEach((n) => n.set('readAt', now));
  if (rows.length) await Parse.Object.saveAll(rows, MK);
  return { marked: rows.length };
});

// ---------- devices (push) ----------

/** Saves this phone's Expo push token for the signed-in user. */
define('registerDevice', async (request) => {
  const user = await requireUser(request);
  const token = String(request.params.expoToken || '');
  if (!/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/.test(token)) v.fail('Invalid push token.');
  const platform = ['ios', 'android'].includes(request.params.platform) ? request.params.platform : 'unknown';
  let row = await new Parse.Query('DeviceToken').equalTo('expoToken', token).first(MK);
  if (!row) {
    row = new Parse.Object('DeviceToken');
    row.setACL(new Parse.ACL());
  }
  row.set({ user, expoToken: token, platform, active: true, lastSeenAt: new Date() }); // a phone moves to whoever signed in last
  await row.save(null, MK);
  return { registered: true };
});

/** Signing out: stop pushes to this phone. */
define('unregisterDevice', async (request) => {
  const user = await requireUser(request);
  const row = await new Parse.Query('DeviceToken').equalTo('expoToken', String(request.params.expoToken || '')).equalTo('user', user).first(MK);
  if (row) {
    row.set('active', false);
    await row.save(null, MK);
  }
  return { unregistered: !!row };
});

module.exports = { replaceItinerary, tripPeople, checkBudgetAlert, recalcSpent };

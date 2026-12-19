/**
 * Phase 3: live travel data. Every function needs a signed-in user, goes through callApi
 * (cache, timeout, rate limits, logging) and accepts `simulateFailure` from the app's
 * "Simulate API failure" switch.
 *
 * Spec functions here: recommendAttractions, checkWeather, convertCurrency.
 */
const v = require('../lib/validate.js');
const { MK, wrap, requireUser, requireTripAccess } = require('../lib/access.js');
const { callApi, ApiError } = require('../lib/callApi.js');
const api = require('../lib/travelApis.js');
const seed = require('../lib/seedPlaces.json');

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

const HOURS = { forecast: 3, geocoding: 24 * 30, wiki: 24 * 7, ratesLatest: 6, ratesPast: 24 * 365, holidays: 24 * 30, places: 24 * 7 };
const FEATURED = seed.destinations.map((d) => d.id);

function publicReadAcl() {
  const acl = new Parse.ACL();
  acl.setPublicReadAccess(true); // the class still requires sign-in (CLP)
  return acl;
}

function sim(request) {
  return request.params.simulateFailure === true;
}

// ---------- shapes the app uses (app/src/data/types.ts) ----------

function destOut(row) {
  return {
    id: row.get('sourceId'),
    name: row.get('name'),
    country: row.get('country') || '',
    countryCode: row.get('countryCode') || '',
    code: row.get('code') || '',
    lat: row.get('latitude'),
    lon: row.get('longitude'),
    summary: row.get('summary') || '',
    imageUrl: row.get('imageUrl') || '',
    wikiUrl: row.get('wikiUrl') || '',
    fetchedAt: (row.get('fetchedAt') || row.updatedAt || new Date()).toISOString(),
  };
}

function attrOut(row, destKey) {
  const loc = row.get('location');
  const osmId = row.get('osmId');
  const dest = row.get('destination');
  return {
    id: osmId,
    destinationId: destKey || (dest && dest.get ? dest.get('sourceId') : ''),
    name: row.get('name'),
    category: row.get('category'),
    indoor: !!row.get('indoor'),
    lat: loc ? loc.latitude : 0,
    lon: loc ? loc.longitude : 0,
    durationMin: row.get('durationMin') || 60,
    interests: row.get('interests') || [],
    description: row.get('description') || '',
    imageUrl: row.get('imageUrl') || '',
    wikiUrl: row.get('wikiUrl') || '',
    // Sample places all have Wikipedia articles; OSM places only when tagged with one.
    hasWiki: !String(osmId).startsWith('osm-') || !!row.get('wikiTitle'),
  };
}

// ---------- shared lookups ----------

async function destinationByKey(key) {
  const row = await new Parse.Query('Destination').equalTo('sourceId', v.key(key, 'destination')).first(MK);
  if (!row) throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Destination not found. Search for it again.');
  return row;
}

/**
 * Wikipedia text is a bonus: if Wikipedia is down or refuses the request, the destination
 * still loads with the text it already has (forecast, holidays and places keep working).
 * Only "Simulate API failure" makes it fail, so the error state can be shown on purpose.
 */
async function enrichDestinationSafe(row, simulateFailure) {
  try {
    return await enrichDestination(row, simulateFailure);
  } catch (err) {
    if (simulateFailure || !(err instanceof ApiError)) throw err;
    if (!row.get('summary')) {
      row.set({ summary: `${row.get('name')} is a city in ${row.get('country') || 'the world'}.`, fetchedAt: new Date() });
      await row.save(null, MK);
    }
    return row;
  }
}

/** Wikipedia intro for a destination. Picks the article that is actually near the city. */
async function enrichDestination(row, simulateFailure) {
  const name = row.get('name');
  const candidates = row.get('wikiTitle')
    ? [row.get('wikiTitle')]
    : [...new Set([name, row.get('region') && `${name}, ${row.get('region')}`, row.get('country') && `${name}, ${row.get('country')}`].filter(Boolean))];
  for (const title of candidates) {
    let res = await callApi('mediawiki', api.wikiUrl(title), { ttlHours: HOURS.wiki, parse: api.parseWiki, simulateFailure });
    if (!res.data) {
      // Backup: Wikipedia's REST summary for the same article.
      res = await callApi('mediawiki', api.wikiSummaryUrl(title), { ttlHours: HOURS.wiki, parse: api.parseWikiSummary, simulateFailure });
    }
    const page = res.data;
    if (!page) continue;
    const near = page.lat == null || api.distanceKm(page.lat, page.lon, row.get('latitude'), row.get('longitude')) < 60;
    if (!near) continue;
    row.set({ wikiTitle: page.title, summary: page.summary, imageUrl: page.imageUrl, wikiUrl: page.url, fetchedAt: res.fetchedAt });
    await row.save(null, MK);
    return row;
  }
  if (!row.get('summary')) {
    row.set({ summary: `${name} is a city in ${row.get('country') || 'the world'}.`, fetchedAt: new Date() });
    await row.save(null, MK);
  }
  return row;
}

async function forecastFor(row, simulateFailure) {
  const opts = { ttlHours: HOURS.forecast, parse: api.parseForecast, simulateFailure };
  let res = await callApi('open-meteo', api.forecastUrl(row.get('latitude'), row.get('longitude')), opts);
  if (!res.data.length) {
    // Backup: a shorter request in GMT, in case the first one came back without days.
    res = await callApi('open-meteo', api.forecastUrl(row.get('latitude'), row.get('longitude'), { simple: true }), opts);
  }
  return { days: res.data, fetchedAt: res.fetchedAt.toISOString(), stale: res.stale };
}

async function holidaysFor(countryCode, year, simulateFailure) {
  if (!/^[A-Z]{2}$/.test(countryCode || '')) return [];
  const res = await callApi('nager', api.holidaysUrl(countryCode, year), {
    ttlHours: HOURS.holidays,
    parse: api.parseHolidays,
    fallbackUrl: api.holidaysFallbackUrl(countryCode, year),
    simulateFailure,
  });
  return res.data;
}

/** Exchange rate on a date (past dates never change) or today's rate. */
async function rateFor(from, to, isoDate, simulateFailure) {
  if (from === to) return { rate: 1, date: isoDate };
  const today = new Date().toISOString().slice(0, 10);
  const past = isoDate && isoDate < today;
  const res = await callApi('frankfurter', api.ratesUrl(from, to, past ? isoDate : null), {
    ttlHours: past ? HOURS.ratesPast : HOURS.ratesLatest,
    parse: (json) => api.parseRate(json, to),
    simulateFailure,
  });
  return { ...res.data, fetchedAt: res.fetchedAt.toISOString(), stale: res.stale };
}

function shortCode(name) {
  const letters = name.normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase();
  return (letters + 'XXX').slice(0, 3);
}

/** Fetches OpenStreetMap places for a destination and saves new ones. */
async function loadAttractions(dest, simulateFailure) {
  const res = await callApi('overpass', api.OVERPASS_URL, {
    method: 'POST',
    body: api.overpassBody(dest.get('latitude'), dest.get('longitude')),
    ttlHours: HOURS.places,
    timeoutMs: 25000,
    parse: api.parseOverpass,
    simulateFailure,
  });
  const existing = await new Parse.Query('Attraction').equalTo('destination', dest).limit(500).find(MK);
  const hasOsm = existing.some((r) => String(r.get('osmId')).startsWith('osm-'));
  if (!res.cacheHit || !hasOsm) {
    const byOsm = new Map(existing.map((r) => [r.get('osmId'), r]));
    const names = new Set(existing.map((r) => r.get('name').toLowerCase()));
    const toSave = [];
    for (const p of res.data) {
      let row = byOsm.get(p.osmId);
      if (!row) {
        if (names.has(p.name.toLowerCase())) continue; // a sample place with the same name
        row = new Parse.Object('Attraction');
        row.setACL(publicReadAcl());
        names.add(p.name.toLowerCase());
      }
      row.set({
        osmId: p.osmId,
        destination: dest,
        name: p.name,
        category: p.category,
        indoor: p.indoor,
        durationMin: p.durationMin,
        interests: p.interests,
        location: new Parse.GeoPoint(p.latitude, p.longitude),
        wikiTitle: p.wikiTitle,
        description: row.get('description') || p.description,
        fetchedAt: res.fetchedAt,
      });
      toSave.push(row);
    }
    if (toSave.length) await Parse.Object.saveAll(toSave, MK);
  }
  const rows = await new Parse.Query('Attraction').equalTo('destination', dest).limit(500).find(MK);
  return { rows, fetchedAt: res.fetchedAt.toISOString(), stale: res.stale };
}

/** Same scoring as the itinerary: 3 per matching interest, +2 favorite, +1 Wikipedia article. */
function rank(attractions, interests, favoriteIds) {
  const maxScore = 3 * Math.max(1, interests.length) + 3;
  return attractions
    .map((a) => {
      const score = 3 * a.interests.filter((i) => interests.includes(i)).length + (favoriteIds.has(a.id) ? 2 : 0) + (a.hasWiki ? 1 : 0);
      return { ...a, match: Math.min(99, Math.round((score / maxScore) * 100) + 40) };
    })
    .sort((a, b) => b.match - a.match);
}

async function userInterestsAndFavorites(user) {
  const prefs = await new Parse.Query('UserPreferences').equalTo('user', user).first(MK);
  const favs = await new Parse.Query('Favorite').equalTo('user', user).limit(500).find(MK);
  return {
    interests: (prefs && prefs.get('interests')) || [],
    favoriteIds: new Set(favs.map((f) => (f.get('targetKey') || '').split(':')[1])),
  };
}

// ---------- functions ----------

define('searchDestinations', async (request) => {
  await requireUser(request);
  const query = v.text(request.params.query, 'a city name', { min: 2, max: 60 });
  const res = await callApi('geocoding', api.geocodingUrl(query), {
    ttlHours: HOURS.geocoding,
    parse: api.parseGeocoding,
    simulateFailure: sim(request),
  });
  const out = [];
  for (const r of res.data.slice(0, 8)) {
    let row = await new Parse.Query('Destination').equalTo('sourceId', r.sourceId).first(MK);
    if (!row) {
      // Reuse a sample city (e.g. "lisbon") instead of making a second Lisbon.
      const sameName = await new Parse.Query('Destination').equalTo('name', r.name).equalTo('countryCode', r.countryCode).first(MK);
      if (sameName && api.distanceKm(sameName.get('latitude'), sameName.get('longitude'), r.latitude, r.longitude) < 30) row = sameName;
    }
    if (!row) {
      row = new Parse.Object('Destination');
      row.set({
        sourceId: r.sourceId,
        name: r.name,
        country: r.country,
        countryCode: r.countryCode,
        region: r.region,
        code: shortCode(r.name),
        latitude: r.latitude,
        longitude: r.longitude,
        location: new Parse.GeoPoint(r.latitude, r.longitude),
        fetchedAt: res.fetchedAt,
      });
      row.setACL(publicReadAcl());
      await row.save(null, MK);
    }
    const d = destOut(row);
    if (r.region) d.region = r.region;
    out.push(d);
  }
  return { destinations: out, fetchedAt: res.fetchedAt.toISOString(), stale: res.stale };
});

define('getFeaturedDestinations', async (request) => {
  await requireUser(request);
  const rows = await new Parse.Query('Destination').containedIn('sourceId', FEATURED).find(MK);
  const enriched = await Promise.all(rows.map((r) => enrichDestinationSafe(r, sim(request))));
  enriched.sort((a, b) => FEATURED.indexOf(a.get('sourceId')) - FEATURED.indexOf(b.get('sourceId')));
  const fetchedAt = enriched.reduce((min, r) => Math.min(min, (r.get('fetchedAt') || new Date()).getTime()), Date.now());
  return { destinations: enriched.map(destOut), fetchedAt: new Date(fetchedAt).toISOString() };
});

/** Destination details: Wikipedia text, forecast and holidays in one call. */
define('getDestination', async (request) => {
  await requireUser(request);
  const simulateFailure = sim(request);
  const row = await enrichDestinationSafe(await destinationByKey(request.params.id), simulateFailure);
  const year = new Date().getUTCFullYear();
  const [forecast, holidays] = await Promise.all([
    forecastFor(row, simulateFailure).catch(() => null), // the page still works without weather
    Promise.all([holidaysFor(row.get('countryCode'), year, simulateFailure), holidaysFor(row.get('countryCode'), year + 1, simulateFailure)])
      .then(([a, b]) => [...a, ...b])
      .catch(() => null),
  ]);
  return { destination: destOut(row), forecast, holidays };
});

define('getForecast', async (request) => {
  await requireUser(request);
  const row = await destinationByKey(request.params.destinationId);
  return forecastFor(row, sim(request));
});

/** Spec: checkWeather. Forecast for the trip's dates and which days are rainy. */
define('checkWeather', async (request) => {
  const user = await requireUser(request);
  const { trip } = await requireTripAccess(user, v.key(request.params.tripId, 'trip id'));
  const dest = await trip.get('destination').fetch(MK);
  const fc = await forecastFor(dest, sim(request));
  const start = v.toISODate(trip.get('startDate'));
  const end = v.toISODate(trip.get('endDate'));
  const days = fc.days.filter((d) => d.date >= start && d.date <= end);
  const lastForecastDate = fc.days.length ? fc.days[fc.days.length - 1].date : '';
  return {
    destinationId: dest.get('sourceId'),
    days,
    allDays: fc.days,
    adverseDates: days.filter(api.isRainy).map((d) => d.date),
    beyondForecast: !lastForecastDate || start > lastForecastDate,
    fetchedAt: fc.fetchedAt,
    stale: fc.stale,
  };
});

/** Spec: recommendAttractions. OpenStreetMap places ranked by the user's interests. */
define('recommendAttractions', async (request) => {
  const user = await requireUser(request);
  const dest = await destinationByKey(request.params.destinationId);
  const { rows, fetchedAt, stale } = await loadAttractions(dest, sim(request));
  const { interests, favoriteIds } = await userInterestsAndFavorites(user);
  const list = rows.map((r) => attrOut(r, dest.get('sourceId')));
  return { attractions: rank(list, interests, favoriteIds), fetchedAt, stale };
});

/** Attraction details: Wikipedia text when the place has an article. */
define('getAttraction', async (request) => {
  await requireUser(request);
  const row = await new Parse.Query('Attraction').equalTo('osmId', v.key(request.params.id, 'place')).include('destination').first(MK);
  if (!row) throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Place not found.');
  const dest = row.get('destination');
  const loc = row.get('location');
  const title = row.get('wikiTitle');
  if (title && !row.get('wikiUrl')) {
    const res = await callApi('mediawiki', api.wikiUrl(title), { ttlHours: HOURS.wiki, parse: api.parseWiki, simulateFailure: sim(request) }).catch((err) => {
      if (sim(request)) throw err;
      return { data: null }; // Wikipedia down: show the place without its article
    });
    const page = res.data;
    if (page && (page.lat == null || !loc || api.distanceKm(page.lat, page.lon, loc.latitude, loc.longitude) < 5)) {
      row.set({ description: page.summary, imageUrl: page.imageUrl, wikiUrl: page.url, fetchedAt: res.fetchedAt });
      await row.save(null, MK);
    }
  } else if (sim(request)) {
    throw new ApiError('mediawiki', 'error');
  }
  if (!row.get('description')) {
    row.set('description', `${row.get('category')} in ${dest ? dest.get('name') : 'the city'}.`);
  }
  return {
    attraction: attrOut(row),
    destination: dest ? destOut(dest) : null,
    fetchedAt: (row.get('fetchedAt') || row.updatedAt).toISOString(),
  };
});

/** Today's USD/EUR rates for the converter and the budget currency switch. */
define('getRates', async (request) => {
  await requireUser(request);
  const [usdEur, eurUsd] = await Promise.all([
    rateFor('USD', 'EUR', null, sim(request)),
    rateFor('EUR', 'USD', null, sim(request)),
  ]);
  return {
    rates: { USD: { USD: 1, EUR: usdEur.rate }, EUR: { EUR: 1, USD: eurUsd.rate } },
    date: usdEur.date,
    fetchedAt: usdEur.fetchedAt,
    stale: usdEur.stale || eurUsd.stale,
  };
});

/** Spec: convertCurrency. Rate on the given day (or today) and the amount in whole cents. */
define('convertCurrency', async (request) => {
  await requireUser(request);
  const from = v.currency(request.params.from);
  const to = v.currency(request.params.to);
  const amountMinor = Number.isInteger(request.params.amountMinor) ? request.params.amountMinor : 0;
  if (amountMinor < 0 || amountMinor > 100000000) v.fail('Enter a valid amount.');
  const date = request.params.date ? v.toISODate(v.isoDate(request.params.date, 'date')) : null;
  const r = await rateFor(from, to, date, sim(request));
  return { convertedMinor: v.convertedMinor(amountMinor, from, to, r.rate), rate: r.rate, rateDate: r.date || date };
});

define('getHolidays', async (request) => {
  await requireUser(request);
  const cc = String(request.params.countryCode || '').toUpperCase();
  const year = request.params.year;
  if (!/^[A-Z]{2}$/.test(cc) || !Number.isInteger(year) || year < 2000 || year > 2100) v.fail('Invalid country or year.');
  return { holidays: await holidaysFor(cc, year, sim(request)) };
});

module.exports = { destOut, attrOut, rateFor, forecastFor, loadAttractions, userInterestsAndFavorites, FEATURED };

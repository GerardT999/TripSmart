/**
 * URLs for the 5 travel APIs and pure functions that turn their JSON into TripSmart shapes.
 * No Parse here, so tests/unit.test.js can check the parsers with sample responses.
 */

// ---------- Open-Meteo Geocoding ----------

function geocodingUrl(query) {
  return `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=10&language=en&format=json`;
}

/** Cities and towns only (feature codes PPL*), largest first. */
function parseGeocoding(json) {
  const results = (json && json.results) || [];
  return results
    .filter((r) => r && r.name && typeof r.latitude === 'number' && (!r.feature_code || /^PPL/.test(r.feature_code)))
    .map((r) => ({
      sourceId: `om-${r.id}`,
      name: r.name,
      country: r.country || '',
      countryCode: (r.country_code || '').toUpperCase(),
      region: r.admin1 || '',
      latitude: r.latitude,
      longitude: r.longitude,
      population: r.population || 0,
    }))
    .sort((a, b) => b.population - a.population);
}

// ---------- Open-Meteo Forecast ----------

function forecastUrl(lat, lon, { simple = false } = {}) {
  return (
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    (simple ? '&timezone=GMT&forecast_days=14' : '&timezone=auto&forecast_days=16')
  );
}

/** -> [{ date, high, low, precipProb, code }] */
function parseForecast(json) {
  const d = (json && json.daily) || {};
  const times = d.time || [];
  return times.map((date, i) => ({
    date,
    high: Math.round(num(d.temperature_2m_max, i)),
    low: Math.round(num(d.temperature_2m_min, i)),
    precipProb: Math.round(num(d.precipitation_probability_max, i)),
    code: Math.round(num(d.weather_code, i)),
  }));
}

function num(list, i) {
  const v = list ? list[i] : null;
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

const RAIN_CODES = new Set([61, 62, 63, 64, 65, 66, 67, 80, 81, 82, 95, 96, 97, 98, 99]);

/** Business rule: rainy at 60%+ chance of rain or with a rain/storm weather code. */
function isRainy(day) {
  return day.precipProb >= 60 || RAIN_CODES.has(day.code);
}

// ---------- MediaWiki ----------

function wikiUrl(title) {
  return (
    'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1' +
    '&prop=extracts|pageimages|info|coordinates&exintro=1&explaintext=1&exsentences=4' +
    `&pithumbsize=800&inprop=url&titles=${encodeURIComponent(title)}`
  );
}

/** -> { title, summary, imageUrl, url, lat, lon } or null if there's no such article */
function parseWiki(json) {
  const page = json && json.query && json.query.pages && json.query.pages[0];
  if (!page || page.missing || page.invalid || !page.extract) return null;
  const coord = page.coordinates && page.coordinates[0];
  return {
    title: page.title,
    summary: page.extract.trim(),
    imageUrl: (page.thumbnail && page.thumbnail.source) || '',
    url: page.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
    lat: coord ? coord.lat : null,
    lon: coord ? coord.lon : null,
  };
}

function wikiSummaryUrl(title) {
  return `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
}

/** REST summary -> same shape as parseWiki, or null (missing page or a disambiguation page). */
function parseWikiSummary(json) {
  if (!json || !json.extract || json.type === 'disambiguation') return null;
  return {
    title: json.title,
    summary: json.extract.trim(),
    imageUrl: (json.thumbnail && json.thumbnail.source) || '',
    url: (json.content_urls && json.content_urls.desktop && json.content_urls.desktop.page) || `https://en.wikipedia.org/wiki/${encodeURIComponent(json.title.replace(/ /g, '_'))}`,
    lat: json.coordinates ? json.coordinates.lat : null,
    lon: json.coordinates ? json.coordinates.lon : null,
  };
}

/** Distance in km (haversine). */
function distanceKm(aLat, aLon, bLat, bLon) {
  const r = (x) => (x * Math.PI) / 180;
  const dLat = r(bLat - aLat);
  const dLon = r(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

// ---------- Frankfurter ----------

function ratesUrl(from, to, date) {
  return `https://api.frankfurter.dev/v1/${date || 'latest'}?from=${from}&to=${to}`;
}

/** -> { rate, date } */
function parseRate(json, to) {
  const rate = json && json.rates && json.rates[to];
  if (typeof rate !== 'number' || !(rate > 0)) throw new Error('No rate in response');
  return { rate, date: json.date };
}

// ---------- Nager.Date ----------

function holidaysUrl(countryCode, year) {
  return `https://nagerholidays.com/api/v4/Holidays/${countryCode}/${year}`;
}

function holidaysFallbackUrl(countryCode, year) {
  return `https://date.nager.at/api/v3/PublicHolidays/${year}/${countryCode}`;
}

/** Accepts a plain array (v3) or an object wrapping one (v4). -> [{ date, name }] */
function parseHolidays(json) {
  const list = Array.isArray(json) ? json : (json && (json.holidays || json.items || json.data)) || [];
  return list
    .filter((h) => h && typeof h.date === 'string')
    .map((h) => ({ date: h.date.slice(0, 10), name: h.name || h.englishName || h.localName || 'Public holiday' }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- Overpass (OpenStreetMap) ----------

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

function overpassBody(lat, lon) {
  const at = `(around:5000,${lat.toFixed(5)},${lon.toFixed(5)})`;
  const query = `[out:json][timeout:25];
(
  nwr["tourism"~"^(museum|gallery|attraction|viewpoint)$"]["name"]${at};
  nwr["historic"~"^(castle|monument|memorial|palace|fort)$"]["name"]${at};
  nwr["leisure"~"^(park|garden)$"]["name"]["wikipedia"]${at};
  nwr["amenity"="marketplace"]["name"]${at};
);
out center 120;`;
  return `data=${encodeURIComponent(query)}`;
}

/** Category, indoor flag, visit length and interests from OSM tags. */
function classify(tags) {
  const t = tags || {};
  if (t.tourism === 'museum') return ['Museum', true, 120, ['museums', 'history']];
  if (t.tourism === 'gallery') return ['Museum', true, 90, ['art', 'museums']];
  if (t.amenity === 'marketplace') return ['Food', true, 60, ['food', 'shopping']];
  if (t.historic === 'castle' || t.historic === 'palace' || t.historic === 'fort') {
    return ['History', false, 90, ['history', 'architecture']];
  }
  if (t.historic === 'monument' || t.historic === 'memorial') return ['History', false, 30, ['history']];
  if (t.tourism === 'viewpoint') return ['Viewpoint', false, 30, ['nature', 'architecture']];
  if (t.leisure === 'park' || t.leisure === 'garden') return ['Nature', false, 60, ['nature']];
  if (t.amenity === 'place_of_worship' || t.building === 'church' || t.building === 'cathedral') {
    return ['Sight', true, 45, ['architecture', 'history']];
  }
  return ['Sight', false, 60, ['architecture', 'history']];
}

/** -> up to 50 named places, ones with a Wikipedia article first. */
function parseOverpass(json) {
  const seen = new Set();
  const out = [];
  for (const el of (json && json.elements) || []) {
    const tags = el.tags || {};
    const name = tags['name:en'] || tags.name;
    const lat = el.lat != null ? el.lat : el.center && el.center.lat;
    const lon = el.lon != null ? el.lon : el.center && el.center.lon;
    if (!name || typeof lat !== 'number' || typeof lon !== 'number') continue;
    const key = name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const [category, indoor, durationMin, interests] = classify(tags);
    const wiki = typeof tags.wikipedia === 'string' && tags.wikipedia.startsWith('en:') ? tags.wikipedia.slice(3) : '';
    out.push({
      osmId: `osm-${(el.type || 'n')[0]}${el.id}`,
      name: name.trim(),
      category,
      indoor,
      durationMin,
      interests,
      latitude: lat,
      longitude: lon,
      wikiTitle: wiki,
      description: (tags.description || '').slice(0, 300),
    });
  }
  out.sort((a, b) => Number(!!b.wikiTitle) - Number(!!a.wikiTitle));
  return out.slice(0, 50);
}

module.exports = {
  geocodingUrl,
  parseGeocoding,
  forecastUrl,
  parseForecast,
  isRainy,
  wikiUrl,
  parseWiki,
  wikiSummaryUrl,
  parseWikiSummary,
  distanceKm,
  ratesUrl,
  parseRate,
  holidaysUrl,
  holidaysFallbackUrl,
  parseHolidays,
  OVERPASS_URL,
  overpassBody,
  parseOverpass,
  classify,
};

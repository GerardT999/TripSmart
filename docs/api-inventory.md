# TripSmart API inventory

Dec 11, 2026 · @Gerard

## At a glance

All 8 services are free for a class project, and none needs a sign-up or an API key. Each is a plain HTTPS GET or POST that returns JSON, so Cloud Code calls them with built-in `fetch` and no extra packages. The tightest limit is Wikipedia's for anonymous requests, so MediaWiki results are cached longest.

| Service | Used for | Cost and key | Limits | Attribution |
| --- | --- | --- | --- | --- |
| Open-Meteo Forecast | Weather, rain checks, packing | Free, no key; non-commercial use only | 600 calls a minute, 5,000 an hour, 10,000 a day, 300,000 a month | CC BY 4.0: "Weather data by Open-Meteo.com" |
| Open-Meteo Geocoding | City search, coordinates | Same as Forecast | Shares Forecast's limits | Same as Forecast |
| MediaWiki (Wikipedia) | Destination and attraction text, photos | Free, no key | Anonymous requests are capped in the hundreds per hour; a descriptive User-Agent header is required | "From Wikipedia" with a link to the article |
| Frankfurter | USD ↔ EUR rates | Free, no key, free for commercial use too | No published limit | Optional: "Exchange rates: Frankfurter" |
| Nager.Date | Public holidays | Free, open source, no key | Site states no rate limits | Optional credit to Nager.Date |
| Overpass (OpenStreetMap) | Attractions near a destination | Free, no key; main server is for community, non-commercial use | No daily quota, but heavy or parallel queries get refused | "© OpenStreetMap contributors" |
| OpenFreeMap | Map tiles | Free, no key, no request limits | None | Required: "OpenFreeMap © OpenMapTiles Data from OpenStreetMap" |
| Expo Push API | Remote notifications | Free; access token optional | 600 notifications a second, 100 per request, receipts kept 24 hours | None |

Two changes to know about:

- **Nager.Date moved.** `date.nager.at` now redirects to `nagerholidays.com`, whose documented endpoint is `/api/v4/Holidays/{CountryCode}/{Year}`. Test it on day one, and keep a fallback to the old URL.
- **Wikipedia added rate limits in 2026.** Back4App's servers may share an IP address with other apps, so cache MediaWiki results for 7 days and never call it from the phone.

## Endpoints and example calls

Every call goes through one helper, `callApi(provider, url, options)` (next section), which adds the timeout, cache and logging. The examples show the URL and the fields TripSmart keeps. If the Back4App Node version has no global `fetch`, swap it for Parse's built-in `Parse.Cloud.httpRequest`.

### Open-Meteo Forecast

`GET https://api.open-meteo.com/v1/forecast`

```javascript
const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
  `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
  `&timezone=auto&forecast_days=7`;
const data = await callApi('open-meteo', url, { ttlHours: 3 });
// data.daily.time[i], data.daily.precipitation_probability_max[i] -> rain check
```

Forecasts cover up to 16 days. For trip dates further out, plan without weather, as the spec says.

### Open-Meteo Geocoding

`GET https://geocoding-api.open-meteo.com/v1/search`

```javascript
const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=en`;
const data = await callApi('geocoding', url, { ttlHours: 24 * 30 });
// data.results[i]: id, name, country, country_code, latitude, longitude
```

### MediaWiki (Wikipedia Action API)

`GET https://en.wikipedia.org/w/api.php`

```javascript
// Intro text and photo for one destination or attraction
const url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2' +
  `&prop=extracts|pageimages&exintro=1&explaintext=1&pithumbsize=800&redirects=1` +
  `&titles=${encodeURIComponent(title)}`;
const data = await callApi('mediawiki', url, { ttlHours: 24 * 7 });
// data.query.pages[0].extract, data.query.pages[0].thumbnail.source

// Articles near a point (helps match attractions to Wikipedia)
const nearUrl = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2' +
  `&list=geosearch&gscoord=${lat}|${lon}&gsradius=10000&gslimit=20`;
```

The helper sends `User-Agent: TripSmart/1.0 (student project; <team email>)` on every MediaWiki request.

### Frankfurter

`GET https://api.frankfurter.dev/v1/latest` and `/v1/{date}`

```javascript
// Today's rate, for the USD/EUR display switch
const url = `https://api.frankfurter.dev/v1/latest?from=USD&to=EUR`;
// Rate on the day an expense was paid
const dayUrl = `https://api.frankfurter.dev/v1/${rateDate}?from=${expense.currency}&to=${trip.currency}`;
const data = await callApi('frankfurter', dayUrl, { ttlHours: 24 * 365 });
// data.rates.EUR -> rate; data.date -> rateDate
```

Rates for a past date never change, so those cache for a year. Weekend dates return the last working day's rate.

### Nager.Date

`GET https://nagerholidays.com/api/v4/Holidays/{CountryCode}/{Year}`

```javascript
const url = `https://nagerholidays.com/api/v4/Holidays/${countryCode}/${year}`;
const holidays = await callApi('nager', url, { ttlHours: 24 * 30,
  fallbackUrl: `https://date.nager.at/api/v3/PublicHolidays/${year}/${countryCode}` });
// holidays[i].date, holidays[i].localName / name
```

### Overpass (OpenStreetMap)

`POST https://overpass-api.de/api/interpreter`

```javascript
const query = `[out:json][timeout:25];
(
  nwr["tourism"~"museum|attraction|viewpoint|gallery"](around:5000,${lat},${lon});
  nwr["historic"~"monument|castle|memorial"](around:5000,${lat},${lon});
  nwr["leisure"="park"]["name"](around:5000,${lat},${lon});
);
out center 60;`;
const data = await callApi('overpass', 'https://overpass-api.de/api/interpreter',
  { method: 'POST', body: 'data=' + encodeURIComponent(query), ttlHours: 24 * 7 });
// data.elements[i]: id, tags.name, tags.tourism, lat/lon or center.lat/center.lon
```

Set `indoor` from the tags: museums and galleries are indoor; viewpoints, parks and monuments are outdoor.

### OpenFreeMap (in the app, not Cloud Code)

Style URL: `https://tiles.openfreemap.org/styles/liberty`, used with `@maplibre/maplibre-react-native` in the Expo development build. MapLibre shows the attribution itself.

### Expo Push API

`POST https://exp.host/--/api/v2/push/send` and `POST https://exp.host/--/api/v2/push/getReceipts`

```javascript
const messages = tokens.map(t => ({ to: t, title, body: message, data: { url } }));
for (let i = 0; i < messages.length; i += 100) {            // max 100 per request
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(messages.slice(i, i + 100)),
  });
  const { data: tickets } = await res.json();
  // save tickets[j].id on the Notification; on details.error === 'DeviceNotRegistered', set DeviceToken.active = false
}
```

About 15 minutes later, the receipts job sends the saved ticket ids (up to 1,000 per request) to `getReceipts` and records each result.

## Shared Cloud Code helper

One helper in `cloud/lib/callApi.js` handles caching, timeouts, rate limits, logging and the admin "simulate API failure" switch for every API, so each Cloud Function stays short. Errors come back in one shape the app can show as a retry state.

```javascript
// cloud/lib/callApi.js
const USER_AGENT = 'TripSmart/1.0 (student project; team@example.edu)'; // put your real team email here

async function callApi(provider, url, { method = 'GET', body, ttlHours = 1, fallbackUrl, timeoutMs = 8000 } = {}) {
  const cacheKey = `${provider}:${method}:${url}:${body || ''}`;
  const started = Date.now();

  // 1. Admin switch for the "simulate API failure" acceptance test
  const config = await Parse.Config.get({ useMasterKey: true });
  if ((config.get('simulateApiFailure') || []).includes(provider)) {
    await logCall(provider, url, 'error', 0, started, false, 'Simulated failure');
    throw new Parse.Error(Parse.Error.SCRIPT_FAILED, `${provider} is unavailable right now. Try again.`);
  }

  // 2. Fresh cache hit
  const cached = await new Parse.Query('APICache').equalTo('cacheKey', cacheKey).first({ useMasterKey: true });
  if (cached && cached.get('expiresAt') > new Date()) {
    await logCall(provider, url, 'ok', 200, started, true);
    return { ...cached.get('payload'), _fetchedAt: cached.get('fetchedAt') };
  }

  // 3. Live call with a timeout
  try {
    const payload = await fetchJson(url, method, body, timeoutMs);
    await saveCache(cached, cacheKey, provider, payload, ttlHours);
    await logCall(provider, url, 'ok', 200, started, false);
    return { ...payload, _fetchedAt: new Date() };
  } catch (err) {
    if (fallbackUrl) return callApi(provider, fallbackUrl, { method, body, ttlHours, timeoutMs });
    const outcome = err.name === 'AbortError' ? 'timeout' : err.status === 429 ? 'rate_limited' : 'error';
    await logCall(provider, url, outcome, err.status || 0, started, false, String(err.message).slice(0, 200));
    // 4. Stale cache beats no data: return it and let the app show its old timestamp
    if (cached) return { ...cached.get('payload'), _fetchedAt: cached.get('fetchedAt'), _stale: true };
    throw new Parse.Error(Parse.Error.SCRIPT_FAILED, `${provider} is unavailable right now. Try again.`);
  }
}

async function fetchJson(url, method, body, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method, body, signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
    });
    if (!res.ok) { const e = new Error(`HTTP ${res.status}`); e.status = res.status; throw e; }
    return await res.json();
  } finally { clearTimeout(timer); }
}

async function saveCache(row, cacheKey, provider, payload, ttlHours) {
  const obj = row || new Parse.Object('APICache');
  const now = new Date();
  obj.set({ cacheKey, provider, payload, fetchedAt: now, expiresAt: new Date(now.getTime() + ttlHours * 3600e3) });
  obj.setACL(new Parse.ACL()); // no client access
  await obj.save(null, { useMasterKey: true });
}

async function logCall(provider, endpoint, outcome, httpStatus, started, cacheHit, error) {
  const log = new Parse.Object('ApiLog');
  log.set({ provider, endpoint: endpoint.split('?')[0], outcome, httpStatus, durationMs: Date.now() - started, cacheHit, error });
  log.setACL(new Parse.ACL());
  await log.save(null, { useMasterKey: true });
}

module.exports = { callApi };
```

- **Empty results** (no geocoding match, no attractions found) are not errors: the Cloud Function returns an empty list and the screen shows its empty state.
- **Timeouts:** 8 seconds by default; give Overpass 20, since its queries are slower.
- **Stale data:** `_stale: true` tells the screen to keep the data and show "Updated 3 h ago · couldn't refresh".
- **Testing:** set `simulateApiFailure` in Parse Config to `["open-meteo"]` from the admin panel, and the Weather screen should show its error and Retry state.

## Cache times and attribution in the app

Cache times are set by how fast each kind of data changes. Attribution lines sit in small grey text under the data they credit, on the screens listed.

| Service | Cache for | Shown on | Attribution line |
| --- | --- | --- | --- |
| Open-Meteo Forecast | 3 hours | Weather, Destination details, Itinerary | Weather data by Open-Meteo.com · updated X ago |
| Open-Meteo Geocoding | 30 days | Destination search | Search by Open-Meteo.com |
| MediaWiki | 7 days | Destination details, Attraction details, Explore | From Wikipedia (links to the article) · updated X ago |
| Frankfurter | Latest: 6 hours. Past dates: 1 year | Currency converter, Add expense, Budget | Exchange rates: Frankfurter |
| Nager.Date | 30 days | Destination details, Trip details, Itinerary | Holidays from Nager.Date |
| Overpass | 7 days | Attractions, Generate itinerary | Places © OpenStreetMap contributors |
| OpenFreeMap | Handled by MapLibre | Map | OpenFreeMap © OpenMapTiles Data from OpenStreetMap (drawn by MapLibre) |
| Expo Push | Not cached | — | — |

With these cache times, a class demo should stay far under every limit above. A Settings › About screen can also list all the credits in one place.

## Sources

Terms checked on 2026-12-11.

- [Open-Meteo terms](https://open-meteo.com/en/terms) and [forecast docs](https://open-meteo.com/en/docs)
- [Open-Meteo Geocoding docs](https://open-meteo.com/en/docs/geocoding-api)
- [Wikimedia API access policy](https://www.mediawiki.org/wiki/Wikimedia_APIs/Access_policy), [API etiquette](https://www.mediawiki.org/wiki/API:Etiquette) and the [2026 rate limit announcement](https://phabricator.wikimedia.org/T418997)
- [Frankfurter](https://frankfurter.dev/)
- [Nager.Date API](https://nagerholidays.com/api)
- [Overpass API on the OpenStreetMap wiki](https://wiki.openstreetmap.org/wiki/Overpass_API)
- [OpenFreeMap](https://openfreemap.org)
- [Expo: sending notifications](https://docs.expo.dev/push-notifications/sending-notifications/)

/**
 * Every external API call goes through callApi (docs/api-inventory.md):
 * - cache: parsed results are stored in APICache for `ttlHours`
 * - timeout: gives up after `timeoutMs`
 * - rate limits: after a 429, the provider rests for a minute and cached data is used
 * - stale beats nothing: if the call fails and an old cached copy exists, it is returned
 *   with `stale: true`, so the app can still show data with its old "updated X ago"
 * - logging: one ApiLog row per call (admin API monitoring screen)
 * - simulateFailure: the app's "Simulate API failure" switch (acceptance test 9)
 *
 * Returns { data, fetchedAt, stale, cacheHit }. Throws ApiError with a message the app can show.
 */
const crypto = require('crypto');

const MK = { useMasterKey: true };
const USER_AGENT = 'TripSmart/1.0 (student project; tripsmart.app@example.com)';
const RATE_LIMIT_REST_MS = 60 * 1000;

const LABELS = {
  'open-meteo': 'Weather',
  geocoding: 'City search',
  mediawiki: 'Wikipedia',
  frankfurter: 'Exchange rates',
  nager: 'Holidays',
  overpass: 'Places',
};

const restingUntil = {}; // provider -> timestamp (per server instance)

// Admin settings (Parse Config), re-read at most every 30 seconds.
let settingsCache = { at: 0, value: {} };
async function getSettings() {
  if (Date.now() - settingsCache.at < 30000) return settingsCache.value;
  try {
    const config = await Parse.Config.get({ useMasterKey: true });
    settingsCache = {
      at: Date.now(),
      value: { pushEnabled: config.get('pushEnabled') !== false, simulateApiFailure: config.get('simulateApiFailure') === true },
    };
  } catch {
    settingsCache = { at: Date.now(), value: { pushEnabled: true, simulateApiFailure: false } };
  }
  return settingsCache.value;
}
function clearSettingsCache() {
  settingsCache = { at: 0, value: {} };
}

class ApiError extends Error {
  constructor(provider, outcome) {
    const label = LABELS[provider] || 'This data';
    const message =
      outcome === 'rate_limited'
        ? `${label} is busy right now. Try again in a minute.`
        : `${label} is unavailable right now. Check your connection and try again.`;
    super(message);
    this.provider = provider;
    this.outcome = outcome;
  }
}

function hashKey(text) {
  return crypto.createHash('sha1').update(text).digest('hex');
}

async function logCall(provider, url, outcome, httpStatus, started, cacheHit, error) {
  try {
    const row = new Parse.Object('ApiLog');
    row.set({
      provider,
      endpoint: String(url).split('?')[0].slice(0, 200),
      outcome,
      httpStatus: httpStatus || 0,
      durationMs: Date.now() - started,
      cacheHit,
      error: error ? String(error).slice(0, 300) : '',
    });
    row.setACL(new Parse.ACL()); // CLP lets admins read it
    await row.save(null, MK);
  } catch {
    // Logging must never break the user's request.
  }
}

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('timeout'), { outcome: 'timeout' })), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Tests only: `npm run test:integration` sets this to answer with saved sample responses.
// Back4App never sets it, and tests/ is not uploaded.
const fakeApis = process.env.TRIPSMART_FAKE_APIS ? require('../tests/fakeApis.js') : null;

async function httpJson(url, { method = 'GET', body, timeoutMs }) {
  if (fakeApis) {
    const fake = await withTimeout(fakeApis.respond(url, body), timeoutMs);
    if (fake.status >= 400) {
      throw Object.assign(new Error(`HTTP ${fake.status}`), { outcome: fake.status === 429 ? 'rate_limited' : 'error', status: fake.status });
    }
    return { data: fake.data, status: fake.status };
  }
  const headers = { 'User-Agent': USER_AGENT, Accept: 'application/json' };
  if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  try {
    const res = await withTimeout(
      Parse.Cloud.httpRequest({ method, url, headers, body, followRedirects: true }),
      timeoutMs,
    );
    let data = res.data;
    if (data === undefined || typeof data === 'string') {
      try {
        data = JSON.parse(res.text);
      } catch {
        throw Object.assign(new Error('Response was not JSON'), { outcome: 'bad_response', status: res.status });
      }
    }
    return { data, status: res.status || 200 };
  } catch (err) {
    if (err.outcome) throw err;
    // Parse.Cloud.httpRequest rejects with the HTTP response for 4xx/5xx
    const status = err.status || 0;
    throw Object.assign(new Error(err.text ? String(err.text).slice(0, 200) : err.message || 'request failed'), {
      outcome: status === 429 ? 'rate_limited' : 'error',
      status,
    });
  }
}

/**
 * @param provider  key from LABELS
 * @param url       request URL (GET) or endpoint (POST)
 * @param opts.parse        turns the raw JSON into what we keep (keeps the cache small)
 * @param opts.ttlHours     how long the cached result stays fresh
 * @param opts.method, opts.body, opts.timeoutMs, opts.fallbackUrl
 * @param opts.simulateFailure  pretend the API is down
 */
async function callApi(provider, url, opts = {}) {
  const { method = 'GET', body, ttlHours = 1, timeoutMs = 8000, fallbackUrl, simulateFailure = false } = opts;
  const parse = opts.parse || ((x) => x);
  const cacheKey = hashKey(`${provider}|${method}|${url}|${body || ''}`);
  const started = Date.now();

  const cached = await new Parse.Query('APICache').equalTo('cacheKey', cacheKey).first(MK);
  const fromCache = (stale) => ({
    data: cached.get('payload').value,
    fetchedAt: cached.get('fetchedAt'),
    stale,
    cacheHit: true,
  });

  if (simulateFailure || (await getSettings()).simulateApiFailure) {
    await logCall(provider, url, 'simulated', 0, started, false, 'Simulated failure');
    throw new ApiError(provider, 'error');
  }

  if (cached && cached.get('expiresAt') > new Date()) {
    await logCall(provider, url, 'ok', 200, started, true);
    return fromCache(false);
  }

  if ((restingUntil[provider] || 0) > Date.now()) {
    await logCall(provider, url, 'rate_limited', 429, started, !!cached, 'Resting after a 429');
    if (cached) return fromCache(true);
    throw new ApiError(provider, 'rate_limited');
  }

  try {
    const { data: raw, status } = await httpJson(url, { method, body, timeoutMs });
    const value = parse(raw);
    const now = new Date();
    // An empty result (no forecast days, no article) is logged with the start of the reply,
    // so the admin can see what the API sent, and isn't cached, so the next try asks again.
    if (value == null || (Array.isArray(value) && value.length === 0)) {
      let snippet = '';
      try {
        snippet = typeof raw === 'string' ? raw : JSON.stringify(raw);
      } catch {
        snippet = String(raw);
      }
      await logCall(provider, url, 'empty', status, started, false, `Empty result. Reply began: ${String(snippet).slice(0, 250)}`);
      return { data: value, fetchedAt: now, stale: false, cacheHit: false };
    }
    const row = cached || new Parse.Object('APICache');
    row.set({
      cacheKey,
      provider,
      payload: { value },
      fetchedAt: now,
      expiresAt: new Date(now.getTime() + ttlHours * 3600 * 1000),
    });
    row.setACL(new Parse.ACL());
    await row.save(null, MK);
    await logCall(provider, url, 'ok', status, started, false);
    return { data: value, fetchedAt: now, stale: false, cacheHit: false };
  } catch (err) {
    const outcome = err.outcome || 'error';
    if (outcome === 'rate_limited') restingUntil[provider] = Date.now() + RATE_LIMIT_REST_MS;
    await logCall(provider, url, outcome, err.status, started, false, err.message);
    if (fallbackUrl && outcome !== 'rate_limited') {
      return callApi(provider, fallbackUrl, { ...opts, fallbackUrl: undefined });
    }
    if (cached) return fromCache(true);
    throw new ApiError(provider, outcome);
  }
}

/** POST a JSON body and return the JSON reply (Expo Push). Logged as provider `expo-push`; never cached. */
async function postJson(provider, url, payload, timeoutMs = 10000) {
  const started = Date.now();
  try {
    let res;
    if (fakeApis) {
      res = await withTimeout(fakeApis.respond(url, JSON.stringify(payload)), timeoutMs);
      if (res.status >= 400) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    } else {
      const r = await withTimeout(
        Parse.Cloud.httpRequest({
          method: 'POST',
          url,
          headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': USER_AGENT },
          body: payload,
        }),
        timeoutMs,
      );
      res = { status: r.status, data: r.data !== undefined && typeof r.data !== 'string' ? r.data : JSON.parse(r.text) };
    }
    await logCall(provider, url, 'ok', res.status, started, false);
    return res.data;
  } catch (err) {
    await logCall(provider, url, err.outcome || 'error', err.status, started, false, err.text || err.message);
    throw err;
  }
}

module.exports = { callApi, postJson, getSettings, clearSettingsCache, ApiError, USER_AGENT, LABELS };

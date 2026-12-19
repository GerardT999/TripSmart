const test = require('node:test');
const assert = require('node:assert/strict');
const v = require('../lib/validate.js');
const { planPackingSync } = require('../lib/packing.js');

const plus = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const trip = { title: 'Lisbon', destinationId: 'lisbon', startDate: plus(3), endDate: plus(7), budgetMinor: 120000, currency: 'USD', interests: ['food'] };

test('trip input: valid trip passes and dates become Dates', () => {
  const t = v.tripInput(trip);
  assert.equal(t.title, 'Lisbon');
  assert.ok(t.startDate instanceof Date);
});

test('trip input: rules from the business rules doc', () => {
  assert.throws(() => v.tripInput({ ...trip, endDate: plus(1) }), /on or after/);
  assert.throws(() => v.tripInput({ ...trip, endDate: plus(30) }), /up to 14 days/);
  assert.throws(() => v.tripInput({ ...trip, currency: 'GBP' }), /USD or EUR/);
  assert.throws(() => v.tripInput({ ...trip, budgetMinor: 12.5 }), /budget/);
  assert.throws(() => v.tripInput({ ...trip, startDate: '2026-02-30' }), /start date/);
});

test('money: converts once at the stored rate, in whole cents', () => {
  assert.equal(v.convertedMinor(1000, 'EUR', 'USD', 1.08), 1080);
  assert.equal(v.convertedMinor(999, 'USD', 'EUR', 0.926), 925);
  assert.equal(v.convertedMinor(1000, 'USD', 'USD', 0.5), 1000);
});

test('expense input: rejects zero, negative and unknown category', () => {
  const e = { amountMinor: 500, currency: 'EUR', category: 'food', spentAt: plus(1), rate: 1.08 };
  assert.equal(v.expenseInput(e).rateDate, plus(1));
  assert.throws(() => v.expenseInput({ ...e, amountMinor: 0 }));
  assert.throws(() => v.expenseInput({ ...e, amountMinor: -1 }));
  assert.throws(() => v.expenseInput({ ...e, category: 'gifts' }));
});

test('emails are trimmed and lowercased', () => {
  assert.equal(v.email('  Bea@Example.COM '), 'bea@example.com');
  assert.throws(() => v.email('not-an-email'));
});

test('packing sync never deletes manual or ticked items', () => {
  const existing = [
    { key: '1', label: 'Umbrella', source: 'suggested', completed: false },
    { key: '2', label: 'Sunscreen', source: 'suggested', completed: true },
    { key: '3', label: 'Phrasebook', source: 'manual', completed: false },
  ];
  const plan = planPackingSync(existing, [
    { key: 'n1', label: 'adapter', reason: 'EU plugs' },
    { key: 'n2', label: 'phrasebook', reason: '' },
  ]);
  assert.deepEqual(plan.remove, ['1']);
  assert.deepEqual(plan.add.map((i) => i.key), ['n1']);
});

// ---------- Phase 3: API parsers ----------
const api = require('../lib/travelApis.js');

test('forecast parser turns columns into days and fills gaps with 0', () => {
  const days = api.parseForecast({
    daily: { time: ['2027-04-01', '2027-04-02'], weather_code: [63, null], temperature_2m_max: [21.6, 19.2], temperature_2m_min: [12.2, 11], precipitation_probability_max: [85, null] },
  });
  assert.deepEqual(days[0], { date: '2027-04-01', high: 22, low: 12, precipProb: 85, code: 63 });
  assert.equal(days[1].precipProb, 0);
  assert.ok(api.isRainy(days[0]));
  assert.ok(!api.isRainy(days[1]));
  assert.deepEqual(api.parseForecast({}), []);
});

test('holiday parser accepts the v3 array and a wrapped v4 list', () => {
  const v3 = [{ date: '2027-06-10', localName: 'Dia de Portugal', name: 'Portugal Day' }, { date: '2027-04-25', localName: 'Dia da Liberdade' }];
  assert.deepEqual(api.parseHolidays(v3).map((h) => h.date), ['2027-04-25', '2027-06-10']);
  assert.equal(api.parseHolidays(v3)[0].name, 'Dia da Liberdade');
  assert.equal(api.parseHolidays({ holidays: [{ date: '2027-01-01T00:00:00', name: 'New Year' }] })[0].date, '2027-01-01');
  assert.deepEqual(api.parseHolidays(null), []);
});

test('rate parser rejects a response without the rate', () => {
  assert.deepEqual(api.parseRate({ date: '2026-12-17', rates: { EUR: 0.93 } }, 'EUR'), { rate: 0.93, date: '2026-12-17' });
  assert.throws(() => api.parseRate({ rates: {} }, 'EUR'));
});

test('Wikipedia parser returns null for a missing article', () => {
  assert.equal(api.parseWiki({ query: { pages: [{ title: 'Nowhere', missing: true }] } }), null);
  const p = api.parseWiki({ query: { pages: [{ title: 'Porto', extract: ' Porto is a city. ', coordinates: [{ lat: 41.1, lon: -8.6 }] }] } });
  assert.equal(p.summary, 'Porto is a city.');
  assert.ok(p.url.endsWith('/wiki/Porto'));
});

test('Overpass parser: named places only, no duplicates, Wikipedia ones first', () => {
  const out = api.parseOverpass({
    elements: [
      { type: 'node', id: 1, lat: 1, lon: 2, tags: { name: 'Park', leisure: 'park' } },
      { type: 'way', id: 2, center: { lat: 1, lon: 2 }, tags: { name: 'Museum X', tourism: 'museum', wikipedia: 'en:Museum X' } },
      { type: 'node', id: 3, lat: 1, lon: 2, tags: { tourism: 'museum' } },
      { type: 'node', id: 4, lat: 1, lon: 2, tags: { name: 'park', leisure: 'park' } },
    ],
  });
  assert.deepEqual(out.map((p) => p.osmId), ['osm-w2', 'osm-n1']);
  assert.equal(out[0].wikiTitle, 'Museum X');
  assert.deepEqual(api.classify({ tourism: 'gallery' }).slice(0, 2), ['Museum', true]);
  assert.deepEqual(api.classify({ tourism: 'viewpoint' }).slice(0, 2), ['Viewpoint', false]);
});

test('geocoding parser drops regions and sorts by population', () => {
  const out = api.parseGeocoding({
    results: [
      { id: 1, name: 'Small', latitude: 1, longitude: 1, feature_code: 'PPL', country_code: 'pt', population: 10 },
      { id: 2, name: 'Region', latitude: 1, longitude: 1, feature_code: 'ADM1', population: 999999 },
      { id: 3, name: 'Big', latitude: 1, longitude: 1, feature_code: 'PPLC', country_code: 'pt', population: 500 },
    ],
  });
  assert.deepEqual(out.map((r) => r.sourceId), ['om-3', 'om-1']);
  assert.equal(out[0].countryCode, 'PT');
});

// ---------- Phase 4: planning rules on the server ----------
const planner = require('../lib/planner.js');

const place = (id, lat, lon, indoor, interests = ['history']) => ({ id, lat, lon, indoor, interests, durationMin: 60, hasWiki: true });

test('itinerary: daily limit, no repeats, indoor first on rainy days, manual kept', () => {
  const places = [place('a', 0, 0, false), place('b', 0, 0.01, false), place('c', 0, 0.02, true), place('d', 0, 0.03, true), place('e', 0, 0.04, false)];
  let n = 0;
  const plan = planner.generateItinerary({
    startDate: '2027-04-01', tripDays: 2, attractions: places, interests: ['history'], favoriteIds: new Set(), dailyLimit: 2,
    forecast: [{ date: '2027-04-02', precipProb: 90, code: 63, high: 15, low: 9 }],
    keepManual: [{ id: 'm', dayIndex: 1, attractionId: 'e', durationMin: 60, source: 'manual' }],
    makeId: () => `x${n++}`,
  });
  const day1 = plan.filter((a) => a.dayIndex === 1);
  const day2 = plan.filter((a) => a.dayIndex === 2);
  assert.equal(day1.length, 2);
  assert.ok(day1.some((a) => a.id === 'm'));
  assert.equal(new Set(plan.map((a) => a.attractionId)).size, plan.length);
  assert.ok(day2.every((a) => ['c', 'd'].includes(a.attractionId) || !places.find((p) => p.id === a.attractionId).indoor === false));
  assert.equal(day1[0].startTime, '09:00');
});

test('times: 30-minute gaps and nothing starts after 19:00', () => {
  const items = Array.from({ length: 10 }, () => ({ durationMin: 120 }));
  const timed = planner.assignTimes(items);
  assert.deepEqual(timed.slice(0, 2).map((t) => t.startTime), ['09:00', '11:30']);
  assert.ok(timed.every((t) => planner.minutesOf(t.startTime) <= planner.minutesOf('19:00')));
});

test('budget: 80% flag and pace states', () => {
  const trip = { budgetMinor: 10000, startDate: '2027-04-01', endDate: '2027-04-04' };
  const s = planner.summarizeBudget(trip, [{ convertedMinor: 8000, category: 'food' }], '2027-04-02');
  assert.equal(s.crossed80, true);
  assert.equal(s.pace.status, 'over'); // 8000 over 2 days -> 16000 projected
  assert.equal(planner.summarizeBudget({ ...trip, budgetMinor: 0 }, [{ convertedMinor: 5, category: 'food' }], '2027-03-01').crossed80, false);
});

test('packing: rain, heat and currency rules', () => {
  const labels = planner
    .suggestPacking({ tripDays: 3, forecast: [{ date: '2027-04-01', precipProb: 80, code: 61, high: 27, low: 14 }], interests: ['nature'], tripCurrency: 'EUR', homeCurrency: 'USD' })
    .map((s) => s.label);
  for (const l of ['Umbrella', 'Sunscreen', 'Walking shoes', 'Some cash in EUR', 'Underwear ×3']) assert.ok(labels.includes(l), l);
  assert.ok(!labels.includes('Gloves'));
});

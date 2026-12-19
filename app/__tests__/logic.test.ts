// Business-logic tests: budget, packing, itinerary, rain-swap, money, dates (docs/business-rules.md).
import { expect, test } from '@jest/globals';

// Small assert-style helpers on top of Jest's expect.
const assert = {
  equal: (actual: unknown, expected: unknown, _msg?: string) => expect(actual).toBe(expected),
  deepEqual: (actual: unknown, expected: unknown) => expect(actual).toEqual(expected),
  ok: (value: unknown, _msg?: string) => expect(value).toBeTruthy(),
};

import { ACTIVITIES, ATTRACTIONS, EXPENSES, FORECASTS, TRIPS } from '@/data/mock';
import { summarizeBudget } from '@/lib/budget';
import { addDays, daysBetween, todayISO, tripLength } from '@/lib/dates';
import { holidaysBetween, nextHoliday } from '@/lib/holidays';
import { findOverlap, generateItinerary, rainSwapSuggestions } from '@/lib/itinerary';
import { convertMinor, formatMoney, parseAmountToMinor } from '@/lib/money';
import { mergePacking, suggestPacking } from '@/lib/packing';
import { isRainy } from '@/lib/weather';

const today = todayISO();
const [lisbon, nyc, paris] = TRIPS;

test('money formatting and parsing', () => {
  assert.equal(formatMoney(123456, 'EUR'), '€1,234.56');
  assert.equal(formatMoney(120000, 'USD', { whole: true }), '$1,200');
  assert.equal(formatMoney(-500, 'USD'), '−$5.00');
  assert.equal(parseAmountToMinor('12.5'), 1250);
  assert.equal(parseAmountToMinor('12,50'), 1250);
  assert.equal(parseAmountToMinor('abc'), null);
  assert.equal(parseAmountToMinor('1.234'), null);
  assert.equal(convertMinor(10000, 'USD', 'USD'), 10000);
  assert.equal(convertMinor(64000, 'USD', 'EUR'), Math.round(64000 * 0.926));
});

test('budget before trip (Lisbon)', () => {
  const b = summarizeBudget(lisbon, EXPENSES, today);
  assert.equal(b.pace.state, 'before');
  if (b.pace.state === 'before') assert.equal(b.pace.daysUntil, 3);
  assert.equal(b.spentMinor, Math.round(64000 * 0.926) + 20000);
  assert.equal(b.crossed80, false);
});

test('budget during trip crosses 80% and is over pace (NYC)', () => {
  const b = summarizeBudget(nyc, EXPENSES, today);
  assert.equal(b.spentMinor, 18000 + 8500 + 3400 + 15000 + 2400 + 3000);
  assert.equal(b.crossed80, true);
  assert.equal(b.pace.state, 'during');
  if (b.pace.state === 'during') {
    assert.equal(b.pace.dayNumber, 2);
    assert.equal(b.pace.tripDays, 4);
    assert.equal(b.pace.projectedMinor, Math.round((b.spentMinor / 2) * 4));
    assert.equal(b.pace.status, 'over');
  }
  assert.equal(b.byCategory[0].category, 'activities');
});

test('budget after trip and zero budget never warns', () => {
  assert.equal(summarizeBudget(paris, EXPENSES, today).pace.state, 'after');
  assert.equal(summarizeBudget({ ...nyc, budgetMinor: 0 }, EXPENSES, today).crossed80, false);
});

test('packing rules', () => {
  const forecast = FORECASTS.lisbon;
  const sugg = suggestPacking({ tripDays: 5, forecast, interests: ['nature'], tripCurrency: 'EUR', homeCurrency: 'USD' });
  const labels = sugg.map((s) => s.label);
  for (const l of ['Phone charger', 'Underwear ×5', 'Shirts ×4', 'Pants ×2', 'Umbrella', 'Warm jacket', 'Walking shoes', 'Some cash in EUR']) {
    assert.ok(labels.includes(l), `missing ${l}`);
  }
  assert.ok(!labels.includes('Sunscreen'));
  assert.ok(!labels.includes('Laundry bag'));
  const long = suggestPacking({ tripDays: 10, forecast: [], interests: [], tripCurrency: 'USD', homeCurrency: 'USD' }).map((s) => s.label);
  assert.ok(long.includes('Underwear ×7') && long.includes('Laundry bag') && !long.includes('Umbrella') && !long.some((l) => l.startsWith('Some cash')));
});

test('packing merge keeps manual and ticked items, drops stale suggestions', () => {
  let id = 0;
  const make = () => `p${id++}`;
  const existing = [
    { id: 'a', tripId: 't', label: 'Umbrella', completed: false, source: 'suggested' as const, reason: 'Rain Tue' },
    { id: 'b', tripId: 't', label: 'Rain jacket', completed: true, source: 'suggested' as const, reason: 'Rain Tue' },
    { id: 'c', tripId: 't', label: 'My camera', completed: false, source: 'manual' as const, reason: 'Added by you' },
    { id: 'd', tripId: 't', label: 'phone charger', completed: false, source: 'manual' as const, reason: 'Added by you' },
  ];
  const merged = mergePacking(existing, [{ label: 'Phone charger', reason: 'Every trip' }, { label: 'Sunscreen', reason: 'Hot Sat' }], 't', make);
  const labels = merged.map((m) => m.label);
  assert.ok(!labels.includes('Umbrella'), 'unticked stale suggestion removed');
  assert.ok(labels.includes('Rain jacket'), 'ticked kept');
  assert.ok(labels.includes('My camera'), 'manual kept');
  assert.equal(labels.filter((l) => l.toLowerCase() === 'phone charger').length, 1, 'no case-insensitive duplicate');
  assert.ok(labels.includes('Sunscreen'));
});

test('itinerary generation: no duplicates, no overlaps, within hours, indoor first on rain', () => {
  let id = 0;
  const atts = ATTRACTIONS.filter((a) => a.destinationId === 'lisbon');
  const forecast = FORECASTS.lisbon;
  const acts = generateItinerary({
    tripId: lisbon.id,
    startDate: lisbon.startDate,
    tripDays: tripLength(lisbon.startDate, lisbon.endDate),
    attractions: atts,
    interests: ['history', 'museums', 'food'],
    favoriteIds: new Set(['gulbenkian']),
    dailyLimit: 3,
    forecast,
    makeId: () => `g${id++}`,
  });
  const ids = acts.map((a) => a.attractionId);
  assert.equal(new Set(ids).size, ids.length, 'no duplicate attractions');
  assert.ok(acts.length >= 10 && acts.length <= 12, `count ${acts.length}`);
  for (let d = 1; d <= 5; d++) {
    const day = acts.filter((a) => a.dayIndex === d);
    assert.ok(day.length <= 3, 'daily limit');
    assert.equal(findOverlap(day), null, `overlap on day ${d}`);
    assert.ok(day.every((a) => a.startTime >= '09:00' && a.startTime <= '19:00'));
    if (day.length) assert.equal(day.sort((a, b) => a.order - b.order)[0].startTime, '09:00');
  }
  const rainyDay = forecast.findIndex(isRainy) + 1;
  const rainy = acts.filter((a) => a.dayIndex === rainyDay);
  const byId = new Map(atts.map((a) => [a.id, a]));
  assert.ok(byId.get(rainy[0].attractionId)!.indoor, 'rainy day seed is indoor');
});

test('regenerate keeps manual activities', () => {
  const manual = { ...ACTIVITIES[0], id: 'm', source: 'manual' as const, dayIndex: 2, attractionId: 'oceanario' };
  let id = 0;
  const acts = generateItinerary({
    tripId: lisbon.id, startDate: lisbon.startDate, tripDays: 5, attractions: ATTRACTIONS.filter((a) => a.destinationId === 'lisbon'),
    interests: ['history'], favoriteIds: new Set(), dailyLimit: 3, forecast: [], keepManual: [manual], makeId: () => `r${id++}`,
  });
  assert.ok(acts.some((a) => a.id === 'm' && a.dayIndex === 2));
  assert.equal(acts.filter((a) => a.attractionId === 'oceanario').length, 1);
});

test('rain-swap picks the highest-scoring indoor place within 3 km (Belém Tower -> Coach Museum)', () => {
  const day3 = ACTIVITIES.filter((a) => a.dayIndex === 3);
  const swaps = rainSwapSuggestions(day3, ACTIVITIES, ATTRACTIONS.filter((a) => a.destinationId === 'lisbon'), ['history', 'museums', 'food'], new Set());
  assert.equal(swaps.length, 1);
  assert.equal(swaps[0].from.id, 'belem-tower');
  assert.equal(swaps[0].to?.id, 'coach-museum');
});

test('dates and holidays', () => {
  assert.equal(daysBetween('2026-12-30', '2027-01-02'), 3);
  assert.equal(tripLength('2027-03-14', '2027-03-18'), 5);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.deepEqual(holidaysBetween('PT', '2027-04-20', '2027-04-30'), [{ date: '2027-04-25', name: 'Freedom Day' }]);
  assert.equal(nextHoliday('US', '2027-07-01')?.name, 'Independence Day');
  assert.equal(nextHoliday('PT', '2026-12-26')?.date, '2027-01-01');
});


/**
 * Server copy of the planning rules in docs/business-rules.md (same as app/src/lib/
 * itinerary.ts, packing.ts and budget.ts). Pure functions, tested in tests/unit.test.js.
 */
const { distanceKm, isRainy } = require('./travelApis.js');

const DAY_START = '09:00';
const LAST_START = '19:00';
const TRAVEL_GAP_MIN = 30;
const MAX_PACKING = 60;

const minutesOf = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const addMinutes = (t, m) => {
  const total = minutesOf(t) + m;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};
const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const weekday = (iso) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${iso}T00:00:00Z`).getUTCDay()];

/** 3 per matching interest, +2 favorite, +1 Wikipedia article. */
function scoreAttraction(a, interests, favoriteIds) {
  const matches = (a.interests || []).filter((i) => interests.includes(i)).length;
  return 3 * matches + (favoriteIds.has(a.id) ? 2 : 0) + (a.hasWiki === false ? 0 : 1);
}

/** Start times from 09:00 with a 30-minute gap; nothing starts after 19:00. */
function assignTimes(items) {
  let clock = DAY_START;
  const out = [];
  for (const item of items) {
    if (minutesOf(clock) > minutesOf(LAST_START)) break;
    out.push({ ...item, startTime: clock, order: out.length + 1 });
    clock = addMinutes(clock, item.durationMin + TRAVEL_GAP_MIN);
  }
  return out;
}

/** Keeps the first stop, then always goes to the nearest remaining one. */
function orderByNearest(items, byId) {
  if (items.length <= 2) return items;
  const remaining = [...items];
  const ordered = [remaining.shift()];
  while (remaining.length) {
    const last = byId.get(ordered[ordered.length - 1].attractionId);
    let best = 0;
    let bestDist = Infinity;
    remaining.forEach((item, i) => {
      const a = byId.get(item.attractionId);
      const d = last && a ? distanceKm(last.lat, last.lon, a.lat, a.lon) : 0;
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    ordered.push(remaining.splice(best, 1)[0]);
  }
  return ordered;
}

function dayDistanceKm(items, byId) {
  let total = 0;
  for (let i = 1; i < items.length; i++) {
    const a = byId.get(items[i - 1].attractionId);
    const b = byId.get(items[i].attractionId);
    if (a && b) total += distanceKm(a.lat, a.lon, b.lat, b.lon);
  }
  return Math.round(total * 10) / 10;
}

/**
 * Itinerary generation: best-scoring unused place seeds each day, nearby places
 * (2 km, then 4 km) fill it up to the daily limit, rainy days put indoor places first,
 * manual activities stay, no place is used twice.
 */
function generateItinerary({ startDate, tripDays, attractions, interests, favoriteIds, dailyLimit, forecast, keepManual = [], makeId }) {
  const used = new Set(keepManual.map((a) => a.attractionId));
  const ranked = [...attractions].sort((a, b) => scoreAttraction(b, interests, favoriteIds) - scoreAttraction(a, interests, favoriteIds));
  const byId = new Map(attractions.map((a) => [a.id, a]));
  const result = [];
  for (let day = 1; day <= tripDays; day++) {
    const date = addDays(startDate, day - 1);
    const fc = forecast.find((f) => f.date === date);
    const rainy = fc ? isRainy(fc) : false;
    const manual = keepManual.filter((a) => a.dayIndex === day);
    const slots = Math.max(0, dailyLimit - manual.length);
    const unused = ranked.filter((a) => !used.has(a.id));
    const pool = rainy ? [...unused.filter((a) => a.indoor), ...unused.filter((a) => !a.indoor)] : unused;
    const seed = pool[0];
    const picked = [];
    if (seed && slots > 0) {
      picked.push(seed);
      used.add(seed.id);
      for (const radius of [2, 4]) {
        const near = pool
          .filter((a) => !used.has(a.id) && distanceKm(seed.lat, seed.lon, a.lat, a.lon) <= radius)
          .sort((a, b) => distanceKm(seed.lat, seed.lon, a.lat, a.lon) - distanceKm(seed.lat, seed.lon, b.lat, b.lon));
        for (const a of near) {
          if (picked.length >= slots) break;
          picked.push(a);
          used.add(a.id);
        }
        if (picked.length >= slots) break;
      }
    }
    const dayItems = [
      ...manual.map((m) => ({ ...m })),
      ...picked.map((a) => ({ id: makeId(), dayIndex: day, attractionId: a.id, startTime: DAY_START, durationMin: a.durationMin, order: 0, source: 'generated' })),
    ];
    result.push(...assignTimes(orderByNearest(dayItems, byId)));
  }
  return result;
}

/** Packing suggestions by trip length, weather, interests and currency. */
function suggestPacking({ tripDays, forecast, interests, tripCurrency, homeCurrency }) {
  const out = [];
  const add = (label, reason) => out.push({ label, reason });
  for (const label of ['Phone charger', 'Toiletries', 'ID or passport', 'Travel documents']) add(label, 'Every trip');
  const n = Math.min(tripDays, 7);
  const lengthReason = `${tripDays}-day trip`;
  add(`Underwear ×${n}`, lengthReason);
  add(`Socks ×${n}`, lengthReason);
  add(`Shirts ×${Math.ceil(n * 0.8)}`, lengthReason);
  add(`Pants ×${Math.ceil(n / 3)}`, lengthReason);
  add('Sleepwear', lengthReason);
  if (tripDays > 7) {
    add('Laundry bag', 'Long trip: plan a laundry day');
    add('Travel detergent', 'Long trip: plan a laundry day');
  }
  const rainyDay = forecast.find(isRainy);
  if (rainyDay) for (const label of ['Umbrella', 'Rain jacket', 'Waterproof shoes']) add(label, `Rain ${weekday(rainyDay.date)}`);
  const hotDay = forecast.find((d) => d.high >= 25);
  if (hotDay) for (const label of ['Sunscreen', 'Sunglasses', 'Hat', 'Water bottle']) add(label, `Hot ${weekday(hotDay.date)}`);
  if (forecast.some((d) => d.low <= 10)) for (const label of ['Warm jacket', 'Sweater']) add(label, 'Cool evenings');
  const freezing = forecast.find((d) => d.low <= 0);
  if (freezing) for (const label of ['Gloves', 'Beanie', 'Scarf']) add(label, `Freezing ${weekday(freezing.date)}`);
  if (interests.includes('nature')) {
    add('Walking shoes', 'Nature activities');
    add('Small backpack', 'Nature activities');
  }
  if (interests.includes('nightlife')) add('Evening outfit', 'Nights out');
  if (tripCurrency !== homeCurrency) {
    add(`Some cash in ${tripCurrency}`, `Paying in ${tripCurrency}`);
    add('Card with no foreign fees', `Paying in ${tripCurrency}`);
  }
  return out.slice(0, MAX_PACKING);
}

/** Budget totals and pace (on / tight within 110% / over). */
function summarizeBudget({ budgetMinor, startDate, endDate }, expenses, today) {
  const spentMinor = expenses.reduce((sum, e) => sum + (e.convertedMinor || 0), 0);
  const percentUsed = budgetMinor > 0 ? Math.round((spentMinor / budgetMinor) * 100) : 0;
  const crossed80 = budgetMinor > 0 && spentMinor >= 0.8 * budgetMinor;
  const totals = {};
  expenses.forEach((e) => (totals[e.category] = (totals[e.category] || 0) + (e.convertedMinor || 0)));
  const byCategory = Object.entries(totals)
    .map(([category, minor]) => ({ category, minor }))
    .sort((a, b) => b.minor - a.minor);
  const tripDays = daysBetween(startDate, endDate) + 1;
  let pace;
  if (today < startDate) pace = { state: 'before', daysUntil: daysBetween(today, startDate) };
  else if (today > endDate) pace = { state: 'after', finalMinor: spentMinor };
  else {
    const dayNumber = Math.max(1, daysBetween(startDate, today) + 1);
    const projectedMinor = Math.round((spentMinor / dayNumber) * tripDays);
    const status = projectedMinor <= budgetMinor ? 'on' : projectedMinor <= budgetMinor * 1.1 ? 'tight' : 'over';
    pace = { state: 'during', dayNumber, tripDays, projectedMinor, status };
  }
  return { spentMinor, remainingMinor: budgetMinor - spentMinor, percentUsed, crossed80, byCategory, pace };
}

module.exports = {
  DAY_START,
  minutesOf,
  addDays,
  daysBetween,
  scoreAttraction,
  assignTimes,
  orderByNearest,
  dayDistanceKm,
  generateItinerary,
  suggestPacking,
  summarizeBudget,
};

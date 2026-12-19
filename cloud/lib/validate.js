/**
 * Input checks shared by the Cloud Functions. Pure functions (no Parse), so they run in
 * node:test without a server. Each returns a cleaned value or throws a ValidationError
 * whose message is safe to show in the app.
 */

const CURRENCIES = ['USD', 'EUR'];
const INTERESTS = ['history', 'art', 'museums', 'food', 'nature', 'architecture', 'shopping', 'nightlife'];
const EXPENSE_CATEGORIES = ['food', 'transport', 'activities', 'lodging', 'other'];
const MAX_TRIP_DAYS = 14;
const MAX_MINOR = 100000000; // 1,000,000.00 in the trip currency

class ValidationError extends Error {}

function fail(message) {
  throw new ValidationError(message);
}

function key(value, what) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(value)) fail(`Missing or invalid ${what}.`);
  return value;
}

function text(value, what, { min = 1, max = 80 } = {}) {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length < min) fail(`Enter ${what}.`);
  if (v.length > max) fail(`${what[0].toUpperCase()}${what.slice(1)} must be ${max} characters or fewer.`);
  return v;
}

function optionalText(value, max = 200) {
  if (value == null || value === '') return '';
  if (typeof value !== 'string') fail('Invalid text.');
  return value.trim().slice(0, max);
}

/** YYYY-MM-DD -> Date at UTC midnight. */
function isoDate(value, what) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(`Invalid ${what}.`);
  const d = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) fail(`Invalid ${what}.`);
  return d;
}

function toISODate(date) {
  return date instanceof Date ? date.toISOString().slice(0, 10) : '';
}

function currency(value) {
  if (!CURRENCIES.includes(value)) fail('Currency must be USD or EUR.');
  return value;
}

function minor(value, what, { allowZero = false } = {}) {
  if (!Number.isInteger(value) || value < 0 || value > MAX_MINOR || (!allowZero && value === 0)) {
    fail(`Enter a valid ${what}.`);
  }
  return value;
}

function interests(value) {
  if (!Array.isArray(value)) fail('Invalid interests.');
  const clean = [...new Set(value)].filter((i) => INTERESTS.includes(i));
  if (clean.length !== value.length) fail('Unknown interest.');
  return clean;
}

function email(value) {
  const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || v.length > 254) fail('Enter a valid email address.');
  return v;
}

function tripInput(p) {
  const startDate = isoDate(p.startDate, 'start date');
  const endDate = isoDate(p.endDate, 'end date');
  if (endDate < startDate) fail('The end date must be on or after the start date.');
  const days = Math.round((endDate - startDate) / 86400000) + 1;
  if (days > MAX_TRIP_DAYS) fail(`Trips can be up to ${MAX_TRIP_DAYS} days.`);
  return {
    title: text(p.title, 'a trip name'),
    destinationKey: key(p.destinationId, 'destination'),
    originCode: optionalText(p.originCode, 4).toUpperCase(),
    originName: optionalText(p.originName, 80),
    startDate,
    endDate,
    budgetMinor: minor(p.budgetMinor, 'budget', { allowZero: true }),
    currency: currency(p.currency),
    interests: interests(p.interests ?? []),
  };
}

function expenseInput(p) {
  if (!EXPENSE_CATEGORIES.includes(p.category)) fail('Pick a category.');
  // The app's rate is only a preview: saveExpense fetches the real one (convertCurrency).
  const rate = p.rate == null ? 1 : Number(p.rate);
  if (!Number.isFinite(rate) || rate <= 0 || rate > 1000) fail('Invalid exchange rate.');
  return {
    amountMinor: minor(p.amountMinor, 'amount'),
    currency: currency(p.currency),
    category: p.category,
    note: optionalText(p.note, 120),
    spentAt: isoDate(p.spentAt, 'date'),
    rate,
    rateDate: toISODate(isoDate(p.rateDate ?? p.spentAt, 'rate date')),
  };
}

/** Amount in the trip currency, rounded to whole cents. */
function convertedMinor(amountMinor, paidCurrency, tripCurrency, rate) {
  return paidCurrency === tripCurrency ? amountMinor : Math.round(amountMinor * rate);
}

function activityInput(a) {
  const dayIndex = a.dayIndex;
  if (!Number.isInteger(dayIndex) || dayIndex < 1 || dayIndex > MAX_TRIP_DAYS) fail('Invalid day.');
  if (typeof a.startTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(a.startTime)) fail('Invalid start time.');
  if (!Number.isInteger(a.durationMin) || a.durationMin < 5 || a.durationMin > 720) fail('Invalid duration.');
  if (!['generated', 'manual', 'swapped'].includes(a.source)) fail('Invalid activity source.');
  return {
    clientId: key(a.id, 'activity id'),
    dayIndex,
    attractionKey: key(a.attractionId, 'attraction'),
    startTime: a.startTime,
    durationMin: a.durationMin,
    order: Number.isInteger(a.order) ? a.order : 0,
    source: a.source,
  };
}

function preferencesInput(p) {
  const alerts = {};
  for (const k of ['tripReminder', 'weather', 'budget', 'invitation', 'itinerary']) {
    alerts[k] = p.alerts ? p.alerts[k] !== false : true;
  }
  const limit = p.dailyActivityLimit;
  if (!Number.isInteger(limit) || limit < 1 || limit > 8) fail('Daily activity limit must be 1 to 8.');
  return {
    homeCurrency: currency(p.homeCurrency),
    interests: interests(p.interests ?? []),
    dailyActivityLimit: limit,
    alerts,
  };
}

module.exports = {
  CURRENCIES,
  INTERESTS,
  EXPENSE_CATEGORIES,
  MAX_TRIP_DAYS,
  ValidationError,
  fail,
  key,
  text,
  email,
  currency,
  interests,
  isoDate,
  toISODate,
  tripInput,
  expenseInput,
  convertedMinor,
  activityInput,
  preferencesInput,
};

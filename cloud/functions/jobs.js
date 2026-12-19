/**
 * The 2 scheduled jobs. Each one is safe to run again the same day: alerts carry a
 * dedupeKey, so a second run sends nothing new (acceptance test 8).
 *
 * - dailyTripReminders: "Your trip starts in 3 days" + Expo receipt check. Schedule on Back4App.
 * - dailyWeatherCheck: "Rain tomorrow" for trips running tomorrow. Back4App's free plan
 *   schedules 1 job, so this one runs from GitHub Actions (.github/workflows/weather-job.yml),
 *   which calls the same job with the master key kept in a GitHub secret.
 */
const { MK, appKey } = require('../lib/access.js');
const { toISODate } = require('../lib/validate.js');
const planner = require('../lib/planner.js');
const { isRainy } = require('../lib/travelApis.js');
const { notifyUser, checkReceipts } = require('../lib/push.js');
const places = require('./places.js');
const data = require('./data.js');

const dayStart = (iso) => new Date(`${iso}T00:00:00.000Z`);

async function runTripReminders(now = new Date()) {
  const target = planner.addDays(now.toISOString().slice(0, 10), 3);
  const trips = await new Parse.Query('Trip').equalTo('startDate', dayStart(target)).include('destination').limit(1000).find(MK);
  const counts = { trips: trips.length, sent: 0, skipped: 0, duplicate: 0, failed: 0, opted_out: 0 };
  for (const trip of trips) {
    const key = appKey(trip);
    const dest = trip.get('destination');
    for (const user of await data.tripPeople(trip)) {
      const r = await notifyUser(user, {
        type: 'trip_reminder',
        title: 'Trip in 3 days',
        message: `“${trip.get('title')}”${dest ? ` to ${dest.get('name')}` : ''} starts ${target}. Check your packing list.`,
        url: `/trips/${key}`,
        trip,
        dedupeKey: `trip3:${key}`,
      });
      counts[r.status] = (counts[r.status] || 0) + 1;
    }
  }
  const receipts = await checkReceipts();
  return { job: 'dailyTripReminders', date: target, ...counts, receipts };
}

async function runWeatherCheck(now = new Date()) {
  const tomorrow = planner.addDays(now.toISOString().slice(0, 10), 1);
  const t = dayStart(tomorrow);
  const trips = await new Parse.Query('Trip').lessThanOrEqualTo('startDate', t).greaterThanOrEqualTo('endDate', t).include('destination').limit(1000).find(MK);
  const counts = { trips: trips.length, rainy: 0, sent: 0, skipped: 0, duplicate: 0, failed: 0, opted_out: 0, errors: 0 };
  const forecasts = new Map(); // one forecast per destination
  for (const trip of trips) {
    const dest = trip.get('destination');
    if (!dest) continue;
    let days = forecasts.get(dest.id);
    if (!days) {
      days = await places.forecastFor(dest, false).then((f) => f.days).catch(() => null);
      forecasts.set(dest.id, days);
    }
    if (!days) {
      counts.errors++;
      continue;
    }
    const day = days.find((d) => d.date === tomorrow);
    if (!day || !isRainy(day)) continue;
    counts.rainy++;
    const key = appKey(trip);
    const dayIndex = planner.daysBetween(toISODate(trip.get('startDate')), tomorrow) + 1;
    for (const user of await data.tripPeople(trip)) {
      const r = await notifyUser(user, {
        type: 'weather',
        title: 'Rain tomorrow',
        message: `${day.precipProb}% chance of rain in ${dest.get('name')} tomorrow. Swap outdoor plans for indoor ones?`,
        url: `/trips/${key}/itinerary/edit?day=${dayIndex}`,
        trip,
        dedupeKey: `rain:${key}:${tomorrow}`,
      });
      counts[r.status] = (counts[r.status] || 0) + 1;
    }
  }
  return { job: 'dailyWeatherCheck', date: tomorrow, ...counts };
}

Parse.Cloud.job('dailyTripReminders', async (request) => {
  const result = await runTripReminders();
  if (request.message) request.message(JSON.stringify(result));
  return result;
});

Parse.Cloud.job('dailyWeatherCheck', async (request) => {
  const result = await runWeatherCheck();
  if (request.message) request.message(JSON.stringify(result));
  return result;
});

module.exports = { runTripReminders, runWeatherCheck };

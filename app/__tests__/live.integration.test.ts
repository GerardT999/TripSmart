/**
 * @jest-environment node
 *
 * Live-mode check: the app's real reducer + sync code against a local Parse Server running
 * our Cloud Code (cloud/tests/run-integration.js starts one). Skipped unless
 * PARSE_TEST_SERVER is set, so `npm test` never needs a server.
 *
 *   PARSE_TEST_SERVER=http://localhost:1337/parse npx jest live
 */
import { describe, expect, jest, test } from '@jest/globals';

const SERVER = process.env.PARSE_TEST_SERVER;

/** The bits of Node's http response used below (the app has no Node types). */
type NodeResponse = {
  statusCode?: number;
  headers: Record<string, string | string[] | undefined>;
  on(event: string, cb: (chunk: { toString(): string }) => void): void;
};

jest.mock('@/lib/parse', () => {
  // jest-expo swaps in React Native's mocked fetch; give Parse a real one for localhost.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const http = require('node:http');
  (globalThis as { fetch: unknown }).fetch = (url: string, opts: { method?: string; headers?: Record<string, string>; body?: string }) =>
    new Promise((resolve, reject) => {
      const req = http.request(url, { method: opts.method ?? 'GET', headers: opts.headers }, (res: NodeResponse) => {
        let body = '';
        res.on('data', (c: { toString(): string }) => (body += c.toString()));
        res.on('end', () =>
          resolve({
            ok: (res.statusCode ?? 0) < 400,
            status: res.statusCode,
            headers: {
              get: (k: string) => res.headers[k.toLowerCase()] ?? null,
              has: (k: string) => k.toLowerCase() in res.headers,
            },
            text: async () => body,
            json: async () => JSON.parse(body),
          }),
        );
      });
      req.on('error', reject);
      if (opts.body) req.write(opts.body);
      req.end();
    });
  const Parse = require('parse/node');
  /* eslint-enable @typescript-eslint/no-require-imports */
  Parse.initialize('test-app', 'test-js');
  Parse.serverURL = process.env.PARSE_TEST_SERVER;
  Parse.User.enableUnsafeCurrentUser(); // React Native keeps the session like this by default
  return {
    isBackendConfigured: true,
    getParse: () => Parse,
    friendlyError: (e: { message?: string }) => e?.message ?? 'error',
  };
});

/* eslint-disable import/first */
import * as Remote from '@/data/remote';
import { addDays, todayISO } from '@/lib/dates';
import { generateItinerary } from '@/lib/itinerary';
import { type Action, reducer, type State } from '@/state/AppStore';
import { emptyCatalog } from '@/state/catalog';
import { syncAction } from '@/state/sync';
/* eslint-enable import/first */

const run = SERVER ? describe : describe.skip;

run('live mode against a local Parse Server', () => {
  let state: State;
  const step = async (action: Action) => {
    const prev = state;
    state = reducer(prev, action);
    const r = await syncAction(action, prev, state);
    if (r?.reload) state = reducer(state, { type: 'hydrate', data: await Remote.loadAll() });
  };
  const fresh = async () => reducer(state, { type: 'hydrate', data: await Remote.loadAll() });

  test('sign up, create a trip, add data, and get it all back after a "restart"', async () => {
    const email = `gerard${Date.now()}@example.com`;
    const prefs = { homeCurrency: 'EUR' as const, interests: ['art' as const], dailyActivityLimit: 4, alerts: { tripReminder: true, weather: true, budget: true, invitation: true, itinerary: true } };
    await Remote.signUp({ name: 'Gerard', email, password: 'password123', preferences: prefs });
    const data = await Remote.loadAll();
    expect(data.user.name).toBe('Gerard');
    expect(data.preferences.homeCurrency).toBe('EUR');

    state = {
      mode: 'live', ready: true, syncError: null, onboardingSeen: true, user: data.user, preferences: data.preferences,
      trips: [], activities: [], expenses: [], packing: [], members: [], notifications: [], favorites: [],
      simulateApiFailure: false, displayCurrency: null, catalog: emptyCatalog(),
    };
    state = reducer(state, { type: 'hydrate', data });

    const tripId = `t${Date.now()}`;
    const today = todayISO();
    await step({ type: 'createTrip', trip: { id: tripId, title: 'Lisbon', ownerId: data.user.id, destinationId: 'lisbon', originCode: 'NYC', originName: 'New York', startDate: addDays(today, 3), endDate: addDays(today, 7), budgetMinor: 100000, currency: 'EUR', interests: ['art'] } });
    const suggested = state.packing.filter((p) => p.tripId === tripId).length;
    expect(suggested).toBeGreaterThan(0);
    await step({ type: 'addPacking', tripId, label: 'Phrasebook' });
    const first = state.packing.find((p) => p.tripId === tripId && p.source === 'suggested')!;
    await step({ type: 'togglePacking', id: first.id });
    await step({ type: 'addExpense', expense: { id: `e${Date.now()}`, tripId, creatorName: 'Gerard', amountMinor: 2000, currency: 'USD', category: 'food', note: 'Lunch', spentAt: addDays(today, 3), rate: 0.926, rateDate: addDays(today, 3), convertedMinor: 1852 } });
    await step({ type: 'setActivities', tripId, activities: [{ id: `a${Date.now()}`, tripId, dayIndex: 1, attractionId: 'belem-tower', startTime: '09:00', durationMin: 90, order: 1, source: 'manual' }] });
    await step({ type: 'toggleFavorite', id: 'lisbon' });
    await step({ type: 'setPreferences', preferences: { dailyActivityLimit: 5 } });
    await step({ type: 'updateTrip', trip: { ...state.trips.find((t) => t.id === tripId)!, title: 'Lisbon in spring' } });

    // "Restart": throw the local state away and load from the server.
    const after = await fresh();
    const trip = after.trips.find((t) => t.id === tripId)!;
    expect(trip.title).toBe('Lisbon in spring');
    expect(trip.ownerId).toBe(data.user.id);
    expect(after.members.find((m) => m.tripId === tripId)?.role).toBe('owner');
    expect(after.packing.filter((p) => p.tripId === tripId)).toHaveLength(suggested + 1);
    expect(after.packing.find((p) => p.id === first.id)?.completed).toBe(true);
    expect(after.expenses.find((e) => e.tripId === tripId)?.convertedMinor).toBe(1867); // server rate 0.93362
    expect(after.activities.find((a) => a.tripId === tripId)?.attractionId).toBe('belem-tower');
    expect(after.favorites).toContain('lisbon');
    expect(after.preferences.dailyActivityLimit).toBe(5);

    // Regenerating keeps the manual and ticked items.
    await step({ type: 'regeneratePacking', tripId });
    const regen = await fresh();
    expect(regen.packing.some((p) => p.label === 'Phrasebook')).toBe(true);
    expect(regen.packing.find((p) => p.id === first.id)?.completed).toBe(true);

    await step({ type: 'deleteTrip', tripId });
    expect((await fresh()).trips.find((t) => t.id === tripId)).toBeUndefined();
    await Remote.logOut();
  }, 60000);

  test('travel data: search a city, plan a trip there with real places, weather and rates', async () => {
    const o = { simulateFailure: false };
    await Remote.signUp({ name: 'Pat', email: `pat${Date.now()}@example.com`, password: 'password123', preferences: { homeCurrency: 'USD', interests: ['museums'], dailyActivityLimit: 3, alerts: { tripReminder: true, weather: true, budget: true, invitation: true, itinerary: true } } });
    const data = await Remote.loadAll();
    state = reducer(
      { mode: 'live', ready: true, syncError: null, onboardingSeen: true, user: data.user, preferences: data.preferences, trips: [], activities: [], expenses: [], packing: [], members: [], notifications: [], favorites: [], simulateApiFailure: false, displayCurrency: null, catalog: emptyCatalog() },
      { type: 'hydrate', data },
    );
    const found = await Remote.searchDestinations('Porto', o);
    expect(found.data[0]).toMatchObject({ id: 'om-2735943', name: 'Porto', countryCode: 'PT', code: 'POR' });
    state = reducer(state, { type: 'mergeCatalog', patch: found.patch! });

    const details = await Remote.destinationDetails('om-2735943', o);
    expect(details.data.destination.summary).toMatch(/second largest city/);
    expect(details.data.forecast?.days).toHaveLength(16);
    state = reducer(state, { type: 'mergeCatalog', patch: details.patch! });
    expect(state.catalog.holidays.PT.length).toBeGreaterThan(0);

    const tripId = `p${Date.now()}`;
    const today = todayISO();
    await step({ type: 'createTrip', trip: { id: tripId, title: 'Porto', ownerId: data.user.id, destinationId: 'om-2735943', originCode: 'NYC', originName: 'New York', startDate: addDays(today, 3), endDate: addDays(today, 5), budgetMinor: 60000, currency: 'USD', interests: ['museums'] } });
    // createTrip packed for the rainy day it knew about (umbrella-type item from the forecast)
    expect(state.packing.some((p) => p.tripId === tripId)).toBe(true);

    const places = await Remote.recommendAttractions('om-2735943', o);
    expect(places.data[0].category).toBe('Museum'); // museums fan
    state = reducer(state, { type: 'mergeCatalog', patch: places.patch! });
    const weather = await Remote.checkWeather(tripId, o);
    expect(weather.data.adverseDates).toEqual([addDays(today, 4), addDays(today, 5)]);

    // Same steps as the Generate screen in live mode
    const trip = state.trips.find((t) => t.id === tripId)!;
    const acts = generateItinerary({ tripId, startDate: trip.startDate, tripDays: 3, attractions: places.data, interests: ['museums'], favoriteIds: new Set(), dailyLimit: 3, forecast: weather.data.days, keepManual: [], makeId: () => `g${Math.random().toString(36).slice(2, 9)}` });
    expect(acts.length).toBeGreaterThan(0);
    await step({ type: 'setActivities', tripId, activities: acts });
    const after = reducer(state, { type: 'hydrate', data: await Remote.loadAll() });
    expect(after.activities.filter((a) => a.tripId === tripId).map((a) => a.attractionId).sort()).toEqual(acts.map((a) => a.attractionId).sort());
    expect(after.catalog.attractions['osm-w202']?.indoor).toBe(true); // places come back with the trip

    const r = await Remote.rates(o);
    expect(r.data.rates.USD.EUR).toBe(0.93362);
    await step({ type: 'addExpense', expense: { id: `x${Date.now()}`, tripId, creatorName: 'Pat', amountMinor: 1000, currency: 'EUR', category: 'food', note: '', spentAt: addDays(today, 3), rate: 1, rateDate: addDays(today, 3), convertedMinor: 1000 } });
    expect(state.expenses.find((e) => e.tripId === tripId)?.convertedMinor).toBe(1071); // reloaded with the server's rate

    await expect(Remote.destinationDetails('om-2735943', { simulateFailure: true })).rejects.toThrow(/unavailable right now/);
    await step({ type: 'deleteTrip', tripId });
    await Remote.logOut();
  }, 60000);

  test('wrong password gives a clear error', async () => {
    await expect(Remote.logIn('nobody@example.com', 'wrong')).rejects.toMatchObject({ code: 101 });
  });
});

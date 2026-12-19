import { describe, expect, it, jest } from '@jest/globals';
import { renderRouter, screen } from 'expo-router/testing-library';

// expo-notifications has no native module under Jest; the app itself uses the real one.
// expo-notifications is mocked for every suite in jest.setup.js.

/**
 * Smoke test: every screen in docs/screen-map.md opens without crashing and shows its
 * main content (after the simulated loading state where there is one).
 */
const ROUTES: [number, string, RegExp][] = [
  [2, '/onboarding', /Discover places/],
  [3, '/login', /Sign in to plan your next trip/],
  [4, '/register', /Create account/],
  [5, '/forgot-password', /Send reset link/],
  [6, '/home', /RECOMMENDED FOR YOU/],
  [7, '/explore', /POPULAR DESTINATIONS/],
  [8, '/explore/search', /Type at least 2 letters/],
  [9, '/explore/lisbon', /Plan a trip here/],
  [10, '/explore/lisbon/attractions', /Belém Tower/],
  [11, '/attraction/belem-tower', /From the center/],
  [12, '/profile/favorites', /Gulbenkian Museum/],
  [13, '/trips', /My trips/],
  [14, '/trips/new', /Create trip/],
  [15, '/trips/lisbon-trip', /TRIP TOOLS/],
  [16, '/trips/lisbon-trip/edit', /Save changes/],
  [17, '/trips/lisbon-trip/itinerary', /São Jorge Castle/],
  [18, '/trips/lisbon-trip/itinerary/generate', /Regenerate itinerary/],
  [19, '/trips/lisbon-trip/itinerary/edit?day=3', /Swap activities/],
  [20, '/trips/lisbon-trip/map', /OpenStreetMap/],
  [21, '/trips/lisbon-trip/weather', /Weather data by Open-Meteo/],
  [22, '/currency', /1 USD = /],
  [23, '/trips/nyc-trip/budget', /Pace meter/],
  [24, '/trips/lisbon-trip/budget/add', /Save expense/],
  [25, '/trips/lisbon-trip/budget/history', /Flights NYC–LIS/],
  [26, '/trips/lisbon-trip/packing', /packed/],
  [27, '/trips/lisbon-trip/companions', /Send invitation/],
  [28, '/alerts', /Budget at 80%/],
  [29, '/profile', /Save changes/],
  [30, '/profile/settings', /Simulate API failure/],
];

describe('every screen renders', () => {
  it.each(ROUTES)('screen %i (%s)', async (_n, url, expected) => {
    await renderRouter('./src/app', { initialUrl: url });
    expect((await screen.findAllByText(expected, {}, { timeout: 3000 })).length).toBeGreaterThan(0);
  });

  it('screen 1 (splash) shows the logo', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(screen.getByText('TripSmart')).toBeTruthy();
  });
});

describe('key behaviors', () => {
  it('rain-swap offers the nearest high-scoring indoor place on the rainy day', async () => {
    await renderRouter('./src/app', { initialUrl: '/trips/lisbon-trip/itinerary/edit?day=3' });
    expect(await screen.findByText(/Belém Tower → Coach Museum/)).toBeTruthy();
  });

  it('budget shows the over-pace state for the trip in progress', async () => {
    await renderRouter('./src/app', { initialUrl: '/trips/nyc-trip/budget' });
    expect(await screen.findByText('Over pace')).toBeTruthy();
    expect(screen.getByText(/You’ve used \d+% of the budget/)).toBeTruthy();
  });
});

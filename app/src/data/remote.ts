import type {
  Activity,
  AppNotification,
  Attraction,
  Destination,
  Expense,
  ForecastDay,
  Holiday,
  Member,
  PackingItem,
  Preferences,
  Trip,
  User,
} from '@/data/types';
import type { Rates } from '@/lib/money';
import { getParse } from '@/lib/parse';
import type { CatalogPatch } from '@/state/catalog';

/**
 * Everything the app sends to Back4App goes through here: Parse auth calls and the
 * Cloud Functions in cloud/functions/data.js. Screens never talk to Parse directly.
 */

export type RemoteData = {
  user: User;
  preferences: Preferences;
  favorites: string[];
  trips: Trip[];
  members: Member[];
  activities: Activity[];
  expenses: Expense[];
  packing: PackingItem[];
  notifications: AppNotification[];
  places?: { destinations: Destination[]; attractions: Attraction[] };
};

export function call<T = unknown>(name: string, params: Record<string, unknown> = {}): Promise<T> {
  return getParse().Cloud.run(name, params) as Promise<T>;
}

export async function hasSession(): Promise<boolean> {
  const user = await getParse().User.currentAsync();
  return !!user;
}

export function loadAll(): Promise<RemoteData> {
  return call<RemoteData>('getMyData');
}

export async function logIn(email: string, password: string): Promise<void> {
  await getParse().User.logIn(email.trim().toLowerCase(), password);
}

export async function signUp(input: {
  name: string;
  email: string;
  password: string;
  preferences: Preferences;
}): Promise<void> {
  const Parse = getParse();
  const email = input.email.trim().toLowerCase();
  const user = new Parse.User();
  user.set('username', email);
  user.set('email', email);
  user.set('password', input.password);
  user.set('displayName', input.name.trim());
  await user.signUp();
  await call('savePreferences', { preferences: input.preferences });
}

export async function requestPasswordReset(email: string): Promise<void> {
  await getParse().User.requestPasswordReset(email.trim().toLowerCase());
}

export async function logOut(): Promise<void> {
  try {
    await getParse().User.logOut();
  } catch {
    // Session already gone on the server: the local session is cleared either way.
  }
}

// ---------- Live travel data (cloud/functions/places.js) ----------
// Each returns the data for the screen, when it was fetched, and what to add to the catalog.

export type Loaded<T> = { data: T; fetchedAt: string; patch?: CatalogPatch };
type Opts = { simulateFailure: boolean };

export async function featuredDestinations(o: Opts): Promise<Loaded<Destination[]>> {
  const r = await call<{ destinations: Destination[]; fetchedAt: string }>('getFeaturedDestinations', o);
  return { data: r.destinations, fetchedAt: r.fetchedAt, patch: { destinations: r.destinations } };
}

export async function searchDestinations(query: string, o: Opts): Promise<Loaded<Destination[]>> {
  const r = await call<{ destinations: Destination[]; fetchedAt: string }>('searchDestinations', { query, ...o });
  return { data: r.destinations, fetchedAt: r.fetchedAt, patch: { destinations: r.destinations } };
}

export type DestinationDetails = {
  destination: Destination;
  forecast: { days: ForecastDay[]; fetchedAt: string } | null;
  holidays: Holiday[] | null;
};

export async function destinationDetails(id: string, o: Opts): Promise<Loaded<DestinationDetails>> {
  const r = await call<DestinationDetails>('getDestination', { id, ...o });
  const patch: CatalogPatch = { destinations: [r.destination] };
  if (r.forecast) patch.forecasts = { [id]: r.forecast };
  if (r.holidays) patch.holidays = { [r.destination.countryCode]: r.holidays };
  return { data: r, fetchedAt: r.destination.fetchedAt, patch };
}

export type Ranked = Attraction & { match: number };

export async function recommendAttractions(destinationId: string, o: Opts): Promise<Loaded<Ranked[]>> {
  const r = await call<{ attractions: Ranked[]; fetchedAt: string }>('recommendAttractions', { destinationId, ...o });
  return { data: r.attractions, fetchedAt: r.fetchedAt, patch: { attractions: r.attractions } };
}

export async function attractionDetails(
  id: string,
  o: Opts,
): Promise<Loaded<{ attraction: Attraction; destination: Destination | null }>> {
  const r = await call<{ attraction: Attraction; destination: Destination | null; fetchedAt: string }>('getAttraction', { id, ...o });
  return {
    data: r,
    fetchedAt: r.fetchedAt,
    patch: { attractions: [r.attraction], destinations: r.destination ? [r.destination] : [] },
  };
}

export type TripWeather = {
  destinationId: string;
  days: ForecastDay[];
  allDays: ForecastDay[];
  adverseDates: string[];
  beyondForecast: boolean;
  fetchedAt: string;
};

export async function checkWeather(tripId: string, o: Opts): Promise<Loaded<TripWeather>> {
  const r = await call<TripWeather>('checkWeather', { tripId, ...o });
  return { data: r, fetchedAt: r.fetchedAt, patch: { forecasts: { [r.destinationId]: { days: r.allDays, fetchedAt: r.fetchedAt } } } };
}

export async function rates(o: Opts): Promise<Loaded<{ rates: Rates; date: string }>> {
  const r = await call<{ rates: Rates; date: string; fetchedAt: string }>('getRates', o);
  return { data: r, fetchedAt: r.fetchedAt, patch: { rates: { rates: r.rates, date: r.date, fetchedAt: r.fetchedAt } } };
}

/** Spec: convertCurrency. The real rate for the day an expense was paid. */
export function convertCurrency(
  input: { amountMinor: number; from: string; to: string; date: string },
  o: Opts,
): Promise<{ convertedMinor: number; rate: number; rateDate: string }> {
  return call('convertCurrency', { ...input, ...o });
}

// ---------- Phase 4: server planning and push ----------

/** Spec: generateItinerary on the server (places, weather, daily limit, manual activities kept). */
export function generateItinerary(
  input: { tripId: string; interests: string[]; dailyLimit: number },
  o: Opts,
): Promise<{ activities: number; days: number; rainyDays: number; keptManual: number }> {
  return call('generateItinerary', { ...input, ...o });
}

/** Spec: generatePackingList on the server (never removes manual or ticked items). */
export function generatePackingList(tripId: string, o: Opts): Promise<{ added: number; removed: number }> {
  return call('generatePackingList', { tripId, ...o });
}

export function registerDevice(expoToken: string, platform: string): Promise<unknown> {
  return call('registerDevice', { expoToken, platform });
}

export function unregisterDevice(expoToken: string): Promise<unknown> {
  return call('unregisterDevice', { expoToken });
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { getRegisteredPushToken } from '@/components/PushRegistrar';
import * as Mock from '@/data/mock';
import * as Remote from '@/data/remote';
import type {
  Activity,
  AppNotification,
  Attraction,
  Currency,
  Expense,
  ExpenseCategory,
  ForecastDay,
  Interest,
  Member,
  PackingItem,
  Preferences,
  Trip,
  User,
} from '@/data/types';
import { todayISO, tripLength } from '@/lib/dates';
import { holidaysBetween } from '@/lib/holidays';
import { generateItinerary } from '@/lib/itinerary';
import { convertMinor } from '@/lib/money';
import { mergePacking, suggestPacking } from '@/lib/packing';
import { friendlyError, isBackendConfigured } from '@/lib/parse';
import {
  attractionsIn,
  type Catalog,
  type CatalogPatch,
  emptyCatalog,
  mergeCatalog,
  ratesOf,
  sampleCatalog,
} from '@/state/catalog';
import { syncAction } from '@/state/sync';

/**
 * App state. Two modes:
 * - live: signed in to Back4App. Data loads from getMyData; each change updates the
 *   screen at once and is then saved by a Cloud Function (state/sync.ts), in order.
 *   If a save fails, the app shows the error and reloads what the server has.
 * - sample: no Back4App keys in app/.env (and in Jest). Sample data, nothing saved.
 */

/** Random ids, so ids made on different launches never collide. */
export const makeId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const ONBOARDING_KEY = 'tripsmart.onboardingSeen';

export type Mode = 'live' | 'sample';

export type State = {
  mode: Mode;
  ready: boolean; // false while the saved session is being checked
  syncError: string | null;
  onboardingSeen: boolean;
  user: User | null;
  preferences: Preferences;
  trips: Trip[];
  activities: Activity[];
  expenses: Expense[];
  packing: PackingItem[];
  members: Member[];
  notifications: AppNotification[];
  favorites: string[]; // destination or attraction ids
  simulateApiFailure: boolean;
  displayCurrency: Currency | null; // USD/EUR switch on Budget; null = trip currency
  catalog: Catalog; // places, weather, holidays, rates (state/catalog.ts)
};

function forecastFor(trip: Trip, catalog: Catalog) {
  return (catalog.forecasts[trip.destinationId]?.days ?? []).filter((d) => d.date >= trip.startDate && d.date <= trip.endDate);
}

function packingFor(trip: Trip, prefs: Preferences, catalog: Catalog, existing: PackingItem[] = []) {
  const suggestions = suggestPacking({
    tripDays: tripLength(trip.startDate, trip.endDate),
    forecast: forecastFor(trip, catalog),
    interests: trip.interests,
    tripCurrency: trip.currency,
    homeCurrency: prefs.homeCurrency,
  });
  return mergePacking(existing, suggestions, trip.id, makeId);
}

function emptyData(): Pick<
  State,
  'trips' | 'activities' | 'expenses' | 'packing' | 'members' | 'notifications' | 'favorites'
> {
  return { trips: [], activities: [], expenses: [], packing: [], members: [], notifications: [], favorites: [] };
}

function liveInitialState(): State {
  return {
    mode: 'live',
    ready: false,
    syncError: null,
    onboardingSeen: false,
    user: null,
    preferences: Mock.INITIAL_PREFERENCES,
    ...emptyData(),
    simulateApiFailure: false,
    displayCurrency: null,
    catalog: emptyCatalog(),
  };
}

function initialState(mode: Mode): State {
  if (mode === 'live') return liveInitialState();
  const prefs = Mock.INITIAL_PREFERENCES;
  const lisbon = Mock.TRIPS[0];
  const nyc = Mock.TRIPS[1];
  const catalog = sampleCatalog();
  const lisbonPacking = packingFor(lisbon, prefs, catalog).map((p, i) => ({ ...p, completed: i < 6 }));
  const manual: PackingItem = {
    id: makeId(),
    tripId: lisbon.id,
    label: 'Portuguese phrasebook',
    completed: false,
    source: 'manual',
    reason: 'Added by Sam',
  };
  return {
    mode: 'sample',
    ready: true,
    syncError: null,
    onboardingSeen: false,
    user: null,
    preferences: prefs,
    trips: Mock.TRIPS,
    activities: Mock.ACTIVITIES,
    expenses: Mock.EXPENSES,
    packing: [...lisbonPacking, manual, ...packingFor(nyc, prefs, catalog).map((p) => ({ ...p, completed: true }))],
    members: Mock.MEMBERS,
    notifications: Mock.NOTIFICATIONS,
    favorites: ['lisbon', 'gulbenkian'],
    simulateApiFailure: false,
    displayCurrency: null,
    catalog,
  };
}

export type Action =
  | { type: 'hydrate'; data: Remote.RemoteData }
  | { type: 'mergeCatalog'; patch: CatalogPatch }
  | { type: 'setReady'; onboardingSeen: boolean }
  | { type: 'setSyncError'; message: string | null }
  | { type: 'finishOnboarding' }
  | { type: 'signIn'; email: string; name?: string }
  | { type: 'signOut' }
  | { type: 'setPreferences'; preferences: Partial<Preferences> }
  | { type: 'updateProfile'; name: string; email: string }
  | { type: 'toggleFavorite'; id: string }
  | { type: 'createTrip'; trip: Trip }
  | { type: 'updateTrip'; trip: Trip }
  | { type: 'deleteTrip'; tripId: string }
  | { type: 'setActivities'; tripId: string; activities: Activity[] }
  | { type: 'addExpense'; expense: Expense }
  | { type: 'deleteExpense'; id: string }
  | { type: 'togglePacking'; id: string }
  | { type: 'addPacking'; tripId: string; label: string }
  | { type: 'deletePacking'; id: string }
  | { type: 'regeneratePacking'; tripId: string }
  | { type: 'inviteMember'; tripId: string; email: string }
  | { type: 'removeMember'; id: string }
  | { type: 'respondInvite'; notificationId: string; accept: boolean }
  | { type: 'markRead'; id: string }
  | { type: 'markAllRead' }
  | { type: 'addNotification'; notification: AppNotification }
  | { type: 'setSimulateApiFailure'; value: boolean }
  | { type: 'setDisplayCurrency'; value: Currency | null };

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'mergeCatalog':
      return { ...state, catalog: mergeCatalog(state.catalog, action.patch) };
    case 'hydrate':
      return {
        ...state,
        catalog: action.data.places ? mergeCatalog(state.catalog, action.data.places) : state.catalog,
        ready: true,
        onboardingSeen: true,
        user: action.data.user,
        preferences: action.data.preferences,
        favorites: action.data.favorites,
        trips: action.data.trips,
        members: action.data.members,
        activities: action.data.activities,
        expenses: action.data.expenses,
        packing: action.data.packing,
        // Keep in-app alerts made this session (e.g. "Itinerary ready") until push saves them.
        notifications: [
          ...state.notifications.filter((n) => n.id.startsWith('local-')),
          ...action.data.notifications,
        ],
      };
    case 'setReady':
      return { ...state, ready: true, onboardingSeen: state.onboardingSeen || action.onboardingSeen };
    case 'setSyncError':
      return { ...state, syncError: action.message };
    case 'finishOnboarding':
      return { ...state, onboardingSeen: true };
    case 'signIn':
      return {
        ...state,
        onboardingSeen: true,
        user: { ...Mock.CURRENT_USER, email: action.email, name: action.name ?? Mock.CURRENT_USER.name },
      };
    case 'signOut':
      return state.mode === 'live'
        ? { ...state, ...emptyData(), user: null, preferences: Mock.INITIAL_PREFERENCES, syncError: null }
        : { ...state, user: null };
    case 'setPreferences':
      return { ...state, preferences: { ...state.preferences, ...action.preferences } };
    case 'updateProfile':
      return state.user ? { ...state, user: { ...state.user, name: action.name, email: action.email } } : state;
    case 'toggleFavorite':
      return {
        ...state,
        favorites: state.favorites.includes(action.id)
          ? state.favorites.filter((f) => f !== action.id)
          : [...state.favorites, action.id],
      };
    case 'createTrip': {
      const owner: Member = {
        id: makeId(),
        tripId: action.trip.id,
        name: state.user?.name ?? 'You',
        email: state.user?.email ?? '',
        role: 'owner',
        status: 'accepted',
      };
      return {
        ...state,
        trips: [action.trip, ...state.trips],
        members: [...state.members, owner],
        packing: [...state.packing, ...packingFor(action.trip, state.preferences, state.catalog)],
      };
    }
    case 'updateTrip':
      return { ...state, trips: state.trips.map((t) => (t.id === action.trip.id ? action.trip : t)) };
    case 'deleteTrip':
      return {
        ...state,
        trips: state.trips.filter((t) => t.id !== action.tripId),
        activities: state.activities.filter((a) => a.tripId !== action.tripId),
        expenses: state.expenses.filter((e) => e.tripId !== action.tripId),
        packing: state.packing.filter((p) => p.tripId !== action.tripId),
        members: state.members.filter((m) => m.tripId !== action.tripId),
      };
    case 'setActivities':
      return {
        ...state,
        activities: [...state.activities.filter((a) => a.tripId !== action.tripId), ...action.activities],
      };
    case 'addExpense':
      return { ...state, expenses: [action.expense, ...state.expenses] };
    case 'deleteExpense':
      return { ...state, expenses: state.expenses.filter((e) => e.id !== action.id) };
    case 'togglePacking':
      return {
        ...state,
        packing: state.packing.map((p) => (p.id === action.id ? { ...p, completed: !p.completed } : p)),
      };
    case 'addPacking': {
      const exists = state.packing.some(
        (p) => p.tripId === action.tripId && p.label.toLowerCase() === action.label.toLowerCase(),
      );
      if (exists) return state;
      const item: PackingItem = {
        id: makeId(),
        tripId: action.tripId,
        label: action.label,
        completed: false,
        source: 'manual',
        reason: `Added by ${state.user?.name ?? 'you'}`,
      };
      return { ...state, packing: [...state.packing, item] };
    }
    case 'deletePacking':
      return { ...state, packing: state.packing.filter((p) => p.id !== action.id) };
    case 'regeneratePacking': {
      const trip = state.trips.find((t) => t.id === action.tripId);
      if (!trip) return state;
      const existing = state.packing.filter((p) => p.tripId === trip.id);
      return {
        ...state,
        packing: [...state.packing.filter((p) => p.tripId !== trip.id), ...packingFor(trip, state.preferences, state.catalog, existing)],
      };
    }
    case 'inviteMember': {
      const email = action.email.trim().toLowerCase();
      if (state.members.some((m) => m.tripId === action.tripId && m.email === email)) return state;
      const member: Member = {
        id: makeId(),
        tripId: action.tripId,
        name: email.split('@')[0],
        email,
        role: 'member',
        status: 'invited',
      };
      return { ...state, members: [...state.members, member] };
    }
    case 'removeMember':
      return { ...state, members: state.members.filter((m) => m.id !== action.id || m.role === 'owner') };
    case 'respondInvite':
      return {
        ...state,
        notifications: state.notifications.map((n) =>
          n.id === action.notificationId
            ? {
                ...n,
                inviteId: undefined,
                readAt: new Date().toISOString(),
                message: action.accept ? 'You joined this trip.' : 'You declined this invitation.',
              }
            : n,
        ),
      };
    case 'markRead':
      return {
        ...state,
        notifications: state.notifications.map((n) =>
          n.id === action.id && !n.readAt ? { ...n, readAt: new Date().toISOString() } : n,
        ),
      };
    case 'markAllRead': {
      const now = new Date().toISOString();
      return { ...state, notifications: state.notifications.map((n) => (n.readAt ? n : { ...n, readAt: now })) };
    }
    case 'addNotification':
      return { ...state, notifications: [action.notification, ...state.notifications] };
    case 'setSimulateApiFailure':
      return { ...state, simulateApiFailure: action.value };
    case 'setDisplayCurrency':
      return { ...state, displayCurrency: action.value };
    default:
      return state;
  }
}

type AuthResult = { ok: true } | { ok: false; message: string };

type Store = {
  state: State;
  dispatch: (action: Action) => void;
  actions: {
    /** convertCurrency + addExpense: converts once at the sample rate and saves the rate. */
    addExpense: (input: {
      tripId: string;
      amountMinor: number;
      currency: Currency;
      category: ExpenseCategory;
      note: string;
      spentAt: string;
    }) => void;
    /** generateItinerary: keeps manual activities, refills the rest. */
    generateItinerary: (
      tripId: string,
      interests: Interest[],
      dailyLimit: number,
      fresh?: { attractions?: Attraction[]; forecast?: ForecastDay[] },
    ) => number;
    login: (email: string, password: string) => Promise<AuthResult>;
    register: (input: {
      name: string;
      email: string;
      password: string;
      homeCurrency: Currency;
      interests: Interest[];
    }) => Promise<AuthResult>;
    resetPassword: (email: string) => Promise<AuthResult>;
    logout: () => Promise<void>;
    /** Reloads everything from Back4App (live mode). */
    refresh: () => Promise<void>;
  };
};

const StoreContext = createContext<Store | null>(null);

const OFFLINE_MESSAGE = 'Can’t reach the server right now. Check your connection and try again.';
const sampleDelay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function AppStoreProvider({ children, mode }: { children: ReactNode; mode?: Mode }) {
  const startMode: Mode = mode ?? (isBackendConfigured ? 'live' : 'sample');
  const [state, setState] = useReducer((_: State, next: State) => next, startMode, initialState);
  const stateRef = useRef(state);
  const queue = useRef<Promise<void>>(Promise.resolve());

  /** Updates the screen state only (no saving). */
  const apply = useCallback((action: Action) => {
    const next = reducer(stateRef.current, action);
    stateRef.current = next;
    setState(next);
    return next;
  }, []);

  const reload = useCallback(async () => {
    const data = await Remote.loadAll();
    apply({ type: 'hydrate', data });
  }, [apply]);

  const handleSyncError = useCallback(
    async (err: unknown) => {
      if ((err as { code?: number })?.code === 209) {
        await Remote.logOut();
        apply({ type: 'signOut' });
        apply({ type: 'setSyncError', message: 'Your session expired. Please sign in again.' });
        return;
      }
      apply({ type: 'setSyncError', message: `Couldn’t save your change. ${friendlyError(err)}` });
      try {
        await reload(); // show what the server actually has
      } catch {
        // Offline: keep the screen as it is; the error message is already showing.
      }
    },
    [apply, reload],
  );

  /** Applies an action now. In live mode it's then saved to Back4App, in order. */
  const dispatch = useCallback(
    (action: Action) => {
      const prev = stateRef.current;
      const next = apply(action);
      if (next.mode !== 'live' || !prev.user) return;
      queue.current = queue.current.then(async () => {
        try {
          const result = await syncAction(action, prev, next);
          if (result?.reload) await reload();
        } catch (err) {
          await handleSyncError(err);
        }
      });
    },
    [apply, reload, handleSyncError],
  );

  // Live mode: restore the saved session on launch.
  useEffect(() => {
    if (startMode !== 'live') return;
    let cancelled = false;
    (async () => {
      const seen = (await AsyncStorage.getItem(ONBOARDING_KEY).catch(() => null)) === '1';
      try {
        if (await Remote.hasSession()) {
          const data = await Remote.loadAll();
          if (!cancelled) apply({ type: 'hydrate', data });
          return;
        }
      } catch (err) {
        if ((err as { code?: number })?.code === 209) await Remote.logOut();
        else if (!cancelled) apply({ type: 'setSyncError', message: friendlyError(err) });
      }
      if (!cancelled) apply({ type: 'setReady', onboardingSeen: seen });
    })();
    return () => {
      cancelled = true;
    };
  }, [startMode, apply]);

  // Live mode: pick up changes from trip companions when the app comes back to the front.
  useEffect(() => {
    if (startMode !== 'live') return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && stateRef.current.user) {
        queue.current = queue.current.then(() => reload().catch(() => undefined));
      }
    });
    return () => sub.remove();
  }, [startMode, reload]);

  // Remember that onboarding was seen, so it shows only on the first launch.
  useEffect(() => {
    if (startMode === 'live' && state.onboardingSeen) AsyncStorage.setItem(ONBOARDING_KEY, '1').catch(() => undefined);
  }, [startMode, state.onboardingSeen]);

  const actions = useMemo<Store['actions']>(
    () => ({
      addExpense: (input) => {
        const trip = state.trips.find((t) => t.id === input.tripId);
        if (!trip) return;
        const expense: Expense = {
          id: makeId(),
          creatorName: state.user?.name ?? 'You',
          ...input,
          rate: ratesOf(state.catalog)[input.currency][trip.currency], // preview; the server saves the real rate
          rateDate: input.spentAt,
          convertedMinor: convertMinor(input.amountMinor, input.currency, trip.currency, ratesOf(state.catalog)),
        };
        dispatch({ type: 'addExpense', expense });
      },
      generateItinerary: (tripId, interests, dailyLimit, fresh) => {
        const trip = state.trips.find((t) => t.id === tripId);
        if (!trip) return 0;
        const activities = generateItinerary({
          tripId,
          startDate: trip.startDate,
          tripDays: tripLength(trip.startDate, trip.endDate),
          attractions: fresh?.attractions ?? attractionsIn(state.catalog, trip.destinationId),
          interests,
          favoriteIds: new Set(state.favorites),
          dailyLimit,
          forecast: fresh?.forecast ?? forecastFor(trip, state.catalog),
          keepManual: state.activities.filter((a) => a.tripId === tripId && a.source === 'manual'),
          makeId,
        });
        dispatch({ type: 'setActivities', tripId, activities });
        dispatch({
          type: 'addNotification',
          notification: {
            id: `local-${makeId()}`,
            type: 'itinerary',
            title: 'Itinerary ready',
            message: `${trip.title}: ${activities.length} activities.`,
            url: `/trips/${tripId}/itinerary`,
            createdAt: new Date().toISOString(),
            readAt: null,
          },
        });
        return activities.length;
      },
      login: async (email, password) => {
        if (state.mode === 'sample') {
          await sampleDelay(600);
          if (state.simulateApiFailure) return { ok: false, message: OFFLINE_MESSAGE };
          dispatch({ type: 'signIn', email: email.trim().toLowerCase() });
          return { ok: true };
        }
        try {
          await Remote.logIn(email, password);
          await reload();
          return { ok: true };
        } catch (err) {
          return { ok: false, message: friendlyError(err) };
        }
      },
      register: async ({ name, email, password, homeCurrency, interests }) => {
        const preferences = { ...state.preferences, homeCurrency, interests };
        if (state.mode === 'sample') {
          await sampleDelay(700);
          if (state.simulateApiFailure) return { ok: false, message: OFFLINE_MESSAGE };
          dispatch({ type: 'signIn', email: email.trim().toLowerCase(), name: name.trim() });
          dispatch({ type: 'setPreferences', preferences: { homeCurrency, interests } });
          return { ok: true };
        }
        try {
          await Remote.signUp({ name, email, password, preferences });
          await reload();
          return { ok: true };
        } catch (err) {
          return { ok: false, message: friendlyError(err) };
        }
      },
      resetPassword: async (email) => {
        if (state.mode === 'sample') {
          await sampleDelay(600);
          return state.simulateApiFailure ? { ok: false, message: OFFLINE_MESSAGE } : { ok: true };
        }
        try {
          await Remote.requestPasswordReset(email);
          return { ok: true };
        } catch (err) {
          // Don't reveal whether an account exists for this email.
          if ((err as { code?: number })?.code === 205) return { ok: true };
          return { ok: false, message: friendlyError(err) };
        }
      },
      logout: async () => {
        if (state.mode === 'live') {
          const token = getRegisteredPushToken();
          if (token) await Remote.unregisterDevice(token).catch(() => undefined);
          await Remote.logOut();
        }
        apply({ type: 'signOut' });
      },
      refresh: async () => {
        if (state.mode !== 'live' || !stateRef.current.user) return;
        try {
          await reload();
        } catch (err) {
          apply({ type: 'setSyncError', message: friendlyError(err) });
        }
      },
    }),
    [state.trips, state.user, state.favorites, state.activities, state.mode, state.preferences, state.simulateApiFailure, state.catalog, dispatch, apply, reload],
  );

  const value = useMemo(() => ({ state, dispatch, actions }), [state, dispatch, actions]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useAppStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useAppStore must be used inside AppStoreProvider');
  return store;
}

/** Looks up a trip and everything that belongs to it. */
export function useTrip(tripId: string | undefined) {
  const { state } = useAppStore();
  const trip = state.trips.find((t) => t.id === tripId) ?? null;
  const destination = trip ? state.catalog.destinations[trip.destinationId] ?? null : null;
  return {
    trip,
    destination,
    isOwner: !!trip && trip.ownerId === (state.user?.id ?? Mock.CURRENT_USER.id),
    activities: state.activities.filter((a) => a.tripId === tripId),
    expenses: state.expenses.filter((e) => e.tripId === tripId),
    packing: state.packing.filter((p) => p.tripId === tripId),
    members: state.members.filter((m) => m.tripId === tripId),
    forecast: trip ? forecastFor(trip, state.catalog) : [],
    /** Every place the app has loaded, by id (itinerary, map). */
    attractionsById: new Map(Object.entries(state.catalog.attractions)),
    holidays: trip && destination ? holidaysBetween(state.catalog.holidays[destination.countryCode] ?? [], trip.startDate, trip.endDate) : [],
    today: todayISO(),
  };
}

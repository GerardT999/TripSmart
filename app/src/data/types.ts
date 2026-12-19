/**
 * App-side shapes for TripSmart data. They mirror the Back4App classes in
 * docs/database-schema.md so Phase 2 can swap sample data for Cloud Function results.
 * Money is always integer cents ("minor units") plus a currency code.
 */

export type Currency = 'USD' | 'EUR';

export type Interest =
  | 'history'
  | 'art'
  | 'museums'
  | 'food'
  | 'nature'
  | 'architecture'
  | 'shopping'
  | 'nightlife';

export const ALL_INTERESTS: Interest[] = [
  'history',
  'art',
  'museums',
  'food',
  'nature',
  'architecture',
  'shopping',
  'nightlife',
];

export type Destination = {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  code: string; // short code shown on the trip pass, e.g. LIS
  lat: number;
  lon: number;
  summary: string;
  fetchedAt: string; // ISO date-time, shown as "updated X ago"
  imageUrl?: string; // Wikipedia photo
  wikiUrl?: string; // link to the Wikipedia article
  region?: string; // state or province, shown in search results
};

export type AttractionCategory = 'Museum' | 'History' | 'Sight' | 'Viewpoint' | 'Nature' | 'Food' | 'Neighborhood';

export type Attraction = {
  id: string;
  destinationId: string;
  name: string;
  category: AttractionCategory;
  indoor: boolean;
  lat: number;
  lon: number;
  durationMin: number;
  interests: Interest[];
  description: string;
  imageUrl?: string;
  wikiUrl?: string;
  hasWiki?: boolean; // has a Wikipedia article (+1 when scoring); sample places all do
};

export type Trip = {
  id: string;
  title: string;
  ownerId: string;
  destinationId: string;
  originCode: string;
  originName: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  budgetMinor: number;
  currency: Currency;
  interests: Interest[];
};

export type ActivitySource = 'generated' | 'manual' | 'swapped';

export type Activity = {
  id: string;
  tripId: string;
  dayIndex: number; // 1-based
  attractionId: string;
  startTime: string; // HH:mm
  durationMin: number;
  order: number;
  source: ActivitySource;
};

export type ExpenseCategory = 'food' | 'transport' | 'activities' | 'lodging' | 'other';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = ['food', 'transport', 'activities', 'lodging', 'other'];

export type Expense = {
  id: string;
  tripId: string;
  creatorName: string;
  amountMinor: number;
  currency: Currency;
  category: ExpenseCategory;
  note: string;
  spentAt: string; // YYYY-MM-DD
  rate: number;
  rateDate: string;
  convertedMinor: number; // in the trip currency
};

export type PackingItem = {
  id: string;
  tripId: string;
  label: string;
  completed: boolean;
  source: 'manual' | 'suggested';
  reason: string;
};

export type Member = {
  id: string;
  tripId: string;
  name: string;
  email: string;
  role: 'owner' | 'member';
  status: 'invited' | 'accepted' | 'declined';
};

export type NotificationType = 'trip_reminder' | 'weather' | 'budget' | 'invitation' | 'itinerary' | 'broadcast' | 'admin';

export type AppNotification = {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  url: string;
  createdAt: string; // ISO date-time
  readAt: string | null;
  inviteId?: string;
};

export type ForecastDay = {
  date: string;
  high: number; // °C
  low: number; // °C
  precipProb: number; // 0-100
  code: number; // Open-Meteo weather code
};

export type Holiday = { date: string; name: string };

export type Preferences = {
  homeCurrency: Currency;
  interests: Interest[];
  dailyActivityLimit: number;
  alerts: Record<'tripReminder' | 'weather' | 'budget' | 'invitation' | 'itinerary', boolean>;
};

export type User = { id: string; name: string; email: string };

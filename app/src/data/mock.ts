/**
 * Sample data so every screen works before the backend exists (Phase 2-4 replace it).
 * Dates are relative to today: the Lisbon trip always starts in 3 days and the
 * New York trip is always in progress, so countdowns, the pace meter and alerts show.
 */
import type {
  Activity,
  AppNotification,
  Attraction,
  Destination,
  Expense,
  ForecastDay,
  Member,
  Preferences,
  Trip,
  User,
} from '@/data/types';
import { addDays, todayISO } from '@/lib/dates';
import { SAMPLE_RATES } from '@/lib/money';

const today = todayISO();
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

export const CURRENT_USER: User = { id: 'u-me', name: 'Gerard', email: 'you@example.com' };

export const INITIAL_PREFERENCES: Preferences = {
  homeCurrency: 'USD',
  interests: ['history', 'museums', 'food'],
  dailyActivityLimit: 4,
  alerts: { tripReminder: true, weather: true, budget: true, invitation: true, itinerary: true },
};

export const DESTINATIONS: Destination[] = [
  {
    id: 'lisbon',
    name: 'Lisbon',
    country: 'Portugal',
    countryCode: 'PT',
    code: 'LIS',
    lat: 38.7223,
    lon: -9.1393,
    summary:
      'Portugal’s hilly capital on the Tagus river, known for its old tram lines, tiled buildings, viewpoints and seafood.',
    fetchedAt: hoursAgo(2),
  },
  {
    id: 'new-york',
    name: 'New York',
    country: 'United States',
    countryCode: 'US',
    code: 'NYC',
    lat: 40.7128,
    lon: -74.006,
    summary: 'The largest US city, with five boroughs, world-class museums, Broadway theaters and Central Park.',
    fetchedAt: hoursAgo(5),
  },
  {
    id: 'paris',
    name: 'Paris',
    country: 'France',
    countryCode: 'FR',
    code: 'PAR',
    lat: 48.8566,
    lon: 2.3522,
    summary: 'France’s capital on the Seine, famous for its museums, cafés, architecture and the Eiffel Tower.',
    fetchedAt: hoursAgo(26),
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    country: 'Japan',
    countryCode: 'JP',
    code: 'TYO',
    lat: 35.6762,
    lon: 139.6503,
    summary: 'Japan’s capital, mixing temples and gardens with busy neighborhoods, food markets and modern design.',
    fetchedAt: hoursAgo(30),
  },
  {
    id: 'barcelona',
    name: 'Barcelona',
    country: 'Spain',
    countryCode: 'ES',
    code: 'BCN',
    lat: 41.3874,
    lon: 2.1686,
    summary: 'A Mediterranean city in Catalonia known for Gaudí’s buildings, beaches and late-night food.',
    fetchedAt: hoursAgo(50),
  },
];

const A = (a: Attraction) => a;

export const ATTRACTIONS: Attraction[] = [
  // Lisbon
  A({ id: 'sao-jorge', destinationId: 'lisbon', name: 'São Jorge Castle', category: 'History', indoor: false, lat: 38.7139, lon: -9.1335, durationMin: 90, interests: ['history', 'architecture'], description: 'Hilltop castle with old walls and wide views over the city and the river.' }),
  A({ id: 'alfama', destinationId: 'lisbon', name: 'Alfama', category: 'Neighborhood', indoor: false, lat: 38.7118, lon: -9.13, durationMin: 90, interests: ['history', 'food'], description: 'The oldest district: narrow streets, small squares and fado restaurants.' }),
  A({ id: 'miradouro', destinationId: 'lisbon', name: 'Miradouro da Senhora do Monte', category: 'Viewpoint', indoor: false, lat: 38.7193, lon: -9.1328, durationMin: 45, interests: ['nature'], description: 'One of the highest viewpoints in the city, popular at sunset.' }),
  A({ id: 'gulbenkian', destinationId: 'lisbon', name: 'Gulbenkian Museum', category: 'Museum', indoor: true, lat: 38.7372, lon: -9.1546, durationMin: 120, interests: ['art', 'museums'], description: 'Art museum with a large private collection and a garden around it.' }),
  A({ id: 'time-out-market', destinationId: 'lisbon', name: 'Time Out Market', category: 'Food', indoor: true, lat: 38.7071, lon: -9.1458, durationMin: 60, interests: ['food'], description: 'Food hall with stalls from local restaurants under one roof.' }),
  A({ id: 'belem-tower', destinationId: 'lisbon', name: 'Belém Tower', category: 'History', indoor: false, lat: 38.6916, lon: -9.216, durationMin: 60, interests: ['history', 'architecture'], description: 'Riverside tower that once guarded the entrance to the harbor.' }),
  A({ id: 'maat', destinationId: 'lisbon', name: 'MAAT Museum', category: 'Museum', indoor: true, lat: 38.6957, lon: -9.1934, durationMin: 90, interests: ['art', 'museums', 'architecture'], description: 'Museum of art, architecture and technology in a curved riverside building.' }),
  A({ id: 'lx-factory', destinationId: 'lisbon', name: 'LX Factory', category: 'Food', indoor: true, lat: 38.7034, lon: -9.1785, durationMin: 120, interests: ['food', 'shopping'], description: 'Former factory complex with shops, cafés and restaurants.' }),
  A({ id: 'jeronimos', destinationId: 'lisbon', name: 'Jerónimos Monastery', category: 'History', indoor: true, lat: 38.6979, lon: -9.2068, durationMin: 90, interests: ['history', 'architecture'], description: 'Large monastery with detailed stonework and a quiet cloister.' }),
  A({ id: 'coach-museum', destinationId: 'lisbon', name: 'Coach Museum', category: 'Museum', indoor: true, lat: 38.6975, lon: -9.1983, durationMin: 60, interests: ['museums', 'history'], description: 'Collection of royal and ceremonial carriages.' }),
  A({ id: 'oceanario', destinationId: 'lisbon', name: 'Oceanário de Lisboa', category: 'Museum', indoor: true, lat: 38.7636, lon: -9.0937, durationMin: 120, interests: ['nature', 'museums'], description: 'Large aquarium built around one central ocean tank.' }),
  A({ id: 'estrela', destinationId: 'lisbon', name: 'Jardim da Estrela', category: 'Nature', indoor: false, lat: 38.714, lon: -9.1595, durationMin: 60, interests: ['nature'], description: 'Shady public garden with a pond and a café.' }),
  // New York
  A({ id: 'the-met', destinationId: 'new-york', name: 'The Met', category: 'Museum', indoor: true, lat: 40.7794, lon: -73.9632, durationMin: 150, interests: ['art', 'museums', 'history'], description: 'One of the world’s largest art museums, on the edge of Central Park.' }),
  A({ id: 'central-park', destinationId: 'new-york', name: 'Central Park', category: 'Nature', indoor: false, lat: 40.7829, lon: -73.9654, durationMin: 90, interests: ['nature'], description: 'The city’s big park, with lakes, lawns and walking paths.' }),
  A({ id: 'moma', destinationId: 'new-york', name: 'MoMA', category: 'Museum', indoor: true, lat: 40.7614, lon: -73.9776, durationMin: 120, interests: ['art', 'museums'], description: 'Museum of modern and contemporary art in Midtown.' }),
  A({ id: 'brooklyn-bridge', destinationId: 'new-york', name: 'Brooklyn Bridge', category: 'Sight', indoor: false, lat: 40.7061, lon: -73.9969, durationMin: 60, interests: ['architecture', 'history'], description: 'Historic bridge with a walkway between Manhattan and Brooklyn.' }),
  A({ id: 'chelsea-market', destinationId: 'new-york', name: 'Chelsea Market', category: 'Food', indoor: true, lat: 40.7424, lon: -74.0061, durationMin: 60, interests: ['food', 'shopping'], description: 'Indoor food market in a former factory building.' }),
  // Paris, Tokyo, Barcelona
  A({ id: 'louvre', destinationId: 'paris', name: 'Louvre', category: 'Museum', indoor: true, lat: 48.8606, lon: 2.3376, durationMin: 180, interests: ['art', 'museums', 'history'], description: 'Former royal palace and one of the world’s most visited museums.' }),
  A({ id: 'eiffel', destinationId: 'paris', name: 'Eiffel Tower', category: 'Sight', indoor: false, lat: 48.8584, lon: 2.2945, durationMin: 90, interests: ['architecture'], description: 'Iron tower with viewing decks over the city.' }),
  A({ id: 'senso-ji', destinationId: 'tokyo', name: 'Sensō-ji', category: 'History', indoor: false, lat: 35.7148, lon: 139.7967, durationMin: 60, interests: ['history', 'architecture'], description: 'Old Buddhist temple in Asakusa with a long shopping street in front.' }),
  A({ id: 'sagrada', destinationId: 'barcelona', name: 'Sagrada Família', category: 'Sight', indoor: true, lat: 41.4036, lon: 2.1744, durationMin: 90, interests: ['architecture', 'history'], description: 'Gaudí’s basilica, still under construction, with colorful windows inside.' }),
];

export const TRIPS: Trip[] = [
  {
    id: 'lisbon-trip',
    title: 'Lisbon with friends',
    ownerId: CURRENT_USER.id,
    destinationId: 'lisbon',
    originCode: 'NYC',
    originName: 'New York',
    startDate: addDays(today, 3),
    endDate: addDays(today, 7),
    budgetMinor: 120_000,
    currency: 'EUR',
    interests: ['history', 'museums', 'food'],
  },
  {
    id: 'nyc-trip',
    title: 'New York food weekend',
    ownerId: CURRENT_USER.id,
    destinationId: 'new-york',
    originCode: 'BOS',
    originName: 'Boston',
    startDate: addDays(today, -1),
    endDate: addDays(today, 2),
    budgetMinor: 60_000,
    currency: 'USD',
    interests: ['food', 'art'],
  },
  {
    id: 'paris-trip',
    title: 'Paris long weekend',
    ownerId: CURRENT_USER.id,
    destinationId: 'paris',
    originCode: 'NYC',
    originName: 'New York',
    startDate: addDays(today, -60),
    endDate: addDays(today, -57),
    budgetMinor: 90_000,
    currency: 'EUR',
    interests: ['art', 'food'],
  },
];

/** Lisbon forecast: trip day 3 is rainy, so the rain-swap shows. */
export const FORECASTS: Record<string, ForecastDay[]> = {
  lisbon: [
    { date: addDays(today, 3), high: 17, low: 10, precipProb: 10, code: 1 },
    { date: addDays(today, 4), high: 16, low: 9, precipProb: 20, code: 2 },
    { date: addDays(today, 5), high: 14, low: 10, precipProb: 85, code: 63 },
    { date: addDays(today, 6), high: 15, low: 9, precipProb: 30, code: 3 },
    { date: addDays(today, 7), high: 17, low: 11, precipProb: 10, code: 1 },
  ],
  'new-york': [
    { date: addDays(today, -1), high: 4, low: -3, precipProb: 10, code: 1 },
    { date: today, high: 3, low: -4, precipProb: 20, code: 3 },
    { date: addDays(today, 1), high: 2, low: -5, precipProb: 40, code: 71 },
    { date: addDays(today, 2), high: 5, low: -2, precipProb: 10, code: 1 },
  ],
  paris: [],
  tokyo: [],
  barcelona: [],
};

/**
 * Fixed-date public holidays per country (a subset; Nager.Date in Phase 3 adds movable ones like Easter).
 * Month-day strings, turned into real dates by lib/holidays.ts.
 */
export const FIXED_HOLIDAYS: Record<string, { md: string; name: string }[]> = {
  PT: [
    { md: '01-01', name: 'New Year’s Day' },
    { md: '04-25', name: 'Freedom Day' },
    { md: '05-01', name: 'Labour Day' },
    { md: '06-10', name: 'Portugal Day' },
    { md: '08-15', name: 'Assumption Day' },
    { md: '10-05', name: 'Republic Day' },
    { md: '11-01', name: 'All Saints’ Day' },
    { md: '12-01', name: 'Restoration of Independence' },
    { md: '12-08', name: 'Immaculate Conception' },
    { md: '12-25', name: 'Christmas Day' },
  ],
  US: [
    { md: '01-01', name: 'New Year’s Day' },
    { md: '06-19', name: 'Juneteenth' },
    { md: '07-04', name: 'Independence Day' },
    { md: '11-11', name: 'Veterans Day' },
    { md: '12-25', name: 'Christmas Day' },
  ],
  FR: [
    { md: '01-01', name: 'New Year’s Day' },
    { md: '05-01', name: 'Labour Day' },
    { md: '05-08', name: 'Victory in Europe Day' },
    { md: '07-14', name: 'Bastille Day' },
    { md: '08-15', name: 'Assumption Day' },
    { md: '11-01', name: 'All Saints’ Day' },
    { md: '11-11', name: 'Armistice Day' },
    { md: '12-25', name: 'Christmas Day' },
  ],
  JP: [
    { md: '01-01', name: 'New Year’s Day' },
    { md: '02-11', name: 'National Foundation Day' },
    { md: '04-29', name: 'Shōwa Day' },
    { md: '05-03', name: 'Constitution Memorial Day' },
    { md: '05-05', name: 'Children’s Day' },
    { md: '11-03', name: 'Culture Day' },
  ],
  ES: [
    { md: '01-01', name: 'New Year’s Day' },
    { md: '01-06', name: 'Epiphany' },
    { md: '05-01', name: 'Labour Day' },
    { md: '08-15', name: 'Assumption Day' },
    { md: '10-12', name: 'National Day of Spain' },
    { md: '12-25', name: 'Christmas Day' },
  ],
};

const act = (
  id: string,
  dayIndex: number,
  attractionId: string,
  startTime: string,
  durationMin: number,
  order: number,
): Activity => ({ id, tripId: 'lisbon-trip', dayIndex, attractionId, startTime, durationMin, order, source: 'generated' });

export const ACTIVITIES: Activity[] = [
  act('a1', 1, 'sao-jorge', '09:00', 90, 1),
  act('a2', 1, 'alfama', '11:00', 90, 2),
  act('a3', 1, 'miradouro', '13:00', 45, 3),
  act('a4', 2, 'gulbenkian', '09:00', 120, 1),
  act('a5', 2, 'time-out-market', '11:30', 60, 2),
  act('a6', 3, 'belem-tower', '09:00', 60, 1),
  act('a7', 3, 'maat', '10:30', 90, 2),
  act('a8', 3, 'lx-factory', '12:30', 120, 3),
  act('a9', 4, 'oceanario', '09:00', 120, 1),
  act('a10', 4, 'estrela', '11:30', 60, 2),
];

const usdToEur = SAMPLE_RATES.USD.EUR;

const exp = (e: Omit<Expense, 'rate' | 'rateDate' | 'convertedMinor'>, tripCurrency: 'USD' | 'EUR'): Expense => {
  const rate = SAMPLE_RATES[e.currency][tripCurrency];
  return { ...e, rate, rateDate: e.spentAt, convertedMinor: Math.round(e.amountMinor * rate) };
};

export const EXPENSES: Expense[] = [
  exp({ id: 'e1', tripId: 'lisbon-trip', creatorName: 'Gerard', amountMinor: 64_000, currency: 'USD', category: 'transport', note: 'Flights NYC–LIS', spentAt: addDays(today, -20) }, 'EUR'),
  exp({ id: 'e2', tripId: 'lisbon-trip', creatorName: 'Sam', amountMinor: 20_000, currency: 'EUR', category: 'lodging', note: 'Apartment deposit', spentAt: addDays(today, -10) }, 'EUR'),
  exp({ id: 'e3', tripId: 'nyc-trip', creatorName: 'Gerard', amountMinor: 18_000, currency: 'USD', category: 'activities', note: 'Broadway tickets', spentAt: addDays(today, -1) }, 'USD'),
  exp({ id: 'e4', tripId: 'nyc-trip', creatorName: 'Gerard', amountMinor: 8_500, currency: 'USD', category: 'food', note: 'Dinner in the West Village', spentAt: addDays(today, -1) }, 'USD'),
  exp({ id: 'e5', tripId: 'nyc-trip', creatorName: 'Gerard', amountMinor: 3_400, currency: 'USD', category: 'transport', note: 'Subway pass', spentAt: addDays(today, -1) }, 'USD'),
  exp({ id: 'e6', tripId: 'nyc-trip', creatorName: 'Gerard', amountMinor: 15_000, currency: 'USD', category: 'lodging', note: 'Hotel, night 1', spentAt: addDays(today, -1) }, 'USD'),
  exp({ id: 'e7', tripId: 'nyc-trip', creatorName: 'Gerard', amountMinor: 2_400, currency: 'USD', category: 'food', note: 'Pizza', spentAt: today }, 'USD'),
  exp({ id: 'e8', tripId: 'nyc-trip', creatorName: 'Gerard', amountMinor: 3_000, currency: 'USD', category: 'activities', note: 'MoMA', spentAt: today }, 'USD'),
  exp({ id: 'e9', tripId: 'paris-trip', creatorName: 'Gerard', amountMinor: 71_000, currency: 'EUR', category: 'lodging', note: 'Hotel, 3 nights', spentAt: addDays(today, -60) }, 'EUR'),
];
export const SAMPLE_USD_TO_EUR = usdToEur;

export const MEMBERS: Member[] = [
  { id: 'm1', tripId: 'lisbon-trip', name: 'Gerard', email: 'you@example.com', role: 'owner', status: 'accepted' },
  { id: 'm2', tripId: 'lisbon-trip', name: 'Sam', email: 'sam@example.com', role: 'member', status: 'accepted' },
  { id: 'm3', tripId: 'lisbon-trip', name: 'Jo', email: 'jo@example.com', role: 'member', status: 'invited' },
  { id: 'm4', tripId: 'nyc-trip', name: 'Gerard', email: 'you@example.com', role: 'owner', status: 'accepted' },
  { id: 'm5', tripId: 'paris-trip', name: 'Gerard', email: 'you@example.com', role: 'owner', status: 'accepted' },
];

export const NOTIFICATIONS: AppNotification[] = [
  { id: 'n1', type: 'budget', title: 'Budget at 80%', message: 'New York food weekend: you’ve spent over 80% of your $600 budget.', url: '/trips/nyc-trip/budget', createdAt: hoursAgo(1), readAt: null },
  { id: 'n2', type: 'weather', title: 'Rain expected in Lisbon', message: 'Rain on day 3 of your trip. Swap outdoor plans for indoor ones?', url: '/trips/lisbon-trip/itinerary/edit?day=3', createdAt: hoursAgo(2), readAt: null },
  { id: 'n3', type: 'invitation', title: 'Taylor invited you', message: 'Join “Tokyo spring trip”.', url: '/alerts', createdAt: hoursAgo(5), readAt: null, inviteId: 'inv-tokyo' },
  { id: 'n4', type: 'itinerary', title: 'Itinerary ready', message: 'Lisbon with friends: 10 activities over 5 days.', url: '/trips/lisbon-trip/itinerary', createdAt: hoursAgo(28), readAt: hoursAgo(20) },
  { id: 'n5', type: 'trip_reminder', title: 'Trip starts in 3 days', message: 'Lisbon with friends: check your packing list.', url: '/trips/lisbon-trip', createdAt: hoursAgo(30), readAt: hoursAgo(22) },
];

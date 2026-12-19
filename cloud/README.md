# Cloud Code

Back4App Cloud Code for TripSmart. Set it up with `docs/phase2-setup.md`.

The Parse master key is never stored in this repo. Cloud Code uses it on the server through `{ useMasterKey: true }`.

## Layout

| Path | What it does |
| --- | --- |
| `main.js` | Entry point Back4App loads |
| `functions/setup.js` | `setupDatabase` (master key only): 16 classes, permissions, indexes, Admin role, sample places |
| `functions/data.js` | Data functions the app calls (below) |
| `triggers/security.js` | Private `_User` rows, `disabled` locked, disabled users can't log in, one preferences row and no duplicate favorites per user |
| `lib/schema.js` | Classes, fields, class-level permissions, indexes |
| `lib/access.js` | Signed-in checks, trip owner/member checks, trip ACLs |
| `lib/validate.js` | Input rules (dates, 14-day max, USD/EUR, cents, emails) |
| `lib/packing.js` | Packing merge rule (never deletes manual or ticked items) |
| `lib/serialize.js` | Parse objects → app shapes |
| `functions/places.js` | Live travel data (below) |
| `functions/business.js` | Spec business functions: generateItinerary, optimizeItinerary, calculateTripBudget, generatePackingList, getTripSummary, sendPushNotification |
| `functions/jobs.js` | The 2 scheduled jobs |
| `functions/admin.js` | Admin panel functions (Admin role checked on every call) and `grantAdmin` (master key only) |
| `lib/push.js` | Expo Push: alerts saved as Notification rows, opt-outs, de-duplication, receipts |
| `lib/planner.js` | Itinerary, packing and budget rules (same as the app's) |
| `lib/callApi.js` | Every external API call: cache, timeout, rate limits, ApiLog, simulated failure |
| `lib/travelApis.js` | API addresses and parsers for the 5 travel APIs |
| `lib/seedPlaces.json` | The 5 featured cities and their sample attractions |
| `tests/` | Unit tests and a local Parse Server integration test (not uploaded) |

## Functions (Phase 2)

| Function | Who can call it |
| --- | --- |
| `getMyData` | Signed in: own trips, trips they joined, preferences, favorites, alerts |
| `saveTrip`, `deleteTrip` | Owner (anyone signed in can create) |
| `saveItinerary` | Owner or accepted member |
| `saveExpense` | Owner or accepted member |
| `deleteExpense` | The person who added it, or the owner |
| `savePackingItem`, `setPackingCompleted`, `deletePackingItem`, `syncPacking` | Owner or accepted member |
| `inviteMember` | Owner |
| `removeMember` | Owner, or members removing themselves |
| `respondInvite` | The invited user |
| `markRead`, `savePreferences`, `updateProfile`, `toggleFavorite` | Signed in, own data only |
| `setupDatabase` | Master key only |

## Functions (Phase 3: travel APIs)

| Function | API | Cache |
| --- | --- | --- |
| `searchDestinations` | Open-Meteo Geocoding | 30 days |
| `getFeaturedDestinations`, `getDestination` | MediaWiki, Open-Meteo, Nager.Date | 7 days, 3 hours, 30 days |
| `getForecast`, **`checkWeather`** (spec) | Open-Meteo | 3 hours |
| **`recommendAttractions`** (spec), `getAttraction` | Overpass, MediaWiki | 7 days |
| `getRates`, **`convertCurrency`** (spec), and `saveExpense` | Frankfurter | today 6 hours, past dates 1 year |
| `getHolidays` | Nager.Date (falls back to the old address) | 30 days |

Every one takes `simulateFailure: true` from the app's switch, fails on purpose and logs it.

## Functions (Phase 4)

| Function | Who | What |
| --- | --- | --- |
| **generateItinerary** | Owner or member | Loads and caches places and weather, plans the days (daily limit, nearby grouping, indoor first on rainy days, manual activities kept), saves them, sends "Itinerary ready" |
| **optimizeItinerary** | Owner or member | Reorders one day by nearest stop and re-times it |
| **calculateTripBudget** | Owner or member | Totals in the trip currency, per category, remaining, pace, 80% flag |
| **generatePackingList** | Owner or member | Suggestions by length, weather, interests and currency; never removes manual or ticked items |
| **getTripSummary** | Owner or member | Days to go, activities, people, packing, budget, rainy days, readiness |
| **sendPushNotification** | Admin | Push to one user, logged |
| **inviteTripMember** | Owner | Same as `inviteMember`; pushes the invitation |
| `registerDevice`, `unregisterDevice` | Signed in | This phone's Expo push token |
| `admin*` (13) | Admin | Dashboard, users, trips, broadcast, API logs, notification history, settings, action log, run a job |
| `grantAdmin` | Master key | Makes an account an admin |

The 10 spec functions: generateItinerary, optimizeItinerary, calculateTripBudget, convertCurrency, recommendAttractions, checkWeather, generatePackingList, inviteTripMember, sendPushNotification, getTripSummary.

## Alerts and jobs

| Alert | Sent by | Opens | Duplicates blocked by |
| --- | --- | --- | --- |
| Trip in 3 days | `dailyTripReminders` job | Trip details | `trip3:<trip>` |
| Rain tomorrow | `dailyWeatherCheck` job | Rain-swap for that day | `rain:<trip>:<date>` |
| Budget at 80% | `saveExpense` | Budget | `budget80:<trip>` (and `budgetWarningSentAt`) |
| Trip invitation | `inviteMember` / `inviteTripMember` | Alerts (Accept/Decline) | `invite:<member>` |
| Itinerary ready | `generateItinerary` | Itinerary | — (each generation) |

| Job | Schedule | Where |
| --- | --- | --- |
| `dailyTripReminders` | Daily, e.g. 9:00 | Back4App › Background Jobs (free plan: 1 job) |
| `dailyWeatherCheck` | Daily 21:17 UTC | GitHub Actions, `.github/workflows/weather-job.yml` (secrets `B4A_APP_ID`, `B4A_MASTER_KEY`) |

Both can be run any time from the admin site (Settings › Run now); running twice sends nothing new.

## Tests

```bash
cd cloud
npm install
npm test                  # unit tests
npm run test:integration  # throwaway Postgres + Parse Server with sample API and Expo answers, 115 checks
```

The integration test never touches Back4App.

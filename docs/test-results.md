# TripSmart test results

## Summary (2026-12-18)

| Suite | How to run | Result |
| --- | --- | --- |
| App screens and business rules (sample mode) | `cd app && npm test` | **42 passed** |
| Cloud Code unit tests: validation, API parsers, planning rules | `cd cloud && npm test` | **16 passed** |
| Cloud Code integration: real Parse Server 7 + Postgres, our Cloud Code, sample API and Expo replies | `cd cloud && npm run test:integration` | **115 passed, 0 failed** |
| App live mode: the app's reducer and sync code against that server | `PARSE_TEST_SERVER=http://localhost:1337/parse npx jest live` | **3 passed** |
| Admin site in a real browser against that server | Playwright script (Phase 4 log) | Normal user refused; all 8 screens load; a job runs |
| Type checks and lint | `npx tsc --noEmit`, `npx expo lint` (app), `npm run build` (admin) | Clean |

## Acceptance tests (spec section 14)

Automated = proved by the tests above. On device = do it on the phone and Back4App with `docs/back4app-setup.md` step 9, and screenshot it.

| # | Test | Automated | On device |
| --- | --- | --- | --- |
| 1 | Register, sign in, reset password, sign out | Sign-up, login, wrong password, disabled account, session expiry | ✅ done 2026-12-18 (register, sign in); reset email to check |
| 2 | Search a real destination and show live API results | Search, Wikipedia, forecast, holidays, places with sample replies; API errors and 429s | Kyoto search with real APIs |
| 3 | Create a trip, generate a multi-day itinerary, edit it, persists after restart | generateItinerary saves days, keeps manual activities, no repeats, daily limit; reload returns them | ✅ trip persistence done 2026-12-18; itinerary to check |
| 4 | Expenses in two currencies, budget totals and threshold alert | Real rate stored; totals; 80% alert once to owner and members | Add a EUR expense on a USD trip; push arrives |
| 5 | Generate a packing list and keep ticked items | generatePackingList; regenerating keeps manual and ticked items | Tick, reopen |
| 6 | Invite a second user; others can't see private trips | Owner-only invites; ACLs; non-members refused everywhere; removal revokes access | Two accounts |
| 7 | Real remote push opens its screen | Expo Push tickets and receipts; DeviceNotRegistered; each alert carries its screen | Tap a push on the phone |
| 8 | Both scheduled jobs; no duplicate alerts | Both jobs send, second run sends nothing; opt-outs respected | Admin › Run job twice; GitHub run |
| 9 | Simulate API failure; usable error state | Per-user and admin-wide switch; logged as `simulated`; app shows Try again | Toggle in Settings |
| 10 | Admin access; non-admin requests refused | Every admin function refuses normal users; grantAdmin needs the master key | Sign in to admin with a normal account |

## Phase 4: business functions, push, jobs, admin

What the 44 new integration checks prove:

- **Push:** malformed tokens refused; invitations pushed with the Expo ticket saved; a token Expo reports as `DeviceNotRegistered` is turned off; delivery receipts are read by the reminder job; with push off in admin Settings, alerts are saved but not pushed.
- **80% budget alert:** none at 50%; at 95% one alert each to the owner and the member, never repeated.
- **calculateTripBudget:** totals, percentage, categories, pace.
- **generateItinerary:** saves the days, respects the daily limit, keeps an activity added by hand, never repeats a place, sends "Itinerary ready" that opens the itinerary.
- **optimizeItinerary:** a day's walking distance never gets longer.
- **generatePackingList:** adds suggestions; running it again changes nothing.
- **getTripSummary:** aggregates the trip for a member; refuses others.
- **Jobs:** the reminder job alerts owner and member for a trip in 3 days, a second run sends nothing; the weather job alerts for rain tomorrow, skips a user who turned weather alerts off, a second run sends nothing; the rain alert opens the rain-swap for that day.
- **Admin:** normal users refused (stats, push, action log); grantAdmin needs the master key; dashboard, users (admins can't disable themselves; disabling signs a user out everywhere), trips (metadata only), broadcast, API monitoring, notification history with receipts, settings (push switch, app-wide simulated failure), action log records every change.

## Phase 3: live travel APIs (2026-12-18)

| Suite | How to run | Result |
| --- | --- | --- |
| Cloud Code unit tests (now with the API parsers) | `cd cloud && npm test` | 12 passed |
| Cloud Code integration, Phases 2 + 3 | `cd cloud && npm run test:integration` | **71 passed, 0 failed** |
| App live mode against that server | `PARSE_TEST_SERVER=http://localhost:1337/parse npx jest live` | 3 passed |
| App screens and logic (sample mode) | `cd app && npm test` | 42 passed |

The integration test runs the real Cloud Code with sample API responses shaped like the real ones (`cloud/tests/fakeApis.js`), because the test computer can't reach the APIs. The live phone test in `docs/phase3-setup.md` step 4 checks the real APIs.

What it proves for the APIs:

- City search keeps cities only, reuses the sample Lisbon instead of adding a second one, and makes a trip-pass code (POR). Too-short searches and signed-out callers are refused.
- A destination gets Wikipedia text, photo and link, a 16-day forecast and holidays. Paris, Texas gets its own article, not the one about Paris, France (the article must be within 60 km).
- Holidays still load when Nager.Date's new address fails, through the old address.
- Every call is logged in ApiLog with provider, outcome, status, time and cache hit; repeat calls come from APICache; normal users can't read ApiLog.
- An API error (HTTP 500) and "Simulate API failure" both give a clear message the app shows with Try again.
- After an HTTP 429 the provider rests for a minute: new requests say "busy, try again", cached ones still work.
- OpenStreetMap places: unnamed and duplicate places dropped; museums indoor; ranked by interests, and changing interests to nature puts nature first; an OSM place with a sample place's name isn't added twice.
- checkWeather flags the trip's rainy days (85% and 65% chance) and refuses people not on the trip.
- Frankfurter: today's USD/EUR rates; convertCurrency uses the rate of the given day; saveExpense ignores the app's rate and stores the real one.
- getMyData returns the trip's destination and its places, so trip screens work after a restart.

App live test: search Porto, open it, create a trip, load ranked places and rainy days, generate an itinerary from real places, reload and get the same activities back, add a EUR expense and get the server's rate (1,071 cents for €10), and see Simulate API failure fail cleanly.

## Phase 2: backend (2026-12-18)

| Suite | How to run | Result |
| --- | --- | --- |
| Cloud Code unit tests (validation, money conversion, packing merge) | `cd cloud && npm test` | 6 passed |
| Cloud Code integration: real Parse Server 7 + Postgres on the computer, our Cloud Code | `cd cloud && npm run test:integration` | **41 passed, 0 failed** |
| App live mode: the app's reducer + sync code against that server | `PARSE_TEST_SERVER=http://localhost:1337/parse npx jest live` (server running) | 2 passed |
| App screens and logic (sample mode) | `cd app && npm test` | 42 passed (live test skipped without a server) |

What the integration test proves (`cloud/tests/integration.js`):

- `setupDatabase` refuses callers without the master key; creates 16 classes, the Admin role and sample places; running it twice changes nothing.
- Signed-out callers are refused. Trips over 14 days, GBP and negative amounts are rejected with clear messages.
- A EUR expense on a USD trip is stored as 1,080 cents at rate 1.08; retrying the same save doesn't duplicate it; the trip total is recalculated.
- Regenerating packing removes an unticked suggestion but keeps a ticked one and a manual one.
- The app can't create a Trip directly (class permissions). Users can't list other users. A non-member can't read the trip or add expenses.
- Invites: only the owner can invite; one invitation alert; after accepting, the member loads the trip, expenses, packing and itinerary and can read rows through the ACL; members can't edit or delete the trip or others' expenses; after removal, access is gone.
- Someone invited before they sign up sees the invitation after signing up.
- Users can't take another account's email or set `disabled` on themselves; a disabled user can't log in and their old session is refused.
- Deleting a trip deletes everything that belongs to it.

Still to run on Back4App itself (see `docs/phase2-setup.md` step 6): register, create data, restart the app, data still there; password reset email arrives.

## Automated tests (mobile app)

Run with `cd app && npm test`. Last run: 2026-12-11, **42 passed, 0 failed**.

### Every screen renders (`__tests__/screens.test.tsx`, 32 tests)

Each of the 30 screens opens in a simulated app (Expo Router testing library) and shows its main content after the loading state.

| # | Screen | Result |
| --- | --- | --- |
| 1 | Splash | Pass |
| 2 | Onboarding | Pass |
| 3 | Login | Pass |
| 4 | Registration | Pass |
| 5 | Forgot password | Pass |
| 6 | Home | Pass |
| 7 | Explore | Pass |
| 8 | Destination search | Pass |
| 9 | Destination details | Pass |
| 10 | Attractions | Pass |
| 11 | Attraction details | Pass |
| 12 | Favorites | Pass |
| 13 | My trips | Pass |
| 14 | Create trip | Pass |
| 15 | Trip details | Pass |
| 16 | Edit trip | Pass |
| 17 | Itinerary | Pass |
| 18 | Generate itinerary | Pass |
| 19 | Edit itinerary | Pass |
| 20 | Map | Pass |
| 21 | Weather | Pass |
| 22 | Currency converter | Pass |
| 23 | Budget dashboard | Pass |
| 24 | Add expense | Pass |
| 25 | Expense history | Pass |
| 26 | Packing checklist | Pass |
| 27 | Travel companions | Pass |
| 28 | Notification center | Pass |
| 29 | Profile | Pass |
| 30 | Settings | Pass |
| — | Rain-swap offers Belém Tower → Coach Museum on the rainy day | Pass |
| — | Budget shows "Over pace" and the 80% banner for the trip in progress | Pass |

### Business logic (`__tests__/logic.test.ts`, 10 tests)

| Test | Result |
| --- | --- |
| Money formatting and parsing (cents, USD/EUR) | Pass |
| Budget before the trip (countdown, totals) | Pass |
| Budget during the trip: 80% crossed, projected spend, over pace | Pass |
| Budget after the trip; a budget of 0 never warns | Pass |
| Packing rules: length, rain, cold, interests, currency | Pass |
| Packing merge keeps manual and ticked items, drops stale suggestions, no duplicates | Pass |
| Itinerary: no duplicate places, no overlaps, 09:00–19:00, daily limit, indoor first on rain | Pass |
| Regenerate keeps manual activities | Pass |
| Rain-swap picks the highest-scoring indoor place within 3 km | Pass |
| Dates and holidays | Pass |

## Build checks

| Check | Result |
| --- | --- |
| `tsc --noEmit` | Pass |
| `expo lint` | Pass |
| `expo export --platform android` | Pass |
| `expo prebuild --platform android` (config plugins) | Pass |

## Spec acceptance tests

Filled in as each phase lands. Phase 1 adds the remote push test; Phases 2–6 add the backend tests.

| Acceptance test | Status |
| --- | --- |
| Register, sign in, reset password, sign out | UI done with sample data; Parse in Phase 2 |
| Search a real destination and show live API results | UI done; live APIs in Phase 3 |
| Create trip, generate and edit itinerary, persists after restart | UI done; persistence in Phase 4 |
| Expenses in several currencies; totals and 80% alert | UI and logic done; server in Phase 4 |
| Packing list generated; completed items persist | UI and logic done; persistence in Phase 4 |
| Invite a second user; unauthorized users blocked | UI done; server checks in Phase 4 |
| Real remote push opens its screen | Push test card ready; needs the development build |
| Both scheduled jobs run; no duplicate alerts | Phase 6 |
| Simulated API failure shows a usable error | Done: Settings › Simulate API failure |
| Admin access works; non-admin rejected | Phase 7 |

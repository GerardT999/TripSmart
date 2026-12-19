# TripSmart implementation plan

Dec 11, 2026 · @Gerard

## Build order at a glance

TripSmart is built in 9 phases over about 20 hours, following the spec's schedule. Push notifications are tested on a real phone in phase 1, because they're the hardest part to get working and the easiest to lose points on.

> Diagram: TripSmart build order · 9 phases, 20 hours. See the online doc or its PDF export.

Phase 5 can start alongside phases 3 and 4: each screen gets built as soon as its Cloud Functions exist.

## Phase by phase

Each phase ends with a working, committed build and a dev log entry. Hours follow the spec's 20-hour estimate. Push notifications come first because they're the riskiest part; the rest follows the order the backend needs.

### Phase 0 — Planning and documentation (1.5 h, done)

- Screen map, wireframes, database schema, API inventory, permissions matrix, business rules, this plan, CLAUDE.md.
- **Done when:** all 7 planning items are submitted and copied as Markdown into `/docs`.

### Phase 1 — Setup and push spike (1 h + push test)

- Create the Git repo with `/app`, `/cloud`, `/admin`, `/docs` and CLAUDE.md at the root.
- Create the Back4App app; check whether the plan schedules Cloud Jobs.
- Create the Expo app (Expo Router, TypeScript), add `theme.ts`, Red Hat Display and the 5-tab layout with placeholder screens.
- Build an Expo development build on a physical phone and send one real push from a test Cloud Function.
- **Claude prompt:** "Read CLAUDE.md and docs/screen-map.md. Propose a plan to scaffold the Expo app with Expo Router, the auth stack and 5 tabs with placeholder screens. Don't write code until I approve."
- **Done when:** the app runs on the phone, tabs navigate, and a remote push arrives.

### Phase 2 — Database and authentication (2 h)

- Create the 16 classes, class-level permissions, indexes and the Admin role (`docs/database-schema.md`, `docs/permissions-matrix.md`).
- Write `guards.js`, `tripAcl.js` and the `beforeSave` triggers (ACLs, duplicate checks, `_User` privacy).
- Build Splash, Onboarding, Login, Registration, Forgot password; save the session; sign out in Settings.
- **Done when:** register, sign in, reset password and sign out work on the phone, and user B can't read user A's rows.

### Phase 3 — External API integrations (2.5 h)

- Write `callApi.js` (cache, timeouts, logging, stale fallback, failure switch).
- Add Open-Meteo forecast and geocoding, MediaWiki, Frankfurter, Nager.Date and Overpass, each behind a Cloud Function.
- Build Explore, Destination search, Destination details, Attractions, Attraction details, Favorites, Weather, Currency converter.
- **Done when:** searching a real city shows live results with "Updated X ago" and attribution, and switching on "simulate API failure" shows the error and Retry state.

### Phase 4 — Cloud Functions and business logic (3 h)

- `createTrip`, `getTripSummary`, `generateItinerary`, `optimizeItinerary`, `updateActivities`, `recommendAttractions`, `checkWeather`.
- `addExpense`, `updateExpense`, `deleteExpense`, `convertCurrency`, `calculateTripBudget` (80% warning, pace meter).
- `generatePackingList`, `addPackingItem`, `togglePackingItem`, `inviteTripMember`, `respondToInvitation`, `removeTripMember`, `leaveTrip`.
- Jest tests for scoring, grouping, time slots, budget math and packing rules.
- **Done when:** `npm test` passes in `/cloud`, and every function refuses a caller without access.

### Phase 5 — Mobile UI for trips (4 h, can overlap phases 3–4)

- My trips, Create trip, Trip details, Edit trip, Itinerary, Generate itinerary, Edit itinerary (with rain-swap), Map.
- Budget dashboard (USD/EUR switch, pace meter), Add expense, Expense history, Packing checklist, Travel companions, Home, Profile.
- Loading, empty, error and retry states on every screen.
- **Done when:** all 30 screens work with real data, and a trip, itinerary and expenses survive an app restart.

### Phase 6 — Push notifications and scheduled jobs (2 h)

- `registerDevice`, the shared send path in `push.js`, `sendPushNotification`, Notification center, `markNotificationRead`, deep links, opt-outs in Settings.
- Jobs: `dailyTripReminders`, `weatherChecks`, `checkPushReceipts`; schedule them in Back4App or with a GitHub Actions cron.
- **Done when:** each of the 5 alert types arrives on the phone and opens its screen, and running a job twice sends no duplicate.

### Phase 7 — Admin panel (2 h)

- Vite + React app with the 8 admin screens and the admin Cloud Functions.
- Confirmation dialogs for broadcasts and disabling accounts; AdminLog rows for every action.
- **Done when:** an admin can sign in and use every screen, and a normal user is refused.

### Phase 8 — Testing, debugging and submission (2 h)

- Run all 10 acceptance tests from the spec; record results in `docs/test-results.md`.
- README, `.env.example` files, updated docs, Cloud Code and job configuration.
- Record the 5–10 minute demo video, showing a real push on the phone and backend logs.
- **Done when:** every submission item in the spec is in the repo or ZIP.

## Risks and fallbacks

The two risks most likely to cost points are push notifications and scheduled jobs, so both are tested in the first phases, not the last.

| Risk | Effect | Fallback | Check in |
| --- | --- | --- | --- |
| Push needs a development build and credentials | No remote push = lose push points | Use an Android phone (free Firebase setup); iOS needs a paid Apple Developer account | Phase 1 |
| Back4App plan can't schedule Cloud Jobs | Jobs don't run on time | GitHub Actions cron calls the jobs with the master key stored as a GitHub secret | Phase 1 |
| MapLibre doesn't work in Expo Go | Map screen blank | It runs in the development build from Phase 1 | Phase 1 |
| Nager.Date endpoint moved | Holiday warnings fail | Code falls back from the new URL to the old one; cache 30 days | Phase 3 |
| Wikipedia rate limits on shared server IPs | Destination text missing | 7-day cache, descriptive User-Agent; screen still works without the summary | Phase 3 |
| Overpass slow or busy | Attractions or itinerary time out | 20-second timeout, 7-day cache, stale data shown with its timestamp | Phase 3 |
| Business logic takes longer than 3 hours | Late features | Ship the required 8 functions first; `optimizeItinerary` and the pace meter come last | Phase 4 |
| Group members work on the same files | Merge conflicts | One feature per branch; screens split by area (next section) | All |
| Scope creep | Missed deadline | Anything not in the spec or these docs goes on a "later" list, not into the build | All |

## Git workflow, dev log and work split

**Git**

- `main` always runs. Work happens on `feature/<name>` branches and merges by pull request after a teammate reviews the diff.
- Commit after each working step with a short message: `feat(itinerary): group nearby attractions`, `fix(budget): round once per expense`.
- Never commit `.env` files, the master key, build output or `node_modules`.

**Dev log** (`docs/dev-log.md`, required for the 10-hour minimum)

| Date | Who | Time | Phase | Prompt used | Problem | Solution |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-11 |  | 1.5 h | 0 | Planning docs with Claude | — | Screen map, wireframes, schema, APIs, permissions, rules, plan |

Log hours in the checklist sheet's Hours logged column too, so the total stays visible.

**Work split** (fill in names once the group size is set)

| Area | Phases | Screens and code |
| --- | --- | --- |
| Auth and app shell | 1, 2 | Screens 1–5, 29–30, navigation, theme, guards and triggers |
| Explore and APIs | 3 | Screens 7–12, 20–22, `callApi.js`, API functions |
| Trips and itinerary | 4, 5 | Screens 6, 13–19, itinerary and trip functions |
| Budget, packing, companions | 4, 5 | Screens 23–27, budget, packing and member functions |
| Push, jobs and admin | 1, 6, 7 | Screen 28, push spike, jobs, admin panel |
| Testing and submission | 8 | Everyone: each person tests another person's area |

With 3 people, merge the first two rows and the last two.

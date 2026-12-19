# TripSmart development log

Required by the spec: minimum 10 hours of documented development (target about 20). Add an entry after every work session. Keep the running total up to date and log the same hours in the checklist sheet's "Hours logged" column.

**Running total: 10.0 h**

## How to add an entry

Copy this block to the top of the Sessions section, newest first:

```markdown
### YYYY-MM-DD — Phase N: short title
- **Who:** 
- **Time:** start–end (X.X h)
- **Goal:** 
- **Prompts used:**
  1. 
- **What got done:**
  - 
- **Problems and solutions:**
  | Problem | Solution |
  | --- | --- |
  |  |  |
- **Commits:** 
- **Next:** 
```

Tips: paste prompts exactly as you sent them; note errors word for word; link the commit hash; if Claude got something wrong, write what and how you fixed it.

---

## Sessions

### 2026-12-18 — Phase 4: Business functions, push, jobs, admin, submission docs

- **Who:** Gerard
- **Time:** 5:10 PM ET – (add the end time)
- **Goal:** Finish every remaining checklist item in code, then set it up on Back4App in one go.
- **Prompts used:**
  1. "just finsih everything on the checklist and give me final everyything and then we will do the steps on what to do for back4app"
- **What got done:**
  - Spec functions on the server: generateItinerary, optimizeItinerary, calculateTripBudget, generatePackingList, getTripSummary, sendPushNotification, inviteTripMember (10 spec functions in total).
  - Push: device registration, Expo Push sending in batches of 100, delivery receipts, dead tokens turned off, opt-outs, de-duplication, tap-to-open on the phone.
  - The 5 alerts and 2 scheduled jobs (`dailyTripReminders` on Back4App, `dailyWeatherCheck` via GitHub Actions because the free plan schedules one job).
  - Admin site: 8 screens in React (Vite), Admin role checked by Cloud Code on every call, action log, app-wide push and simulated-failure switches, run jobs on demand.
  - Interactive map: MapLibre with OpenFreeMap tiles in a WebView (works in Expo Go; falls back to the plot on older builds).
  - Backup sources for the empty forecast and Wikipedia replies (shorter Open-Meteo request; Wikipedia REST summary), and empty replies logged with their first 250 characters.
  - Docs: final Back4App guide, README, acceptance test table, demo video script, submission checklist.
  - Tests: 115 integration checks, 16 unit tests, 3 live-mode app tests, 42 app tests, admin site checked in a real browser.
- **Problems and solutions:**
  | Problem | Solution |
  | --- | --- |
  | Back4App free plan schedules only 1 job | Second job runs from GitHub Actions with the master key in an encrypted secret |
  | Admin dashboard counts were 0 on the test database | Postgres estimates unfiltered counts; added a condition so counts are exact everywhere |
  | Parse's main package crashed in the Vite admin build ("e is not a constructor") | Load Parse's prebuilt browser file |
  | Test runner exited with an error after all tests passed | Parse Server's own crash handler fired when Postgres stopped; removed it before shutdown |
  | Live test couldn't load the app store (notifications native module) | Moved the expo-notifications stand-in to the shared Jest setup |
  | Interactive map without a new native build | MapLibre GL JS in a WebView, which Expo Go includes; older builds keep the plot |
- **Commits:** `feat: Phase 4 business functions, push, jobs, admin`
- **Next:** Follow `docs/back4app-setup.md`, take the screenshots, record the demo (`docs/demo-script.md`).

### 2026-12-18 — Phase 3: Live travel APIs

- **Who:** Gerard
- **Time:** 3:38 PM ET – (add the end time after testing on the phone)
- **Goal:** Replace sample places, weather, rates and holidays with the 5 free travel APIs, through Cloud Code.
- **Prompts used:**
  1. "ok API now"
- **What got done:**
  - `cloud/lib/callApi.js`: one helper for every API call, with cache (APICache), timeout, rate-limit rest after a 429, stale cache when an API is down, ApiLog rows, and the "Simulate API failure" switch.
  - `cloud/functions/places.js`: city search (Open-Meteo Geocoding), destination text and photos (MediaWiki), forecast (Open-Meteo), places (Overpass/OpenStreetMap), rates (Frankfurter), holidays (Nager.Date). Spec functions recommendAttractions, checkWeather and convertCurrency.
  - Expenses now save the real Frankfurter rate of the day they were paid.
  - App: a place catalog in the store, a `useRemote` hook with loading/error/retry, and 15 screens moved off sample data (Explore, Search, Destination, Attractions, Attraction, Weather, Currency, Budget, Add expense, Generate/Edit/View itinerary, Map, Home, Favorites, My trips, trip form city search). Wikipedia photos and "Read more" links.
  - Tests: 30 new integration checks with sample API responses, 6 parser unit tests, a live-mode app test. Everything passes: 71 + 12 + 3 + 42.
  - Wrote `docs/phase3-setup.md`.
- **Problems and solutions:**
  | Problem | Solution |
  | --- | --- |
  | Claude's computer can't reach the APIs (network allowlist), and the docs sites block its fetch tool for 3 of them | Checked Frankfurter and Open-Meteo Geocoding live; wrote tolerant parsers; tested with sample responses shaped like the real ones; real check on the phone |
  | Search for "Lisbon" would add a second Lisbon next to the sample one | Reuse a city with the same name and country within 30 km |
  | Wikipedia "Paris" is the wrong article for Paris, Texas | Accept an article only if its coordinates are within 60 km; otherwise try "Paris, Texas" |
  | Nager.Date moved to a new address | Try the new one, fall back to the old one |
  | Overpass results are large | Cache the parsed places, not the raw response |
  | Generating an itinerary needs this city's places first | Generate screen loads places and forecast, then plans with them |
  | Expense totals used the app's sample rate | The server fetches the real rate; the app reloads after saving |
- **Commits:** `feat: Phase 3 live travel APIs`
- **Next:** Follow `docs/phase3-setup.md` and test on the phone; then Phase 4 (generateItinerary and the other business functions on the server, push notifications, scheduled jobs).

### 2026-12-18 — Phase 2: Database, real accounts, saved data

- **Who:** Gerard
- **Time:** 12:03 PM ET – (add the end time after testing on Back4App; not yet in the total)
- **Goal:** Real sign-up/login/reset with Parse, all 16 classes with permissions, and app data saved to Back4App.
- **Prompts used:**
  1. "whats next"
  2. "sure, lets et this up and log my hours to 10"
- **What got done:**
  - Cloud Code: `setupDatabase` (16 classes, class permissions, indexes, Admin role, sample places), 17 data functions with owner/member checks, trip ACLs that update when members join or leave, security triggers (private users, `disabled` locked, disabled users can't log in).
  - App: Parse client (public keys only), login/registration/forgot password on Parse, saved session restore, every change saved through a Cloud Function in order, "Not saved" message with automatic reload if a save fails. Sample mode kept for tests.
  - Tests: 41-check integration test against a real Parse Server 7 + Postgres run on the computer, 6 unit tests, live-mode test of the app's sync code; 42 app tests still pass. `tsc`, lint and the Android bundle pass.
  - Wrote `docs/phase2-setup.md` (upload Cloud Code, one command to create the database, test steps).
  - Checklist: merged 99 tasks into 43; logged hours per task.
- **Problems and solutions:**
  | Problem | Solution |
  | --- | --- |
  | Parse makes a new row's id on the server, but screens open a new trip right away | App gives each new row its own id, saved as `clientId`; functions find rows by `clientId` or `objectId` |
  | Running the reducer twice made different random ids | Store computes the next state once and saves exactly that |
  | Parse SDK needs Node's `crypto` for ids, which React Native lacks | `metro.config.js` points `crypto` to a small shim using `expo-crypto` |
  | Couldn't test against MongoDB: its download host is blocked in Claude's sandbox | Ran Parse Server on Postgres (embedded-postgres from npm) instead; Back4App uses MongoDB, so indexes try the MongoDB `_p_` name first, then the plain name |
  | `_User` beforeSave wrongly blocked sign-up | Compare `disabled` with the original value instead of checking `dirty()` |
  | Parse refused index keys on `createdAt` | Removed them; Parse already indexes `createdAt` |
  | AsyncStorage has no native module in Jest | Jest setup file uses the library's mock |
- **Commits:** `feat: Phase 2 database, Parse auth and saved data`
- **Next:** Follow `docs/phase2-setup.md`, run the step 6 tests on the phone, then the APIs phase (shared API helper first).

### 2026-12-12 to 2026-12-16 — Phase 1: Setup on Gerard's computer

- **Who:** Gerard
- **Time:** 8.0 h over several sessions (total reported by Gerard)
- **Goal:** Get the project running on a real computer and phone.
- **What got done:**
  - GitHub repo pushed; Back4App app created; App ID and JS key in `app/.env`.
  - Firebase project and `google-services.json`; `eas init`; EAS development build installed on the phone.
  - First real remote push received on the phone.
  - Ran the app with Expo Go and the development build; checked API terms and quotas.
  - Checklist review and merge.
- **Problems and solutions:**
  | Problem | Solution |
  | --- | --- |
  | npm `EEXIST` / `EACCES` errors | `sudo chown -R $(id -u):$(id -g) ~/.npm` fixed the npm cache owner |
  | "package.json does not exist" | Ran commands from the home folder; `cd ~/Desktop/tripsmart/app` first |
  | iPhone camera said "No usable data found" | The QR code was for the development build; `npx expo start --go` for Expo Go |
  | Claude couldn't open Back4App (browser extension not connected) | Created the app by hand |
- **Next:** Phase 2 (database and real accounts).

### 2026-12-11 — Phase 5 (early): All 30 screens on sample data

- **Who:** Gerard
- **Time:** 10:36–11:00 PM ET (0.4 h)
- **Goal:** Build real UI for all 30 screens so the full app can be tapped through before the backend exists.
- **Prompts used:**
  1. "create the code for expo" (then chose "All 30 screens")
- **What got done:**
  - Shared foundation: types, sample data (dates relative to today), app store with actions named after the Cloud Functions, a simulated API hook with loading, error and retry.
  - Business logic in `src/lib/`: budget totals, 80% warning and pace meter; packing rules and merge; itinerary generation (scoring, 2 km grouping, rain-first indoor, 09:00–19:00 slots), optimize and rain-swap; holidays; money in cents with USD/EUR.
  - Components: trip pass with the dotted world map, cards, buttons, chips, fields, banners, loading/empty/error states, day picker, activity cards, trip form.
  - All 30 screens built from the screen map and wireframes, with the four states, accessibility labels and 44 px touch targets.
  - Generated the dotted world map image from world-atlas land data.
  - Testing tools: "Simulate API failure" switch (acceptance test 9) and the push test on Settings.
  - Tests: 30 screen render tests + 2 behavior tests + 10 logic tests = 42 passing. `tsc`, `expo lint` and an Android bundle pass.
- **Problems and solutions:**
  | Problem | Solution |
  | --- | --- |
  | React compiler lint flagged a synchronous state reset in the query hook | Results are tagged with their inputs; the hook reports loading until a matching result arrives |
  | Lint flagged reading the clock during render (Alerts) | Read it once per mount with a state initializer |
  | Jest couldn't resolve `@/assets/...` images | Added a Jest moduleNameMapper matching tsconfig paths |
  | expo-notifications has no native module under Jest | Mocked it in the render test only |
  | A logic test expected Jerónimos for the rain-swap | The rule correctly picks the higher-scoring Coach Museum; fixed the test |
  | Map needs native MapLibre | Built a positional plot with the same data; MapLibre swap planned for Phase 5 |
- **Commits:** `feat(app): build all 30 screens with sample data, business logic and tests`
- **Next:** Create the Back4App app, development build + first push (Phase 1), then Phase 2 (auth and database).

### 2026-12-11 — Phase 1: Development build setup

- **Who:** Gerard
- **Time:** 10:27–10:35 PM ET (0.1 h)
- **Goal:** Prepare the project for an EAS development build on a physical phone, with push ready to test.
- **Prompts used:**
  1. "Make an Expo development build on a physical phone"
- **What got done:**
  - Installed `expo-dev-client` and `expo-notifications` (SDK 58 versions).
  - Added `eas.json` (development, preview, production profiles), app IDs `com.tripsmart.app`, and the notifications plugin.
  - Added `app.config.js`, which includes `google-services.json` for Android push once the file exists.
  - Added `src/lib/push.ts` (permission, Android channel, Expo push token) following Expo's SDK 58 push setup guide.
  - Added a temporary push test card on Profile › Settings: get the token, share it, see received pushes.
  - Wrote `docs/dev-build.md`: Firebase setup, EAS build, install, first push test, troubleshooting.
  - Checks passed: `tsc --noEmit`, `expo lint`, Android bundle, and a local `expo prebuild` for Android (config plugins run cleanly).
- **Problems and solutions:**
  | Problem | Solution |
  | --- | --- |
  | Claude can't log in to Expo or reach the phone | Project prepared and verified; build steps documented for the team to run |
  | Android push needs Firebase files in the build | `app.config.js` adds `google-services.json` automatically when present; guide puts Firebase before the first build |
  | `.gitignore` blocked `google-services.json` | Expo's guide says it's safe to commit (public identifiers); now ignored: only the private service-account key |
  | Linter couldn't resolve `Notifications.AndroidImportance` | Imported `AndroidImportance` by name |
  | `expo prebuild` rewrote the run scripts to local builds | Restored `expo start` scripts and added `build:dev:android` / `build:dev:ios` |
- **Commits:** `feat(app): prepare EAS development build and push token test`
- **Next:** Run `eas init`, set up Firebase, build, install on a phone, and send a test push from expo.dev/notifications.

### 2026-12-11 — Phase 1: Back4App plan check and Expo project

- **Who:** Gerard
- **Time:** 10:04–10:20 PM ET (0.3 h)
- **Goal:** Check Back4App's job limits and scaffold the Expo app.
- **Prompts used:**
  1. "Create Back4App app and check the plan supports scheduled jobs"
  2. "Create Expo project (Expo Router + TypeScript)"
- **What got done:**
  - Checked Back4App pricing: the free plan includes 1 Cloud Code Job; MVP ($15/month) includes 3.
  - Created the Expo app with `create-expo-app` (SDK 58, Expo Router, TypeScript strict) in `app/`.
  - Added the Boarding Pass theme (`src/constants/theme.ts`) and Red Hat Display fonts.
  - Built the navigation: splash, onboarding, auth stack, 5 bottom tabs, nested stacks for Explore, Trips and Profile.
  - Added all 30 screens from the screen map as placeholders that link to the screens they open.
  - Checks passed: `tsc --noEmit`, `expo lint`, and an Android bundle with `expo export`.
- **Problems and solutions:**
  | Problem | Solution |
  | --- | --- |
  | Creating the Back4App app needs the team's own account | Still to do: sign in at back4app.com and create the app manually, or connect a browser for Claude |
  | Back4App free plan allows 1 Cloud Code Job; the spec needs 2 scheduled jobs | Schedule one in Back4App, run the other from a GitHub Actions cron (allowed by the spec), or upgrade to MVP |
  | Expo SDK 58 is newer than Claude's training data | Checked the installed package typings instead of writing from memory |
  | `Tabs` from `expo-router` is deprecated in SDK 58 | Import from `expo-router/js-tabs` |
  | Tab icon color is `ColorValue`, which Feather icons don't accept as-is | Named `TabIcon` component that passes string colors through |
  | `expo install` couldn't reach Expo's version server from Claude's sandbox | Used offline mode, which reads the versions bundled with the SDK |
  | Template shipped its own `.git` folder inside `app/` | Removed it so the app is part of the main repo |
- **Commits:** `feat(app): scaffold Expo app with theme, navigation and 30 placeholder screens`
- **Next:** Create the Back4App app, then make an Expo development build and send a real push to a phone.

### 2026-12-11 — Phase 0: Planning and documentation

- **Who:** Gerard
- **Time:** 6:51–8:05 PM ET (1.2 h)
- **Goal:** Produce every planning item the spec requires before writing code.

**Timeline**

| Time (ET) | Step | Output |
| --- | --- | --- |
| 6:51 | Shared the spec, asked for ideas | Theme options, feature ideas, risk list, team split |
| 7:06 | Asked for a recommendation | Picked Boarding Pass theme + 3 signature features (rain-swap itinerary, holiday warnings, budget pace meter) |
| 7:07 | Colors | First palette proposal |
| 7:09 | Shared a boarding pass image, asked for its exact colors and dotted globe | Sampled colors: #4462FF, #5772FF, #081339, #FFFFFF, #ECEFFF; dotted world map style |
| 7:10 | Kept the two warning colors | Added #E5533D (coral, warnings) and #1F9E8F (teal, success) |
| 7:12 | Checklist | 99-task project checklist sheet |
| 7:19 | Screen map | Screen map doc: navigation diagram, 30 mobile + 8 admin screens, deep links |
| 7:26 | "Use all free APIs" | Added free API coverage section; chose OpenFreeMap for map tiles |
| 7:30 | Wireframes | 6 key screens on a design canvas |
| 7:35 | "Both American and euro currency" | USD/EUR switch and dual amounts in wireframes |
| 7:40 | Database schema | Schema doc: 16 classes, 25 indexes, access summary, money rules |
| 7:43 | API inventory, all free and easy to implement | API inventory doc with example calls and a shared Cloud Code helper |
| 7:47 | Permissions matrix | Permissions doc: roles, CLPs, ACLs, function guards, 10 security tests |
| 7:50 | Business rules | Business rules doc: itinerary, rain-swap, budget, packing, notifications |
| 7:53 | CLAUDE.md | Project rules file for Claude Code |
| 7:54 | Asked what to submit | Submission list for planning and final hand-in |
| 8:00 | Implementation plan | 9-phase plan, 20 h, risks, Git workflow, work split |
| 8:02 | Development log | This file |

**Prompts used**

1. "[attached spec] I just need ideas first, then we will work together on everything"
2. "what would you recommend"
3. "what colors are you thinking"
4. "[boarding pass image] I want these exact colors and style of the globe"
5. "i like those 2 warning colors as well"
6. "perfect, lets create a checklist"
7. "lets start the screen map"
8. "make sure to use all free APIs"
9. "Wireframes for key screens"
10. "were doing both american and euro currency"
11. "Database schema (15 classes, pointers, indexes)"
12. "API inventory (6 travel APIs + Expo Push, quotas, attribution) Make sure they are all free and easy to implement into the source code."
13. "Permissions matrix (class permissions, ACLs, admin role)"
14. "Business rules doc (itinerary, budget, packing, notifications)"
15. "Write CLAUDE.md (stack, rules, architecture, conventions)"
16. "what files should i Download to submit"
17. "write the last one"
18. "Start development log (time, prompts, problems, solutions)"

**Problems and solutions**

| Problem | Solution |
| --- | --- |
| OpenStreetMap's own tile servers don't allow heavy app use | Switched map tiles to OpenFreeMap (free, no key, no request limits); needs MapLibre in the Expo dev build |
| Nager.Date moved: date.nager.at now redirects to nagerholidays.com | Use the new `/api/v4/Holidays/{CountryCode}/{Year}` endpoint with a fallback to the old URL; test on day one |
| Wikipedia added rate limits for anonymous API requests in 2026 | Call it only from Cloud Code, send a descriptive User-Agent, cache results 7 days |
| Open-Meteo free tier is non-commercial only | Fine for a class project; credit "Weather data by Open-Meteo.com" |
| Spec's 14 classes didn't cover API monitoring or the admin action log | Added `ApiLog` and `AdminLog` (16 classes total; checklist said 15) |
| `sendPushNotification` must be a Cloud Function, but normal users must not send pushes | Defined it as a Cloud Function that only accepts master-key calls or Admins |
| App needs both USD and EUR | Each trip has one currency; each expense stores its paid currency, the rate and the converted cents; USD/EUR switch is display-only |
| Parse makes new users publicly readable by default | `beforeSave` on `_User` sets each user's ACL to themselves only |
| Push and scheduled jobs are the riskiest parts | Moved a real push test to Phase 1; GitHub Actions cron as the fallback scheduler |

**Decisions made**

- Theme: Boarding Pass with a dotted world map; font Red Hat Display.
- APIs: Open-Meteo forecast + geocoding, MediaWiki, Frankfurter, Nager.Date, Overpass (all 6), OpenFreeMap tiles, Expo Push.
- Currencies: USD and EUR, stored as integer cents.
- Numbers chosen (editable): rain = 60%+ chance, group attractions within 2 km, max trip 14 days, reminders at 9:00 AM ET.

**Deliverables**

- Project checklist (sheet)
- Screen map (doc)
- Wireframes (design canvas)
- Database schema (doc)
- API inventory (doc)
- Permissions matrix (doc)
- Business rules (doc)
- Implementation plan (doc)
- CLAUDE.md
- This dev log

- **Commits:** none yet (repo not created)
- **Next:** Phase 1 — create the Git repo, add CLAUDE.md and `/docs`, scaffold the Expo app, make a development build and send a real push to a phone.

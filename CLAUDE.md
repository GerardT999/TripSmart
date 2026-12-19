# TripSmart — CLAUDE.md

Smart travel planner and trip companion. Student group project: Expo mobile app + Back4App (Parse Server) backend + React web admin panel.

Read this file before every task. When something here conflicts with a request, ask before acting.

## How we work with Claude

1. **Plan before editing.** For any task, first propose a short plan: files to touch, what changes, how to test. Wait for approval before writing code.
2. **One phase at a time.** Build only the phase or feature asked for. Do not start the next phase or "improve" unrelated code.
3. **Test every change.** Run the relevant tests or the manual check listed in the task before saying it's done. Say exactly what you ran and what happened.
4. **Small commits.** Commit after each working milestone with a message like `feat(budget): add 80% warning`. Never commit secrets, `.env` files or build output.
5. **Keep the dev log.** After each session, append to `docs/dev-log.md`: date, time spent, prompts used, problems hit, how they were solved.
6. **Show diffs.** Summarize what changed per file so a teammate can review it.
7. **Don't guess APIs.** If unsure how an Expo, Parse or third-party API works, say so and check the docs instead of inventing calls.

## Stack

| Part | Technology |
| --- | --- |
| Mobile | Expo (React Native), Expo Router, TypeScript (strict) |
| Backend | Back4App / Parse Server, JavaScript Cloud Code |
| Admin | React web app (Vite + TypeScript), Parse JS SDK |
| Maps | MapLibre (`@maplibre/maplibre-react-native`) with OpenFreeMap tiles |
| Push | Expo Notifications + Expo Push API, sent from Cloud Code |
| Testing | Jest for Cloud Code logic, manual device tests for the app |
| Device | Expo development build on a physical phone (required for push and MapLibre) |

## Repository layout

```
/app            Expo app, SDK 58 (see app/AGENTS.md for Expo rules)
  /src/app      Routes: index (splash), onboarding, (auth), (tabs)/{home,explore,trips,alerts,profile}, attraction/[id], currency
  /src/components   Shared UI (PlaceholderScreen now; TripPass, AlertBanner, EmptyState, ErrorState later)
  /src/lib      parse.ts (client init), api.ts (Cloud Function wrappers), format.ts (money, dates)
  /src/constants/theme.ts   Colors, Fonts, Spacing, Radius, TouchTarget
/cloud          Back4App Cloud Code
  main.js       Registers all functions, triggers and jobs
  /functions    One file per feature: trips.js, itinerary.js, budget.js, packing.js, members.js, admin.js
  /triggers     beforeSave / afterSave hooks
  /jobs         dailyTripReminders.js, weatherChecks.js, checkPushReceipts.js
  /lib          callApi.js, guards.js, tripAcl.js, push.js, money.js, geo.js
  /tests        Jest tests for pure logic (scoring, grouping, budget, packing)
/admin          React admin panel (8 screens)
/docs           Planning docs exported as Markdown, dev-log.md, test-results.md
```

## Architecture

```
Mobile app / Admin panel
   → Parse SDK (signed-in session)
      → Cloud Functions (checks: user, trip access, admin role)
         → Back4App database
         → External APIs (via cloud/lib/callApi.js, cached in APICache)
Scheduled jobs → Expo Push API → registered devices
```

- The app **reads** some classes directly (ACLs filter rows) but **never writes trip data directly**. All trip, itinerary, expense, packing and member changes go through Cloud Functions.
- External APIs are called **only from Cloud Code**, never from the app (except map tiles, which MapLibre loads).
- Trip is the center of the data model: every trip record points to one Trip.

## Live and sample mode

- With the Back4App App ID and JS key in `app/.env`, the app runs in **live** mode: data loads from `getMyData`, and every change is applied to the screen, then saved by a Cloud Function through `app/src/state/sync.ts`, in order. Screens dispatch actions; they never call Parse directly.
- Without keys (and in Jest) it runs in **sample** mode on `src/data/mock.ts`.
- New app-created rows carry a `clientId` (the app's id). Cloud Functions find rows by `clientId` or `objectId` (`findByKey`).
- Adding a new kind of change: add the reducer case, a `syncAction` case, the Cloud Function with an access check, and a check in `cloud/tests/integration.js`.

## Backend map (Phase 4)

- Alerts go through `cloud/lib/push.js` `notifyUser()` only: it saves the Notification row, respects opt-outs and dedupe keys, and pushes through Expo.
- Planning rules live twice, kept identical: `app/src/lib/{itinerary,packing,budget}.ts` (sample mode, previews) and `cloud/lib/planner.js` (live). Change both together, with tests on both sides.
- Admin functions start with `requireAdmin(request)`. Every change calls `logAdmin()`.
- Every external call goes through `cloud/lib/callApi.js` (cache, timeout, rate limits, ApiLog, simulated failure).

## Security rules (never break these)

- **Never** put the Parse master key, or any privileged credential, in `/app` or `/admin`. Clients use only the App ID and JavaScript key.
- Every privileged Cloud Function starts with a guard from `cloud/lib/guards.js`: `requireUser`, `requireTripAccess(request, tripId, { ownerOnly })` or `requireAdmin`.
- Trip-not-found and no-access return the **same error** ("Trip not found.") so trip ids can't be probed.
- Only trip owners manage members. Members get access only after accepting.
- Validate every input on the server: types, allowed values, ranges. Never trust values from the client, including `user` fields — use `request.user`.
- Admin checks happen on the server. Hiding a button in the admin UI is never the only protection.
- Broadcasts and account disabling require `confirm: true` and write an `AdminLog` row.
- New rows always get an ACL. Public read/write is always off (except Destination/Attraction public read).
- `sendPushNotification` accepts only master-key calls or Admins.

## Data model (16 classes)

_User, UserPreferences, DeviceToken, Destination, Attraction, Favorite, Trip, TripMember, ItineraryDay, Activity, Expense, PackingItem, Notification, APICache, ApiLog, AdminLog. Admins are in the `Admin` role. Global settings live in Parse Config.

Full fields, indexes and permissions: `docs/database-schema.md` and `docs/permissions-matrix.md`.

## Money and currency

- Supported currencies: **USD and EUR**.
- Store money as **integer cents** in fields ending in `Minor` (`budgetMinor`, `amountMinor`, `convertedMinor`, `spentMinor`), always with a `currency` field. Never store decimals.
- Each expense saves `rate`, `rateDate` and `convertedMinor` (in the trip currency) once, using the Frankfurter rate for the day it was paid. Old totals never change when rates move.
- `convertedMinor = Math.round(amountMinor * rate)`. Round once per expense.
- Format money only in `app/lib/format.ts` (`formatMoney(minor, currency)`), never by hand in screens.
- The USD/EUR switch converts for display only.

## External APIs

All free, no API keys. Use `callApi(provider, url, options)` from `cloud/lib/callApi.js` for every call — it handles timeouts, caching, logging, stale fallbacks and the "simulate API failure" switch.

| Provider key | Service | Cache |
| --- | --- | --- |
| `open-meteo` | Forecast | 3 h |
| `geocoding` | Open-Meteo Geocoding | 30 days |
| `mediawiki` | Wikipedia Action API (send a descriptive User-Agent) | 7 days |
| `frankfurter` | Exchange rates | latest 6 h, past dates 1 year |
| `nager` | Public holidays (`nagerholidays.com/api/v4`, fallback `date.nager.at/api/v3`) | 30 days |
| `overpass` | OpenStreetMap points of interest (20 s timeout) | 7 days |

- Show "Updated X ago" from the cached `fetchedAt` wherever API data appears.
- Show each provider's attribution line under its data (see `docs/api-inventory.md`).
- Empty results are not errors: return an empty list and let the screen show its empty state.

## Business rules (summary)

Full rules: `docs/business-rules.md`. Key numbers:

- Itinerary: score = 3 × interest matches + 2 if favorited + 1 if on Wikipedia. Group within 2 km (widen to 4 km). Daily limit 2–6, default 4. Days 09:00–19:00, 30 min travel gap. No duplicate attractions, no overlaps. Rainy = precipitation ≥ 60% or rain code → indoor first. Max trip length 14 days.
- Budget: recalc after every add/edit/delete. 80% warning once (`budgetWarningSentAt`).
- Packing: never delete `manual` items; regenerate removes only unticked `suggested` items that no longer match.
- Notifications: dedupe key → opt-out → active devices → send → record. Always save a Notification row.

## Mobile conventions

- Expo SDK 58. Expo changes APIs every release: check the SDK 58 docs before using an Expo or React Native API, never write it from memory. Examples already hit: bottom tabs import from `expo-router/js-tabs` (the `Tabs` export from `expo-router` is deprecated), and tab icon colors are `ColorValue`, not `string`.
- Add packages with `npx expo install <package>` so versions match the SDK.
- Before calling a task done, run `npm run typecheck`, `npm run lint` and `npm test` in `/app`. Add a render test in `__tests__/screens.test.tsx` for any new screen and a logic test for any new rule.
- Screens currently read sample data from `src/state/AppStore.tsx` and `src/hooks/useMockQuery.ts`. When connecting the backend, replace store actions and `useMockQuery` bodies with Cloud Function calls (`src/lib/api.ts`); keep the screens' loading, empty and error states.
- Business logic in `src/lib/` (budget, packing, itinerary) is the reference for the Cloud Functions in Phase 4: port it, don't rewrite it.
- TypeScript strict. No `any` unless commented why.
- Routes follow `docs/screen-map.md` (30 screens). One screen per route file; shared pieces go in `/components`.
- Every data screen handles **four states**: loading, empty, error/offline with a Retry button, and data.
- Call Cloud Functions only through typed wrappers in `app/lib/api.ts`.
- Deep links use `data.url` from the push payload; if signed out, save the link, log in, then open it.
- Touch targets at least 44 × 44. Every icon-only button has an `accessibilityLabel`.
- No emoji in UI. Icons are line icons.

## Theme (Boarding Pass)

Use tokens from `app/src/constants/theme.ts`; never hard-code colors in screens.

| Token | Hex | Use |
| --- | --- | --- |
| `passBlue` | `#4462FF` | Primary, trip pass background, buttons |
| `mapDots` | `#5772FF` | Dotted world map, secondary blue |
| `inkNavy` | `#081339` | Text, dividers, barcode |
| `stubWhite` | `#FFFFFF` | Cards, ticket stub |
| `watermark` | `#ECEFFF` | Subtle fills, watermarks |
| `alertCoral` | `#E5533D` | Warnings: rain, 80% budget, errors (small elements only) |
| `runwayTeal` | `#1F9E8F` | Success: confirmed, packed, on pace (small elements only) |

Font: **Red Hat Display** — 900 for city codes and big numbers, 500 for labels, 400 for body text.

## Cloud Code conventions

- CommonJS (`require` / `module.exports`), async/await, no callbacks.
- One feature per file in `/functions`; shared helpers in `/lib`. Keep pure logic (scoring, grouping, packing rules, budget math) in plain functions so Jest can test them without Parse.
- Use `{ useMasterKey: true }` only inside Cloud Code, after a guard has passed.
- Errors: throw `Parse.Error` with a short message a user can read. Never return stack traces or secrets.
- Function names match the spec: `generateItinerary`, `calculateTripBudget`, `convertCurrency`, `recommendAttractions`, `checkWeather`, `generatePackingList`, `inviteTripMember`, `sendPushNotification`, `getTripSummary`, `optimizeItinerary`.

## Naming

- Files: `camelCase.ts` for logic, `PascalCase.tsx` for components.
- Parse classes: `PascalCase`. Fields: `camelCase`. Money fields end in `Minor`.
- Dates: store as Parse `Date`; pass between client and server as ISO strings (`YYYY-MM-DD` for dates).
- Branches: `feature/<short-name>`, `fix/<short-name>`.

## Commands

```bash
# Mobile
cd app && npm install
npx expo start --dev-client          # run against the development build
eas build --profile development       # build the dev client for a physical phone

# Cloud Code
cd cloud && npm install && npm test   # Jest tests for pure logic
b4a deploy                            # deploy Cloud Code with the Back4App CLI

# Admin
cd admin && npm install && npm run dev
```

## Environment

- `app/.env`: `EXPO_PUBLIC_PARSE_APP_ID`, `EXPO_PUBLIC_PARSE_JS_KEY`, `EXPO_PUBLIC_PARSE_SERVER_URL` only.
- `admin/.env`: `VITE_PARSE_APP_ID`, `VITE_PARSE_JS_KEY`, `VITE_PARSE_SERVER_URL` only.
- Master key: Back4App dashboard and the external scheduler's secret store only.
- Keep `.env.example` files up to date with variable names and no values.

## Definition of done

A task is done when: it matches the docs in `/docs`, the four screen states work, server checks are in place, tests or manual checks pass, the dev log is updated, and the change is committed.

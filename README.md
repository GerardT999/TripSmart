# TripSmart

Smart travel planner and trip companion. Discover destinations, plan trips, generate day-by-day itineraries, track expenses in USD and EUR, build packing lists, plan with friends and get push alerts for trip reminders, rain, budget, invitations and finished itineraries.

Student project built with Expo, Back4App (Parse Server) and a React admin panel, developed with Claude Code.

## What's in it

| Part | Folder | Summary |
| --- | --- | --- |
| Mobile app | `app/` | Expo + React Native + Expo Router + TypeScript. 30 screens, Boarding Pass theme |
| Backend | `cloud/` | Back4App Cloud Code: 16 classes with permissions and ACLs, 50 Cloud Functions (10 of them from the spec), 2 scheduled jobs, push through Expo |
| Admin | `admin/` | React (Vite) web app, 8 screens, Admin role checked on the server |
| Docs | `docs/` | Planning docs, setup guide, test results, development log, demo script |
| Job scheduler | `.github/workflows/` | Runs the second daily job (Back4App's free plan schedules one) |

## Requirements from the spec

| Requirement | Where |
| --- | --- |
| 30 mobile screens | `app/src/app/`, listed in `docs/screen-map.md` |
| 8 admin screens | `admin/src/pages/` |
| 5+ free travel APIs | Open-Meteo Forecast, Open-Meteo Geocoding, MediaWiki, Frankfurter, Nager.Date, Overpass (6), plus OpenFreeMap tiles and Expo Push. `docs/api-inventory.md` |
| 8+ Cloud Functions from the spec | 10: generateItinerary, optimizeItinerary, calculateTripBudget, convertCurrency, recommendAttractions, checkWeather, generatePackingList, inviteTripMember, sendPushNotification, getTripSummary |
| 2 scheduled jobs | `dailyTripReminders` (Back4App), `dailyWeatherCheck` (GitHub Actions) in `cloud/functions/jobs.js` |
| Real remote push with history | `cloud/lib/push.js` (Expo Push API, receipts, opt-outs, de-duplication); Notification class; Alerts screen and admin history |
| Auth, permissions, ACLs | Parse users; class-level permissions in `cloud/lib/schema.js`; trip ACLs in `cloud/lib/access.js`; `docs/permissions-matrix.md` |
| Money as integer cents | `*Minor` fields with currency; rate of the day saved per expense |
| Loading, empty, error, retry states | `app/src/components/states.tsx`, `useRemote`; admin `View` |
| 10+ hours documented | `docs/dev-log.md` |

## Setup and deployment

Full steps: **[docs/back4app-setup.md](docs/back4app-setup.md)**. In short:

1. **Keys.** Copy `app/.env.example` to `app/.env` and `admin/.env.example` to `admin/.env`; fill in the Back4App App ID and JavaScript key. Never put the master key in these files.
2. **Cloud Code.** Upload `cloud/main.js` and the `functions`, `lib` and `triggers` folders to Back4App › Cloud Code, then Deploy.
3. **Database.** In Back4App's API Console (master key on) run `functions/setupDatabase`, then `functions/grantAdmin` with your email.
4. **Jobs.** Schedule `dailyTripReminders` on Back4App; add `B4A_APP_ID` and `B4A_MASTER_KEY` as GitHub Actions secrets for `dailyWeatherCheck`.
5. **Mobile.** `cd app && npm install && npx expo start` and open it in the development build (push needs it; Expo Go works for everything else).
6. **Admin.** `cd admin && npm install && npm run dev`, then open http://localhost:5173.

Without keys in `app/.env`, the app runs on sample data (that's also how its tests run).

## Tests

| Command | What it runs | Last result |
| --- | --- | --- |
| `cd app && npm test` | Every screen renders; business rules | 42 passed |
| `cd cloud && npm test` | Validation, API parsers, planning rules | 16 passed |
| `cd cloud && npm run test:integration` | Real Parse Server + Postgres on your computer with our Cloud Code and sample API replies | 115 passed |
| `PARSE_TEST_SERVER=… npx jest live` | The app's own sync code against that server | 3 passed |

Details and the acceptance test checklist: [docs/test-results.md](docs/test-results.md).

## Docs

- [Final setup guide](docs/back4app-setup.md)
- [Screen map / screen inventory](docs/screen-map.md)
- [Database schema](docs/database-schema.md)
- [API inventory](docs/api-inventory.md)
- [Permissions matrix](docs/permissions-matrix.md)
- [Business rules](docs/business-rules.md)
- [Implementation plan](docs/implementation-plan.md)
- [Cloud Code and jobs](cloud/README.md)
- [Test results](docs/test-results.md)
- [Development log](docs/dev-log.md)
- [Demo video script](docs/demo-script.md)
- [Submission checklist](docs/submission-checklist.md)

Wireframes are on the shared design canvas; export them as PDF for submission.

## Credits

Weather data by Open-Meteo.com · City search by Open-Meteo.com · Text and photos from Wikipedia · Exchange rates: Frankfurter · Holidays from Nager.Date · Places © OpenStreetMap contributors · Map: OpenFreeMap © OpenMapTiles Data from OpenStreetMap · Push by Expo.

## Team

| Name | Area |
| --- | --- |
| Gerard | |
| | |

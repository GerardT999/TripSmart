# TripSmart mobile app

Expo SDK 58, Expo Router, TypeScript (strict). All 30 screens from `docs/screen-map.md` are built and run on **sample data** until the Back4App backend is connected (Phases 2–4).

## Run it

```bash
npm install
npm run build:dev:android # once: development build on EAS (see ../docs/dev-build.md)
npx expo start            # then open the TripSmart app on the phone
```

Everything except the push test also works in Expo Go.

## Checks

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # expo lint
npm test            # 42 tests: every screen renders + business-logic rules
```

## Structure

| Path | What |
| --- | --- |
| `src/app/` | The 30 screens (Expo Router routes) |
| `src/components/` | Shared UI: `ui.tsx` (buttons, cards, fields, banners…), `states.tsx` (loading/empty/error), `TripPass`, `TripForm`, `ActivityCard`, `DayPicker`, `places.tsx`, `PushTestCard` |
| `src/state/AppStore.tsx` | In-memory store with sample data; each action is named after the Cloud Function that replaces it |
| `src/hooks/useMockQuery.ts` | Simulated API call with loading, error and retry |
| `src/lib/` | Business logic: `budget`, `packing`, `itinerary` (generation, rain-swap, optimize), `money`, `dates`, `holidays`, `weather`, `geo`, `recommend`, `validation`, `push` |
| `src/data/` | Types and sample data (`mock.ts`) |
| `src/constants/theme.ts` | Boarding Pass colors, fonts, spacing |
| `__tests__/` | Jest tests |

## Try these in the app

- **Home:** the Lisbon trip starts in 3 days; a rain alert offers a swap.
- **Trips › New York food weekend › Budget:** trip in progress, over 80%, "Over pace".
- **Trips › Lisbon › Itinerary › day 3:** rainy day; Edit shows the rain-swap (Belém Tower → Coach Museum).
- **Add an expense in USD** on the Lisbon trip: it converts to EUR at a saved rate.
- **Profile › Settings › Simulate API failure:** screens show their error and retry states.
- **Profile › Settings › Push test:** get the phone's push token (development build only).

Sample data resets when the app restarts. Dates are relative to today, so the demo always looks current.

Add packages with `npx expo install <package>` so versions match SDK 58. See `AGENTS.md` for Expo-specific rules.

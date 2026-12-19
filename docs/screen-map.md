# TripSmart screen map

Dec 11, 2026 · @Gerard

## Navigation structure

TripSmart opens on Splash, sends signed-out users through onboarding and the auth stack, and puts signed-in users on 5 bottom tabs: Home, Explore, Trips, Alerts and Profile. Trip details is the hub: every trip tool (itinerary, map, weather, budget, packing, companions) opens from it.

> Diagram: TripSmart navigation · launch flow and 5 tabs. See the online doc or its PDF export.

- **Launch:** Splash checks the saved session. First launch goes to Onboarding, signed-out goes to Login, signed-in goes to Home.
- **Auth stack:** Login, Registration, Forgot password. No tab bar.
- **Home tab:** Home only. Its trip cards open Trip details in the Trips tab.
- **Explore tab:** Explore → Destination search → Destination details → Attractions → Attraction details. Destination details also opens Weather and "Plan a trip here" (Create trip).
- **Trips tab:** My trips → Create trip or Trip details. Trip details opens Edit trip, Itinerary, Map, Weather, Budget dashboard, Currency converter, Packing checklist and Travel companions.
- **Alerts tab:** Notification center. Each alert deep-links into a trip screen.
- **Profile tab:** Profile → Settings and Favorites.

## Mobile screen inventory

All 30 required screens, with their Expo Router file. `[tripId]` and `[id]` are route parameters.

| # | Screen | Route (app/) | Opened from | Data and Cloud Functions | External APIs |
| --- | --- | --- | --- | --- | --- |
| 1 | Splash | index.tsx | App launch | Parse session check | — |
| 2 | Onboarding | onboarding.tsx | Splash (first launch) | Saves onboarding-seen flag locally | — |
| 3 | Login | (auth)/login.tsx | Splash, Onboarding | Parse login | — |
| 4 | Registration | (auth)/register.tsx | Login | Parse signUp, UserPreferences | — |
| 5 | Forgot password | (auth)/forgot-password.tsx | Login | Parse password reset email | — |
| 6 | Home | (tabs)/home.tsx | Tab | Next trip pass, getTripSummary, recommendAttractions | — |
| 7 | Explore | (tabs)/explore/index.tsx | Tab | Destination, Favorite | MediaWiki |
| 8 | Destination search | (tabs)/explore/search.tsx | Explore | Destination, APICache | Open-Meteo Geocoding |
| 9 | Destination details | (tabs)/explore/\[id\].tsx | Search, Explore, Favorites | Destination, Favorite | MediaWiki, Nager.Date, Open-Meteo |
| 10 | Attractions | (tabs)/explore/\[id\]/attractions.tsx | Destination details | Attraction, recommendAttractions | Overpass |
| 11 | Attraction details | attraction/\[id\].tsx | Attractions, Itinerary, Map | Attraction, Favorite | MediaWiki |
| 12 | Favorites | (tabs)/profile/favorites.tsx | Profile, Explore | Favorite | — |
| 13 | My trips | (tabs)/trips/index.tsx | Tab | Trip, TripMember (upcoming and past) | — |
| 14 | Create trip | (tabs)/trips/new.tsx | My trips, Destination details | Trip, TripMember (owner) | Open-Meteo Geocoding |
| 15 | Trip details | (tabs)/trips/\[tripId\]/index.tsx | My trips, Home, alerts | getTripSummary | Nager.Date |
| 16 | Edit trip | (tabs)/trips/\[tripId\]/edit.tsx | Trip details | Trip (owner only) | — |
| 17 | Itinerary | (tabs)/trips/\[tripId\]/itinerary/index.tsx | Trip details, alert | ItineraryDay, Activity | Nager.Date (holiday warnings) |
| 18 | Generate itinerary | (tabs)/trips/\[tripId\]/itinerary/generate.tsx | Itinerary | generateItinerary | Overpass, Open-Meteo |
| 19 | Edit itinerary | (tabs)/trips/\[tripId\]/itinerary/edit.tsx | Itinerary, rain alert | Activity, optimizeItinerary | — |
| 20 | Map | (tabs)/trips/\[tripId\]/map.tsx | Trip details, Itinerary | Activity, Attraction | OpenFreeMap tiles |
| 21 | Weather | (tabs)/trips/\[tripId\]/weather.tsx | Trip details, Destination details, alert | checkWeather, APICache | Open-Meteo |
| 22 | Currency converter | currency.tsx | Trip details, Budget dashboard | convertCurrency | Frankfurter |
| 23 | Budget dashboard | (tabs)/trips/\[tripId\]/budget/index.tsx | Trip details, alert | calculateTripBudget (pace meter) | — |
| 24 | Add expense | (tabs)/trips/\[tripId\]/budget/add.tsx | Budget dashboard | Expense, convertCurrency | Frankfurter |
| 25 | Expense history | (tabs)/trips/\[tripId\]/budget/history.tsx | Budget dashboard | Expense (filters) | — |
| 26 | Packing checklist | (tabs)/trips/\[tripId\]/packing.tsx | Trip details | PackingItem, generatePackingList | Open-Meteo |
| 27 | Travel companions | (tabs)/trips/\[tripId\]/companions.tsx | Trip details, alert | TripMember, inviteTripMember | — |
| 28 | Notification center | (tabs)/alerts.tsx | Tab | Notification (mark read) | — |
| 29 | Profile | (tabs)/profile/index.tsx | Tab | \_User, UserPreferences | — |
| 30 | Settings | (tabs)/profile/settings.tsx | Profile | UserPreferences, DeviceToken (alert opt-outs) | — |

## Free API coverage

TripSmart uses all 6 free travel APIs from the spec, plus free map tiles and Expo Push, so no screen depends on a paid service. Every travel API is called from Cloud Code, cached in APICache, and none needs a secret key in the app.

| API | Cost and key | Screens | Cloud Function | Attribution and limits |
| --- | --- | --- | --- | --- |
| [Open-Meteo](https://open-meteo.com/en/docs) forecast | Free, no key | Destination details, Weather, Generate itinerary, Packing | checkWeather, generateItinerary, generatePackingList | Free tier is for non-commercial use (fine for a class project); credit Open-Meteo |
| [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) | Free, no key | Destination search, Create trip | searchDestinations (part of Explore) | Same terms as Open-Meteo |
| [MediaWiki](https://www.mediawiki.org/wiki/API:Main_page) (Wikipedia) | Free, no key | Explore, Destination details, Attraction details | Destination and attraction info | Credit Wikipedia; send a descriptive User-Agent header |
| [Frankfurter](https://frankfurter.dev/) | Free, no key, no limits | Currency converter, Add expense | convertCurrency | Credit line such as "Exchange rates: Frankfurter" appreciated, not required |
| [Nager.Date](https://date.nager.at/) | Free, no key | Destination details, Trip details, Itinerary | Holiday warnings in generateItinerary and getTripSummary | Cache per country and year |
| [Overpass / OpenStreetMap](https://wiki.openstreetmap.org/wiki/Overpass_API) | Free, no key | Attractions, Generate itinerary | recommendAttractions, generateItinerary | Credit OpenStreetMap contributors; slow and shared, so cache hard |
| [OpenFreeMap](https://openfreemap.org) tiles | Free, no key, no request limits | Map | — | Attribution required: "OpenFreeMap © OpenMapTiles Data from OpenStreetMap"; needs MapLibre in the Expo dev build |
| [Expo Push API](https://docs.expo.dev/push-notifications/overview/) | Free | Notification center, all alerts | sendPushNotification, both scheduled jobs | Not counted toward the 5 travel APIs |

Don't use tile.openstreetmap.org directly: its tile servers aren't meant for app traffic, which is why the map uses OpenFreeMap.

## Push notification deep links

Every push carries a `url` in its data, and tapping it opens that screen. The same link is saved on the Notification row, so tapping an alert in the Notification center goes to the same place.

| Alert | Sent by | Opens | Dedupe key |
| --- | --- | --- | --- |
| Trip starts in 3 days | Daily reminder job | Trip details (15) | `trip-reminder:<tripId>` |
| Rain expected tomorrow | Weather check job | Edit itinerary (19), rain-swap offer | `rain:<tripId>:<date>` |
| Spending crosses 80% | calculateTripBudget | Budget dashboard (23) | `budget80:<tripId>` |
| Trip invitation | inviteTripMember | Travel companions (27) | `invite:<tripMemberId>` |
| Itinerary ready | generateItinerary | Itinerary (17) | `itinerary:<tripId>:<runId>` |
| Admin broadcast | Admin panel | Notification center (28) | `broadcast:<id>` |

If the user isn't signed in when they tap an alert, the app saves the link, goes through Login, then opens the saved link.

## Web admin screens

The admin panel is a separate React web app (Vite). Every screen except Login calls Cloud Functions that check the Admin role on the server, and every change is written to an admin action log.

| # | Screen | Route | What it does | Server check |
| --- | --- | --- | --- | --- |
| A1 | Admin login | /login | Parse login, then confirms Admin role | Non-admins are signed out with an error |
| A2 | Dashboard | / | User, trip and notification counts | Admin role |
| A3 | User management | /users | List users, disable an account | Admin role, confirmation dialog, logged |
| A4 | Trip management | /trips | Trip metadata only (no private expenses) | Admin role |
| A5 | Push notifications | /push | Send a custom alert or broadcast | Admin role, confirmation before broadcast, logged |
| A6 | API monitoring | /api | API failures, usage and cache hits | Admin role |
| A7 | Notification history | /notifications | Delivery status and Expo receipts | Admin role |
| A8 | Application settings | /settings | Global config, including the "simulate API failure" toggle | Admin role, logged |

## Rules for every screen

- **Four states:** loading, empty, offline/error with a Retry button, and the normal view.
- **Data timestamps:** any screen showing API data shows "Updated X min ago" from APICache.
- **Access:** trip screens load only through Cloud Functions that check ownership or membership. Owner-only actions (Edit trip, managing companions) are hidden for members and refused on the server.
- **Look:** Boarding Pass theme. Pass blue `#4462FF`, ink navy `#081339`, coral `#E5533D` for warnings, teal `#1F9E8F` for success, Red Hat Display.

## Open questions

- [ ] Is Currency converter a trip screen (uses the trip currency) or a global tool? It's global here so Home and Explore can use it later.
- [ ] Should Favorites live under Profile or get a shortcut on Explore? Both are listed above.
- [ ] Does Weather need its own route for destinations without a trip, or only trip weather?

# TripSmart database schema

Dec 11, 2026 · @Gerard

## How the classes connect

Trip is the center of the schema: every trip record points to one Trip, and each Trip points to its owner and its destination. Arrows run from the class holding the pointer to the class it points at.

> Diagram: TripSmart classes · 16 classes and their main pointers. See the online doc or its PDF export.

Not drawn, to keep the picture readable: Favorite also points to Destination or Attraction, Notification can point to a Trip, Activity also keeps a `trip` pointer, and AdminLog points to the admin user.

## Classes and fields

TripSmart uses 16 classes: the spec's 14, plus `ApiLog` for the API monitoring screen and `AdminLog` for the admin action log. Every class also gets Parse's built-in `objectId`, `createdAt`, `updatedAt` and `ACL`. Admins are users in the built-in `_Role` named `Admin`.

### People

**\_User** (built-in)

| Field | Type | Notes |
| --- | --- | --- |
| username, email, password | String | Built-in; email is used to log in and for password reset |
| displayName | String | Shown on trips and companions |
| disabled | Boolean | Set by admins only; Cloud Code refuses requests from disabled users |

**UserPreferences**

| Field | Type | Notes |
| --- | --- | --- |
| user | Pointer → \_User | One per user |
| interests | Array of String | e.g. history, food, nature, museums |
| homeCurrency | String | `USD` or `EUR` |
| alerts | Object | `{tripReminder, weather, budget, invitation, itinerary}`, each true or false |
| dailyActivityLimit | Number | Default 4; used by generateItinerary |

**DeviceToken**

| Field | Type | Notes |
| --- | --- | --- |
| user | Pointer → \_User |  |
| expoToken | String | `ExponentPushToken[...]` |
| platform | String | `ios` or `android` |
| active | Boolean | Set false when Expo reports the token invalid |
| lastSeenAt | Date | Updated on each app launch |

### Places

**Destination**

| Field | Type | Notes |
| --- | --- | --- |
| name, country | String | From Open-Meteo Geocoding |
| countryCode | String | ISO 2-letter code, used for Nager.Date |
| latitude, longitude | Number | As in the spec |
| location | GeoPoint | Same point, for nearby queries |
| sourceId | String | Geocoding result id |
| wikiTitle, summary, imageUrl | String | From MediaWiki |
| fetchedAt | Date | Shown as "updated X ago" |

**Attraction**

| Field | Type | Notes |
| --- | --- | --- |
| destination | Pointer → Destination |  |
| name, category | String | Category from OpenStreetMap tags |
| indoor | Boolean | Drives rain-swap |
| location | GeoPoint | The spec's coordinates |
| osmId | String | OpenStreetMap id from Overpass |
| wikiTitle, description | String | From MediaWiki, when found |
| fetchedAt | Date |  |

**Favorite**

| Field | Type | Notes |
| --- | --- | --- |
| user | Pointer → \_User |  |
| destination | Pointer → Destination | Set this or attraction, not both |
| attraction | Pointer → Attraction |  |
| targetKey | String | `destination:<id>` or `attraction:<id>`; makes duplicates easy to block |

### Trips

**Trip**

| Field | Type | Notes |
| --- | --- | --- |
| owner | Pointer → \_User |  |
| destination | Pointer → Destination |  |
| title | String | e.g. "Lisbon with friends" |
| startDate, endDate | Date | endDate on or after startDate |
| budgetMinor | Number (integer) | Budget in cents |
| currency | String | Trip currency, `USD` or `EUR` |
| interests | Array of String | Copied from preferences, editable per trip |
| spentMinor | Number (integer) | Total in trip currency, recalculated by calculateTripBudget |
| budgetWarningSentAt | Date | Set the first time spending crosses 80% |

**TripMember**

| Field | Type | Notes |
| --- | --- | --- |
| trip | Pointer → Trip |  |
| user | Pointer → \_User | Empty until an invited email signs up |
| invitedEmail | String | Lowercased |
| role | String | `owner` or `member` |
| status | String | `invited`, `accepted` or `declined` |
| invitedBy | Pointer → \_User |  |

**ItineraryDay**

| Field | Type | Notes |
| --- | --- | --- |
| trip | Pointer → Trip |  |
| date | Date |  |
| dayIndex | Number | 1, 2, 3… |

**Activity**

| Field | Type | Notes |
| --- | --- | --- |
| day | Pointer → ItineraryDay |  |
| trip | Pointer → Trip | Copied from the day, for fast queries and access checks |
| attraction | Pointer → Attraction |  |
| startTime | String | `HH:mm`, local to the destination |
| durationMin | Number | Minutes |
| order | Number | Position within the day |
| source | String | `generated`, `manual` or `swapped` |

**Expense**

| Field | Type | Notes |
| --- | --- | --- |
| trip | Pointer → Trip |  |
| creator | Pointer → \_User |  |
| amountMinor | Number (integer) | Amount paid, in cents |
| currency | String | Currency paid in, `USD` or `EUR` |
| category | String | food, transport, activities, lodging, other |
| note | String |  |
| spentAt | Date |  |
| rate | Number | Frankfurter rate from `currency` to the trip currency |
| rateDate | String | Date of that rate, `YYYY-MM-DD` |
| convertedMinor | Number (integer) | Amount in the trip currency, in cents |

**PackingItem**

| Field | Type | Notes |
| --- | --- | --- |
| trip | Pointer → Trip |  |
| label | String |  |
| completed | Boolean |  |
| source | String | `manual` or `suggested`; regenerating never deletes `manual` items |
| reason | String | e.g. "Rain Tue", "5-day trip" |
| addedBy | Pointer → \_User |  |

### Alerts and system

**Notification**

| Field | Type | Notes |
| --- | --- | --- |
| recipient | Pointer → \_User |  |
| type | String | `trip_reminder`, `weather`, `budget`, `invitation`, `itinerary`, `broadcast` |
| title, message | String |  |
| url | String | Deep link, e.g. `/trips/<id>/budget` |
| trip | Pointer → Trip | Optional |
| dedupeKey | String | e.g. `budget80:<tripId>` |
| status | String | `sent`, `failed` or `skipped` (opted out) |
| expoTicketId, receiptStatus | String | From the Expo Push API |
| sentAt, readAt | Date | readAt empty means unread |

**APICache**

| Field | Type | Notes |
| --- | --- | --- |
| cacheKey | String | e.g. `forecast:38.72,-9.14` |
| provider | String | `open-meteo`, `geocoding`, `mediawiki`, `frankfurter`, `nager`, `overpass` |
| payload | Object | The API response |
| fetchedAt, expiresAt | Date |  |

**ApiLog**

| Field | Type | Notes |
| --- | --- | --- |
| provider, endpoint | String |  |
| outcome | String | `ok`, `error`, `timeout`, `rate_limited` |
| httpStatus, durationMs | Number |  |
| cacheHit | Boolean |  |
| error | String | Short message, no secrets |

**AdminLog**

| Field | Type | Notes |
| --- | --- | --- |
| admin | Pointer → \_User |  |
| action | String | e.g. `disable_user`, `broadcast`, `update_settings` |
| targetClass, targetId | String |  |
| details | Object |  |

Global settings, including the "simulate API failure" switch, live in Parse Config, which is built in, so they need no class of their own.

### Phase 2 additions

Added while building the Cloud Code (`cloud/lib/schema.js` is the source of truth):

| Class | Field | Type | Why |
| --- | --- | --- | --- |
| Trip, TripMember, ItineraryDay, Activity, Expense, PackingItem | clientId | String (indexed on Trip) | The app's own id for rows it creates, so a new trip or expense shows at once and the server can still find it |
| Trip | originCode, originName | String | "From" side of the trip pass |
| Destination | code | String | Short code on the trip pass, e.g. LIS |
| Attraction | durationMin | Number | Default visit length for the itinerary |
| Attraction | interests | Array of String | Matched against trip interests when scoring |

Until the API phase, Destination and Attraction hold 5 sample cities and 21 attractions (`sourceId` and `osmId` are the sample ids).

### Phase 3 additions

| Class | Field | Type | Why |
| --- | --- | --- | --- |
| Destination | region | String | State or province from city search, e.g. "Ohio" for Lisbon, Ohio |
| Destination, Attraction | wikiUrl | String | "Read more on Wikipedia" link |
| Attraction | imageUrl | String | Wikipedia photo |
| Destination | index name + countryCode | | Finding the sample city when search returns it |

Searched cities are saved as Destination rows with `sourceId` `om-<Open-Meteo id>`; OpenStreetMap places as Attraction rows with `osmId` `osm-<n|w|r><id>`.

## Indexes and duplicate rules

Each index matches a query a screen or job runs often. Rows marked Unique are also checked in a `beforeSave` Cloud Code trigger, which rejects the duplicate with a clear error. That way the rule holds even if the Back4App plan doesn't allow unique indexes.

| Class | Index on | Unique | Used by |
| --- | --- | --- | --- |
| UserPreferences | user | Yes | Profile, Settings, every Cloud Function that reads interests |
| DeviceToken | expoToken | Yes | Registering a device (re-registering updates the row) |
| DeviceToken | user, active | No | sendPushNotification |
| Destination | sourceId | Yes | Destination search (no duplicate cities) |
| Destination | location (2dsphere) | No | Nearby lookups |
| Attraction | osmId | Yes | Caching Overpass results |
| Attraction | destination, category | No | Attractions list, recommendAttractions |
| Attraction | location (2dsphere) | No | Grouping nearby activities |
| Favorite | user, targetKey | Yes | Save and unsave |
| Trip | owner, startDate | No | My trips (upcoming and past) |
| Trip | startDate | No | Daily reminder job (trips starting in 3 days) |
| TripMember | trip, user | Yes | Access check in every privileged function |
| TripMember | trip, invitedEmail | Yes | inviteTripMember |
| TripMember | user, status | No | My trips for members, pending invitations |
| ItineraryDay | trip, date | Yes | Itinerary |
| Activity | day, order | No | Itinerary in order |
| Activity | trip | No | Map, trip summary |
| Expense | trip, spentAt | No | Budget, Expense history |
| PackingItem | trip, completed | No | Packing checklist |
| Notification | recipient, dedupeKey | Yes | Blocks repeat alerts |
| Notification | recipient, createdAt | No | Notification center, newest first |
| APICache | cacheKey | Yes | Every API call checks here first |
| APICache | expiresAt | No | Cleanup of expired rows |
| ApiLog | provider, createdAt | No | API monitoring screen |
| AdminLog | createdAt | No | Admin action history |

## Ownership and access per class

The app never writes trip data directly: trip classes are closed to clients, and Cloud Functions check ownership or membership, then save with the master key on the server. The full permissions matrix (class-level permissions per operation, plus object ACLs) comes next on the checklist. This table is the summary it builds on.

| Class | Client can read | Client can write | Who it belongs to |
| --- | --- | --- | --- |
| \_User | Own row only | Own row (not `disabled`) | The user |
| UserPreferences | Own row | Own row | The user |
| DeviceToken | No | No (registerDevice function) | The user |
| Destination | Any signed-in user | No (Cloud Code only) | Shared cache |
| Attraction | Any signed-in user | No (Cloud Code only) | Shared cache |
| Favorite | Own rows | Own rows | The user |
| Trip | Owner and accepted members (ACL) | No (Cloud Functions) | Owner |
| TripMember | Owner and members of that trip | No (inviteTripMember) | Trip owner manages it |
| ItineraryDay, Activity | Owner and members (ACL) | No (Cloud Functions) | Trip |
| Expense | Owner and members (ACL) | No (Cloud Functions) | Trip; creator recorded |
| PackingItem | Owner and members (ACL) | No (Cloud Functions) | Trip |
| Notification | Own rows | Mark read only (markRead function) | Recipient |
| APICache | No | No | Server only |
| ApiLog, AdminLog | No (admin functions read them) | No | Server only |

When a member accepts an invitation, Cloud Code adds them to the ACL of the trip and its days, activities, expenses and packing items. When they're removed, it takes them off again.

## Money and currency rules

TripSmart supports US dollars and euros. Money is stored as whole cents, never as decimals, so totals never pick up rounding errors.

- **Two currencies, three roles.** Each trip has one currency (`Trip.currency`) for its budget and the 80% warning. Each expense keeps the currency it was paid in (`Expense.currency`). Each user has a home currency (`UserPreferences.homeCurrency`) for the USD/EUR switch on screens.
- **Minor units.** $12.50 is saved as `1250` with `currency: "USD"`; €42.00 as `4200` with `currency: "EUR"`. Screens format the number using the currency code.
- **Rate saved with each expense.** convertCurrency fetches the Frankfurter rate once, then saves `rate`, `rateDate` and `convertedMinor` on the expense. Old totals don't change when rates move. Editing an expense's amount or currency fetches a fresh rate.
- **Same currency, no lookup.** If the expense is already in the trip currency, `rate` is 1 and no API call is made.
- **Rounding.** `convertedMinor = Math.round(amountMinor × rate)`, rounded once per expense.
- **Totals.** calculateTripBudget adds up `convertedMinor` after every add, edit or delete and saves it to `Trip.spentMinor`. If `spentMinor` reaches 80% of `budgetMinor` and `budgetWarningSentAt` is empty, it sends the budget alert once and sets that date.
- **Display in the other currency.** The USD/EUR switch converts totals at today's cached Frankfurter rate, for display only. Stored amounts never change.

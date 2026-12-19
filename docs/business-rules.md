# TripSmart business rules

Dec 11, 2026 · @Gerard

## Itinerary generation

`generateItinerary` builds a day-by-day plan from the trip's dates, destination and interests, saves it, and sends an "Itinerary ready" alert. It never plans the same attraction twice, never overlaps time slots, and moves indoor activities onto rainy days when a forecast exists.

> Diagram: generateItinerary · 8 steps, 1 decision. See the online doc or its PDF export.

**1. Validate the request**

- Caller is the trip owner or an accepted member.
- `startDate` ≤ `endDate`, and the trip is at most 14 days long.
- The destination has coordinates.
- Interests come from the allowed list: history, art, museums, food, nature, architecture, shopping, nightlife. At least one is required.
- Daily activity limit is 2 to 6 (default 4, from `UserPreferences.dailyActivityLimit`).

**2. Fetch and cache attractions.** Overpass, within 5 km, cached 7 days. Each attraction gets `category` and `indoor` from its OpenStreetMap tags.

| OpenStreetMap tag | Category | Indoor | Default length |
| --- | --- | --- | --- |
| tourism=museum, tourism=gallery | Museum | Yes | 120 min |
| historic=castle, historic=monument, historic=memorial | History | No | 60 min |
| tourism=attraction | Sight | No | 90 min |
| tourism=viewpoint | Viewpoint | No | 45 min |
| leisure=park | Nature | No | 90 min |
| amenity=marketplace | Food | No | 60 min |

**3. Score each attraction.** `score = 3 × (interests it matches) + 2 if the user favorited it + 1 if it has a Wikipedia article`. Ties go to the attraction closer to the city center.

**4. Group nearby places into days.** For each day, start with the highest-scoring unused attraction, then add the nearest unused attractions within 2 km (straight-line haversine distance) until the daily limit. If fewer than the limit are within 2 km, widen to 4 km. Each attraction is used once per trip.

**5. Apply the weather.** If the day is within the 16-day forecast, it counts as rainy when `precipitation_probability_max` is 60% or more, or `weather_code` is a rain or storm code (61–67, 80–82, 95–99). On rainy days, indoor attractions go first; outdoor ones are used only if no indoor ones are left. Days beyond the forecast are planned without weather.

**6. Check holidays.** If a day is a public holiday (Nager.Date), the day gets a holiday warning: "Some places may close." Activities aren't removed.

**7. Assign time slots.** Days start at 09:00. Each activity takes its default length, with 30 minutes between activities for travel. Nothing starts after 19:00; activities that don't fit move to the next day with room, or are dropped. `order` is 1, 2, 3… within each day.

**8. Save and notify.** On a first run, create one `ItineraryDay` per date and its `Activity` rows. On a regenerate, keep `manual` activities in their slots and refill the rest. Return the full itinerary, then send "Itinerary ready" to the owner and members (dedupe key `itinerary:<tripId>:<runId>`).

## Editing, optimizing and rain-swap

People can change the plan freely, but the server re-checks every change, so the saved itinerary never has duplicates or overlapping times.

**Edit itinerary (`updateActivities`)**

- Allowed: reorder within a day, move to another day, delete, add an attraction, change start time or length.
- Every activity id must belong to this trip, and an added attraction can't already be in the trip.
- After the edit, the server recalculates `order` and refuses the save if any two activities on a day overlap: "Two activities overlap on Tue. Move one and try again."
- Changed or added activities get `source: manual`, so a regenerate keeps them.

**Optimize a day (`optimizeItinerary`)**

- Keeps the first activity, then always visits the nearest remaining one next (nearest-neighbor by haversine distance).
- Recalculates start times from 09:00 with the 30-minute travel gap. `manual` start times that were set by hand stay fixed; others shift around them.
- Returns the before and after walking distance, so the screen can say "Saves about 2.1 km".

**Rain-swap**

1. The weather job finds rain tomorrow for a trip (same rule as above: 60%+ chance or a rain code) and sends the rain alert.
2. The alert opens Edit itinerary with the swap offer. For each outdoor activity that day, the server suggests the highest-scoring unused indoor attraction within 3 km.
3. **Swap activities** replaces each outdoor activity with its suggestion in the same time slot (length adjusted to the new place), marked `source: swapped`. **Keep plan** changes nothing.
4. If no indoor attraction is within 3 km, that activity is left as is and the offer says so.
5. The offer only appears once per trip per day (it shares the rain alert's dedupe key).

## Budget

Every expense is converted to the trip currency once, at the rate for the day it was paid, and the trip total is recalculated after every add, edit or delete. The budget warning goes out once, the first time spending crosses 80%.

**Adding or editing an expense**

- Amount is a whole number of cents, more than 0 and at most 10,000,000 ($100,000 or €100,000).
- Currency is `USD` or `EUR`. Category is food, transport, activities, lodging or other.
- `spentAt` can be any date, so flights booked before the trip count.
- Only the creator or the trip owner can edit or delete an expense.

**Conversion (`convertCurrency`)**

- Same currency as the trip: `rate = 1`, no API call.
- Otherwise: Frankfurter rate for `spentAt`'s date (weekends use the last working day's rate). Save `rate`, `rateDate` and `convertedMinor = Math.round(amountMinor × rate)`.
- If Frankfurter is down and nothing is cached, the expense is refused with "Exchange rates are unavailable right now. Try again." It's never saved without a rate.

**Totals (`calculateTripBudget`)**

- `spentMinor` = sum of `convertedMinor` for the trip's expenses; `remainingMinor = budgetMinor − spentMinor` (can go negative).
- Runs after every expense add, edit and delete, and saves `spentMinor` on the trip.
- Also returns totals by category for the Budget screen.

**The 80% warning**

- Sent when `spentMinor ≥ 0.8 × budgetMinor` and `budgetWarningSentAt` is empty. Then `budgetWarningSentAt` is set, so it never repeats.
- Goes to the owner and accepted members who have budget alerts on. Dedupe key `budget80:<tripId>`.
- If the owner raises the budget so spending is back under 80%, `budgetWarningSentAt` is cleared and the dedupe key gets a new suffix, so a later crossing can warn again.
- A budget of 0 never triggers a warning.

**Pace meter**

| Trip state | What it shows |
| --- | --- |
| Before the trip starts | "Trip starts in N days" and money already spent |
| During the trip | `projected = spent ÷ days so far × trip days`. **On pace** if projected ≤ budget, **Tight** if within 110%, **Over pace** above that |
| After the trip | Final total and how much was left or over |

"Days so far" counts the current day and is at least 1. Example: €340 spent by day 2 of 5 projects €850 against €1,200, so On pace with about €350 to spare.

**The USD/EUR switch** converts the shown totals at today's cached rate. It changes the display only, never stored amounts.

## Packing list

`generatePackingList` suggests items from the trip length, the forecast and the traveler's preferences, and gives each one a short reason. It never deletes or changes an item someone added by hand.

| Rule | Items suggested | Reason shown |
| --- | --- | --- |
| Every trip | Phone charger, toiletries, ID or passport, travel documents | "Every trip" |
| Trip length (days = N, capped at 7) | Underwear × N, socks × N, shirts × ceil(N × 0.8), pants × ceil(N ÷ 3), sleepwear × 1 | "5-day trip" |
| Trip longer than 7 days | Laundry bag, travel detergent | "Long trip: plan a laundry day" |
| Any rainy day in the forecast | Umbrella, rain jacket, waterproof shoes | "Rain Tue" |
| Any day with a high of 25 °C (77 °F) or more | Sunscreen, sunglasses, hat, water bottle | "Hot Sat" |
| Any day with a low of 10 °C (50 °F) or less | Warm jacket, sweater | "Cool evenings" |
| Any day with a low of 0 °C (32 °F) or less | Gloves, beanie, scarf | "Freezing Mon" |
| Interests include nature | Walking shoes, small backpack | "Nature activities" |
| Interests include nightlife | Evening outfit | "Nights out" |
| Trip currency differs from home currency | Some cash in the trip currency, card with no foreign fees | "Paying in EUR" |
| No forecast yet (trip is more than 16 days away) | No weather items | Note: "Check back closer to the trip for weather items" |

**Merge rules**

- Labels are compared case-insensitively. A suggestion that matches any existing item, manual or suggested, isn't added again.
- Regenerating removes only `suggested` items that aren't ticked and no longer match a rule (for example, the rain cleared). Ticked items and `manual` items always stay.
- New suggestions get `source: suggested` and their reason. Items added by people get `source: manual`.
- Ticking an item (`togglePackingItem`) is saved right away and shared with all trip members.
- At most 60 items per trip, so the list stays usable.

## Notifications and scheduled jobs

Every alert goes through one send path that checks the dedupe key first, then the user's opt-outs, then sends to their active devices and records the result. A Notification row is always saved, even when no device gets the push, so the Notification center shows the full history.

| Alert | Trigger | Sent by | Dedupe key | Opt-out setting | Opens |
| --- | --- | --- | --- | --- | --- |
| Trip starts in 3 days | Trip's `startDate` is 3 days from today (destination's date) | dailyTripReminders job | `trip-reminder:<tripId>` | tripReminder | Trip details |
| Rain expected tomorrow | Tomorrow's forecast is rainy (60%+ or a rain code) | weatherChecks job | `rain:<tripId>:<date>` | weather | Edit itinerary (rain-swap) |
| Budget at 80% | Spending first crosses 80% | calculateTripBudget | `budget80:<tripId>` | budget | Budget dashboard |
| Trip invitation | Owner invites a user or email | inviteTripMember | `invite:<tripMemberId>` | invitation | Travel companions |
| Itinerary ready | Generation finishes | generateItinerary | `itinerary:<tripId>:<runId>` | itinerary | Itinerary |
| Admin broadcast | Admin confirms a send | adminBroadcast | `broadcast:<id>` | Can't opt out | Notification center |

**The send path**

1. **Dedupe:** if a Notification with this recipient and dedupe key exists, stop. Nothing is sent twice.
2. **Opt-out:** if the user turned this alert type off in Settings, save the Notification with `status: skipped` and stop.
3. **Devices:** load the user's `DeviceToken` rows with `active: true`. None: save with `status: sent` but no ticket, so it still appears in the Notification center.
4. **Send:** call the Expo Push API in batches of up to 100, with `data: { url }` for the deep link. Save each ticket id.
5. **Errors:** a ticket error `DeviceNotRegistered` sets that token's `active` to false right away. Other errors set `status: failed` and are listed on the admin Notification history screen.

**Scheduled jobs**

| Job | Runs | What it does |
| --- | --- | --- |
| dailyTripReminders | Daily at 9:00 America/New\_York | Finds trips starting in exactly 3 days and alerts the owner and accepted members |
| weatherChecks | Every 6 hours | For trips that are active or start within 2 days, checks tomorrow's forecast and sends the rain alert |
| checkPushReceipts | Every 30 minutes | Sends ticket ids from the last 24 hours (up to 1,000 per call) to Expo's receipts endpoint, saves `receiptStatus`, deactivates tokens that come back `DeviceNotRegistered` |

Jobs are written with `Parse.Cloud.job`. If the Back4App plan can't schedule them, a GitHub Actions cron workflow starts them through the Parse jobs endpoint, with the master key stored as a GitHub secret.

**Demo for the acceptance test:** run `weatherChecks` twice in a row from the dashboard. The first run sends one rain alert; the second sends nothing, because the dedupe key already exists.

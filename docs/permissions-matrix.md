# TripSmart permissions matrix

Dec 11, 2026 · @Gerard

## Roles and layers

No one can read another user's trips or expenses. Class-level permissions (CLPs) close each class, object ACLs open single rows to the right people, and Cloud Functions check ownership before every change. The master key exists only in Cloud Code.

| Role | Who | How it's known on the server |
| --- | --- | --- |
| Guest | Not signed in | `request.user` is empty |
| User | Any signed-in account that isn't disabled | `request.user` is set and `disabled` isn't true |
| Trip owner | The user who created the trip | `Trip.owner` equals `request.user` |
| Trip member | Invited user who accepted | A `TripMember` row with that trip, that user and `status: accepted` |
| Admin | Users in the `Admin` role | `request.user` is in `_Role` named `Admin` |
| Server | Cloud Code and scheduled jobs | Runs with `useMasterKey: true` |

1. **CLPs** decide what a client may do with a whole class, such as "no one may create a Trip directly".
2. **ACLs** decide who may read or write one row, such as "only Alex, Sam and Jo can read this trip".
3. **Cloud Functions** run the business rules: ownership checks, input checks, the 80% warning and notifications.

## Class-level permissions

Set these in the Back4App dashboard (Database › class › Security) before any data goes in. Most classes are read-only to the app, and every change goes through a Cloud Function. **addField is off for every class**, so the app can never change the schema.

Key: **Auth** = any signed-in user (Parse's "Requires Authentication"), then each row's ACL decides further. **Admin** = only `role:Admin`. **Public** = anyone, signed in or not. **—** = no client access (master key only).

| Class | get | find | count | create | update | delete |
| --- | --- | --- | --- | --- | --- | --- |
| \_User | Auth (own row by ACL) | — | — | Public (sign-up) | Auth (own row by ACL) | — |
| UserPreferences | Auth | Auth | — | Auth | Auth | — |
| DeviceToken | — | — | — | — | — | — |
| Destination | Auth | Auth | Auth | — | — | — |
| Attraction | Auth | Auth | Auth | — | — | — |
| Favorite | Auth | Auth | — | Auth | — | Auth |
| Trip | Auth | Auth | — | — | — | — |
| TripMember | Auth | Auth | — | — | — | — |
| ItineraryDay | Auth | Auth | — | — | — | — |
| Activity | Auth | Auth | — | — | — | — |
| Expense | Auth | Auth | — | — | — | — |
| PackingItem | Auth | Auth | — | — | — | — |
| Notification | Auth | Auth | Auth | — | — | — |
| APICache | — | — | — | — | — | — |
| ApiLog | Admin | Admin | Admin | — | — | — |
| AdminLog | Admin | Admin | Admin | — | — | — |
| \_Role | — | — | — | — | — | — |

- **\_User:** Parse makes new users publicly readable by default. A `beforeSave` trigger sets each new user's ACL to that user only, and refuses any client change to `disabled`. Member names for the Travel companions screen come from a Cloud Function, never from querying users.
- **UserPreferences and Favorite:** the `beforeSave` sets the row's ACL to its own user and forces `user` to `request.user`, so no one can save rows for someone else.
- **Notification count** stays on so the Alerts tab can show an unread badge; ACLs limit it to the user's own alerts.

## Object ACLs

Every row gets an ACL when it's saved, and public access is always off. Trip rows are readable by the owner and accepted members only; writes are left to the server, so no client can edit a trip row even with a valid session.

| Class | Read | Write | Set by |
| --- | --- | --- | --- |
| \_User | That user | That user | beforeSave on sign-up |
| UserPreferences | That user | That user | beforeSave |
| DeviceToken | No one | No one | registerDevice |
| Destination, Attraction | All signed-in users (via CLP; ACL public read on) | No one | Cloud Code cache |
| Favorite | That user | That user | beforeSave |
| Trip | Owner + accepted members | No one | createTrip, then member changes |
| TripMember | Owner + accepted members of that trip, + the invited user | No one | inviteTripMember |
| ItineraryDay, Activity | Owner + accepted members | No one | generateItinerary, edit functions |
| Expense | Owner + accepted members | No one | addExpense |
| PackingItem | Owner + accepted members | No one | generatePackingList, addPackingItem |
| Notification | The recipient | No one | sendPushNotification |
| APICache, ApiLog | No one | No one | Server |
| AdminLog | `role:Admin` | No one | Admin functions |

**When membership changes**, one helper rebuilds the read list and applies it to the trip and every row that belongs to it:

```javascript
// cloud/lib/tripAcl.js
async function tripReadAcl(trip) {
  const acl = new Parse.ACL();
  acl.setReadAccess(trip.get('owner'), true);
  const members = await new Parse.Query('TripMember')
    .equalTo('trip', trip).equalTo('status', 'accepted').include('user')
    .find({ useMasterKey: true });
  members.forEach(m => m.get('user') && acl.setReadAccess(m.get('user'), true));
  return acl; // no write access for anyone: only Cloud Code writes
}

async function applyTripAcl(trip) {
  const acl = await tripReadAcl(trip);
  trip.setACL(acl);
  const children = [];
  for (const cls of ['TripMember', 'ItineraryDay', 'Activity', 'Expense', 'PackingItem']) {
    const rows = await new Parse.Query(cls).equalTo('trip', trip).limit(1000).find({ useMasterKey: true });
    rows.forEach(r => {
      const rowAcl = new Parse.ACL(acl.toJSON());
      if (cls === 'TripMember' && r.get('user')) rowAcl.setReadAccess(r.get('user'), true); // invitee sees own invite
      r.setACL(rowAcl);
      children.push(r);
    });
  }
  await Parse.Object.saveAll([trip, ...children], { useMasterKey: true });
}

module.exports = { tripReadAcl, applyTripAcl };
```

It runs after an invitation is accepted, after a member is removed or leaves, and inside `beforeSave` for each new child row (which just copies the trip's ACL). Invitations by email for people without an account show up once they sign up: an `afterSave` on `_User` links waiting `TripMember` rows by `invitedEmail`.

## Cloud Function access

Every function starts with one of three guards, and refuses with the same message whether a trip doesn't exist or the caller just can't see it. That way no one can probe for other people's trip ids.

```javascript
// cloud/lib/guards.js
async function requireUser(request) {
  const user = request.user;
  if (!user) throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'Please sign in.');
  await user.fetch({ useMasterKey: true });
  if (user.get('disabled')) throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'This account is disabled.');
  return user;
}

async function requireTripAccess(request, tripId, { ownerOnly = false } = {}) {
  const user = await requireUser(request);
  const notFound = new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Trip not found.');
  if (typeof tripId !== 'string' || !tripId) throw notFound;
  const trip = await new Parse.Query('Trip').get(tripId, { useMasterKey: true }).catch(() => { throw notFound; });
  const isOwner = trip.get('owner').id === user.id;
  if (isOwner) return { user, trip, isOwner };
  if (ownerOnly) throw notFound;
  const member = await new Parse.Query('TripMember').equalTo('trip', trip)
    .equalTo('user', user).equalTo('status', 'accepted').first({ useMasterKey: true });
  if (!member) throw notFound;
  return { user, trip, isOwner: false };
}

async function requireAdmin(request) {
  const user = await requireUser(request);
  const isAdmin = await new Parse.Query(Parse.Role).equalTo('name', 'Admin')
    .equalTo('users', user).first({ useMasterKey: true });
  if (!isAdmin) throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'Admins only.');
  return user;
}

module.exports = { requireUser, requireTripAccess, requireAdmin };
```

| Function | Who may call | Guard and extra checks |
| --- | --- | --- |
| createTrip | User | requireUser; valid dates, destination exists, currency is USD or EUR, budget ≥ 0 |
| updateTrip, deleteTrip | Trip owner | requireTripAccess ownerOnly |
| getTripSummary | Owner or member | requireTripAccess |
| generateItinerary, optimizeItinerary | Owner or member | requireTripAccess; interests from an allowed list |
| updateActivities (edit itinerary) | Owner or member | requireTripAccess; every activity id must belong to this trip |
| addExpense | Owner or member | requireTripAccess; amount is a positive whole number of cents |
| updateExpense, deleteExpense | Expense creator or trip owner | requireTripAccess, then creator or owner check |
| calculateTripBudget | Owner or member | requireTripAccess; also runs after every expense change |
| convertCurrency | User | requireUser; currencies limited to USD and EUR |
| recommendAttractions | User | requireUser; uses the caller's own preferences |
| checkWeather | Owner or member, or the weather job | requireTripAccess, or master key from the job |
| generatePackingList, addPackingItem, togglePackingItem | Owner or member | requireTripAccess; item must belong to this trip; never deletes `manual` items |
| inviteTripMember, removeTripMember | Trip owner | requireTripAccess ownerOnly; valid email, no duplicate invite, can't invite yourself |
| respondToInvitation | The invited user | requireUser; invite's `user` or `invitedEmail` must match the caller |
| leaveTrip | Member | requireTripAccess; owners can't leave their own trip |
| registerDevice | User | requireUser; token looks like `ExponentPushToken[...]` |
| markNotificationRead | Recipient | requireUser; notification's recipient must be the caller |
| sendPushNotification | Server only (other functions, jobs) | Defined as a Cloud Function (the spec requires it) that accepts only master-key calls (\`request.master\`) or an Admin; the app's normal users are refused |
| adminGetStats, adminListUsers, adminListTrips, adminGetApiLogs, adminGetNotifications | Admin | requireAdmin; trip list shows metadata only, never expenses |
| adminSetUserDisabled, adminBroadcast, adminUpdateSettings | Admin | requireAdmin; requires `confirm: true` from the confirmation dialog; writes an AdminLog row |
| dailyTripReminders, weatherChecks, checkPushReceipts (jobs) | Scheduler only | Background jobs run with the master key; an external scheduler calls them with the master key from its own secret store, never from the app |

sendPushNotification starts with `if (!request.master) await requireAdmin(request);`. Other functions and jobs call the same code through a shared `cloud/lib/push.js` module, so every send is checked, logged and deduplicated in one place.

## Admin role and security tests

One Admin role, created once from the Back4App dashboard. The admin web panel uses ordinary Parse login, and every admin screen calls an admin function that checks the role on the server, so hiding a button in the UI is never the only protection.

1. In the Back4App dashboard, open the `_Role` class and add a row: `name` = `Admin`, ACL = public read off, master key only.
2. Add each admin account to the role's `users` relation.
3. Set `ApiLog` and `AdminLog` CLPs to `role:Admin` as in the matrix above.
4. In the admin panel, after login, call `adminGetStats`. If it fails with "Admins only.", sign the user out and show "This account isn't an admin."

| Test (spec acceptance test) | Steps | Expected result |
| --- | --- | --- |
| Private trips stay private | Sign in as user B, call `getTripSummary` with user A's trip id | "Trip not found." |
| Direct database access is blocked | As user B, run `new Parse.Query('Trip').get(<A's trip id>)` from the app | Object not found (ACL) |
| Clients can't write trip data | As user A, try `trip.set('budgetMinor', 1).save()` from the app | Refused by CLP |
| Invited member gets access | A invites B; B accepts; B opens the trip | B sees the trip, itinerary, expenses and packing list |
| Only owners manage members | As member B, call `inviteTripMember` on A's trip | "Trip not found." |
| Removed member loses access | A removes B; B refreshes | Trip disappears from B's My trips |
| Admin access works | Admin signs in to the web panel | Dashboard loads with counts |
| Non-admins are rejected | Normal user signs in to the web panel, or calls `adminListUsers` | "Admins only.", and the panel signs them out |
| Disabled accounts stop working | Admin disables user C (after confirming); C makes any request | "This account is disabled." |
| No secrets in the clients | Search the app and admin panel source for the master key | Not found; only the App ID and JavaScript key appear |

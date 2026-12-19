# Phase 2 setup: database and real accounts

About 15 minutes. You do this once. After it, sign-up, login and password reset are real, and trips, expenses, packing, itineraries, companions, favorites and settings are saved to Back4App.

**Never paste the master key into the app, the repo, a chat or a screenshot.** In step 3 you type it into your own terminal only.

## 1. Update your project

1. Unzip `tripsmart-repo.zip` and copy everything into `~/Desktop/tripsmart`, replacing files. Your `app/.env` and `app/google-services.json` aren't in the zip, so they stay as they are.
2. In Terminal:

   ```bash
   cd ~/Desktop/tripsmart/app
   npm install
   ```

3. Check `app/.env` has your three values (Back4App › App Settings › Security & Keys):

   ```
   EXPO_PUBLIC_PARSE_APP_ID=your App ID
   EXPO_PUBLIC_PARSE_JS_KEY=your JavaScript key
   EXPO_PUBLIC_PARSE_SERVER_URL=https://parseapi.back4app.com/
   ```

## 2. Upload the Cloud Code

1. Back4App dashboard › your TripSmart app › **Cloud Code** (left menu).
2. Upload these from `~/Desktop/tripsmart/cloud` into the `cloud` folder there, keeping the folder names:
   - `main.js`
   - `functions/` (setup.js, data.js)
   - `lib/` (access.js, packing.js, schema.js, seedPlaces.json, serialize.js, validate.js)
   - `triggers/` (security.js)

   Don't upload `tests/`, `package.json` or `node_modules`.
3. Click **Deploy**. Wait for the success message.

If deploy reports an error about the Parse Server version: App Settings › Server Settings › Manage Parse Server › pick the newest 6.x or 7.x version, then deploy again.

## 3. Create the database (one command)

This runs `setupDatabase`, which creates the 16 classes with their permissions and indexes, the Admin role, and the 5 sample cities with their attractions. It only accepts the master key, so the app can never run it. It's safe to run again.

In Terminal, run these three lines one at a time. The first waits for you to paste the **master key** (Security & Keys › Master Key). Nothing shows while you paste; press Enter.

```bash
read -s B4A_MASTER
curl -X POST -H "X-Parse-Application-Id: PASTE_YOUR_APP_ID" -H "X-Parse-Master-Key: $B4A_MASTER" -H "Content-Type: application/json" -d '{}' https://parseapi.back4app.com/functions/setupDatabase
unset B4A_MASTER
```

Replace `PASTE_YOUR_APP_ID` with your App ID (that one is public). You should see `{"result":{"ok":true, ...` listing 16 classes. Lines with `skipped` next to an index are fine: duplicates are still blocked by Cloud Code.

Check it: Database › Browser should now show Trip, Expense, PackingItem and the other classes, and Destination should have 5 rows.

## 4. Turn on password reset emails

App Settings › **Server Settings** › Verification emails / **Reset password email**: make sure it's on and the app name says TripSmart. Back4App sends the email; you don't need your own email server.

## 5. Run the app

```bash
cd ~/Desktop/tripsmart/app
npx expo start --go -c
```

`-c` clears the bundler cache (needed once, because `metro.config.js` is new). Scan the QR code with your iPhone camera like before. If you use the development build instead, `npx expo start -c`. No new build is needed: everything added runs in both.

## 6. Test it (acceptance tests 1 and 3)

1. **Register** a new account with your real email.
2. Create a trip, tick 2 packing items, add an expense in the other currency, add an activity.
3. Close the app completely (swipe it away), open it again: you skip login and everything is still there.
4. In Back4App › Database › Browser › Trip, your trip is there. Open it: its ACL lists only your user.
5. Profile › Sign out, then **Forgot password** with your email: the reset email arrives.
6. Optional, with a second account: invite it from Travel companions. Sign in as the second account: the invitation shows in Alerts; accept it and the trip appears.

Take screenshots of steps 3 and 4 for the submission.

## If something goes wrong

| What you see | Fix |
| --- | --- |
| Login says "Sample mode" | `app/.env` is missing a value or Expo didn't reload it. Fix `.env`, stop Expo (Ctrl+C), run `npx expo start --go -c` |
| "Invalid function: getMyData" | Cloud Code isn't deployed, or `main.js` isn't at the top of the `cloud` folder. Repeat step 2 |
| "Pick a destination from the list" when creating a trip | Step 3 didn't run, so there are no Destination rows. Run it again |
| `curl` answers "unauthorized" | Wrong App ID or master key. Copy them again from Security & Keys |
| "Unable to resolve module crypto" | Run with `-c` to clear the cache |
| A red "Not saved" message in the app | The change couldn't reach the server; the app reloaded what's saved. Check your connection and try again |
| "Wrong email or password" for a new account | Register first; accounts from sample mode were never saved |

## What changed in the code

- `cloud/`: `setupDatabase`, 17 data functions (load, trips, itinerary, expenses, packing, companions, alerts, profile), security triggers (private users, no self-unlock of `disabled`, disabled users can't log in, one preferences row per user).
- `app/src/lib/parse.ts`: Parse client with the public keys only.
- `app/src/data/remote.ts` and `app/src/state/sync.ts`: every change updates the screen at once, then is saved by the matching Cloud Function, in order. If a save fails, the app shows the error and reloads what the server has.
- Login, registration and forgot password use Parse. Without keys in `.env`, the app runs on sample data as before.
- Tests: 41 Cloud Code checks against a local Parse Server, 6 unit tests, and a live-mode test of the app's sync code. See `docs/test-results.md`.

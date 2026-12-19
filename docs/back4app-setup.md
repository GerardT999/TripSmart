# Final setup: Back4App, push, jobs and admin

Do this once, in order. About 30 minutes. It replaces the Phase 2 and Phase 3 guides; if you already did those, steps you've done are quick to check.

**The master key never goes in the app, the admin site, the repo or a chat.** You only use it in Back4App's own API Console (where it's filled in for you) and in GitHub's encrypted secrets.

## 1. Update your Mac copy

1. Unzip `tripsmart-repo.zip` in Downloads.
2. Copy it over your project. This skips Git's history files and keeps your `.env` and `google-services.json`:

   ```bash
   rsync -a --exclude .git ~/Downloads/tripsmart/ ~/Desktop/tripsmart/
   cd ~/Desktop/tripsmart/app
   npm install
   ```

## 2. Upload the Cloud Code

1. Back4App › your app › **Cloud Code**.
2. Open the top `cloud` folder. Delete the **inner** `cloud` folder (right-click › Delete). Keep the top folder, its one-line `main.js` and `public`.
3. Unzip `tripsmart-cloud-code.zip`. Drag the `cloud` folder it makes onto the top `cloud` folder.
4. Check names have no " copy" or " (1)". It should look like this:

   ```
   cloud
     cloud
       main.js
       functions   admin.js, business.js, data.js, jobs.js, places.js, setup.js
       lib         access.js, callApi.js, packing.js, planner.js, push.js, schema.js,
                   seedPlaces.json, serialize.js, travelApis.js, validate.js
       triggers    security.js
     main.js        require('./cloud/main.js');
   public
   ```

5. Click **Deploy** and wait for the success message.

## 3. Update the database

**API › Console › REST** · method **POST** · endpoint `functions/setupDatabase` · **Use Master Key** on · **Send Query**.

You should see `"ok": true`. It only adds what's missing (this time the Notification `tickets` field), so running it again is safe.

## 4. Make yourself an admin

1. Register in the phone app first if you haven't, with the email you'll use for the admin site.
2. **API › Console › REST** · **POST** · endpoint `functions/grantAdmin` · **Use Master Key** on · body:

   ```json
   {"email": "you@example.com"}
   ```

3. You should see `"ok": true, "admin": "you@example.com"`.

## 5. Schedule the first job on Back4App

1. **Server Settings** (or App Settings) › **Background Jobs** (sometimes listed as Cloud Code Jobs).
2. **Schedule a job** › choose **dailyTripReminders** › every day, at a time like 9:00 AM › save.
3. To test now: use **Run now** if the page has it, or run it from the admin site (step 8).

## 6. Schedule the second job on GitHub

Back4App's free plan schedules one job, so the weather check runs from GitHub Actions. The workflow file is already in the repo (`.github/workflows/weather-job.yml`).

1. Push the updated repo to GitHub (GitHub Desktop: **Commit to main**, then **Push origin**; or `git add -A && git commit -m "Final" && git push` in Terminal).
2. GitHub › your repo › **Settings › Secrets and variables › Actions › New repository secret**. Add two:
   - `B4A_APP_ID`: your App ID
   - `B4A_MASTER_KEY`: your Master Key. This is the one place outside Back4App where it goes: GitHub keeps it encrypted and never shows it again.
3. GitHub › **Actions** › **Daily weather check** › **Run workflow**. The run should finish green and print `HTTP 200`.

It then runs every day at 21:17 UTC on its own.

## 7. Phone: push and the interactive map

1. Start the app:

   ```bash
   cd ~/Desktop/tripsmart/app
   npx expo start -c
   ```

   Open it in your **development build** (the TripSmart app you built, not Expo Go). Push notifications need the development build.
2. Sign in. Allow notifications when asked. The phone is now registered: Back4App › Database › **DeviceToken** has a row with `active` = true.
3. The interactive map needs the map viewer that was just added. In **Expo Go** it works now. For the **development build**, make a new one when you have time:

   ```bash
   npm run build:dev:ios     # or build:dev:android
   ```

   Until then, the Map screen shows the dotted plot and says so. Everything else works in the current build.

## 8. Run the admin site

```bash
cd ~/Desktop/tripsmart/admin
cp .env.example .env
open -e .env
```

Fill in `VITE_PARSE_APP_ID` and `VITE_PARSE_JS_KEY` (same values as `app/.env`), save, then:

```bash
npm install
npm run dev
```

Open **http://localhost:5173** and sign in with your admin account.

## 9. Check everything (acceptance tests)

| # | Do this | You should see |
| --- | --- | --- |
| 1 | Register, sign out, Forgot password, sign in | Reset email arrives; sign-in works |
| 2 | Explore › search **Kyoto** › open it | Wikipedia text and photo, forecast, next holiday |
| 3 | New trip to Kyoto › Generate itinerary › edit a day › close and reopen the app | Days filled with real places; your edit is still there |
| 4 | Add expenses in USD and EUR until the budget passes 80% | Totals in the trip currency; a **"Budget at 80%" push** |
| 5 | Packing › Regenerate › tick items › reopen the app | Ticked items stay ticked |
| 6 | Invite a second account; sign in as a third account and search for the trip | The invitee gets a push and can accept; the third account can't see it |
| 7 | Tap any push | The app opens on the matching screen |
| 8 | Admin › Settings › **Run trip reminders now**, twice (with a trip starting in 3 days) | First run: alerts sent. Second run: `duplicate`, nothing sent |
| 9 | Admin › Settings › **Simulate API failure** on › open a city in the app | "… unavailable right now" with Try again. Turn it off after |
| 10 | Sign in to the admin site with a normal account | "This account isn't an admin." |

Admin › **API monitoring** and **Notification history** show every API call and every push with its Expo receipt: screenshot them for the "backend execution" evidence.

## If something goes wrong

| What you see | Fix |
| --- | --- |
| "Invalid function: …" | A file is missing or misnamed in Cloud Code. Compare with step 2 and Deploy again |
| Cloud Code › **Logs** shows "Cannot find module" | The file it names is missing from `lib` or `functions` |
| No push arrives | DeviceToken row missing → sign out and in on the phone (development build, notifications allowed). Admin › Notification history shows `skipped: no registered device` or the Expo error |
| Push arrives but tapping does nothing | Update the app code (step 1) and restart with `-c` |
| Weather or Wikipedia empty for a city | Admin › API monitoring › filter **empty**: the Details column shows what the API sent. Send me that text |
| GitHub run fails with 401/403 | Re-check the two secrets' names and values |
| Admin site: "This account isn't an admin" for you | Run step 4 again with the exact email you registered |

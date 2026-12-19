# Phase 3 setup: live travel APIs

About 10 minutes. After this, city search, destination text and photos, weather, attractions, holidays and exchange rates are real and come from the 5 free APIs through Cloud Code.

## 1. Update your project

1. Unzip `tripsmart-repo.zip` and copy it over your project (your `.env` stays):

   ```bash
   cp -R ~/Downloads/tripsmart/ ~/Desktop/tripsmart/
   cd ~/Desktop/tripsmart/app
   npm install
   ```

## 2. Replace the Cloud Code on Back4App

Your Back4App `cloud` folder has a `cloud` folder inside it, plus a small `main.js` that loads it. Keep that small `main.js`. Replace the **inner** folder:

1. Back4App › **Cloud Code**.
2. Delete the **inner** `cloud` folder (right-click › Delete). Don't delete the top `cloud` folder or its `main.js`.
3. Unzip `tripsmart-cloud-code.zip`. Drag the `cloud` folder it makes onto the top `cloud` folder in Back4App.
4. Check it looks like this, then click **Deploy**:

   ```
   cloud
     cloud
       main.js
       functions   data.js, places.js, setup.js
       lib         access.js, callApi.js, packing.js, schema.js, seedPlaces.json,
                   serialize.js, travelApis.js, validate.js
       triggers    security.js
     main.js        (the one line: require('./cloud/main.js');)
   public
   ```

## 3. Add the new database fields

Same as last time: **API › Console › REST**, method **POST**, endpoint `functions/setupDatabase`, **Use Master Key** on, **Send Query**.

You should see `"ok": true`, with `fieldsAdded` listing `region` and `wikiUrl` for Destination and `imageUrl` and `wikiUrl` for Attraction.

## 4. Test it on your phone

```bash
cd ~/Desktop/tripsmart/app
npx expo start --go -c
```

| # | Do this | You should see | Screenshot |
| --- | --- | --- | --- |
| 1 | Explore | The 5 cities with **real photos** and "Text from Wikipedia" | ✅ |
| 2 | Explore › search, type **Kyoto** | Kyoto, Japan, and "Search by Open-Meteo.com" | ✅ |
| 3 | Open Kyoto | Wikipedia text and photo, a 5-day forecast with "updated X ago", next public holiday | ✅ |
| 4 | Kyoto › See all attractions | Real museums, temples and parks with match %. The first load can take up to 25 seconds | ✅ |
| 5 | Tap a place | Details, plus "Read more on Wikipedia" when it has an article | |
| 6 | Home › Currency converter | Today's USD/EUR rate, "Exchange rates: Frankfurter" | ✅ |
| 7 | New trip › search a city › create it › Generate itinerary | Days filled with real places; rainy days put indoor places first | ✅ |
| 8 | Add an expense in the other currency | The trip total uses the real rate of that day | |
| 9 | Settings › turn on **Simulate API failure**, open a city | "… is unavailable right now", with **Try again** | ✅ |
| 10 | Back4App › Database › Browser › **ApiLog** | One row per API call: provider, ok/error/simulated, time, cache hit | ✅ |

Turn **Simulate API failure** off again afterwards.

## If something goes wrong

| What you see | Fix |
| --- | --- |
| "Invalid function: searchDestinations" | The new Cloud Code isn't deployed. Repeat step 2 and check `places.js` is in `functions` |
| "Cannot find module './lib/callApi.js'" in Cloud Code logs | `callApi.js` or `travelApis.js` is missing from the inner `lib` folder |
| Search works but a city shows "unavailable" | One API is down or slow. Tap Try again. Back4App › Cloud Code › **Logs** shows the error; ApiLog shows which provider |
| Attractions take long | Overpass (OpenStreetMap) is slow on the first load for a city; after that it's cached for 7 days |
| "Places is busy right now" | Overpass answered "too many requests". The app waits a minute; cached cities still work |

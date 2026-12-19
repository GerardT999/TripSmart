# TripSmart Admin

React web app (Vite) for TripSmart admins. Eight screens: Login, Dashboard, Users, Trips, Push, API monitoring, Notifications, Settings (with scheduled jobs and the action log).

It uses only the public App ID and JavaScript key. Admin powers come from the **Admin role**, which Cloud Code checks on every call; a normal account is refused.

## Run it

```bash
cd admin
cp .env.example .env      # then fill in VITE_PARSE_APP_ID and VITE_PARSE_JS_KEY
npm install
npm run dev               # opens http://localhost:5173
```

Make your account an admin once (Back4App › API › Console › REST, POST `functions/grantAdmin`, Use Master Key on, body `{"email":"you@example.com"}`).

## Put it online (optional)

`npm run build` makes a `dist` folder. Upload its contents into Back4App's Cloud Code `public` folder and turn on Web Hosting (App Settings › Server Settings › Web Hosting) to get a `*.b4a.app` address.

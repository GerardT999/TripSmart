# Expo development build on a physical phone

TripSmart needs a development build, not Expo Go, because push notifications and the MapLibre map use native code. EAS builds it in the cloud, so you don't need Android Studio or Xcode.

**Use an Android phone if anyone on the team has one.** It's free. iPhone builds need a paid Apple Developer account ($99/year).

The project is already set up: `expo-dev-client` and `expo-notifications` are installed, `eas.json` has a `development` profile, and the app ID is `com.tripsmart.app`.

## Before you start

- Node.js installed on your computer, and the repo cloned.
- A free Expo account at expo.dev (one person creates it and invites the team to an Expo organization, or everyone uses the same project).
- For Android push: a free Google account for Firebase.

## Android (recommended)

### 1. Log in and link the project (once)

```bash
cd app
npm install
npx eas-cli@latest login
npx eas-cli@latest init        # creates the EAS project and writes its projectId into app.json
```

Commit the `app.json` change so the whole team uses the same project.

### 2. Set up Firebase for push (once, before the first build)

Doing this first means the first build can already receive pushes.

1. Go to console.firebase.google.com and create a project named **TripSmart**.
2. Click **Add app** › Android. Package name: `com.tripsmart.app`. Skip the SDK steps.
3. Download **google-services.json** and put it in the `app/` folder. It's safe to commit: it holds only public identifiers. The app config picks it up automatically.
4. In Firebase, open **Project settings › Service accounts › Generate new private key**. This JSON **is** secret: keep it out of the repo (the `.gitignore` already blocks `*firebase-adminsdk*.json` and `service-account*.json`).
5. Upload that private key to Expo:
   ```bash
   npx eas-cli@latest credentials
   ```
   Choose **Android › development** (or production) **› Google Service Account › Manage your Google Service Account Key for Push Notifications (FCM V1) › Set up › Upload a new service account key**. You can also do this on expo.dev under **Project settings › Credentials**.

### 3. Build

```bash
npm run build:dev:android
```

The first build takes about 10–20 minutes on EAS's free tier (it may wait in a queue). EAS creates the Android signing key for you; say yes when asked.

### 4. Install on the phone

When the build finishes, scan the QR code in the terminal (or open the build page on expo.dev from the phone) and install the APK. Allow installs from your browser if Android asks.

### 5. Run the app

```bash
npx expo start
```

Open the **TripSmart** app on the phone (not Expo Go). It finds the dev server on the same Wi-Fi network; if not, scan the QR code from the terminal with the phone's camera. Code changes now reload instantly. You only rebuild when native packages or `app.json` change.

## iPhone (needs a paid Apple Developer account)

```bash
cd app
npm install
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest device:create     # register the iPhone; open the link on the phone
npm run build:dev:ios
```

- When EAS asks, sign in with the Apple Developer account and let it create the certificates.
- When it asks about push notifications, say yes and let it create an Apple Push Notifications key.
- On the iPhone, turn on **Settings › Privacy & Security › Developer Mode**, then install from the QR code.

## Send the first real push (Phase 1 done-check)

1. In the app, go to **Profile › Settings** and tap **Get push token**. Allow notifications.
2. Tap **Share token** to send it to your computer, or copy it from the screen. It looks like `ExponentPushToken[xxxxxxxx]`.
3. Open expo.dev/notifications, paste the token, add a title and a message, and click **Send**.
4. The notification should appear on the phone. If the app is open, the card shows "Received: …".

Record a short screen video of this: the spec asks for evidence of remote push delivery.

## When to rebuild

| Change | Rebuild? |
| --- | --- |
| Screens, styles, JavaScript/TypeScript code | No: it reloads |
| `npx expo install` of a package with native code | Yes |
| `app.json` / `app.config.js` (plugins, icons, IDs) | Yes |
| Adding `google-services.json` | Yes |

## Troubleshooting

| Problem | Fix |
| --- | --- |
| "No EAS project ID" on the push card | Run `npx eas-cli@latest init` in `app/`, commit `app.json`, rebuild |
| Push token works, but nothing arrives on Android | FCM V1 key not uploaded, or `google-services.json` was added after the build: upload the key and rebuild |
| Permission not granted | Phone Settings › Apps › TripSmart › Notifications: turn on |
| Phone can't reach the dev server | Same Wi-Fi for both, or run `npx expo start --tunnel` |
| Build fails on a package version | Run `npx expo install --fix` in `app/`, commit, rebuild |

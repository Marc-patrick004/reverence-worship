# Reverence Worship mobile app (Android + iOS)

Capacitor shell that loads https://www.reverenceworshipteam.rw inside a native app, so every web update appears in the app without a store release. The URL is set in `capacitor.config.json`.

## Build

- Android (Windows/macOS/Linux, needs Android Studio): `npm run android`, then build a signed AAB for Google Play.
- iOS (macOS with Xcode only): `npm run ios`, then Product > Archive and upload to App Store Connect.

After changing `capacitor.config.json` or icons, run `npm run sync`. Regenerate icons from `assets/icon-only.png` with `npm run assets`.

## Store notes

App Store review rejects apps that are only a website wrapper. Add native value before submitting to iOS, for example push notifications (`@capacitor/push-notifications`), biometric login or offline screens.

# SFTM Driver — Native iOS & Android App (Capacitor 6)

Native iOS (`.ipa` / App Store) and Android (`.apk` / `.aab` / Google Play) wrapper for **SFTM Driver** (`https://212.56.41.133.sslip.io/driver`).

## Included Native Capabilities
- **Native GPS (`@capacitor/geolocation`)**: High-accuracy continuous position watch for live tracking.
- **Native Camera (`@capacitor/camera`)**: Instant native shutter for e-POD delivery proof photos.
- **Native Haptics (`@capacitor/haptics`)**: Tactile feedback for SOS alerts, e-POD signatures, and mission updates.
- **Native Network (`@capacitor/network`)**: Instant offline queue flush as soon as 4G/Wi-Fi reconnects.
- **Native StatusBar & SplashScreen**: Grounded `#090d16` dark shell with iOS safe-area support.

## Automatic APK Build on GitHub Actions (No Android Studio Required)
Push to `main` or open **GitHub -> Actions -> Build SFTM Driver Mobile (Android APK & iOS Sync) -> Run workflow** to download `SFTM-Driver-debug.apk` directly as a build artifact.

## Local Build Commands

### Android (APK / Play Store AAB)
```bash
cd apps/driver-android
npm install
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
# Output: android/app/build/outputs/apk/debug/app-debug.apk
```

### iOS (Xcode / App Store) — Requires macOS + Xcode
```bash
cd apps/driver-android
npm install
npx cap add ios
npx cap sync ios
npx cap open ios
```
In Xcode:
1. Select your Apple Developer Team under **Signing & Capabilities**.
2. Verify `Info.plist` includes `NSLocationWhenInUseUsageDescription`, `NSLocationAlwaysAndWhenInUseUsageDescription`, and `NSCameraUsageDescription`.
3. Choose **Product -> Archive** to publish to TestFlight / App Store.

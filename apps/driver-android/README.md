# SFTM Driver Android APK (`SFTM-Driver.apk`)

Cette application Android encapsule l'interface **SFTM Driver** (`https://212.56.41.133.sslip.io/driver`) via **Capacitor** avec permissions GPS, réseau et file d'attente hors-ligne (`Offline Queue`).

## Compilation automatique sur GitHub Actions
1. Ouvrez le dépôt GitHub -> onglet **Actions** -> workflow **Build SFTM-Driver Android APK**.
2. Cliquez sur **Run workflow** (ou il se déclenche automatiquement à chaque push modifiant `apps/driver-android/`).
3. Téléchargez l'artefact **`SFTM-Driver.apk`** et installez-le sur Android.

## Compilation locale (optionnel)
```bash
cd apps/driver-android
npm install
mkdir -p www && echo "<html><body>SFTM Driver</body></html>" > www/index.html
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```
Le fichier généré se trouve dans `android/app/build/outputs/apk/debug/app-debug.apk`.

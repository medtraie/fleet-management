import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ma.sftmgps.driver',
  appName: 'SFTM Driver',
  webDir: 'www',
  server: {
    url: 'https://212.56.41.133.sslip.io/driver',
    cleartext: false,
    androidScheme: 'https',
    iosScheme: 'https',
    allowNavigation: ['212.56.41.133.sslip.io', '*.sslip.io'],
    errorPath: 'index.html',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#090d16',
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    backgroundColor: '#090d16',
    contentInset: 'automatic',
    allowsLinkPreview: false,
    preferredContentMode: 'mobile',
    scrollEnabled: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: '#090d16',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#090d16',
      overlaysWebView: false,
    },
    Geolocation: {
      enableHighAccuracy: true,
    },
    Camera: {
      presentationStyle: 'fullscreen',
    },
  },
};

export default config;

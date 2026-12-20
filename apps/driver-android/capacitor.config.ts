import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ma.sftmgps.driver',
  appName: 'SFTM Driver',
  webDir: 'www',
  server: {
    url: 'https://212.56.41.133.sslip.io/driver',
    cleartext: false,
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#050811',
  },
  plugins: {
    Geolocation: {
      enableHighAccuracy: true,
    },
  },
};

export default config;

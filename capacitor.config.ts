import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.dinosaurcollection.android',
  appName: 'DINOSAUR COLLECTION',
  webDir: 'dist',
  backgroundColor: '#0B0D11',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#0B0D11',
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'native',
      initialViewportFitValueHint: 'cover',
      style: 'DARK',
      hidden: false,
    },
    CapacitorSQLite: {
      androidIsEncryption: false,
      androidBiometric: {
        biometricAuth: false,
      },
    },
  },
};

export default config;

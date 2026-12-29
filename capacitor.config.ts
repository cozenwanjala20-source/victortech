import type { CapacitorConfig } from '@capacitor/cli';

const appUrl = process.env.VITE_APP_URL?.trim();

const config: CapacitorConfig = {
  appId: 'com.victortechsolution.app',
  appName: 'Victor Tech Solution',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: appUrl
    ? {
        url: appUrl,
        cleartext: appUrl.startsWith('http://'),
      }
    : undefined,
  android: {
    allowMixedContent: false,
  },
};

export default config;

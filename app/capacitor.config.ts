import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ca.landlocator.app',
  appName: 'LandLocator',
  webDir: 'dist',
  // Identify the app to map tile servers, as their usage policies ask.
  appendUserAgent: 'LandLocator/1.0',
  android: { allowMixedContent: false },
  plugins: {
    SplashScreen: { launchShowDuration: 600, backgroundColor: '#EDF0EA', showSpinner: false },
  },
};

export default config;

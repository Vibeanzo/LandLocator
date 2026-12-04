import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ca.landlocator.app',
  appName: 'LandLocator',
  webDir: 'dist',
  // Identify the app to map tile servers, as their usage policies ask.
  appendUserAgent: 'LandLocator/1.0',
  android: { allowMixedContent: false },
  plugins: {
    // Same blue as the intro animation, so the native splash hands over seamlessly.
    SplashScreen: { launchShowDuration: 3000, backgroundColor: '#1E3A5C', showSpinner: false },
  },
};

export default config;

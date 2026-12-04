import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  build: { outDir: 'dist', target: 'es2020' },
  test: { include: ['test/**/*.test.ts'] },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null, // registered from main.ts, on the web only (not inside the Android app)
      manifest: {
        name: 'LandLocator',
        short_name: 'LandLocator',
        description: 'Turn an Alberta or Saskatchewan land description (LSD, quarter or section) into a map pin and directions.',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#EDF0EA',
        theme_color: '#1E3A5C',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Survey data is precached so every lookup works offline after the first visit.
        globPatterns: ['**/*.{js,css,html,woff2,png,json,llg}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            // Map tiles you have looked at stay available without signal for a while.
            urlPattern: /^https:\/\/(server\.arcgisonline\.com|tile\.openstreetmap\.org)\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'map-tiles',
              expiration: { maxEntries: 3000, maxAgeSeconds: 30 * 24 * 3600 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});

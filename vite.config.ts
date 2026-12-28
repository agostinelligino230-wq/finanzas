import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'],
      manifest: {
        name: "Finanzas Personales",
        short_name: "Finanzas Personales",
        description: "Finanzas Personales",
        theme_color: '#0a0b14',
        background_color: '#0a0b14',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // El lector de Excel (xlsx) se baja recién al importar un archivo: no se precarga para todos.
      workbox: {
        navigateFallback: '/index.html', cleanupOutdatedCaches: true, skipWaiting: true, clientsClaim: true,
        importScripts: ['/avisos-sw.js'], // Las alertas (public/avisos-sw.js).
        manifestTransforms: [async (entries) => ({ manifest: entries.filter((entry) => !/\/xlsx-[^/]*\.js$|avisos-sw\.js$/.test(entry.url)), warnings: [] })],
      },
    }),
  ],
});

import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

// Yayın adresi /fitness/ yolunda kalmalı: tarayıcı verisi adrese bağlı.
export default defineConfig({
  base: '/fitness/',
  build: { target: 'es2022', sourcemap: false },
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      filename: 'sw.js',          // eski service worker ile aynı ad: yüklü uygulama yerinde güncellenir
      manifest: false,            // public/manifest.json (id ve scope değişmez)
      injectRegister: false,
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        navigateFallback: 'index.html',
        importScripts: ['sw-notify.js'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  preview: { port: 4173, strictPort: true },
});

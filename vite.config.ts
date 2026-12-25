import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// "single" mode makes one self-contained HTML file for previews: no service worker.
export default defineConfig(({ mode }) => ({
  base: './',
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', emptyOutDir: true },
  plugins: [
    react(),
    mode === 'single'
      ? viteSingleFile()
      : VitePWA({
          registerType: 'autoUpdate',
          // Plain registration: a new version applies on the next launch, never mid-game.
          injectRegister: 'script-defer',
          workbox: { globPatterns: ['**/*.{js,css,html,mp3,woff2,png,svg}'] },
          manifest: {
            name: 'Son et but !',
            short_name: 'Son et but',
            description: 'A French sound game for early readers',
            lang: 'fr-CA',
            display: 'fullscreen',
            background_color: '#0b2f6b',
            theme_color: '#0b2f6b',
            icons: [
              { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
          },
        }),
  ],
}));

import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Provides every voice clip by id: as files normally, as base64 inside the single-file build. */
function clips(single: boolean): Plugin {
  const dir = 'src/audio';
  const list = (sub: string) => readdirSync(dir + sub).filter((f) => f.endsWith('.mp3')).map((f) => (sub + f).slice(1, -4));
  const ids = [...list('/'), ...list('/en/')];
  return {
    name: 'clips',
    resolveId: (id) => (id === 'virtual:clips' ? '\0clips' : undefined),
    load(id) {
      if (id !== '\0clips') return;
      if (single)
        return `export const clips = ${JSON.stringify(Object.fromEntries(ids.map((i) => [i, readFileSync(`${dir}/${i}.mp3`, 'base64')])))}`;
      return ids.map((i, n) => `import c${n} from '/${dir}/${i}.mp3?no-inline';`).join('\n') +
        `\nexport const clips = {${ids.map((i, n) => `${JSON.stringify(i)}: c${n}`).join(',')}};`;
    },
  };
}

// "single" mode makes one self-contained HTML file for previews: no service worker.
export default defineConfig(({ mode }) => ({
  base: './',
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', emptyOutDir: true },
  plugins: [
    react(),
    clips(mode === 'single'),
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
            description: 'A French learning app for early readers',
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

import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

/** Генерирует sw.js со списком всех файлов сборки (precache).
 * Версия — хеш содержимого всех файлов: любое изменение текста, кода или картинки даёт новую версию. */
function serviceWorker(): Plugin {
  return {
    name: 'haiku-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      const extra = ['./', 'index.html', 'manifest.webmanifest', 'icons/favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png', 'icons/icon-maskable-512.png', 'og-image.png'];
      const list = Array.from(new Set([...extra, ...files])).map((f) => (f === './' ? f : './' + f.replace(/^\.\//, '')));
      const h = createHash('sha256');
      h.update(list.join('|'));
      for (const name of Object.keys(bundle).sort()) {
        const c = bundle[name]!;
        h.update(name);
        h.update('code' in c ? c.code : typeof c.source === 'string' ? c.source : Buffer.from(c.source));
      }
      for (const f of extra.filter((x) => x !== './' && x !== 'index.html')) {
        try {
          h.update(readFileSync(new URL('./public/' + f, import.meta.url)));
        } catch {
          /* файла нет — не участвует */
        }
      }
      const version = h.digest('hex').slice(0, 16);
      const src = `/* HaikuStudy service worker — generated at build */
const APP = 'haikustudy';
// кэш привязан к приложению и к области SW: соседние приложения на том же домене не затрагиваются
const PREFIX = APP + ':' + new URL(self.registration.scope).pathname + ':';
const VERSION = PREFIX + '${version}';
const PRECACHE = ${JSON.stringify(list)};
const okToCache = (r) => r && r.ok && r.status === 200 && r.type === 'basic';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)));
});
self.addEventListener('message', (e) => { if (e.data === 'skip-waiting') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => (k.startsWith(PREFIX) && k !== VERSION) || k.startsWith('hs-')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // сеть первой; страницы ошибок (404, 500) не кэшируются и не подменяют рабочую оболочку
    e.respondWith(
      fetch(req)
        .then((r) => {
          if (okToCache(r)) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put('./index.html', copy)); return r; }
          return caches.match('./index.html', { ignoreSearch: true }).then((hit) => hit || r);
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true })),
    );
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((r) => { if (okToCache(r)) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); } return r; })),
  );
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

export default defineConfig({
  base: process.env.HS_BASE ?? './',
  plugins: [react(), serviceWorker()],
  // весь курс (контент + рисунки) нужен офлайн и кэшируется целиком, поэтому крупный основной чанк — осознанно
  build: { sourcemap: false, target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 1000 },
  server: { port: 5173 },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
  },
} as Parameters<typeof defineConfig>[0]);

// Service worker: guarda o app e a base de rodovias para funcionar sem internet.
const VERSAO = 'kmleste-v1.2.0';
const ARQUIVOS = ['./', 'index.html', 'style.css', 'app.js', 'engine.js', 'db.js', 'export.js',
  'lib/jszip.min.js', 'lib/jspdf.umd.min.js', 'pdf.js', 'data/rodovias.json', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});

'use strict';
// Gym Salinas: funciona sin internet y siempre busca la última versión.
const PREFIX = 'gym-salinas-';
const CACHE_NAME = PREFIX + 'v1.2.0';
const CORE = [
  './',
  './index.html',
  './styles.css?v=1.2.0',
  './app.js?v=1.2.0',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './fonts/inter-latin-400-normal.woff2',
  './fonts/inter-latin-600-normal.woff2',
  './fonts/inter-latin-700-normal.woff2'
];
const NETWORK_TIMEOUT_MS = 4000;

// La versión nueva solo se instala si TODOS sus archivos se descargaron (addAll es todo o nada).
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

// Solo borra cachés viejos de esta misma app; nunca los de otras apps.
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// La app pide volver a guardar sus archivos por si otra app borró el caché.
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'recache') {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(CORE)).catch(() => {}));
  }
});

function saveIfOk(request, response) {
  if (response && response.ok && response.type === 'basic') {
    const copy = response.clone();
    return caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
  }
  return Promise.resolve();
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const fromCache = async () => (await caches.match(req, { ignoreSearch: true })) || (await caches.match('./index.html')) || (await caches.match('./'));
      const network = fetch(req).then(res => { event.waitUntil(saveIfOk(req, res)); return res; });
      try {
        const cached = await fromCache();
        if (!cached) return await network;
        const limit = new Promise(resolve => setTimeout(() => resolve(null), NETWORK_TIMEOUT_MS));
        return (await Promise.race([network.catch(() => null), limit])) || cached;
      } catch (e) {
        return (await fromCache()) || Response.error();
      }
    })());
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req).then(res => { event.waitUntil(saveIfOk(req, res)); return res; }))
  );
});

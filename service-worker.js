/* ============================================================
   🛠️ SERVICE WORKER — Sihina Kakulu PWA
   Offline caching + faster loading
   ============================================================ */

const CACHE_VERSION = 'sihina-kakulu-v1';
const CACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './logo.png',
  './lk.png',
  './Western_Province_Flag_(SRI_LANKA).png'
];

/* ---------- Install: cache core files ---------- */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => {
      return Promise.allSettled(
        CACHE_URLS.map((url) =>
          cache.add(url).catch(() => { /* ignore missing files */ })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

/* ---------- Activate: clean old caches ---------- */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_VERSION)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

/* ---------- Fetch: cache-first for static, network-first for rest ---------- */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Only handle same-origin requests
  if (url.origin !== self.location.origin) return;

  // Cache-first for static assets
  const staticExt = /\.(?:png|jpg|jpeg|gif|svg|webp|css|js|woff2?|ttf|mp3|mp4|json)$/i;
  if (staticExt.test(url.pathname) || url.pathname === '/' || url.pathname.endsWith('/index.html')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, copy));
          }
          return res;
        }).catch(() => cached);
      })
    );
    return;
  }

  // Network-first for HTML / API
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
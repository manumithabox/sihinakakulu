/* ============================================================
   🌸 සිහින කැකුළු — Service Worker (PWA)
   ============================================================ */
const VERSION = 'v4.0.0';
const CACHE_NAME = 'sihina-kakulu-' + VERSION;
const RUNTIME_CACHE = 'sihina-runtime-' + VERSION;

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './logo.png'
];

// Optional assets (won't break if missing)
const OPTIONAL_ASSETS = [
  './lk.png',
  './Western_Province_Flag_(SRI_LANKA).png',
  './photo1.jpg',
  './photo2.jpg',
  './video2.mp4',
  './සිහින කැකුළු ගීතය.mp3',
  './report1.pdf',
  './report2.pdf',
  './සිහින කැකුළු ළමා සමාජය.pdf'
];

/* ---------- INSTALL ---------- */
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Precache essential
    await Promise.all(
      PRECACHE_ASSETS.map(url => cache.add(url).catch(e => console.warn('[SW] Precache miss:', url, e)))
    );
    // Optional
    await Promise.all(
      OPTIONAL_ASSETS.map(url => cache.add(url).catch(() => {}))
    );
    await self.skipWaiting();
  })());
});

/* ---------- ACTIVATE ---------- */
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(k => k !== CACHE_NAME && k !== RUNTIME_CACHE)
        .map(k => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

/* ---------- FETCH ---------- */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if(req.method !== 'GET') return;

  const url = new URL(req.url);

  // Skip external (YouTube, Google Forms, etc.)
  if(url.origin !== location.origin) return;

  // Navigation requests → network-first, fallback to cache
  if(req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(RUNTIME_CACHE);
        cache.put(req, fresh.clone());
        return fresh;
      } catch {
        const cached = await caches.match(req);
        if(cached) return cached;
        const index = await caches.match('./index.html');
        if(index) return index;
        return new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
      }
    })());
    return;
  }

  // Static assets → cache-first, then network
  event.respondWith((async () => {
    const cached = await caches.match(req);
    if(cached) return cached;
    try {
      const fresh = await fetch(req);
      if(fresh && fresh.status === 200) {
        const cache = await caches.open(RUNTIME_CACHE);
        cache.put(req, fresh.clone());
      }
      return fresh;
    } catch {
      return new Response('Offline', { status: 503 });
    }
  })());
});

/* ---------- PUSH NOTIFICATIONS ---------- */
self.addEventListener('push', (event) => {
  let data = { title: 'සිහින කැකුළු', body: 'අලුත් යාවත්කාලීනයක්!', icon: 'logo.png' };
  if(event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch { data.body = event.data.text(); }
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: data.icon || 'logo.png',
      badge: 'logo.png',
      vibrate: [200, 100, 200],
      data: { url: data.url || './' }
    })
  );
});

/* ---------- NOTIFICATION CLICK ---------- */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || './';
  event.waitUntil((async () => {
    const all = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for(const client of all) {
      if(client.url.includes(location.origin)) {
        client.focus();
        if('navigate' in client) client.navigate(targetUrl);
        return;
      }
    }
    if(clients.openWindow) return clients.openWindow(targetUrl);
  })());
});

/* ---------- MESSAGE (manual trigger) ---------- */
self.addEventListener('message', (event) => {
  if(!event.data) return;
  if(event.data.type === 'SKIP_WAITING') self.skipWaiting();
  if(event.data.type === 'SHOW_NOTIFICATION') {
    self.registration.showNotification(event.data.title || 'සිහින කැකුළු', {
      body: event.data.body || '',
      icon: 'logo.png',
      badge: 'logo.png'
    });
  }
});
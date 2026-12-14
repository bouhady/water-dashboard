const CACHE = 'water-dash-v1';
const ASSETS = [
  '/water-dashboard/',
  '/water-dashboard/index.html',
  '/water-dashboard/manifest.json',
  '/water-dashboard/icons/icon-192.png',
  '/water-dashboard/icons/icon-512.png',
  '/water-dashboard/icons/icon-maskable-512.png',
  '/water-dashboard/icons/apple-touch-icon.png',
  '/water-dashboard/icons/favicon-32.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Navigation → network-first, fallback to cached index.html
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).catch(() => caches.match('/water-dashboard/index.html'))
    );
    return;
  }

  // data.json → network-first (always try fresh), fallback to cache
  if (url.pathname.endsWith('data.json')) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put(req, clone));
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Same-origin static → cache-first, then network
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        const clone = res.clone();
        caches.open(CACHE).then((c) => c.put(req, clone));
        return res;
      }))
    );
    return;
  }

  // Cross-origin (CDN: Chart.js, fonts) → stale-while-revalidate
  e.respondWith(
    caches.match(req).then((cached) => {
      const fetched = fetch(req).then((res) => {
        const clone = res.clone();
        caches.open(CACHE).then((c) => c.put(req, clone));
        return res;
      }).catch(() => cached);
      return cached || fetched;
    })
  );
});

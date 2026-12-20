/* VNTalk service worker: makes the app open offline.
 * - Page (navigation): network first, fall back to the cached copy when offline.
 * - Other same-origin files (hashed JS/CSS, icons): cache first.
 * The page posts the list of files it loaded; anything else under assets/ is old and removed.
 */
const CACHE = 'vntalk-v1';
// Files are content-hashed, so a cached copy is right whatever the request headers (servers may send Vary: Origin).
const MATCH = { ignoreVary: true };
const CORE = ['./', './manifest.webmanifest', './icon.svg', './icon-192.png', './apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('./', copy));
          }
          return res;
        })
        .catch(() => caches.match('./', MATCH).then((r) => r || Response.error())),
    );
    return;
  }

  event.respondWith(
    caches.match(req, MATCH).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'cache-urls' || !Array.isArray(data.urls)) return;
  const wanted = new Set(
    data.urls
      .map((u) => {
        try {
          return new URL(u, self.location.href);
        } catch {
          return null;
        }
      })
      .filter((u) => u && u.origin === self.location.origin)
      .map((u) => u.href.split('#')[0]),
  );
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await Promise.all([...wanted].map((u) => cache.match(u, MATCH).then((hit) => hit || cache.add(u).catch(() => undefined))));
      // Drop hashed files from older builds.
      const keys = await cache.keys();
      await Promise.all(
        keys.filter((k) => k.url.includes('/assets/') && !wanted.has(k.url)).map((k) => cache.delete(k)),
      );
    }),
  );
});

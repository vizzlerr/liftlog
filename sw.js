// Caches the app so it opens with no internet connection.
const CACHE = 'liftlog-v12';
const FILES = ['./', './index.html', './manifest.json', './icon-180.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

// Keep the previous version's files around as a fallback, only remove much older caches.
self.addEventListener('activate', e => {
  e.waitUntil(self.clients.claim());
});

const fromCache = req => caches.match(req, { ignoreSearch: true })
  .then(r => r || caches.match('./index.html', { ignoreSearch: true }))
  .then(r => r || caches.keys().then(keys => {
    // Last resort: look through every saved version.
    return keys.reduce((p, k) => p.then(found => found || caches.open(k).then(c => c.match(req, { ignoreSearch: true }).then(m => m || c.match('./index.html')))), Promise.resolve(null));
  }));

// Network first so updates arrive, but only accept real, working responses.
// If the site is down or returns an error page (404/500), use the saved copy.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request, { cache: 'no-store' }).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      }
      return fromCache(e.request).then(r => r || res);
    }).catch(() => fromCache(e.request).then(r => r || new Response('Offline and no saved copy yet. Open LiftLog once with internet.', { status: 503, headers: { 'Content-Type': 'text/plain' } })))
  );
});

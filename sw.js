const CACHE_NAME = 'property-dealer-pwa-v1';
const SHELL_URLS = [
  './',
  './index.html',
  './manifest.json',
  './flutter_bootstrap.js',
  './favicon.png',
  './icons/Icon-192.png',
  './icons/Icon-512.png',
  './icons/Icon-maskable-192.png',
  './icons/Icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const urls = new Set(SHELL_URLS);
    try {
      const resp = await fetch('./precache_manifest.json', { cache: 'no-cache' });
      if (resp.ok) {
        const manifest = await resp.json();
        const entries = Array.isArray(manifest)
          ? manifest
          : (manifest.entries || manifest.assets || Object.keys(manifest));
        for (const entry of entries) {
          const rawUrl = typeof entry === 'string' ? entry : (entry && (entry.url || entry.path));
          if (rawUrl) {
            const normalized = rawUrl.startsWith('./') || rawUrl.startsWith('/') ? rawUrl : './' + rawUrl;
            urls.add(normalized);
          }
        }
      }
    } catch (_) {
      // Proceed with shell URLs if precache_manifest.json is unavailable
    }

    for (const url of urls) {
      try {
        await cache.add(url);
      } catch (_) {
        // Ignore individual optional asset misses during install
      }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const networkResp = await fetch(event.request);
        if (networkResp && networkResp.ok) {
          cache.put('./index.html', networkResp.clone());
        }
        return networkResp;
      } catch (_) {
        return (await cache.match('./index.html')) || (await cache.match('./'));
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request, { ignoreSearch: true });
    if (cached) return cached;

    try {
      const networkResp = await fetch(event.request);
      if (networkResp && networkResp.ok) {
        cache.put(event.request, networkResp.clone());
      }
      return networkResp;
    } catch (_) {
      return Response.error();
    }
  })());
});

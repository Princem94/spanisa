const CACHE_NAME = 'spanisa-v95';

const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './build-cv.html',
  './privacy.html',
  './accessibility.html',
  './styles.css',
  './builder.js',
  './manifest.json',
  './cvbuilderlogo.jpg',
  './cvbuilderhero.jpg'
];

// 1. INSTALL: Cache every file individually so one missing asset never breaks offline mode
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        ASSETS_TO_CACHE.map(async (asset) => {
          try {
            const response = await fetch(asset, { cache: 'reload' });
            if (response && response.ok) {
              await cache.put(asset, response.clone());
            }
          } catch (err) {
            console.warn('Skipped caching asset during install:', asset, err);
          }
        })
      );
    })
  );
  self.skipWaiting();
});

// 2. ACTIVATE: Remove old caches and take immediate control of all open tabs
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Helper: Ensure cached Response is never marked as redirected (avoids Chrome ERR_FAILED)
async function cleanResponse(response) {
  if (!response) return null;
  if (!response.redirected) return response;
  const body = await response.blob();
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  });
}

// 3. FETCH: Network-first with guaranteed clean cache fallback when offline
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isHtmlNav =
    event.request.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html');

  if (isHtmlNav) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const networkResponse = await fetch(event.request);
          if (networkResponse && networkResponse.ok) {
            await cache.put(event.request, networkResponse.clone());
            return networkResponse;
          }
        } catch (err) {
          // Offline: fall through to cache
        }

        const cachedExact = await cache.match(event.request, { ignoreSearch: true });
        if (cachedExact) return cleanResponse(cachedExact);

        const cachedPath = await cache.match(url.pathname, { ignoreSearch: true });
        if (cachedPath) return cleanResponse(cachedPath);

        const fallbackIndex = await cache.match('./index.html');
        if (fallbackIndex) return cleanResponse(fallbackIndex);

        return new Response('Offline — please reconnect once to cache SpaniSA.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      })()
    );
    return;
  }

  // CSS, JS, JSON, and images: cache-first with background network refresh
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(event.request, { ignoreSearch: true });
      if (cached) {
        fetch(event.request)
          .then((netRes) => {
            if (netRes && netRes.ok) cache.put(event.request, netRes);
          })
          .catch(() => {});
        return cleanResponse(cached);
      }

      try {
        const netRes = await fetch(event.request);
        if (netRes && netRes.ok) {
          await cache.put(event.request, netRes.clone());
        }
        return netRes;
      } catch (err) {
        return new Response('', { status: 504 });
      }
    })()
  );
});

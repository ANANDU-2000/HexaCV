const CACHE_NAME = 'hexacv-v7';
const ASSETS_TO_CACHE = [
  '/',
  '/app.html',
  '/manifest.json',
  '/favicon.ico',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
];

// Install event - cache assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch((err) => {
        console.warn('Failed to cache some assets:', err);
        // Continue even if some assets fail to cache
        return Promise.resolve();
      });
    })
  );
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  // Skip chrome extensions and other non-http(s) requests
  if (!event.request.url.startsWith('http')) {
    return;
  }

  // 1. Bypass all API requests (never cache dynamic backend endpoints in SW)
  if (event.request.url.includes('/api/')) {
    return;
  }

  // Video is played in ranges, which a cached copy can't answer
  if (event.request.destination === 'video') {
    return;
  }

  // 2. Handle navigation requests (index.html/pages) using a Network-First strategy
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseToCache = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return response;
        })
        .catch(async () => {
          // Offline fallback: this page if seen before, else the app shell
          return (await caches.match(event.request)) || caches.match('/app.html');
        })
    );
    return;
  }

  // 3. Handle static assets using a Cache-First / Fallback to Network strategy
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request)
        .then((response) => {
          // Don't cache invalid responses
          if (!response || response.status !== 200 || response.type === 'error') {
            return response;
          }

          // Cache specific static assets dynamically
          const url = event.request.url;
          if (
            url.endsWith('.js') ||
            url.endsWith('.css') ||
            url.endsWith('.woff2') ||
            url.endsWith('.png') ||
            url.endsWith('.jpg') ||
            url.endsWith('.jpeg') ||
            url.endsWith('.svg') ||
            url.endsWith('.ico')
          ) {
            const responseToCache = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }

          return response;
        })
        .catch(() => {
          // For static assets, if offline and not in cache, fallback to index.html if appropriate
          if (event.request.destination === 'document') {
            return caches.match('/app.html');
          }
        });
    })
  );
});

// Handle messages from clients
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

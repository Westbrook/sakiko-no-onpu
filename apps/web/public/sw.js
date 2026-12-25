const CACHE_PREFIX = 'sakiko-onpu-';
const BUILD_REVISION = '__SAKIKO_SW_REVISION__';
const CACHE_NAME = `${CACHE_PREFIX}${BUILD_REVISION}`;

function getScopePath() {
  try {
    const scopeUrl = new URL(self.registration?.scope ?? self.location.href);
    return scopeUrl.pathname.endsWith('/') ? scopeUrl.pathname : `${scopeUrl.pathname}/`;
  } catch {
    return '/';
  }
}

function scopeUrl(relativePath) {
  const base = getScopePath();
  return `${base}${relativePath.replace(/^\/+/, '')}`;
}

function getPrecacheUrls() {
  return [
    scopeUrl('manifest.json'),
    scopeUrl('favicon.svg'),
    scopeUrl('favicon.ico'),
    scopeUrl('icons/apple-touch-icon.png'),
    scopeUrl('icons/icon-192.png'),
    scopeUrl('icons/icon-512.png'),
  ];
}

function isCacheableStaticPath(pathname) {
  const base = getScopePath();
  const rel = pathname.startsWith(base)
    ? pathname.slice(base.length)
    : pathname.replace(/^\/+/, '');
  return (
    rel.startsWith('assets/') ||
    rel.startsWith('icons/') ||
    rel.startsWith('favicon.') ||
    rel === 'manifest.json'
  );
}

function isCacheableResponse(response) {
  return response && response.status === 200 && response.type === 'basic';
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        getPrecacheUrls().map((url) =>
          cache.add(url).catch(() => {
            // Ignore missing optional assets during dev or subpath previews.
          }),
        ),
      ),
    ),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js') || url.pathname === '/sw.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(request);
          if (isCacheableResponse(networkResponse)) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, networkResponse.clone()).catch(() => {});
          }
          return networkResponse;
        } catch {
          const cached =
            (await caches.match(request)) ||
            (await caches.match(getScopePath())) ||
            (await caches.match('/'));
          if (cached) return cached;
          return new Response('Offline', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'content-type': 'text/plain; charset=utf-8' },
          });
        }
      })(),
    );
    return;
  }

  if (isCacheableStaticPath(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);

        const networkFetch = fetch(request)
          .then((response) => {
            if (isCacheableResponse(response)) {
              cache.put(request, response.clone()).catch(() => {});
            }
            return response;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkFetch);
          return cached;
        }

        const networkResponse = await networkFetch;
        if (networkResponse) return networkResponse;

        return new Response('', { status: 504, statusText: 'Gateway Timeout' });
      })(),
    );
  }
});

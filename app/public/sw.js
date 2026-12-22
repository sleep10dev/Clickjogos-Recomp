/**
 * Service worker do Click Jogos Reborn.
 *
 * Estratégia:
 *  - navegação: rede primeiro, cache como reserva (abre offline);
 *  - dados do catálogo: stale-while-revalidate (rápido e atualizável);
 *  - capas e fontes: cache-first (arquivos imutáveis do espelho);
 *  - qualquer origem externa (iframes de jogos): passa direto, nunca é cacheada.
 */

const VERSION = 'cjr-v2';
const SHELL_CACHE = `${VERSION}-shell`;
const DATA_CACHE = `${VERSION}-data`;
const IMAGE_CACHE = `${VERSION}-images`;
const MAX_IMAGES = 600;

const SHELL_ASSETS = ['./', './index.html', './manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => null)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  for (const request of keys.slice(0, keys.length - maxEntries)) {
    await cache.delete(request);
  }
}

async function staleWhileRevalidate(request, cacheName, { jsonOnly = false } = {}) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      const type = response?.headers?.get('content-type') || '';
      // Um servidor de desenvolvimento devolve index.html em arquivo ausente:
      // guardar isso envenenaria o catálogo para sempre.
      const cacheable = response && response.ok && (!jsonOnly || type.includes('json'));
      if (cacheable) cache.put(request, response.clone()).catch(() => {});
      return response;
    })
    .catch(() => null);
  return cached || (await network) || Response.error();
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) {
    cache.put(request, response.clone()).catch(() => {});
    if (cacheName === IMAGE_CACHE) trimCache(IMAGE_CACHE, MAX_IMAGES).catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          const cache = await caches.open(SHELL_CACHE);
          cache.put('./index.html', fresh.clone()).catch(() => {});
          return fresh;
        } catch {
          const cache = await caches.open(SHELL_CACHE);
          return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
        }
      })(),
    );
    return;
  }

  if (url.pathname.endsWith('.json') || url.pathname.includes('/data/')) {
    event.respondWith(staleWhileRevalidate(request, DATA_CACHE, { jsonOnly: true }));
    return;
  }

  if (/\.(png|jpe?g|webp|gif|svg|ico|woff2?)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(request, IMAGE_CACHE));
    return;
  }

  if (/\.(js|css)$/i.test(url.pathname) || url.pathname === '/') {
    event.respondWith(staleWhileRevalidate(request, SHELL_CACHE));
  }
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

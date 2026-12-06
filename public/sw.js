// FinMan Service Worker — Static manifest/icon cache only (never caches dynamic API or auth HTML)
const CACHE_NAME = "finman-v3";
const ASSETS_TO_CACHE = [
  "/manifest.json",
  "/logo.png",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);

  // Jangan pernah intercept API, halaman dinamis, atau aset internal Next.js
  if (!ASSETS_TO_CACHE.includes(url.pathname)) return;

  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});

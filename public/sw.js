/*
 * Offline support. No precache list: everything is cached as it is first fetched, so this
 * file needs no build step. Pages are fetched network-first (updates arrive as soon as a
 * deploy lands) with the cache as the offline fallback; other files are cache-first, which
 * is safe because Vite puts a content hash in every asset's name.
 */
const CACHE = "squat-counter-v1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function store(request, response) {
  const copy = response.clone();
  caches.open(CACHE).then((cache) => cache.put(request, copy));
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.location.origin)) return;

  // ignoreVary: hosts send `Vary: Origin` on assets, which would stop a cached priming
  // fetch from answering the page's own script and style requests.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => store(request, response))
        .catch(() => caches.match(request, { ignoreSearch: true, ignoreVary: true })),
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreVary: true }).then(
      (cached) =>
        cached ??
        fetch(request).then((response) => (response.ok ? store(request, response) : response)),
    ),
  );
});

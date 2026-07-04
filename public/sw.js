/* Cyllog SW — network-first, never serve a stale HTML shell. */
const VERSION = "cyllog-boot-2026-07-04b";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  // Always hit network for navigations so boot splash / manifest updates apply.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        throw new Error("offline");
      })
    );
    return;
  }
  event.respondWith(fetch(request));
});

// Touch VERSION so deploys bust any intermediary that keys on file bytes.
void VERSION;

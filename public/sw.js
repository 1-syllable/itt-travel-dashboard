/* Minimal PWA service worker: enables install + offline shell.
   Never caches API/auth/pages (avoids stale data behind the login). */
const CACHE = "itt-static-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/^\/(api|auth|login|reset-password)/.test(url.pathname)) return; // always network
  const isStatic = url.pathname.startsWith("/_next/static") ||
    /\.(?:png|svg|jpg|jpeg|gif|webp|ico|css|js|woff2?|webmanifest)$/.test(url.pathname);
  if (isStatic) {
    event.respondWith(
      caches.open(CACHE).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      })
    );
    return;
  }
  event.respondWith(fetch(req).catch(() => caches.match(req)));
});

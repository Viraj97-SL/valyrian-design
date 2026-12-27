// Keeps the plan usable with no signal. Bump VERSION when any file changes.
const VERSION = "saltmarsh-4";
const CORE = ["./", "index.html", "plan.js", "fonts/anybody.woff2", "fonts/chivo.woff2", "images/strip.webp", "images/flags.webp"];
self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith("saltmarsh-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// The saved copy first, so a poor signal never blocks the page; a fresh one is fetched for next time.
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then(res => { if (res.ok) e.waitUntil(cache.put(e.request, res.clone())); return res; });
    if (!hit) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return hit;
  }));
});

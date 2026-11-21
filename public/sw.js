// VIVIT service worker: lets the installed app open and run with no
// connection. Pages come from the network first and fall back to the last
// copy; the app's built files are kept once seen, since a built file never
// changes at a given address. The main views are saved on install, so the
// app opens offline from its first launch. Student data never passes through
// here: it lives in the browser's own database.

// Each release saves its pages afresh: a new RELEASE changes this file, so an
// installed app fetches it again, saves the views below, and drops the old copies.
const RELEASE = "0.8.1";
const VERSION = "v2";
const PAGES = `vivit-pages-${VERSION}-${RELEASE}`;
const STATIC = `vivit-static-${VERSION}`;
const KEEP = [PAGES, STATIC];
const STATIC_LIMIT = 400;
const VIEWS = ["/", "/setup", "/homework", "/calendar", "/habits", "/study", "/level-up", "/workouts", "/xp", "/social", "/settings"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PAGES);
      // One failed view must not stop the rest.
      await Promise.all(VIEWS.map((path) => cache.add(path).catch(() => {})));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (!KEEP.includes(name)) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

async function trim(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - limit; i += 1) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // Pages: the network first, the last saved copy when offline.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            event.waitUntil(caches.open(PAGES).then((cache) => cache.put(request, copy)));
          }
          return response;
        } catch {
          return (await caches.match(request, { ignoreSearch: true })) || (await caches.match("/")) || Response.error();
        }
      })(),
    );
    return;
  }

  // Built files, icons and brand images: a saved copy is always right.
  if (["/_next/static/", "/icons/", "/brand/"].some((prefix) => url.pathname.startsWith(prefix))) {
    event.respondWith(
      (async () => {
        const hit = await caches.match(request);
        if (hit) return hit;
        const response = await fetch(request);
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(
            caches
              .open(STATIC)
              .then((cache) => cache.put(request, copy))
              .then(() => trim(STATIC, STATIC_LIMIT)),
          );
        }
        return response;
      })(),
    );
  }
});

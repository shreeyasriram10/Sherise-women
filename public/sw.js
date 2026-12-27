// Keeps the helplines and health guides working without internet.
// Requests to /api are never stored: they can hold someone's story.
const CACHE = "sherise-v4";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const page = await fetch("/", { cache: "no-store" });
      const assets = [...(await page.clone().text()).matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
      await cache.put("/", page);
      await cache.addAll(assets);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const page = await fetch(request);
          if (page.ok) (await caches.open(CACHE)).put("/", page.clone());
          return page;
        } catch {
          return (await caches.match("/")) ?? Response.error();
        }
      })()
    );
  } else if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      (async () => {
        const saved = await caches.match(request);
        if (saved) return saved;
        const asset = await fetch(request);
        if (asset.ok) (await caches.open(CACHE)).put(request, asset.clone());
        return asset;
      })()
    );
  }
});

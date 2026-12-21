/* Ascend service worker: notifications/Web Push + reliable app updates.
   Bump SW_VERSION on every release that must reach installed PWAs promptly;
   the byte change is what makes browsers install the new worker. */
const SW_VERSION = "2026-12-21-white-lightning-stars";
const CACHE_NAME = `ascend-shell-${SW_VERSION}`;

self.addEventListener("install", () => {
  // Take over immediately instead of waiting for every tab/app to close.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Drop every older Ascend cache so stale shells/assets cannot return.
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // API etc.: straight to network
  if (url.pathname.startsWith("/api/")) return;

  // Navigations (the HTML shell that names the hashed bundles):
  // network-first so a new deploy is picked up on the next open/reload,
  // cached shell only as an offline fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request, { cache: "no-cache" });
          const cache = await caches.open(CACHE_NAME);
          cache.put("/index.html", fresh.clone());
          return fresh;
        } catch {
          const cache = await caches.open(CACHE_NAME);
          return (await cache.match("/index.html")) || Response.error();
        }
      })()
    );
    return;
  }

  // Hashed build assets are immutable: cache-first is safe and fast.
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const hit = await cache.match(request);
        if (hit) return hit;
        const fresh = await fetch(request);
        if (fresh.ok) cache.put(request, fresh.clone());
        return fresh;
      })()
    );
    return;
  }

  // Everything else same-origin (manifest, icon, sw.js): network-first.
  event.respondWith(
    (async () => {
      try {
        return await fetch(request, { cache: "no-cache" });
      } catch {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(request)) || Response.error();
      }
    })()
  );
});

// Future: backend Web Push (VAPID) lands here.
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* ignore */ }
  const title = data.title || "Ascend";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "You have a pending task.",
      tag: data.tag || "ascend",
      renotify: true,
      icon: "/icon.svg",
      badge: "/icon.svg",
      data: { url: data.url || "/" },
      requireInteraction: true,
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) return c.focus();
      }
      return self.clients.openWindow(url);
    })
  );
});

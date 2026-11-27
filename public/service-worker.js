// Service worker for Kironji PWA (offline caching + widget support)
const CACHE_NAME = "kironji-pwa-v3";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  // Never intercept cross-origin requests (e.g. Supabase, Nominatim, Picsum)
  if (url.origin !== self.location.origin) return;

  // Never intercept Vite dev server / HMR paths
  if (
    url.pathname.startsWith("/@") ||
    url.pathname.startsWith("/src/") ||
    url.pathname.startsWith("/node_modules/")
  ) {
    return;
  }

  // Network-first for HTML/navigation
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/index.html", copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match("/index.html");
          return cached || new Response("Offline", { status: 503, statusText: "Offline" });
        })
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);
      try {
        const networkResponse = await fetch(event.request);
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          networkResponse.type === "basic"
        ) {
          cache.put(event.request, networkResponse.clone());
        }
        return networkResponse;
      } catch {
        return cached || new Response("", { status: 504, statusText: "Gateway Timeout" });
      }
    })
  );
});

// Windows 11 PWA Widget lifecycle hooks
self.addEventListener("widgetinstall", (event) => {
  event.waitUntil(
    self.widgets?.updateByTag(event.widget.definition.tag, {
      data: JSON.stringify({
        title: "Kironji — Us, Together",
        subtitle: "Open app for live partner status & anniversary timer",
      }),
    })
  );
});

self.addEventListener("widgetclick", (event) => {
  if (event.action === "open") {
    event.waitUntil(self.clients.openWindow("/"));
  }
});

// Open target route when user taps a notification in the OS notification bar
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      })
  );
});

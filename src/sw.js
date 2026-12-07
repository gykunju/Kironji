import { clientsClaim } from "workbox-core";
import { cleanupOutdatedCaches, precacheAndRoute, createHandlerBoundToURL } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";

self.skipWaiting();
clientsClaim();

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST || []);

// Offline SPA navigation fallback to precached index.html
try {
  const handler = createHandlerBoundToURL("/index.html");
  const navigationRoute = new NavigationRoute(handler, {
    denylist: [/^\/api\//, /^\/@/],
  });
  registerRoute(navigationRoute);
} catch {
  // Ignore in dev mode when index.html is not in precache manifest
}

// Windows 11 PWA Widget lifecycle hooks
self.addEventListener("widgetinstall", (event) => {
  event.waitUntil(
    self.widgets?.updateByTag(event.widget.definition.tag, {
      data: JSON.stringify({
        title: "KiMi — Us, Together",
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

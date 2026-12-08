const CACHE_NAME = "taba-shell-v18";
const APP_SHELL = ["/", "/manifest.webmanifest", "/icons/icon.svg", "/icons/icon-192.png"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/functions/") || url.pathname.startsWith("/rest/")) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put("/", copy));
      }
      return response;
    }).catch(async () => (await caches.match("/")) || Response.error()));
  }
});

self.addEventListener("push", event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch (_) {
    payload = { body: event.data ? event.data.text() : "Du hast eine neue Erinnerung." };
  }
  const title = payload.title || "TABA-Erinnerung";
  const options = {
    body: payload.body || "Ein persönlicher Termin steht an.",
    icon: "/icons/icon.svg",
    badge: "/icons/icon.svg",
    tag: payload.tag || "taba-push",
    renotify: false,
    data: { url: payload.url || "/" }
  };
  const unreadCount = Number(payload.unreadCount);
  let badgePromise = Promise.resolve();
  if (typeof self.navigator?.setAppBadge === "function") {
    if (Number.isFinite(unreadCount) && unreadCount > 0) {
      badgePromise = self.navigator.setAppBadge(unreadCount).catch(() => {});
    } else if (Number.isFinite(unreadCount) && unreadCount === 0 && typeof self.navigator.clearAppBadge === "function") {
      badgePromise = self.navigator.clearAppBadge().catch(() => {});
    } else {
      badgePromise = self.navigator.setAppBadge().catch(() => {});
    }
  }
  event.waitUntil(Promise.all([
    self.registration.showNotification(title, options),
    badgePromise
  ]));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        await client.focus();
        if ("navigate" in client) await client.navigate(target);
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});

// Small service worker: makes the site installable, shows a friendly page when the phone is offline,
// and shows notifications. It never caches API answers, so matches, chats and wishlists are always fresh.
const CACHE = "santa-v3";
const OFFLINE = "/offline.html";

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([OFFLINE, "/icon/192"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => caches.match(OFFLINE)));
});

self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Santa’s Secret Space", {
    body: d.body || "", icon: d.icon || "/icon/192", badge: "/icon/192", tag: d.tag || undefined, renotify: !!d.tag,
    data: { url: d.url || "/go" }
  }));
});

// Tapping a notification opens the app at the right page, reusing an open window when there is one.
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/go", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const c of list) {
      if (c.url.startsWith(self.location.origin) && "focus" in c) return c.focus().then(w => (w && "navigate" in w ? w.navigate(url) : w));
    }
    return self.clients.openWindow(url);
  }));
});

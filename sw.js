/* Сервис-воркер: показывает уведомления о новых сообщениях, даже когда сайт закрыт. Ничего не кеширует. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(clients.claim()));

self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil((async () => {
    const wins = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const seen = wins.some((w) => w.visibilityState === "visible"); // сайт открыт: без второго звука
    await self.registration.showNotification(d.title || "Новое сообщение", {
      body: d.body || "", icon: "icons/icon-192.png", badge: "icons/badge.png", silent: seen, data: { url: "./" }
    });
    if (self.navigator.setAppBadge) {
      const n = (await self.registration.getNotifications()).length;
      self.navigator.setAppBadge(n).catch(() => {});
    }
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const wins = await clients.matchAll({ type: "window", includeUncontrolled: true });
    return wins.length ? wins[0].focus() : clients.openWindow("./");
  })());
});

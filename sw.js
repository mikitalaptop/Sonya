/* Сервис-воркер: уведомления о новых сообщениях + аккуратное кеширование.
   Страницы, скрипты и стили всегда берутся из сети (чтобы обновления доходили сразу),
   сохранённая копия нужна только когда сети нет. Шрифты и картинки кешируются надолго. */
const CACHE = "space-v2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await clients.claim();
})()));

const STATIC = /\.(woff2|jpg|jpeg|png|webp|svg)$/i, PAGES = /(\/|\.html|\.js|\.css|\.json)$/i;
async function cacheFirst(req) {
  const hit = await caches.match(req); if (hit) return hit;
  const res = await fetch(req); if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
  return res;
}
async function networkFirst(req) {
  try {
    const res = await fetch(req); if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
    return res;
  } catch {
    return (await caches.match(req)) || (req.mode === "navigate" ? await caches.match("./") : null) || Response.error();
  }
}
self.addEventListener("fetch", (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== location.origin || u.pathname.endsWith("/sw.js")) return;
  if (STATIC.test(u.pathname)) e.respondWith(cacheFirst(req));
  else if (PAGES.test(u.pathname)) e.respondWith(networkFirst(req));
});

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

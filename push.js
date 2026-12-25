"use strict";
/* Уведомления: регистрация сервис-воркера и подписка. Отправляет их Edge Function из supabase/functions/notify */
(() => {
  const P = (id) => document.getElementById(id);
  const LS = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const key = (s) => Uint8Array.from(atob((s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const state = (t) => { P("push-state").textContent = t; };
  let reg;

  async function refresh() {
    if (!supported) return state("не поддерживаются");
    if (ios && !standalone) { P("push-hint").hidden = false; return state("нужен значок «Домой»"); }
    if (Notification.permission === "denied") return state("запрещены в браузере");
    const sub = reg && (await reg.pushManager.getSubscription());
    state(sub && Notification.permission === "granted" ? "включены" : "выключены");
  }
  async function enable() {
    if (VAPID_PUBLIC.startsWith("ВСТАВЬ")) return state("не настроены");
    if ((await Notification.requestPermission()) !== "granted") return;
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(VAPID_PUBLIC) }));
    const { error } = await (await getSb()).from("push_subs").upsert({ room: LS("wcode"), who: LS("who"), endpoint: sub.endpoint, sub: sub.toJSON() }, { onConflict: "endpoint" });
    if (error) state("ошибка сохранения");
  }
  async function disable(sub) {
    const ep = sub.endpoint; await sub.unsubscribe();
    try { await (await getSb()).from("push_subs").delete().eq("endpoint", ep); } catch {}
  }
  window.initPush = async () => {
    if (!supported) return refresh();
    try { reg = await navigator.serviceWorker.register("sw.js"); await navigator.serviceWorker.ready; } catch { return state("не запустились"); }
    P("push-btn").onclick = async () => {
      if (ios && !standalone) return refresh();
      const sub = await reg.pushManager.getSubscription();
      if (sub && Notification.permission === "granted") await disable(sub); else await enable();
      refresh();
    };
    if (Notification.permission === "granted") await enable().catch(() => {}); // подписка могла устареть: обновляем в базе
    refresh();
  };
  window.clearNotifs = async () => { // чат открыт: убираем уведомления и число на значке
    try { if (navigator.clearAppBadge) navigator.clearAppBadge(); (await (reg || (await navigator.serviceWorker.getRegistration())).getNotifications()).forEach((n) => n.close()); } catch {}
  };
})();

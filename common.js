"use strict";
const $ = (id) => document.getElementById(id);
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }
};
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const loadScript = (() => { const c = {}; return (src) => (c[src] ??= new Promise((ok, no) => { const e = mk("script"); e.src = src; e.onload = ok; e.onerror = no; document.head.append(e); })); })();
{ // сезонные обои, как на главной
  const s = store.get("season"), auto = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"][new Date().getMonth()];
  document.documentElement.dataset.season = ["winter", "spring", "summer", "autumn"].includes(s) ? s : auto;
}
const sbc = () => supabase.createClient(SB_URL, SB_KEY);

/* Вход: код комнаты + кто ты. Запоминается; если уже вводили, пускает сразу. */
function gate(title, start) {
  if (!window.supabase || SB_URL.startsWith("ВСТАВЬ")) { document.body.append(mk("p", "msg", "Сайт не подключён к Supabase: заполни config.js.")); return; }
  const code = store.get("wcode"), who = store.get("who");
  if (code && who) return start(code, who);
  const g = mk("section", "gate");
  g.innerHTML = `<p class="eyebrow">${title}</p><h1>Вход</h1><form id="gf" autocomplete="off"><label for="gc">Код комнаты</label><input id="gc" type="password" autocapitalize="none" autocorrect="off"><div class="chips" id="gw"><button type="button" data-w="Никита">Я Никита</button><button type="button" data-w="Соня">Я Соня</button></div><p class="msg" id="gm"></p><button class="btn">Войти</button></form><a class="link" href="./">Назад</a>`;
  document.body.append(g);
  let w = "";
  $("gc").value = code || "";
  $("gw").onclick = (e) => { w = e.target.dataset.w || w; $("gw").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.w === w)); };
  $("gf").onsubmit = (e) => {
    e.preventDefault();
    const c = $("gc").value.trim().toLowerCase().replace(/\s+/g, "-");
    if (c.length < 4 || !w) { $("gm").textContent = "Нужен код (от 4 символов) и выбор, кто ты."; return; }
    store.set("wcode", c); store.set("who", w); g.remove(); start(c, w);
  };
}
const switchUser = () => { store.set("who", ""); location.reload(); };

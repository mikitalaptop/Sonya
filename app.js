"use strict";
const $ = (id) => document.getElementById(id);
const show = (el, on = true) => { el.hidden = !on; };
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }
};
const sess = {
  get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} }
};
const plural = (n, [a, b, c]) => { const m = n % 100, d = n % 10; return m > 10 && m < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c; };
const roomKey = (s) => s.trim().toLowerCase().replace(/\s+/g, "-");
const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);

/* ---------- Сезоны ---------- */
const SEASONS = { winter: "Зима", spring: "Весна", summer: "Лето", autumn: "Осень" };
const autoSeason = () => ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"][new Date().getMonth()];
function applySeason(pref) {
  const s = SEASONS[pref] ? pref : autoSeason();
  document.documentElement.dataset.season = s;
  $("season-name").textContent = SEASONS[s];
  $("seasons").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.s === (SEASONS[pref] ? pref : "auto")));
}
$("seasons").innerHTML = ["auto", ...Object.keys(SEASONS)].map((k) => `<button data-s="${k}">${SEASONS[k] || "Авто"}</button>`).join("");
$("seasons").onclick = (e) => { const k = e.target.dataset.s; if (k) { store.set("season", k); applySeason(k); } };
applySeason(store.get("season"));

/* ---------- Нет интернета ---------- */
const net = () => show($("net"), !navigator.onLine);
addEventListener("online", net); addEventListener("offline", net); net();

/* ---------- Вход: аккаунт в Supabase, пароль хранится только там ---------- */
let loginWho = store.get("who") || "";
const markWho = () => $("lwho").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.w === loginWho));
$("lwho").onclick = (e) => { if (e.target.dataset.w) { loginWho = e.target.dataset.w; markWho(); } };
markWho();
function afterLogin(who) {
  store.set("who", who); store.set("wcode", roomKey(ROOM));
  enterMain();
}
$("login-form").onsubmit = async (e) => {
  e.preventDefault();
  const msg = (t) => { $("login-msg").textContent = t; };
  if (!loginWho) return msg("Выбери, кто ты: Никита или Соня.");
  msg("Входим…");
  let sb; try { sb = await getSb(); } catch { return msg("Нет связи с сервером."); }
  const { error } = await sb.auth.signInWithPassword({ email: ACCOUNTS[loginWho], password: $("pw").value.trim() });
  if (error) return msg(/invalid|credentials/i.test(error.message) ? "Неверное слово. Попробуй ещё раз." : "Не получилось войти: " + error.message);
  $("pw").value = ""; afterLogin(loginWho);
};
$("logout").onclick = async () => {
  try { // на этом устройстве уведомления больше не нужны
    const r = await navigator.serviceWorker.getRegistration(), sub = r && (await r.pushManager.getSubscription());
    if (sub) { await (await getSb()).from("push_subs").delete().eq("endpoint", sub.endpoint); await sub.unsubscribe(); }
  } catch {}
  try { await (await getSb()).auth.signOut(); } catch {}
  sess.set("in", ""); store.set("who", ""); location.reload();
};
(async function boot() {   // если на этом устройстве уже входили, пароль не спрашиваем
  try {
    const sb = await Promise.race([getSb(), new Promise((_, no) => setTimeout(no, 8000))]);
    const { data } = await sb.auth.getSession();
    const who = data.session && Object.keys(ACCOUNTS).find((k) => ACCOUNTS[k] === data.session.user.email);
    if (who) return afterLogin(who);
  } catch {}
  show($("s-login"));
})();
function enterMain() {
  show($("s-login"), false); show($("s-main"));
  tick(); startClock(); sess.set("in", "1");
  if (window.initMusic) initMusic();
  if (window.initChat) initChat();
  if (window.initPush) initPush();
}

/* ---------- Счётчик времени ---------- */
const UNITS = { y: ["год", "года", "лет"], mo: ["месяц", "месяца", "месяцев"], d: ["день", "дня", "дней"], h: ["час", "часа", "часов"], mi: ["минута", "минуты", "минут"], s: ["секунда", "секунды", "секунд"] };
const addMonths = (d, m) => { const r = new Date(d); r.setMonth(r.getMonth() + m); return r; };
const readStart = () => { const s = store.get("start"), d = s ? new Date(s) : null; return d && !isNaN(d) ? d : START; };
let startDate = readStart();
function setUnit(k, n, hide) {
  const el = $("u-" + k); el.hidden = !!hide;
  if (hide) return;
  el.firstChild.textContent = k === "s" || k === "mi" ? String(n).padStart(2, "0") : n;
  el.lastChild.textContent = plural(n, UNITS[k]);
}
function milestone(M) {
  if (M === 6) return "полгода";
  if (M === 18) return "полтора года";
  const y = M / 12;
  return `${String(y).replace(".", ",")} ${plural(Math.floor(y), UNITS.y)}`;
}
function tick() {
  const now = new Date();
  if (startDate > now) { $("next").textContent = "Дата начала ещё впереди."; ["y", "mo", "d", "h", "mi", "s"].forEach((k) => setUnit(k, 0, k === "y" || k === "mo")); return; }
  let m = (now.getFullYear() - startDate.getFullYear()) * 12 + now.getMonth() - startDate.getMonth();
  if (addMonths(startDate, m) > now) m--;
  const rest = Math.floor((now - addMonths(startDate, m)) / 1000);
  const d = Math.floor(rest / 86400), h = Math.floor(rest / 3600) % 24, mi = Math.floor(rest / 60) % 60, s = rest % 60;
  const y = Math.floor(m / 12), mo = m % 12;
  setUnit("y", y, !y); setUnit("mo", mo, !y && !mo); setUnit("d", d);
  setUnit("h", h); setUnit("mi", mi); setUnit("s", s);
  const M = (Math.floor(m / 6) + 1) * 6;
  const left = Math.floor((addMonths(startDate, M) - now) / 1000);
  const ld = Math.floor(left / 86400), lh = Math.floor(left / 3600) % 24;
  $("next").textContent = `Дальше — ${milestone(M)}. Осталось ${ld} ${plural(ld, UNITS.d)} ${lh} ${plural(lh, UNITS.h)}.`;
}
let clock, clockBound = false;
function startClock() {
  clearInterval(clock); clock = setInterval(tick, 1000);
  if (clockBound) return; clockBound = true;
  document.addEventListener("visibilitychange", () => { clearInterval(clock); if (!document.hidden) { tick(); clock = setInterval(tick, 1000); } });
}
const pad = (n) => String(n).padStart(2, "0");
const toInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
$("start-save").onclick = () => {
  const d = new Date($("start-input").value);
  if (isNaN(d)) { $("start-msg").textContent = "Выбери дату и время."; return; }
  store.set("start", d.toISOString()); startDate = d; tick(); closeModals();
};
$("start-reset").onclick = () => { store.set("start", ""); startDate = START; tick(); closeModals(); };

/* ---------- Игра «Угадай песню» (песни берутся из общего плейлиста) ---------- */
const QUIZ_LEN = 5;
let quiz = [], qi = 0, score = 0, qctl = null, qOn = false;
const qMsg = (t) => { $("quiz-msg").textContent = t || ""; };
const qView = (name) => ["load", "play", "end"].forEach((k) => show($("q-" + k), k === name));
const ENG = makeEngines({
  onEnd() {},
  onState: (on) => { qOn = on; $("quiz-play").textContent = on ? "Пауза" : "Играть"; },
  onError: (t) => qMsg(t)
});
function stopQuiz() { if (qctl) { try { qctl.destroy(); } catch {} qctl = null; } $("qbox").textContent = ""; qOn = false; }
async function openQuiz() {
  stopQuiz(); qView("load"); $("q-status").textContent = "Загружаю песни…";
  let tracks = [];
  try {
    const { data, error } = await (await getSb()).from("playlist").select("title,url,kind").eq("room", store.get("wcode") || roomKey(ROOM)).limit(300);
    if (error) throw error;
    tracks = data.filter((t) => ENG[t.kind]);
  } catch { $("q-status").textContent = "Не получилось загрузить песни. Проверь интернет и попробуй ещё раз."; return; }
  if (tracks.length < 3) { $("q-status").textContent = "Для игры нужно хотя бы три песни в общем плейлисте. Добавьте музыку и возвращайтесь."; return; }
  quiz = shuffle(tracks).slice(0, QUIZ_LEN).map((t) => ({ t, opts: shuffle([t, ...shuffle(tracks.filter((x) => x !== t)).slice(0, 2)]) }));
  qi = 0; score = 0; askQuiz();
}
function askQuiz() {
  stopQuiz(); qView("play"); qMsg(""); show($("quiz-next"), false);
  $("quiz-n").textContent = qi + 1; $("quiz-t").textContent = quiz.length; $("quiz-play").textContent = "Включить песню";
  const box = $("quiz-options"); box.textContent = "";
  quiz[qi].opts.forEach((o) => { const b = document.createElement("button"); b.type = "button"; b.textContent = o.title; b.onclick = () => answer(o, b); box.append(b); });
}
function answer(o, btn) {
  const q = quiz[qi]; if (!q) return;
  const ok = o === q.t;
  if (ok) score++;
  $("quiz-options").querySelectorAll("button").forEach((b) => { b.disabled = true; if (b.textContent === q.t.title) b.classList.add("ok"); });
  if (!ok) btn.classList.add("bad");
  qMsg(ok ? "Верно!" : `Это была «${q.t.title}».`);
  $("quiz-next").textContent = qi + 1 < quiz.length ? "Дальше" : "Результат"; show($("quiz-next"));
}
$("quiz-play").onclick = async () => {
  if (qctl) return qOn ? qctl.pause() : qctl.play();
  qMsg("");
  if (!quiz[qi]) return;
  const t = quiz[qi].t;
  try { qctl = await ENG[t.kind]($("qbox"), t); } catch { qMsg("Не удалось включить песню, нажми ещё раз."); }
};
$("quiz-next").onclick = () => {
  if (qi >= quiz.length) return;
  if (++qi < quiz.length) return askQuiz();
  stopQuiz(); qView("end"); $("q-result").textContent = `Угадано ${score} из ${quiz.length}`;
};
$("quiz-again").onclick = openQuiz;

/* ---------- Меню и окна ---------- */
function menu(on) { $("menu").classList.toggle("open", on); $("menu").setAttribute("aria-hidden", !on); show($("scrim"), on); }
document.querySelectorAll(".modal,.cview").forEach((m) => { m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.tabIndex = -1; });
const openers = {
  jar: () => nextNote(), quiz: openQuiz,
  date: () => { $("start-input").value = toInput(startDate); $("start-msg").textContent = ""; },
  chat: () => window.openChat && openChat(), plan: () => window.openPlan && openPlan()
};
let lastFocus = null;
function openModal(name) {
  menu(false); lastFocus = document.activeElement;
  const m = $("m-" + name); show(m); m.focus({ preventScroll: true });
  if (openers[name]) openers[name]();
}
function closeModals() {
  stopQuiz();
  document.querySelectorAll(".modal,.cview").forEach((m) => show(m, false));
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}
document.addEventListener("click", (e) => {
  const t = e.target;
  if (t.closest("[data-open-menu]")) menu(true);
  else if (t.closest("[data-close-menu]") || t === $("scrim")) menu(false);
  else if (t.closest("[data-open]")) openModal(t.closest("[data-open]").dataset.open);
  else if (t.closest("[data-close]") || t.classList.contains("modal")) closeModals();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { menu(false); closeModals(); } });

/* Тёплая записка */
function nextNote() {
  const n = $("note"); n.style.opacity = 0;
  setTimeout(() => { n.textContent = NOTES[Math.floor(Math.random() * NOTES.length)]; n.style.opacity = 1; }, 180);
}
$("note-more").onclick = nextNote;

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

/* ---------- Вход и викторина (песни берутся из «Нашей музыки») ---------- */
const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);
let quiz = [], qi = 0, qctl = null, qOn = false;
const ENG = makeEngines({
  onEnd() {},
  onState: (on) => { qOn = on; $("quiz-play").textContent = on ? "Пауза" : "Играть"; },
  onError: (t) => { $("quiz-msg").textContent = t; }
});
const roomKey = (s) => s.trim().toLowerCase().replace(/\s+/g, "-");
async function loadTracks(room) {
  try {
    const sb = await getSb();
    const { data, error } = await sb.from("playlist").select("title,url,kind").eq("room", room).limit(300);
    return error ? { err: "сервер не ответил.", tracks: [] } : { tracks: data.filter((t) => ENG[t.kind]) };
  } catch { return { err: "нет связи с сервером.", tracks: [] }; }
}
async function startQuiz() {
  const rooms = [...new Set([store.get("wcode"), roomKey(ROOM)].filter(Boolean))];
  let tracks = [], err = "";
  for (const room of rooms) {
    const r = await loadTracks(room);
    if (r.err) err = r.err;
    if (r.tracks.length >= 2) { tracks = r.tracks; store.set("wcode", room); break; }
  }
  if (tracks.length < 2) {   // викторину пропускаем
    if ($("s-login").hidden) return enterMain();
    $("login-msg").textContent = "Викторина пропущена: " + (err || "в плейлисте меньше двух песен.");
    return setTimeout(enterMain, 2500);
  }
  quiz = shuffle(tracks).slice(0, 3).map((t) => ({ t, opts: shuffle([t, ...shuffle(tracks.filter((x) => x !== t)).slice(0, 2)]) }));
  qi = 0; show($("s-login"), false); show($("s-quiz")); askQuiz();
}

/* ---------- Вход: аккаунт в Supabase, пароль хранится только там ---------- */
let loginWho = store.get("who") || "";
const markWho = () => $("lwho").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.w === loginWho));
$("lwho").onclick = (e) => { if (e.target.dataset.w) { loginWho = e.target.dataset.w; markWho(); } };
markWho();
async function afterLogin(who) {
  store.set("who", who); store.set("wcode", roomKey(ROOM));
  // Викторина больше не блокирует вход: она будет доступна из отдельного раздела игр.
  if (sess.get("in") === "1") return enterMain();
  enterMain();
}
$("login-form").onsubmit = async (e) => {
  e.preventDefault();
  const msg = (t) => { $("login-msg").textContent = t; };
  if (!loginWho) return msg("Выбери, кто ты: Никита или Соня.");
  msg("Входим…");
  let sb; try { sb = await getSb(); } catch { return msg("Нет связи с сервером."); }
  const { error } = await sb.auth.signInWithPassword({ email: ACCOUNTS[loginWho], password: $("pw").value.trim() });
  if (error) return msg(/invalid|credentials/i.test(error.message) ? "Неверное слово. Попробуй ещё раз, Сонечка." : "Не получилось войти: " + error.message);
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
function stopQuiz() { if (qctl) { try { qctl.destroy(); } catch {} qctl = null; } $("qbox").textContent = ""; qOn = false; }
function askQuiz() {
  stopQuiz();
  $("quiz-n").textContent = qi + 1; $("quiz-t").textContent = quiz.length; $("quiz-msg").textContent = ""; $("quiz-play").textContent = "Включить песню";
  const box = $("quiz-options"); box.textContent = "";
  quiz[qi].opts.forEach((o) => { const b = document.createElement("button"); b.textContent = o.title; b.onclick = () => answer(o, quiz[qi]); box.append(b); });
}
$("quiz-play").onclick = async () => {
  if (qctl) return qOn ? qctl.pause() : qctl.play();
  $("quiz-msg").textContent = "";
  const t = quiz[qi].t;
  try { qctl = await ENG[t.kind]($("qbox"), t); } catch { $("quiz-msg").textContent = "Не удалось включить песню, нажми ещё раз."; }
};
function answer(o, q) {
  if (o !== q.t) { $("quiz-msg").textContent = "Не угадала. Послушай ещё раз."; return; }
  if (++qi < quiz.length) return askQuiz();
  stopQuiz(); enterMain();
}
function enterMain() {
  show($("s-login"), false); show($("s-quiz"), false); show($("s-main"));
  tick(); startClock(); sess.set("in", "1");
  if (window.initMusic) initMusic();
  if (window.initChat) initChat();
  if (window.initPush) initPush();
}

/* ---------- Таймер ---------- */
const UNITS = { y: ["год", "года", "лет"], mo: ["месяц", "месяца", "месяцев"], d: ["день", "дня", "дней"], h: ["час", "часа", "часов"], mi: ["минута", "минуты", "минут"], s: ["секунда", "секунды", "секунд"] };
const addMonths = (d, m) => { const r = new Date(d); r.setMonth(r.getMonth() + m); return r; };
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
  let m = (now.getFullYear() - START.getFullYear()) * 12 + now.getMonth() - START.getMonth();
  if (addMonths(START, m) > now) m--;
  let rest = Math.floor((now - addMonths(START, m)) / 1000);
  const d = Math.floor(rest / 86400), h = Math.floor(rest / 3600) % 24, mi = Math.floor(rest / 60) % 60, s = rest % 60;
  const y = Math.floor(m / 12), mo = m % 12;
  setUnit("y", y, !y); setUnit("mo", mo, !y && !mo); setUnit("d", d);
  setUnit("h", h); setUnit("mi", mi); setUnit("s", s);
  const M = (Math.floor(m / 6) + 1) * 6;
  const left = Math.floor((addMonths(START, M) - now) / 1000);
  const ld = Math.floor(left / 86400), lh = Math.floor(left / 3600) % 24;
  $("next").textContent = `Дальше — ${milestone(M)}. Осталось ${ld} ${plural(ld, UNITS.d)} ${lh} ${plural(lh, UNITS.h)}.`;
}
let clock;
function startClock() {
  clearInterval(clock); clock = setInterval(tick, 1000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) clearInterval(clock); else { tick(); clock = setInterval(tick, 1000); } });
}

/* ---------- Меню и окна ---------- */
function menu(on) { $("menu").classList.toggle("open", on); $("menu").setAttribute("aria-hidden", !on); show($("scrim"), on); }
const openers = { jar: openJar, wheel: openWheel, wish: () => { $("wish").value = ""; }, gallery: openGallery, chat: () => window.openChat && openChat(), plan: () => window.openPlan && openPlan() };
function openModal(name) { menu(false); show($("m-" + name)); if (openers[name]) openers[name](); }
function closeModals() { if (spinning) return; document.querySelectorAll(".modal,.cview").forEach((m) => show(m, false)); }
document.addEventListener("click", (e) => {
  const t = e.target;
  if (t.closest("[data-open-menu]")) menu(true);
  else if (t.closest("[data-close-menu]") || t === $("scrim")) menu(false);
  else if (t.closest("[data-open]")) openModal(t.closest("[data-open]").dataset.open);
  else if (t.closest("[data-close]") || t.classList.contains("modal")) closeModals();
});

/* Записки */
function openJar() { nextNote(); }
function nextNote() {
  const n = $("note"); n.style.opacity = 0;
  setTimeout(() => { n.textContent = NOTES[Math.floor(Math.random() * NOTES.length)]; n.style.opacity = 1; }, 180);
}
$("note-more").onclick = nextNote;

/* Колесо */
let spinning = false;
const strip = $("strip");
function openWheel() {
  strip.style.transition = "none"; strip.style.transform = "none";
  strip.innerHTML = Array.from({ length: 5 }, () => PRIZES.map(() => "<div></div>").join("")).join("");
  strip.childNodes.forEach((d, i) => { d.textContent = PRIZES[i % PRIZES.length]; });
}
$("spin").onclick = () => {
  if (spinning) return;
  spinning = true; $("spin").disabled = true;
  strip.querySelectorAll(".win").forEach((d) => d.classList.remove("win"));
  const idx = 3 * PRIZES.length + Math.floor(Math.random() * PRIZES.length);
  strip.style.transition = "none"; strip.style.transform = "none"; strip.offsetHeight;
  strip.style.transition = "transform 4s cubic-bezier(.1,.8,.1,1)";
  strip.style.transform = `translate3d(0,${-idx * 56}px,0)`;
  strip.addEventListener("transitionend", () => { spinning = false; $("spin").disabled = false; strip.childNodes[idx].classList.add("win"); }, { once: true });
};

/* Пожелание */
function sendWish() {
  const v = $("wish").value.trim();
  if (!v) { $("wish").focus(); return; }
  location.href = `https://t.me/${TG_USER}?text=${encodeURIComponent(`Привет! Я заглянула на твой сайт и хочу: ${v}`)}`;
  closeModals();
}
$("wish-send").onclick = sendWish;
$("wish").onkeydown = (e) => { if (e.key === "Enter") sendWish(); };

/* ---------- Галерея ---------- */
let photos = null, gi = 0;
async function openGallery() {
  if (photos) return;
  try { photos = await (await fetch("gallery/photos.json")).json(); } catch { photos = []; }
  show($("g-empty"), !photos.length);
  $("grid").innerHTML = photos.map((p, i) => `<img loading="lazy" decoding="async" data-i="${i}" alt="">`).join("");
  $("grid").querySelectorAll("img").forEach((im, i) => { im.src = photos[i].thumb; });
}
$("grid").onclick = (e) => { if (e.target.dataset.i != null) showPhoto(+e.target.dataset.i); };
const fmtDate = (s) => (s ? new Date(s).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "");
function showPhoto(i) {
  gi = (i + photos.length) % photos.length;
  const p = photos[gi];
  show($("lb")); $("lb-img").src = p.full;
  $("lb-cap").textContent = [p.cap, fmtDate(p.date)].filter(Boolean).join(" · ");
  new Image().src = photos[(gi + 1) % photos.length].full;
}
$("lb-prev").onclick = () => showPhoto(gi - 1);
$("lb-next").onclick = () => showPhoto(gi + 1);
$("lb-close").onclick = () => show($("lb"), false);
let x0 = null;
$("lb").addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
$("lb").addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) showPhoto(gi + (dx < 0 ? 1 : -1)); x0 = null; }, { passive: true });


document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModals(); });

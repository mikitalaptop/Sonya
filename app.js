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
const audio = $("audio");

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

/* ---------- Вход и викторина ---------- */
let quiz = [], qi = 0;
$("login-form").onsubmit = (e) => {
  e.preventDefault();
  if ($("pw").value.trim().toLowerCase() !== SECRET.toLowerCase()) { $("login-msg").textContent = "Неверное слово. Попробуй ещё раз, Сонечка."; return; }
  const pick = [...PLAYLIST].sort(() => Math.random() - .5).slice(0, 3);
  quiz = pick.map((t) => ({ t, opts: [t, ...PLAYLIST.filter((x) => x !== t).sort(() => Math.random() - .5).slice(0, 2)].sort(() => Math.random() - .5) }));
  show($("s-login"), false); show($("s-quiz"));
  askQuiz();
};
function askQuiz() {
  const q = quiz[qi];
  $("quiz-n").textContent = qi + 1; $("quiz-msg").textContent = "";
  audio.src = q.t.src; audio.play().catch(() => {});
  const box = $("quiz-options"); box.textContent = "";
  q.opts.forEach((o) => { const b = document.createElement("button"); b.textContent = o.title; b.onclick = () => answer(o, q); box.append(b); });
}
function answer(o, q) {
  if (o !== q.t) { $("quiz-msg").textContent = "Не угадала. Прислушайся получше."; return; }
  if (++qi < quiz.length) return askQuiz();
  enterMain(true);
}
function enterMain(play) {
  show($("s-login"), false); show($("s-quiz"), false); show($("s-main")); show($("player"));
  buildPlaylist(); loadTrack(+sess.get("track") || 0, play);
  $("play").classList.toggle("paused", !play);
  tick(); startClock(); sess.set("in", "1");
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

/* ---------- Плеер ---------- */
let cur = 0;
function buildPlaylist() {
  $("playlist").innerHTML = PLAYLIST.map((t, i) => `<button data-i="${i}"></button>`).join("");
  $("playlist").querySelectorAll("button").forEach((b, i) => { b.textContent = PLAYLIST[i].title; });
}
function loadTrack(i, play) {
  cur = (i + PLAYLIST.length) % PLAYLIST.length; sess.set("track", cur);
  audio.src = PLAYLIST[cur].src; $("ptitle").textContent = PLAYLIST[cur].title;
  $("playlist").querySelectorAll("button").forEach((b, j) => b.classList.toggle("on", j === cur));
  if (play) audio.play().catch(() => {});
}
$("play").onclick = () => (audio.paused ? audio.play() : audio.pause());
$("prev").onclick = () => loadTrack(cur - 1, true);
$("next-t").onclick = () => loadTrack(cur + 1, true);
audio.onended = () => { if (!$("s-main").hidden) loadTrack(cur + 1, true); };
audio.onplay = audio.onpause = () => $("play").classList.toggle("paused", audio.paused);
$("playlist").onclick = (e) => { const i = e.target.dataset.i; if (i != null) { loadTrack(+i, true); menu(false); } };
$("music-toggle").onclick = (e) => { const o = $("playlist").hidden; show($("playlist"), o); e.currentTarget.setAttribute("aria-expanded", o); };

/* ---------- Меню и окна ---------- */
function menu(on) { $("menu").classList.toggle("open", on); $("menu").setAttribute("aria-hidden", !on); show($("scrim"), on); }
const openers = { jar: openJar, wheel: openWheel, wish: () => { $("wish").value = ""; }, gallery: openGallery };
function openModal(name) { menu(false); show($("m-" + name)); if (openers[name]) openers[name](); }
function closeModals() { if (spinning) return; document.querySelectorAll(".modal").forEach((m) => show(m, false)); }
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

if (sess.get("in") === "1") enterMain(false); // вернулись со страницы «Смотреть вместе»

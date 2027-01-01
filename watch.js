"use strict";
/* Вставь сюда данные из Supabase: Project Settings → API */
const SB_URL = "https://hhqdiagngubwjvasyjki.supabase.co";
const SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhocWRpYWduZ3Vid2p2YXN5amtpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNzE4NTEsImV4cCI6MjExMjg0Nzg1MX0.xB1_hg42XHlluu833MF2sHHuUDXd4FhnS0bnfCGY2Cs";

const $ = (id) => document.getElementById(id);

/* Мобильная клавиатура: привязываем комнату к видимой области экрана. */
function updateWatchViewport() {
  const vv = window.visualViewport;
  const height = vv ? vv.height : window.innerHeight;
  const top = vv ? vv.offsetTop : 0;
  document.documentElement.style.setProperty("--watch-height", `${Math.max(240, height)}px`);
  document.documentElement.style.setProperty("--watch-top", `${Math.max(0, top)}px`);
}
updateWatchViewport();
window.addEventListener("resize", updateWatchViewport, { passive: true });
function updateWatchKeyboardMode() {
  const vv = window.visualViewport;
  const reduced = vv && (window.innerHeight - vv.height > 120);
  const chatFocused = document.activeElement === $("cin");
  document.documentElement.classList.toggle("watch-keyboard-open", Boolean(reduced && chatFocused));
}
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", () => {
    updateWatchViewport();
    updateWatchKeyboardMode();
  }, { passive: true });
  window.visualViewport.addEventListener("scroll", updateWatchViewport, { passive: true });
}
document.addEventListener("focusin", (e) => {
  if (e.target === $("cin")) {
    requestAnimationFrame(() => {
      updateWatchViewport();
      updateWatchKeyboardMode();
    });
  }
});
document.addEventListener("focusout", () => {
  setTimeout(() => {
    updateWatchViewport();
    updateWatchKeyboardMode();
  }, 180);
});
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }
};
{ // тот же сезон, что и на главной
  const s = store.get("season"), auto = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"][new Date().getMonth()];
  document.documentElement.dataset.season = ["winter", "spring", "summer", "autumn"].includes(s) ? s : auto;
}

/* ---------- Плееры: каждый отдаёт play / pause / seek / time ---------- */
const loadScript = (() => { const c = {}; return (src) => (c[src] ??= new Promise((ok, no) => { const e = document.createElement("script"); e.src = src; e.onload = ok; e.onerror = no; document.head.append(e); })); })();
// Разрешаем встроенным плеерам использовать собственную кнопку fullscreen.
const frame = (box, src) => {
  const f = document.createElement("iframe");
  f.src = src;
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  f.allowFullscreen = true;
  box.append(f);
  return f;
};

const ADAPTERS = {
  async yt(box, p, emit) {
    if (!(window.YT && YT.Player)) await new Promise((r) => { window.onYouTubeIframeAPIReady = r; loadScript("https://www.youtube.com/iframe_api"); });
    const holder = document.createElement("div"); box.append(holder);
    return new Promise((res) => {
      const pl = new YT.Player(holder, { videoId: p.id, playerVars: { playsinline: 1, rel: 0, fs: 1 }, events: {
        onReady: () => res({ play: () => pl.playVideo(), pause: () => pl.pauseVideo(), seek: (t) => pl.seekTo(t, true), time: () => pl.getCurrentTime() || 0, destroy: () => pl.destroy(), canControl: true }),
        onStateChange: (e) => { if (e.data === 1) emit("play"); else if (e.data === 2) emit("pause"); }
      } });
    });
  },
  async rt(box, p, emit) {
    const f = frame(box, `https://rutube.ru/play/embed/${p.id}`), ac = new AbortController();
    let t = 0;
    const send = (type, data = {}) => f.contentWindow.postMessage(JSON.stringify({ type, data }), "*");
    addEventListener("message", (e) => {
      if (e.source !== f.contentWindow) return;
      let m; try { m = typeof e.data === "string" ? JSON.parse(e.data) : e.data; } catch { return; }
      if (m.type === "player:currentTime") t = m.data.time;
      else if (m.type === "player:changeState") { if (m.data.state === "playing") emit("play"); else if (m.data.state === "paused") emit("pause"); }
    }, { signal: ac.signal });
    return { play: () => send("player:play"), pause: () => send("player:pause"), seek: (x) => send("player:setCurrentTime", { time: x }), time: () => t, destroy: () => ac.abort(), canControl: true };
  },
  async vk(box, p, emit) {
    const f = frame(box, `https://vk.com/video_ext.php?oid=${p.oid}&id=${p.id}&hd=2&js_api=1`);
    await loadScript("https://vk.com/js/api/videoplayer.js");
    const pl = VK.VideoPlayer(f); let t = 0;
    pl.on("started", () => emit("play")); pl.on("resumed", () => emit("play")); pl.on("paused", () => emit("pause"));
    pl.on("timeupdate", (e) => { t = typeof e === "number" ? e : e?.time ?? t; });
    return { play: () => pl.play(), pause: () => pl.pause(), seek: (x) => pl.seek(x), time: () => t, destroy() {}, canControl: true };
  },
  async file(box, p, emit) {
    const v = document.createElement("video"); v.controls = true; v.playsInline = true; box.append(v);
    let hls;
    if (/\.m3u8/i.test(p.url) && !v.canPlayType("application/vnd.apple.mpegurl")) {
      await loadScript("https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js");
      hls = new Hls(); hls.loadSource(p.url); hls.attachMedia(v);
    } else v.src = p.url;
    v.onplay = () => emit("play"); v.onpause = () => emit("pause");
    return { play: () => v.play().catch(() => hint()), pause: () => v.pause(), seek: (x) => { v.currentTime = x; }, time: () => v.currentTime, destroy: () => hls && hls.destroy(), canControl: true };
  },
  // Чужой плеер без известного API: синхронна только загрузка, play/pause — вручную внутри плеера.
  async embed(box, p) {
    const f = document.createElement("iframe");
    f.sandbox = "allow-scripts allow-same-origin allow-forms allow-presentation"; // произвольный сайт: без попапов и ухода со страницы; до src, иначе не применится к первой загрузке
    f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    f.allowFullscreen = true;
    f.src = p.url;
    box.append(f);
    return { play() {}, pause() {}, seek() {}, time: () => 0, destroy() {}, canControl: false };
  }
};
function parse(u) {
  let m, parsed;
  try { parsed = new URL(u); } catch { return null; }
  if (parsed.protocol !== "https:") return null;
  if ((m = u.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/)([\w-]{11})/))) return { kind: "yt", id: m[1] };
  if ((m = u.match(/rutube\.ru\/(?:video|play\/embed)\/([0-9a-f]{32})/i))) return { kind: "rt", id: m[1] };
  if ((m = u.match(/(?:vk\.com|vkvideo\.ru)\/video(-?\d+)_(\d+)/)) || (m = u.match(/video_ext\.php\?oid=(-?\d+)&id=(\d+)/))) return { kind: "vk", oid: m[1], id: m[2] };
  if (/\.(mp4|webm|m3u8)(\?|#|$)/i.test(u)) return { kind: "file", url: u };
  return { kind: "embed", url: u };
}

/* ---------- Синхронизация ---------- */
let ch, me = "", pl = null, url = "", applying = false, pending = null, last = { t: 0, at: 0, playing: false };
const send = (payload) => ch && ch.send({ type: "broadcast", event: "msg", payload });
let sayTimer;  // короткие подсказки поверх видео; сами исчезают
const say = (t, ms = 4500) => { const el = $("wmsg"); clearTimeout(sayTimer); el.textContent = t || ""; el.hidden = !t; if (t && ms) sayTimer = setTimeout(() => { el.hidden = true; }, ms); };
const hint = () => say("Нажми play на видео: телефон просит касания.");

function emit(type) {
  if (applying || !pl) return;
  last = { t: pl.time(), at: Date.now(), playing: type === "play" };
  send({ t: "state", playing: last.playing, time: last.t });
}
function applyState(s) {
  if (!pl) { pending = s; return; }
  last = { t: s.time, at: Date.now(), playing: s.playing };
  applying = true;
  pl.seek(s.time);
  if (s.playing) pl.play(); else pl.pause();
  setTimeout(() => { applying = false; }, 900);
}
setInterval(() => { // ручная перемотка: время ушло от ожидаемого
  if (!pl || applying) return;
  const exp = last.t + (last.playing ? (Date.now() - last.at) / 1000 : 0), cur = pl.time();
  if (Math.abs(cur - exp) > 2) { last = { t: cur, at: Date.now(), playing: last.playing }; send({ t: "state", playing: last.playing, time: cur }); }
}, 1000);

async function loadMedia(u, broadcast) {
  const p = parse(u);
  if (!p) { say("Нужна ссылка https: YouTube, VK Видео, RuTube, прямая ссылка на видео или embed-ссылка плеера."); return; }
  say("Загружаю…", 0); if (shareStream) stopShare(); else stopPeers();
  if (pl) { try { pl.destroy(); } catch {} pl = null; }
  $("stage").textContent = ""; url = u; $("url").value = u;
  try { pl = await ADAPTERS[p.kind]($("stage"), p, emit); } catch { say("Не получилось открыть это видео."); return; }
  if (p.kind === "embed") say("Внешний плеер: play/pause — вручную внутри плеера, синхронна только загрузка. Если экран пуст — сайт запрещает встраивание.", 9000);
  else say("");
  if (broadcast) send({ t: "load", url: u });
  if (pending) { applyState(pending); pending = null; }
}

/* ---------- Чат ---------- */
const timeLabel = (seconds) => {
  const t = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};
function seekTogether(seconds, broadcast = true) {
  if (!Number.isFinite(seconds) || seconds < 0) return;
  if (!pl || !pl.canControl) {
    say("У этого сайта нет доступного управления перемоткой. Метка времени видна обоим, но перейти по ней автоматически нельзя.", 6500);
    return;
  }
  applying = true;
  pl.seek(seconds);
  last = { t: seconds, at: Date.now(), playing: last.playing };
  if (broadcast) send({ t: "seek", time: seconds });
  setTimeout(() => { applying = false; }, 700);
}
function addMsg(name, text, mine, reply, marker = null) {
  const row = document.createElement("div"), bub = document.createElement("div"), c = $("chat");
  row.className = "crow " + (mine ? "me" : "them"); bub.className = "bub"; row._m = { name: mine ? me : name, text };
  if (reply) { const q = document.createElement("div"), qb = document.createElement("b"); q.className = "quote"; qb.textContent = reply.name; q.append(qb, document.createTextNode(reply.text)); bub.append(q); }
  bub.append(document.createTextNode(text));
  if (marker != null) {
    const jump = document.createElement("button");
    jump.type = "button"; jump.className = "time-marker"; jump.textContent = `▶ ${timeLabel(marker)}`;
    jump.title = "Перейти к этому моменту у обоих участников";
    jump.onclick = (e) => { e.stopPropagation(); seekTogether(Number(marker), true); };
    bub.append(jump);
  }
  row.append(bub);
  if (!mine) { const n = document.createElement("small"); n.textContent = name; row.append(n); }
  c.append(row); while (c.children.length > 150) c.firstChild.remove();
  c.scrollTop = c.scrollHeight;
}
$("chat-form").onsubmit = (e) => {
  e.preventDefault();
  const t = $("cin").value.trim().slice(0, 500); if (!t) return;
  addMsg(me, t, true, replyTo); send({ t: "chat", name: me, text: t, reply: replyTo }); $("cin").value = ""; clearReply();
};
const watchMenu = $("watch-menu");
const watchMenuPanel = $("watch-menu-panel");
function closeWatchMenu() { watchMenuPanel.hidden = true; watchMenu.setAttribute("aria-expanded", "false"); }
function toggleWatchMenu() {
  const open = watchMenuPanel.hidden;
  watchMenuPanel.hidden = !open;
  watchMenu.setAttribute("aria-expanded", String(open));
}
watchMenu.onclick = toggleWatchMenu;
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".watch-menu")) closeWatchMenu();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeWatchMenu(); });
$("url-form").onsubmit = (e) => {
  e.preventDefault();
  const u = $("url").value.trim();
  if (u) { loadMedia(u, true); closeWatchMenu(); }
};
$("btn-sync-pause").onclick = () => {
  closeWatchMenu();
  if (!pl || !pl.canControl) {
    say("Синхронная пауза недоступна на этом сайте: его плеер не предоставляет управление внешней странице.", 6500);
    return;
  }
  const playing = !last.playing;
  applying = true;
  if (playing) pl.play(); else pl.pause();
  // Передаём состояние явно: у некоторых внешних плееров событие приходит с задержкой.
  last = { t: pl.time(), at: Date.now(), playing };
  send({ t: "state", playing, time: last.t });
  setTimeout(() => { applying = false; }, 650);
};
$("btn-time").onclick = () => {
  closeWatchMenu();
  if (!pl || !pl.canControl) {
    say("У этого сайта нельзя получить текущее время автоматически. Для меток времени используй встроенные средства самого сайта.", 6500);
    return;
  }
  const time = pl.time();
  addMsg(me, "Отметка времени", true, null, time);
  send({ t: "chat", name: me, text: "Отметка времени", marker: time });
};

/* ---------- Вход в комнату ---------- */
function onMsg(m) {
  if (m.to && m.to !== myId) return;
  if (m.t === "chat") { addMsg(m.name, m.text, false, m.reply, m.marker); notify(m.name, m.text); }
  else if (m.t === "seek") seekTogether(Number(m.time), false);
  else if (m.t === "share-start") onShareStart(m);
  else if (m.t === "share-join") onShareJoin(m);
  else if (m.t === "offer") onOffer(m);
  else if (m.t === "answer") onAnswer(m);
  else if (m.t === "ice") onIce(m);
  else if (m.t === "share-stop") onShareStop();
  else if (m.t === "load") loadMedia(m.url, false);
  else if (m.t === "state") applyState(m);
  else if (m.t === "hello") {
    // Новый зритель должен получить приглашение лично; широковещательный share-start
    // заставлял уже подключённых зрителей пересоздавать свои WebRTC-соединения.
    if (shareStream) tosend({ t: "share-start", to: m.from });
    if (url && pl) { send({ t: "load", url }); setTimeout(() => send({ t: "state", playing: last.playing, time: pl.time() }), 2500); }
  }
}
function fail(t) { $("join").hidden = false; $("join-msg").textContent = t; }
function showPresence() {
  const names = [...new Set(Object.values(ch.presenceState()).flat().map((p) => p.name))].filter((n) => n !== me);
  $("who").textContent = names.length ? `${names.join(", ")} в комнате` : "Ждём второго";
}
let joined = false;
function join(code, name) {
  if (!window.supabase || SB_URL.startsWith("ВСТАВЬ")) return fail("Сайт ещё не подключён к Supabase.");
  store.set("wcode", code); store.set("wname", name); me = name;
  const sb = supabase.createClient(SB_URL, SB_KEY);
  ch = sb.channel("room-" + code, { config: { broadcast: { self: false }, presence: { key: name + "-" + Math.random().toString(36).slice(2, 6) } } });
  ch.on("broadcast", { event: "msg" }, ({ payload }) => onMsg(payload))
    .on("presence", { event: "sync" }, showPresence)
    .subscribe((st) => {
      if (st === "SUBSCRIBED") { joined = true; ch.track({ name }); tosend({ t: "hello" }); $("join").hidden = true; $("room").hidden = false; say(""); updateWatchViewport(); }
      else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT" || st === "CLOSED") {
        if (joined) say("Связь прервалась. Подключаемся снова…", 0);   // библиотека переподключается сама
        else fail("Не удалось подключиться. Проверь интернет.");
      }
    });
}
$("join-form").onsubmit = (e) => {
  e.preventDefault();
  const code = $("code").value.trim().toLowerCase().replace(/\s+/g, "-"), name = $("name").value.trim();
  if (code.length < 4 || !name) return fail("Нужен код (от 4 символов) и имя.");
  unlock(); join(code, name);
};
{ // код и имя уже известны с главной страницы: заходим сразу
  const code = decodeURIComponent(location.hash.slice(1)) || store.get("wcode") || "", name = store.get("who") || store.get("wname") || "";
  $("code").value = code; $("name").value = name;
  if (code.length >= 4 && name) join(code.toLowerCase().replace(/\s+/g, "-"), name); else $("join").hidden = false;
}

/* ---------- Уведомления о сообщениях: звук, всплывашка, заголовок ---------- */
let actx, toastTimer;
function unlock() { actx ??= new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); }
document.addEventListener("pointerdown", unlock);
function beep() {
  if (!actx) return;
  const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
  o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.27);
}
const isFull = () => document.fullscreenElement === $("wrap") || $("wrap").classList.contains("theater");
function notify(name, text) {
  beep();
  if (isFull()) { const t = $("toast"); t.textContent = `${name}: ${text}`; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 4500); }
  if (document.hidden) document.title = "● Новое сообщение";
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) document.title = "Смотреть вместе"; });

/* ---------- Свой полноэкранный режим (внутри него видно всплывашку с сообщением) ---------- */
function syncFs() {
  $("wexit").hidden = !isFull();
  if (!isFull()) $("toast").hidden = true;
}
$("btn-fs").onclick = () => {
  const w = $("wrap"), req = w.requestFullscreen || w.webkitRequestFullscreen;
  // Полноэкранная кнопка комнаты всегда управляет только всей комнатой.
  w.classList.remove("player-expanded");
  if (req) req.call(w); else { w.classList.add("theater"); syncFs(); }
};
$("wexit").onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  $("wrap").classList.remove("theater", "player-expanded");
  syncFs();
};
document.addEventListener("fullscreenchange", syncFs);

// Сторонний iframe не может сам включить CSS-режим внутри родительской страницы:
// его fullscreen-запрос поднимает iframe на весь экран устройства. Если браузер
// сообщает родительской странице о таком переходе, сразу выходим из системного
// fullscreen и увеличиваем только нашу область просмотра, сохраняя 16:9.
// Разрешение fullscreen у iframe оставлено включённым, поэтому кнопки сайта
// не скрываются и не блокируются искусственно.
function containExternalFullscreen() {
  const w = $("wrap");
  const fe = document.fullscreenElement || document.webkitFullscreenElement;
  if (!fe || fe === w) return;
  w.classList.add("player-expanded");
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  if (exit) {
    try { Promise.resolve(exit.call(document)).catch(() => {}); } catch {}
  }
  requestAnimationFrame(syncFs);
}
document.addEventListener("fullscreenchange", containExternalFullscreen);
document.addEventListener("webkitfullscreenchange", containExternalFullscreen);
/* ---------- Показ экрана (только с компьютера) ---------- */
const myId = Math.random().toString(36).slice(2, 10);
const ICE = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
const QUALITIES = { "480": { h: 480, br: 1_200_000 }, "720": { h: 720, br: 3_000_000 }, "1080": { h: 1080, br: 6_000_000 } };
let quality = QUALITIES[store.get("wq")] ? store.get("wq") : "720";
const qualityLabel = () => `Качество: ${quality}p`;
function preferH264(pc, sender) { // H.264 на телефонах декодируется железом: без подвисаний
  try {
    const tr = pc.getTransceivers().find((t) => t.sender === sender), caps = RTCRtpSender.getCapabilities("video").codecs;
    const h = caps.filter((c) => /h264/i.test(c.mimeType));
    if (h.length) tr.setCodecPreferences([...h, ...caps.filter((c) => !/h264/i.test(c.mimeType))]);
  } catch {}
}
const peers = {}; let shareStream = null;
const tosend = (p) => send({ ...p, from: myId });
const showEmpty = () => { $("stage").innerHTML = '<p class="ph">Вставь ссылку на видео или покажи экран</p>'; };
function stopPeers() { for (const k in peers) { peers[k].close(); delete peers[k]; } }
function dropPlayer() { if (pl) { try { pl.destroy(); } catch {} pl = null; } url = ""; pending = null; $("stage").textContent = ""; }
function mkPeer(id) {
  const pc = new RTCPeerConnection(ICE); peers[id] = pc;
  pc.onicecandidate = (e) => { if (e.candidate) tosend({ t: "ice", to: id, c: e.candidate }); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === "failed") say("Не удалось соединиться напрямую. Попробуйте другую сеть.", 7000); };
  return pc;
}
async function configureVideoSender(sender) {
  try {
    const q = QUALITIES[quality], capH = (sender.track && sender.track.getSettings().height) || 1080;
    const params = sender.getParameters(); params.encodings ??= [{}];
    params.encodings[0].maxBitrate = q.br; params.encodings[0].maxFramerate = 30;
    params.encodings[0].scaleResolutionDownBy = Math.max(1, capH / q.h);
    params.degradationPreference = "maintain-framerate";
    await sender.setParameters(params);
  } catch {}
}
$("btn-quality").onclick = () => {
  closeWatchMenu();
  const order = Object.keys(QUALITIES); quality = order[(order.indexOf(quality) + 1) % order.length]; store.set("wq", quality);
  $("btn-quality").textContent = qualityLabel();
  Object.values(peers).forEach((pc) => pc.getSenders().filter((s) => s.track && s.track.kind === "video").forEach(configureVideoSender));
};
if (!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)) $("btn-share").hidden = true;
$("btn-share").onclick = () => { closeWatchMenu(); return shareStream ? stopShare() : startShare(); };
async function startShare() {
  try {
    shareStream = await navigator.mediaDevices.getDisplayMedia({
      video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30, max: 30 } },
      audio: true, selfBrowserSurface: "exclude", surfaceSwitching: "include"
    });
  } catch (e) { if (e && e.name !== "NotAllowedError") say("Не удалось начать показ экрана."); return; }
  const v = shareStream.getVideoTracks()[0];
  if (!v) { stopShare(); say("Браузер не передал картинку экрана."); return; }
  try { v.contentHint = "motion"; } catch {} // «detail» роняло частоту кадров почти до нуля
  v.onended = stopShare;
  dropPlayer(); stopPeers();
  const pv = document.createElement("video"); pv.muted = true; pv.playsInline = true; pv.autoplay = true; pv.srcObject = shareStream;
  $("stage").append(pv); pv.play().catch(() => {}); // предпросмотр без звука: звук идёт из самой вкладки
  $("btn-share").textContent = "Остановить показ"; $("btn-quality").hidden = false; $("btn-quality").textContent = qualityLabel();
  if (!shareStream.getAudioTracks().length) say("Звука нет: при выборе вкладки включи «Поделиться звуком вкладки».", 7000);
  tosend({ t: "share-start" });
}
function stopShare() {
  if (!shareStream) return;
  shareStream.getTracks().forEach((t) => { t.onended = null; t.stop(); });
  shareStream = null; stopPeers(); showEmpty(); say("");
  $("btn-share").textContent = "Показать экран"; $("btn-quality").hidden = true; tosend({ t: "share-stop" });
}
function onShareStart(m) { if (shareStream) return; dropPlayer(); stopPeers(); say("Подключаюсь к показу экрана…", 0); tosend({ t: "share-join", to: m.from }); }
async function onShareJoin(m) {
  if (!shareStream) return;
  const pc = mkPeer(m.from);
  for (const t of shareStream.getTracks()) { const sender = pc.addTrack(t, shareStream); if (t.kind === "video") { preferH264(pc, sender); await configureVideoSender(sender); } }
  await pc.setLocalDescription(await pc.createOffer());
  tosend({ t: "offer", to: m.from, sdp: pc.localDescription });
}
async function onOffer(m) {
  const pc = mkPeer(m.from);
  pc.ontrack = (e) => {
    if ($("stage").querySelector("video")) return;
    const v = document.createElement("video"); v.playsInline = true; v.controls = true; v.autoplay = true; v.setAttribute("playsinline", ""); v.srcObject = e.streams[0];
    $("stage").textContent = ""; $("stage").append(v); say(""); v.play().catch(hint);
  };
  await pc.setRemoteDescription(m.sdp);
  await pc.setLocalDescription(await pc.createAnswer());
  tosend({ t: "answer", to: m.from, sdp: pc.localDescription });
}
async function onAnswer(m) { const pc = peers[m.from]; if (pc) await pc.setRemoteDescription(m.sdp); }
async function onIce(m) { const pc = peers[m.from]; if (pc) try { await pc.addIceCandidate(m.c); } catch {} }
function onShareStop() { stopPeers(); showEmpty(); say("Показ экрана закончился."); }

/* ---------- Ответ на сообщение ---------- */
let replyTo = null;
function setReply(m) { replyTo = { name: m.name, text: m.text.slice(0, 90) }; $("wrname").textContent = m.name; $("wrtext").textContent = replyTo.text; $("wrbar").hidden = false; $("cin").focus(); }
function clearReply() { replyTo = null; $("wrbar").hidden = true; }
$("wrcancel").onclick = clearReply;
$("chat").onclick = (e) => { const row = e.target.closest(".crow"); if (row && row._m && !e.target.closest(".quote")) setReply(row._m); };

/* ---------- Горячие клавиши (работают и на русской раскладке) ---------- */
const seekBy = (d) => { if (pl && pl.seek) pl.seek(Math.max(0, pl.time() + d)); };
const togglePlay = () => { if (!pl) return; if (last.playing) pl.pause(); else pl.play(); };
const toggleKeys = (on) => { $("keys").hidden = on === undefined ? !$("keys").hidden : !on; };
$("btn-keys").onclick = () => { closeWatchMenu(); toggleKeys(); };
$("keys").onclick = () => toggleKeys(false);
document.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) b.blur(); }); // чтобы Пробел не нажимал последнюю кнопку
document.addEventListener("keydown", (e) => {
  const t = e.target, typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA");
  if (e.key === "Escape") { if (!$("keys").hidden) toggleKeys(false); else if (typing) { t.blur(); clearReply(); } else if (isFull()) $("wexit").click(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || $("room").hidden) return;
  const k = e.key.toLowerCase();
  if (k === "f" || k === "а") { e.preventDefault(); $("btn-fs").click(); }
  else if (k === " ") { e.preventDefault(); togglePlay(); }
  else if (k === "arrowleft") { e.preventDefault(); seekBy(-10); }
  else if (k === "arrowright") { e.preventDefault(); seekBy(10); }
  else if (k === "t" || k === "е" || k === "/" || k === ".") { e.preventDefault(); $("cin").focus(); }
  else if (k === "u" || k === "г") { e.preventDefault(); $("url").focus(); }
  else if (k === "?" || k === ",") { e.preventDefault(); toggleKeys(); }
});

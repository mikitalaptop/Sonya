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
const frame = (box, src) => { const f = document.createElement("iframe"); f.src = src; f.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture"; f.allowFullscreen = true; box.append(f); return f; };

const ADAPTERS = {
  async yt(box, p, emit) {
    if (!(window.YT && YT.Player)) await new Promise((r) => { window.onYouTubeIframeAPIReady = r; loadScript("https://www.youtube.com/iframe_api"); });
    const holder = document.createElement("div"); box.append(holder);
    return new Promise((res) => {
      const pl = new YT.Player(holder, { videoId: p.id, playerVars: { playsinline: 1, rel: 0 }, events: {
        onReady: () => res({ play: () => pl.playVideo(), pause: () => pl.pauseVideo(), seek: (t) => pl.seekTo(t, true), time: () => pl.getCurrentTime() || 0, destroy: () => pl.destroy() }),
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
    return { play: () => send("player:play"), pause: () => send("player:pause"), seek: (x) => send("player:setCurrentTime", { time: x }), time: () => t, destroy: () => ac.abort() };
  },
  async vk(box, p, emit) {
    const f = frame(box, `https://vk.com/video_ext.php?oid=${p.oid}&id=${p.id}&hd=2&js_api=1`);
    await loadScript("https://vk.com/js/api/videoplayer.js");
    const pl = VK.VideoPlayer(f); let t = 0;
    pl.on("started", () => emit("play")); pl.on("resumed", () => emit("play")); pl.on("paused", () => emit("pause"));
    pl.on("timeupdate", (e) => { t = typeof e === "number" ? e : e?.time ?? t; });
    return { play: () => pl.play(), pause: () => pl.pause(), seek: (x) => pl.seek(x), time: () => t, destroy() {} };
  },
  async external(box, p) {
    const card = document.createElement("div");
    card.className = "external-card";
    const title = document.createElement("strong");
    title.textContent = "Этот сайт нельзя встроить в комнату";
    const description = document.createElement("p");
    description.textContent = "Kinogo не разрешает встраивание страницы. Откройте фильм отдельно в новой вкладке. Ссылка останется в комнате, а для совместного просмотра можно использовать демонстрацию вкладки с включённым звуком.";
    const link = document.createElement("a");
    link.className = "btn";
    link.href = p.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Открыть фильм отдельно";
    card.append(title, description, link);
    box.append(card);
    return {
      supportsSync: false,
      play() {}, pause() {}, seek() {}, time: () => 0,
      destroy() {}
    };
  },
  async file(box, p, emit) {
    const v = document.createElement("video"); v.controls = true; v.playsInline = true; box.append(v);
    let hls;
    if (/\.m3u8/i.test(p.url) && !v.canPlayType("application/vnd.apple.mpegurl")) {
      await loadScript("https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js");
      hls = new Hls(); hls.loadSource(p.url); hls.attachMedia(v);
    } else v.src = p.url;
    v.onplay = () => emit("play"); v.onpause = () => emit("pause");
    return { play: () => v.play().catch(() => hint()), pause: () => v.pause(), seek: (x) => { v.currentTime = x; }, time: () => v.currentTime, destroy: () => hls && hls.destroy() };
  }
};
function parse(u) {
  let m, parsed;
  try { parsed = new URL(u); } catch { return null; }
  if (parsed.protocol !== "https:") return null;
  const host = parsed.hostname.toLowerCase();
  const kinogoHosts = ["kinogo.online", "kinogo.no", "kinogohd.online", "kinogo.cc", "ikinogo.io", "kinogo.ec"];
  if (kinogoHosts.some((domain) => host === domain || host.endsWith("." + domain))) {
    return { kind: "external", url: parsed.href };
  }
  if ((m = u.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/)([\w-]{11})/))) return { kind: "yt", id: m[1] };
  if ((m = u.match(/rutube\.ru\/(?:video|play\/embed)\/([0-9a-f]{32})/i))) return { kind: "rt", id: m[1] };
  if ((m = u.match(/(?:vk\.com|vkvideo\.ru)\/video(-?\d+)_(\d+)/)) || (m = u.match(/video_ext\.php\?oid=(-?\d+)&id=(\d+)/))) return { kind: "vk", oid: m[1], id: m[2] };
  if (/\.(mp4|webm|m3u8)(\?|#|$)/i.test(u)) return { kind: "file", url: u };
  return null;
}

/* ---------- Синхронизация ---------- */
let ch, me = "", pl = null, url = "", applying = false, pending = null, last = { t: 0, at: 0, playing: false };
const send = (payload) => ch && ch.send({ type: "broadcast", event: "msg", payload });
const say = (t) => { $("wmsg").textContent = t || ""; };
const hint = () => say("Нажми play у себя: телефон не даёт запускать видео без твоего касания.");

function emit(type) {
  if (applying || !pl) return;
  last = { t: pl.time(), at: Date.now(), playing: type === "play" };
  send({ t: "state", playing: last.playing, time: last.t });
}
function applyState(s) {
  if (!pl) { pending = s; return; }
  if (pl.supportsSync === false) return;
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
  if (!p) { say("Ссылка не распознана. Поддерживаются YouTube, VK Видео, Rutube, Kinogo и прямые .mp4 / .webm / .m3u8."); return; }
  if (/^http:/i.test(u)) { say("Ссылка начинается с http://. Нужна защищённая https:// ссылка."); return; }
  say("Загружаю…"); if (shareStream) stopShare(); else stopPeers();
  if (pl) { try { pl.destroy(); } catch {} pl = null; }
  $("stage").textContent = ""; url = u; $("url").value = u;
  $("btn-open-external").hidden = p.kind !== "external";
  try { pl = await ADAPTERS[p.kind]($("stage"), p, emit); } catch { say("Не получилось открыть это видео."); return; }
  if (p.kind === "external") {
    say("Kinogo открыт отдельно. Ссылка отправлена второму участнику; каждому нужно открыть страницу фильма у себя. Управление внешним плеером не синхронизируется.");
  } else say("");
  if (broadcast) send({ t: "load", url: u });
  if (pending) { applyState(pending); pending = null; }
}

/* ---------- Чат ---------- */
function addMsg(name, text, mine) {
  const d = document.createElement("div"), b = document.createElement("b"), c = $("chat");
  d.className = mine ? "mine" : ""; b.textContent = name; d.append(b, document.createTextNode(" " + text));
  c.append(d); while (c.children.length > 150) c.firstChild.remove();
  c.scrollTop = c.scrollHeight;
}
$("chat-form").onsubmit = (e) => {
  e.preventDefault();
  const t = $("cin").value.trim().slice(0, 500); if (!t) return;
  addMsg(me, t, true); send({ t: "chat", name: me, text: t }); $("cin").value = "";
};
$("url-form").onsubmit = (e) => { e.preventDefault(); const u = $("url").value.trim(); if (u) loadMedia(u, true); };

/* ---------- Вход в комнату ---------- */
function onMsg(m) {
  if (m.to && m.to !== myId) return;
  if (m.t === "chat") { addMsg(m.name, m.text, false); notify(m.name, m.text); }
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
$("code").value = decodeURIComponent(location.hash.slice(1)) || store.get("wcode") || "";
$("name").value = store.get("wname") || "";
$("join-form").onsubmit = (e) => {
  e.preventDefault();
  const code = $("code").value.trim().toLowerCase().replace(/\s+/g, "-"), name = $("name").value.trim();
  if (code.length < 4 || !name) { $("join-msg").textContent = "Нужен код (от 4 символов) и имя."; return; }
  if (!window.supabase || SB_URL.startsWith("ВСТАВЬ")) { $("join-msg").textContent = "Сайт ещё не подключён к Supabase."; return; }
  unlock(); store.set("wcode", code); store.set("wname", name); me = name;
  const sb = supabase.createClient(SB_URL, SB_KEY);
  ch = sb.channel("room-" + code, { config: { broadcast: { self: false }, presence: { key: name + "-" + Math.random().toString(36).slice(2, 6) } } });
  ch.on("broadcast", { event: "msg" }, ({ payload }) => onMsg(payload))
    .on("presence", { event: "sync" }, () => { $("who").textContent = `В комнате: ${Object.keys(ch.presenceState()).length}`; })
    .subscribe((st) => {
      if (st === "SUBSCRIBED") {
        ch.track({ name }); tosend({ t: "hello" });
        $("join").hidden = true; $("room").hidden = false; updateWatchViewport();
      }
      else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT") $("join-msg").textContent = "Не удалось подключиться. Проверь ключи Supabase.";
    });
};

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
function syncFs() { $("wexit").hidden = !isFull(); if (!isFull()) $("toast").hidden = true; }
$("btn-open-external").onclick = () => {
  if (!url) return;
  window.open(url, "_blank", "noopener,noreferrer");
};
$("btn-fs").onclick = () => {
  const w = $("wrap"), req = w.requestFullscreen || w.webkitRequestFullscreen;
  if (req) req.call(w); else { w.classList.add("theater"); syncFs(); }
};
$("wexit").onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); $("wrap").classList.remove("theater"); syncFs(); };
document.addEventListener("fullscreenchange", syncFs);

/* ---------- Показ экрана (только с компьютера) ---------- */
const myId = Math.random().toString(36).slice(2, 10);
const ICE = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
const SHARE_MAX_BITRATE = 10_000_000;
const peers = {}; let shareStream = null;
const statsPrevious = new Map();
const fmtRate = (n) => n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)} Мбит/с` : `${Math.round(n / 1000)} Кбит/с`;
const fmtSize = (w, h) => w && h ? `${w}×${h}` : "—";
function showShareStats(text) {
  const el = $("share-stats");
  if (el) el.textContent = text;
}
async function refreshShareStats() {
  if (!shareStream && !Object.keys(peers).length) {
    showShareStats("Диагностика трансляции появится после включения демонстрации.");
    return;
  }
  const lines = [];
  if (shareStream) {
    const track = shareStream.getVideoTracks()[0];
    const settings = track?.getSettings?.() || {};
    lines.push(`Захват: ${fmtSize(settings.width, settings.height)} · ${settings.frameRate ? `${Math.round(settings.frameRate)} FPS` : "FPS —"} · ${track?.readyState || "нет трека"}`);
  }
  for (const [id, pc] of Object.entries(peers)) {
    let direction = shareStream ? "Отправка" : "Приём";
    let line = `${direction} ${id}: ${pc.connectionState}/${pc.iceConnectionState}`;
    try {
      const report = await pc.getStats();
      let media = null;
      report.forEach((r) => {
        if (r.type === (shareStream ? "outbound-rtp" : "inbound-rtp") && (r.kind === "video" || r.mediaType === "video") && !r.isRemote) media = r;
      });
      if (media) {
        const now = Number(media.timestamp) || Date.now();
        const bytes = shareStream ? media.bytesSent : media.bytesReceived;
        const prev = statsPrevious.get(id);
        let bitrate = "—", measuredFps = null;
        if (prev && now > prev.time) {
          if (Number.isFinite(bytes) && bytes >= prev.bytes) bitrate = fmtRate((bytes - prev.bytes) * 8 * 1000 / (now - prev.time));
          const frames = shareStream ? media.framesEncoded : media.framesDecoded;
          if (Number.isFinite(frames) && Number.isFinite(prev.frames) && frames >= prev.frames) measuredFps = Math.round((frames - prev.frames) * 1000 / (now - prev.time));
        }
        const frameCount = shareStream ? media.framesEncoded : media.framesDecoded;
        statsPrevious.set(id, { bytes: Number(bytes) || 0, frames: Number(frameCount) || 0, time: now });
        const width = media.frameWidth || media.frameWidthReceived;
        const height = media.frameHeight || media.frameHeightReceived;
        const fps = measuredFps ?? media.framesPerSecond;
        line += ` · Видео ${fmtSize(width, height)} · ${Number.isFinite(fps) ? `${Math.round(fps)} FPS` : "FPS —"} · ${bitrate}`;
        if (shareStream && media.qualityLimitationReason) line += ` · ограничение: ${media.qualityLimitationReason}`;
        if (!shareStream && Number.isFinite(media.packetsLost)) line += ` · потери пакетов: ${media.packetsLost}`;
        if (!shareStream && Number.isFinite(media.jitter)) line += ` · jitter: ${Math.round(media.jitter * 1000)} мс`;
        if (shareStream) {
          let remote = null;
          report.forEach((r) => { if (r.type === "remote-inbound-rtp" && (r.kind === "video" || r.mediaType === "video")) remote = r; });
          if (remote && Number.isFinite(remote.roundTripTime)) line += ` · RTT: ${Math.round(remote.roundTripTime * 1000)} мс`;
        }
      } else line += " · статистика видеопотока ожидается";
    } catch { line += " · статистика пока недоступна"; }
    lines.push(line);
  }
  if (shareStream && !Object.keys(peers).length) lines.push("Ожидание зрителя — отправка ещё не началась.");
  showShareStats(lines.join("\n"));
}
setInterval(refreshShareStats, 1500);
const tosend = (p) => send({ ...p, from: myId });
function stopPeers() { for (const k in peers) { peers[k].close(); delete peers[k]; } }
function dropPlayer() { if (pl) { try { pl.destroy(); } catch {} pl = null; } url = ""; pending = null; $("btn-open-external").hidden = true; $("stage").textContent = ""; }
function mkPeer(id) {
  const pc = new RTCPeerConnection(ICE); peers[id] = pc;
  pc.onicecandidate = (e) => { if (e.candidate) tosend({ t: "ice", to: id, c: e.candidate }); };
  pc.onconnectionstatechange = () => {
    refreshShareStats();
    if (pc.connectionState === "failed") say("Прямое соединение не установлено. Возможно, сеть или роутер блокирует P2P-соединение.");
  };
  return pc;
}
async function configureVideoSender(sender) {
  try {
    const params = sender.getParameters();
    params.encodings ??= [{}];
    params.encodings[0].maxBitrate = SHARE_MAX_BITRATE;
    params.encodings[0].maxFramerate = 30;
    params.encodings[0].scaleResolutionDownBy = 1;
    // Сохраняем детализацию фильма; ограничение полосы диагностируем отдельно.
    params.degradationPreference = "balanced";
    await sender.setParameters(params);
  } catch (e) {
    console.warn("Не удалось задать параметры качества WebRTC:", e);
  }
}
if (!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)) $("btn-share").hidden = true;
$("btn-share").onclick = () => (shareStream ? stopShare() : startShare());
async function startShare() {
  try {
    shareStream = await navigator.mediaDevices.getDisplayMedia({
      video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30, max: 30 }, resizeMode: "none" },
      audio: true,
      selfBrowserSurface: "exclude",
      surfaceSwitching: "include"
    });
  } catch (e) {
    if (e && e.name !== "NotAllowedError") say("Не удалось начать демонстрацию экрана. Проверь разрешения браузера.");
    return;
  }
  const v = shareStream.getVideoTracks()[0];
  if (!v) { stopShare(); say("Браузер не передал видеопоток экрана."); return; }
  // Запрашиваем у браузера нативный размер захватываемой вкладки после выбора источника.
  // getDisplayMedia может вернуть размер меньше запрошенного; фиксируем результат в диагностике.
  let captureConstraintNote = "";
  try {
    await v.applyConstraints({
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 30, max: 30 },
      resizeMode: { ideal: "none" }
    });
    const actual = v.getSettings?.() || {};
    captureConstraintNote = ` Запрошено 1920×1080; фактически ${fmtSize(actual.width, actual.height)}.`;
  } catch (e) {
    const actual = v.getSettings?.() || {};
    captureConstraintNote = ` Браузер не применил запрос 1080p (${e?.name || "ошибка"}); фактически ${fmtSize(actual.width, actual.height)}.`;
  }
  try { v.contentHint = "detail"; } catch {}
  v.onended = stopShare;
  dropPlayer(); stopPeers();
  const pv = document.createElement("video"); pv.muted = true; pv.playsInline = true; pv.autoplay = true; pv.srcObject = shareStream;
  $("stage").textContent = ""; $("stage").append(pv); pv.play().catch(() => {}); // твой предпросмотр без звука: звук идёт из самой вкладки
  $("btn-share").textContent = "Остановить показ";
  const capture = v.getSettings ? v.getSettings() : {};
  const dimensions = capture.width && capture.height ? `${capture.width}×${capture.height}` : "разрешение определяет браузер";
  const audioNote = shareStream.getAudioTracks().length ? "Звук захвачен." : "Звук не захвачен — при выборе вкладки включи «Поделиться звуком вкладки».";
  say(`Захват ${dimensions}, максимум отправки до 10 Мбит/с на зрителя.${captureConstraintNote} ${audioNote} Выбирай вкладку с фильмом.`);
  refreshShareStats();
  tosend({ t: "share-start" });
}
function stopShare() {
  if (!shareStream) return;
  shareStream.getTracks().forEach((t) => { t.onended = null; t.stop(); });
  shareStream = null; stopPeers(); statsPrevious.clear(); $("stage").textContent = ""; say("");
  showShareStats("Демонстрация остановлена.");
  $("btn-share").textContent = "Показать экран"; tosend({ t: "share-stop" });
}
function onShareStart(m) { if (shareStream) return; dropPlayer(); stopPeers(); statsPrevious.clear(); say("Подключаюсь к показу экрана…"); showShareStats("Подключение к трансляции…"); tosend({ t: "share-join", to: m.from }); }
async function onShareJoin(m) {
  if (!shareStream) return;
  const pc = mkPeer(m.from);
  for (const t of shareStream.getTracks()) {
    const sender = pc.addTrack(t, shareStream);
    if (t.kind === "video") await configureVideoSender(sender);
  }
  await pc.setLocalDescription(await pc.createOffer());
  tosend({ t: "offer", to: m.from, sdp: pc.localDescription });
}
async function onOffer(m) {
  const pc = mkPeer(m.from);
  pc.ontrack = (e) => {
    if ($("stage").querySelector("video")) return;
    const v = document.createElement("video"); v.playsInline = true; v.controls = true; v.autoplay = true; v.setAttribute("playsinline", ""); v.srcObject = e.streams[0];
    $("stage").textContent = ""; $("stage").append(v); say(""); v.play().catch(hint); refreshShareStats();
  };
  await pc.setRemoteDescription(m.sdp);
  await pc.setLocalDescription(await pc.createAnswer());
  tosend({ t: "answer", to: m.from, sdp: pc.localDescription });
}
async function onAnswer(m) { const pc = peers[m.from]; if (pc) await pc.setRemoteDescription(m.sdp); }
async function onIce(m) { const pc = peers[m.from]; if (pc) try { await pc.addIceCandidate(m.c); } catch {} }
function onShareStop() { stopPeers(); statsPrevious.clear(); $("stage").textContent = ""; showShareStats("Показ экрана закончился."); say("Показ экрана закончился."); }

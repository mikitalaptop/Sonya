"use strict";
/* Музыка: общий плейлист (Supabase), нижний плеер и большой плеер. Работает на главной странице. */
(() => {
  const P = (id) => document.getElementById(id);
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const SRC = { yt: "YouTube", sc: "SoundCloud", audio: "Аудио" };
  const IC = {
    prev: '<svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>',
    pp: '<svg class="i-pause" viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg><svg class="i-play" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>'
  };
  const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  let sb, room, me = "", items = [], curId = null, ctl = null, shuffle = false, started = false, dragging = false, poll;
  const metaCache = new Map();
  let sbp; // один общий клиент Supabase для музыки и мессенджера
  window.getSb = () => (sbp ??= new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"; s.onload = () => ok(supabase.createClient(SB_URL, SB_KEY)); s.onerror = () => { sbp = null; no(); }; document.head.append(s); }));
  const fill = () => P("fp-seek").style.setProperty("--p", P("fp-seek").value / 10 + "%");
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !P("fp").hidden) closeFp(); });
  const msg = (t) => { P("mmsg").textContent = t || ""; };
  const setPlaying = (on) => {
    ["mplay", "fp-play", "cplay"].forEach((id) => P(id).classList.toggle("paused", !on));
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = on ? "playing" : "paused";
  };
  function setMedia(it, m) {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: it.title, artist: (m && m.artist) || SRC[it.kind], artwork: m && m.cover ? [{ src: m.cover, sizes: "512x512" }] : [] });
  }
  const ENG = makeEngines({ onEnd: () => step(1), onState: setPlaying, onError: (t, skip) => { msg(t); if (skip) setTimeout(() => step(1), 1500); } });

  /* ---------- Список ---------- */
  function render() {
    const ul = P("mlist"); ul.textContent = ""; P("mempty").hidden = items.length > 0;
    items.forEach((it, i) => {
      const li = mk("li", it.id === curId ? "on" : ""), t = mk("div", "t"), a = mk("button", "link", "Слушать"), d = mk("button", "link", "Удалить");
      t.append(mk("b", "", it.title), mk("small", "", `${SRC[it.kind]} · добавил ${it.added_by}`));
      a.onclick = () => play(i); d.onclick = () => del(it);
      li.append(t, a, d); ul.append(li);
    });
  }
  const addLocal = (r) => { if (!items.some((x) => x.id === r.id)) { items.push(r); items.sort((a, b) => b.id - a.id); render(); } };

  /* ---------- Воспроизведение ---------- */
  async function play(i) {
    const it = items[i]; if (!it) return;
    curId = it.id; msg(""); if (ctl) { try { ctl.destroy(); } catch {} ctl = null; }
    const box = P("mbox"); box.textContent = ""; box.className = "qbox";
    setPlaying(false); render(); showMeta(it);
    try { ctl = await ENG[it.kind](box, it); } catch { msg("Не удалось запустить трек."); }
  }
  function step(d) {
    if (!items.length) return;
    let i = items.findIndex((x) => x.id === curId);
    if (shuffle && items.length > 1) { const c = i; do { i = Math.floor(Math.random() * items.length); } while (i === c); }
    else i = (i + d + items.length) % items.length;
    play(i);
  }
  const toggle = () => { if (!ctl) return step(1); if (P("mplay").classList.contains("paused")) ctl.play(); else ctl.pause(); };

  /* ---------- Название, исполнитель, обложка ---------- */
  async function getMeta(it) {
    if (metaCache.has(it.id)) return metaCache.get(it.id);
    const m = {};
    try {
      if (it.kind === "yt") {
        const id = ytId(it.url); m.cover = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`; m.fb = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
        const j = await (await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + id))).json();
        m.artist = (j.author_name || "").replace(/ - Topic$/, "");
      } else if (it.kind === "sc") {
        const j = await (await fetch("https://soundcloud.com/oembed?format=json&url=" + encodeURIComponent(it.url.split("?")[0]))).json();
        m.artist = j.author_name; m.cover = j.thumbnail_url;
      }
    } catch {}
    metaCache.set(it.id, m); return m;
  }
  function setCover(url, title, fb) {
    const c = P("fp-cover"); c.textContent = "";
    const letter = () => { c.textContent = ""; c.append(mk("span", "", ((title || "").trim()[0] || "♪").toUpperCase())); };
    if (!url) return letter();
    const im = new Image(); im.alt = "";
    im.onerror = () => { if (fb && im.src !== fb) im.src = fb; else letter(); };
    im.src = url; c.append(im);
  }
  async function showMeta(it) {
    P("mtitle").textContent = P("fp-title").textContent = it.title;
    P("fp-artist").textContent = SRC[it.kind]; setCover(null, it.title); setMedia(it);
    const m = await getMeta(it); if (it.id !== curId) return;
    if (m.artist) P("fp-artist").textContent = m.artist;
    setCover(m.cover, it.title, m.fb); setMedia(it, m);
  }

  /* ---------- Большой плеер ---------- */
  function tick() {
    if (!ctl || dragging) return;
    const d = ctl.dur(), t = ctl.time();
    P("fp-cur").textContent = fmt(t); P("fp-dur").textContent = fmt(d); P("fp-seek").value = d ? Math.round((t / d) * 1000) : 0; fill();
  }
  const openFp = () => { P("fp").hidden = false; tick(); poll = setInterval(tick, 500); };
  const closeFp = () => { P("fp").hidden = true; clearInterval(poll); };
  const openList = () => { P("m-music").hidden = false; };

  /* ---------- Добавление и удаление ---------- */
  async function resolve(kind, u) {
    let url = kind === "sc" ? u.split("?")[0] : u, title = "";
    try {
      if (kind === "yt") title = (await (await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + ytId(u)))).json()).title || "";
      else if (kind === "sc") {
        const j = await (await fetch("https://soundcloud.com/oembed?format=json&url=" + encodeURIComponent(url))).json();
        title = j.title || "";
        const m = (j.html || "").match(/url=([^&"']+)/); if (m) url = decodeURIComponent(m[1]).split("?")[0];
      }
    } catch {}
    return { url, title: title || decodeURIComponent(url.split("?")[0].split("/").pop()) || "Трек без названия" };
  }
  async function add(e) {
    e.preventDefault();
    const raw = P("url").value.trim(), kind = kindOf(raw);
    if (!me) { msg("Выбери, кто добавляет: Никита или Соня."); return; }
    if (!kind || (kind === "yt" && !ytId(raw))) { msg("Нужна ссылка на YouTube, SoundCloud или файл .mp3 / .ogg / .wav."); return; }
    if (/^http:/i.test(raw)) { msg("Ссылка начинается с http://, браузер её заблокирует. Нужна https://."); return; }
    msg("Добавляю…");
    const info = await resolve(kind, raw);
    if (kind === "sc" && /on\.soundcloud\.com/i.test(info.url)) { msg("Короткую ссылку SoundCloud раскрыть не удалось. Открой её в браузере и скопируй полную (soundcloud.com/...)."); return; }
    const { data, error } = await sb.from("playlist").insert({ room, url: info.url, title: (P("ttl").value.trim() || info.title).slice(0, 200), kind, added_by: me }).select().single();
    if (error) { msg("Не получилось добавить. Проверь подключение."); return; }
    addLocal(data); P("url").value = ""; P("ttl").value = ""; msg(""); setForm(false);
  }
  function setForm(open) { P("add-wrap").hidden = !open; P("add-toggle").textContent = open ? "Свернуть" : "Добавить музыку"; }
  async function del(it) {
    if (!confirm(`Удалить «${it.title}»?`)) return;
    const { error } = await sb.from("playlist").delete().eq("id", it.id);
    if (error) { msg("Не получилось удалить."); return; }
    items = items.filter((x) => x.id !== it.id); render();
  }

  /* ---------- Запуск ---------- */
  window.initMusic = async () => {
    room = LS.get("wcode");
    if (started || !room || SB_URL.startsWith("ВСТАВЬ")) return;
    started = true; me = LS.get("who") || "";
    document.querySelectorAll("[data-ic]").forEach((b) => { b.innerHTML = IC[b.dataset.ic]; });
    P("mbar").hidden = false;
    P("mprev").onclick = P("fp-prev").onclick = () => step(-1);
    P("mnext").onclick = P("fp-next").onclick = () => step(1);
    if ("mediaSession" in navigator) {
      const ms = navigator.mediaSession;
      ms.setActionHandler("play", () => ctl && ctl.play()); ms.setActionHandler("pause", () => ctl && ctl.pause());
      ms.setActionHandler("previoustrack", () => step(-1)); ms.setActionHandler("nexttrack", () => step(1));
      try { ms.setActionHandler("seekto", (e) => ctl && ctl.seek(e.seekTime)); } catch {}
    }
    P("mplay").onclick = P("fp-play").onclick = P("cplay").onclick = toggle;
    P("mtitle").onclick = () => (curId ? openFp() : openList());
    P("fp-close").onclick = closeFp; P("fp-list").onclick = () => { closeFp(); openList(); };
    P("fp-shuf").onclick = () => { shuffle = !shuffle; P("fp-shuf").classList.toggle("on", shuffle); };
    P("fp-seek").oninput = () => { dragging = true; P("fp-cur").textContent = fmt((P("fp-seek").value / 1000) * (ctl ? ctl.dur() : 0)); fill(); };
    P("fp-seek").onchange = () => { if (ctl) ctl.seek((P("fp-seek").value / 1000) * ctl.dur()); dragging = false; };
    P("add-toggle").onclick = () => setForm(P("add-wrap").hidden);
    P("add-wrap").onsubmit = add;
    P("search").onclick = () => open("https://www.youtube.com/results?search_query=" + encodeURIComponent(P("ttl").value.trim()), "_blank", "noopener");
    const chips = P("who"), mark = () => chips.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.w === me));
    chips.onclick = (e) => { if (e.target.dataset.w) { me = e.target.dataset.w; LS.set("who", me); mark(); } }; mark();
    try { sb = await getSb(); } catch { msg("Не удалось загрузить музыку."); return; }
    const { data, error } = await sb.from("playlist").select("*").eq("room", room).order("id", { ascending: false });
    if (error) { msg("Не получилось загрузить плейлист."); return; }
    items = data; render();
    sb.channel("pl-" + room)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "playlist", filter: `room=eq.${room}` }, (p) => addLocal(p.new))
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "playlist" }, (p) => { items = items.filter((x) => x.id !== p.old.id); render(); })
      .subscribe();
  };
})();

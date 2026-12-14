"use strict";
const SRC = { yt: "YouTube", sc: "SoundCloud", audio: "Аудио" };
const kindOf = (u) => (/(?:youtube\.com|youtu\.be)\//i.test(u) ? "yt" : /soundcloud\.com\//i.test(u) ? "sc" : /\.(mp3|ogg|wav|m4a)(\?|#|$)/i.test(u) ? "audio" : null);
const ytId = (u) => (u.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/)([\w-]{11})/) || [])[1];

gate("Наша музыка", (room, me) => {
  $("app").hidden = false; $("player").hidden = false; $("sw").onclick = switchUser;
  const sb = sbc(); let items = [], curId = null, ctl = null, shuffle = false;
  const msg = (t) => { $("pmsg").textContent = t || ""; };
  const idx = () => items.findIndex((x) => x.id === curId);
  const setPlaying = (on) => $("play").classList.toggle("paused", !on);

  function render() {
    const ul = $("list"); ul.textContent = ""; $("empty").hidden = items.length > 0;
    items.forEach((it, i) => {
      const li = mk("li", it.id === curId ? "on" : ""), t = mk("div", "t"), a = mk("button", "link", "Слушать"), d = mk("button", "link", "Удалить");
      t.append(mk("b", "", it.title), mk("small", "", `${SRC[it.kind]} · добавил ${it.added_by}`));
      a.onclick = () => play(i); d.onclick = () => del(it);
      li.append(t, a, d); ul.append(li);
    });
  }
  const addLocal = (r) => { if (!items.some((x) => x.id === r.id)) { items.push(r); items.sort((a, b) => b.id - a.id); render(); } };

  /* ---- Движки: YouTube, SoundCloud, обычное аудио ---- */
  const ENG = {
    async yt(box, it) {
      if (!(window.YT && YT.Player)) await new Promise((r) => { window.onYouTubeIframeAPIReady = r; loadScript("https://www.youtube.com/iframe_api"); });
      const d = mk("div"); box.append(d);
      return new Promise((res) => {
        const p = new YT.Player(d, { videoId: ytId(it.url), playerVars: { playsinline: 1, autoplay: 1 }, events: {
          onReady: (e) => { e.target.playVideo(); res({ play: () => p.playVideo(), pause: () => p.pauseVideo(), destroy: () => p.destroy() }); },
          onStateChange: (e) => { if (e.data === 0) next(); else if (e.data === 1 || e.data === 2) setPlaying(e.data === 1); },
          onError: () => { msg("YouTube не даёт играть этот трек, перехожу к следующему."); setTimeout(next, 1500); }
        } });
      });
    },
    async sc(box, it) {
      box.classList.add("sc"); await loadScript("https://w.soundcloud.com/player/api.js");
      const f = mk("iframe"); f.allow = "autoplay"; f.src = "https://w.soundcloud.com/player/?auto_play=true&visual=false&url=" + encodeURIComponent(it.url); box.append(f);
      const w = SC.Widget(f);
      w.bind(SC.Widget.Events.FINISH, next); w.bind(SC.Widget.Events.PLAY, () => setPlaying(true)); w.bind(SC.Widget.Events.PAUSE, () => setPlaying(false));
      return { play: () => w.play(), pause: () => w.pause(), destroy() {} };
    },
    async audio(box, it) {
      const a = new Audio(it.url);
      a.onended = next; a.onplay = () => setPlaying(true); a.onpause = () => setPlaying(false);
      a.play().catch(() => msg("Нажми play."));
      return { play: () => a.play(), pause: () => a.pause(), destroy() { a.pause(); a.src = ""; } };
    }
  };
  async function play(i) {
    const it = items[i]; if (!it) return;
    curId = it.id; msg(""); if (ctl) { try { ctl.destroy(); } catch {} ctl = null; }
    const st = $("pstage"); st.textContent = ""; st.className = "pstage"; st.hidden = it.kind === "audio";
    $("ptitle").textContent = it.title; render();
    try { ctl = await ENG[it.kind](st, it); } catch { msg("Не удалось запустить трек."); }
  }
  function step(d) {
    if (!items.length) return;
    let i = idx();
    if (shuffle && items.length > 1) { const c = i; do { i = Math.floor(Math.random() * items.length); } while (i === c); }
    else i = (i + d + items.length) % items.length;
    play(i);
  }
  function next() { step(1); }
  $("next-t").onclick = next; $("prev").onclick = () => step(-1);
  $("play").onclick = () => { if (!ctl) return step(1); if ($("play").classList.contains("paused")) ctl.play(); else ctl.pause(); };
  $("shuf").onclick = () => { shuffle = !shuffle; $("shuf").classList.toggle("on", shuffle); };

  /* ---- Добавление и удаление ---- */
  async function autoTitle(kind, u) {
    try {
      const ep = kind === "yt" ? "https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + ytId(u)) : kind === "sc" ? "https://soundcloud.com/oembed?format=json&url=" + encodeURIComponent(u) : null;
      if (ep) { const j = await (await fetch(ep)).json(); if (j.title) return j.title; }
    } catch {}
    return decodeURIComponent(u.split("/").pop().split("?")[0]) || "Трек без названия";
  }
  $("add").onsubmit = async (e) => {
    e.preventDefault();
    const u = $("url").value.trim(), kind = kindOf(u);
    if (!kind || (kind === "yt" && !ytId(u))) { msg("Нужна ссылка на YouTube, SoundCloud или файл .mp3 / .ogg / .wav."); return; }
    if (/^http:/i.test(u)) { msg("Ссылка начинается с http://, браузер её заблокирует. Нужна https://."); return; }
    msg("Добавляю…");
    const title = $("ttl").value.trim() || (await autoTitle(kind, u));
    const { data, error } = await sb.from("playlist").insert({ room, url: u, title: title.slice(0, 200), kind, added_by: me }).select().single();
    if (error) { msg("Не получилось добавить. Проверь подключение и таблицы Supabase."); return; }
    addLocal(data); $("url").value = ""; $("ttl").value = ""; msg("");
  };
  $("search").onclick = () => { open("https://www.youtube.com/results?search_query=" + encodeURIComponent($("ttl").value.trim()), "_blank", "noopener"); };
  async function del(it) {
    if (!confirm(`Удалить «${it.title}»?`)) return;
    const { error } = await sb.from("playlist").delete().eq("id", it.id);
    if (error) { msg("Не получилось удалить."); return; }
    items = items.filter((x) => x.id !== it.id); render();
  }

  /* ---- Загрузка и Realtime ---- */
  sb.from("playlist").select("*").eq("room", room).order("id", { ascending: false }).then(({ data, error }) => {
    if (error) { msg("Не получилось загрузить плейлист. Проверь, что выполнен setup.sql."); return; }
    items = data; render();
  });
  sb.channel("pl-" + room)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "playlist", filter: `room=eq.${room}` }, (p) => addLocal(p.new))
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "playlist" }, (p) => { items = items.filter((x) => x.id !== p.old.id); render(); })
    .subscribe();
});

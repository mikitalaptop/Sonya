"use strict";
/* Общие движки воспроизведения для «Нашей музыки» и для музыкальной викторины */
const kindOf = (u) => (/(?:youtube\.com|youtu\.be)\//i.test(u) ? "yt" : /soundcloud\.com\//i.test(u) ? "sc" : /\.(mp3|ogg|wav|m4a)(\?|#|$)/i.test(u) ? "audio" : null);
const ytId = (u) => (u.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/)([\w-]{11})/) || [])[1];

const makeEngines = (() => {
  const cache = {}, el = (t) => document.createElement(t);
  const load = (src) => (cache[src] ??= new Promise((ok, no) => { const s = el("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }));
  /* h: { onEnd(), onState(играет), onError(текст, пропустить) } */
  return (h) => ({
    async yt(box, it) {
      if (!(window.YT && YT.Player)) await new Promise((r) => { window.onYouTubeIframeAPIReady = r; load("https://www.youtube.com/iframe_api"); });
      const d = el("div"); box.append(d);
      return new Promise((res) => {
        const p = new YT.Player(d, { videoId: ytId(it.url), playerVars: { playsinline: 1, autoplay: 1 }, events: {
          onReady: (e) => { e.target.playVideo(); res({ play: () => p.playVideo(), pause: () => p.pauseVideo(), destroy: () => p.destroy() }); },
          onStateChange: (e) => { if (e.data === 0) h.onEnd(); else if (e.data === 1 || e.data === 2) h.onState(e.data === 1); },
          onError: () => h.onError("YouTube не даёт играть этот трек.", true)
        } });
      });
    },
    async sc(box, it) {
      box.classList.add("sc"); await load("https://w.soundcloud.com/player/api.js");
      const cleanUrl = it.url.split("?")[0];
      const f = el("iframe"); f.allow = "autoplay"; f.src = "https://w.soundcloud.com/player/?auto_play=true&visual=false&url=" + encodeURIComponent(cleanUrl); box.append(f);
      const w = SC.Widget(f);
      w.bind(SC.Widget.Events.READY, () => w.play());
      w.bind(SC.Widget.Events.FINISH, h.onEnd);
      w.bind(SC.Widget.Events.PLAY, () => h.onState(true));
      w.bind(SC.Widget.Events.PAUSE, () => h.onState(false));
      w.bind(SC.Widget.Events.ERROR, () => h.onError("SoundCloud не смог загрузить трек. Убедись, что ссылка полная (soundcloud.com/...)."));
      return { play: () => w.play(), pause: () => w.pause(), destroy() {} };
    },
    async audio(box, it) {
      const a = new Audio(it.url);
      a.onended = h.onEnd; a.onplay = () => h.onState(true); a.onpause = () => h.onState(false);
      a.play().catch(() => h.onError("Нажми play."));
      return { play: () => a.play(), pause: () => a.pause(), destroy() { a.pause(); a.src = ""; } };
    }
  });
})();

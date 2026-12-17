"use strict";
/* Общие движки воспроизведения: плеер на главной и музыкальная викторина */
const kindOf = (u) => (/(?:youtube\.com|youtu\.be)\//i.test(u) ? "yt" : /soundcloud\.com\//i.test(u) ? "sc" : /\.(mp3|ogg|wav|m4a)(\?|#|$)/i.test(u) ? "audio" : null);
const ytId = (u) => (u.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/)([\w-]{11})/) || [])[1];

const makeEngines = (() => {
  const cache = {}, el = (t) => document.createElement(t);
  const load = (src) => (cache[src] ??= new Promise((ok, no) => { const s = el("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }));
  /* h: { onEnd(), onState(играет), onError(текст, пропустить) }. Каждый движок: play, pause, seek(сек), time(), dur(), destroy() */
  return (h) => ({
    async yt(box, it) {
      if (!(window.YT && YT.Player)) await new Promise((r) => { window.onYouTubeIframeAPIReady = r; load("https://www.youtube.com/iframe_api"); });
      const d = el("div"); box.append(d);
      return new Promise((res) => {
        const p = new YT.Player(d, { videoId: ytId(it.url), playerVars: { playsinline: 1, autoplay: 1 }, events: {
          onReady: (e) => { e.target.playVideo(); res({ play: () => p.playVideo(), pause: () => p.pauseVideo(), seek: (t) => p.seekTo(t, true), time: () => p.getCurrentTime() || 0, dur: () => p.getDuration() || 0, destroy: () => p.destroy() }); },
          onStateChange: (e) => { if (e.data === 0) h.onEnd(); else if (e.data === 1 || e.data === 2) h.onState(e.data === 1); },
          onError: () => h.onError("YouTube не даёт играть этот трек.", true)
        } });
      });
    },
    async sc(box, it) {
      await load("https://w.soundcloud.com/player/api.js");
      const f = el("iframe"); f.allow = "autoplay"; f.src = "https://w.soundcloud.com/player/?auto_play=true&visual=false&url=" + encodeURIComponent(it.url.split("?")[0]); box.append(f);
      const w = SC.Widget(f); let pos = 0, dur = 0;
      const getDur = () => w.getDuration((d) => { dur = d / 1000; });
      w.bind(SC.Widget.Events.READY, () => { w.play(); getDur(); });
      w.bind(SC.Widget.Events.FINISH, h.onEnd);
      w.bind(SC.Widget.Events.PLAY, () => { h.onState(true); getDur(); });
      w.bind(SC.Widget.Events.PAUSE, () => h.onState(false));
      w.bind(SC.Widget.Events.PLAY_PROGRESS, (e) => { pos = e.currentPosition / 1000; });
      w.bind(SC.Widget.Events.ERROR, () => h.onError("SoundCloud не смог загрузить трек. Убедись, что ссылка полная (soundcloud.com/...)."));
      return { play: () => w.play(), pause: () => w.pause(), seek: (t) => { pos = t; w.seekTo(t * 1000); }, time: () => pos, dur: () => dur, destroy() {} };
    },
    async audio(box, it) {
      const a = new Audio(it.url);
      a.onended = h.onEnd; a.onplay = () => h.onState(true); a.onpause = () => h.onState(false);
      a.play().catch(() => h.onError("Нажми play."));
      return { play: () => a.play(), pause: () => a.pause(), seek: (t) => { a.currentTime = t; }, time: () => a.currentTime, dur: () => a.duration || 0, destroy() { a.pause(); a.src = ""; } };
    }
  });
})();

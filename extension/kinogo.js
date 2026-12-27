(() => {
  if (window.top !== window || window.__sonyaKinogoOverlay) return;
  window.__sonyaKinogoOverlay = true;
  let frame;
  let suppressUntil = 0;
  let lastSent = 0;
  let activeVideo = null;
  const SONYA = 'https://sonya-tau.vercel.app';

  function chooseVideo() {
    const videos = [...document.querySelectorAll('video')].filter(v => v.readyState >= 1 || v.currentSrc || v.src);
    videos.sort((a, b) => (b.videoWidth * b.videoHeight) - (a.videoWidth * a.videoHeight));
    return videos[0] || document.querySelector('video');
  }
  function post(type, extra = {}) {
    if (!frame?.contentWindow) return;
    frame.contentWindow.postMessage({ source: 'SONYA_KINOGO_HOST', type, ...extra }, SONYA);
  }
  function bindVideo() {
    const video = chooseVideo();
    if (!video || video === activeVideo) return;
    activeVideo = video;
    ['play', 'pause', 'seeked'].forEach(eventName => video.addEventListener(eventName, () => {
      if (Date.now() < suppressUntil) return;
      const now = Date.now();
      if (now - lastSent < 250) return;
      lastSent = now;
      post('PLAYER_STATE', { playing: !video.paused, time: video.currentTime || 0, duration: video.duration || 0, event: eventName });
    }));
    post('PLAYER_STATE', { playing: !video.paused, time: video.currentTime || 0, duration: video.duration || 0, event: 'attach' });
  }
  function command(data) {
    bindVideo();
    const video = activeVideo || chooseVideo();
    if (!video) { post('PLAYER_ERROR', { message: 'На странице не найден доступный HTML5-видеоплеер. Возможно, видео находится во внешнем iframe.' }); return; }
    suppressUntil = Date.now() + 1200;
    if (Number.isFinite(data.time) && Math.abs((video.currentTime || 0) - data.time) > 0.8) {
      try { video.currentTime = Math.max(0, data.time); } catch {}
    }
    if (data.action === 'play') video.play().catch(() => post('PLAYER_ERROR', { message: 'Браузер заблокировал автозапуск. Нажмите Play на странице фильма один раз.' }));
    if (data.action === 'pause') video.pause();
    if (data.action === 'seek' && Number.isFinite(data.time)) { try { video.currentTime = Math.max(0, data.time); } catch {} }
  }
  function mount(room) {
    if (!room?.code) return { ok: false, reason: 'Не найден код комнаты.' };
    if (frame && frame.isConnected) return { ok: true, alreadyMounted: true, videoFound: !!chooseVideo() };
    const url = new URL('/watch-overlay.html', SONYA);
    url.searchParams.set('room', room.code);
    url.searchParams.set('name', room.name || 'Гость');
    frame = document.createElement('iframe');
    frame.id = 'sonya-watch-party-frame';
    frame.title = 'Соня — совместный просмотр';
    frame.src = url.href;
    Object.assign(frame.style, {
      position: 'fixed', right: '16px', top: '16px', width: '360px', height: 'min(640px, calc(100vh - 32px))',
      border: '1px solid rgba(241,217,160,.45)', borderRadius: '16px', zIndex: '2147483647',
      boxShadow: '0 12px 48px rgba(0,0,0,.55)', background: '#121b19'
    });
    document.documentElement.appendChild(frame);
    frame.addEventListener('load', () => { bindVideo(); post('PLAYER_INFO', { title: document.title, url: location.href }); });
    window.addEventListener('message', event => {
      if (event.source !== frame.contentWindow || event.origin !== SONYA) return;
      const data = event.data;
      if (data?.source !== 'SONYA_WATCH_OVERLAY') return;
      if (data.type === 'PLAYER_COMMAND') command(data);
      if (data.type === 'CLOSE') { frame.remove(); frame = null; }
      if (data.type === 'REQUEST_STATE') { bindVideo(); const v = activeVideo || chooseVideo(); if (v) post('PLAYER_STATE', { playing: !v.paused, time: v.currentTime || 0, duration: v.duration || 0 }); }
    });
    new MutationObserver(bindVideo).observe(document.documentElement, { childList: true, subtree: true });
    setInterval(bindVideo, 1800);
    return { ok: !!frame.isConnected, alreadyMounted: false, videoFound: !!chooseVideo(), frameUrl: frame.src };
  }
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === 'SONYA_ACTIVATE') {
      chrome.runtime.sendMessage({ type: 'GET_SONYA_ROOM' }, room => {
        if (chrome.runtime.lastError) { sendResponse({ ok: false, reason: chrome.runtime.lastError.message }); return; }
        if (room) sendResponse(mount(room));
        else sendResponse({ ok: false, reason: 'Расширение не сохранило комнату. Сначала войдите в комнату на сайте Сони.' });
      });
      return true;
    }
  });
  chrome.runtime.sendMessage({ type: 'GET_SONYA_ROOM' }, room => { if (chrome.runtime.lastError) return; if (room) mount(room); });
  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin) return;
    if (event.data?.type === 'SONYA_OPEN_KINOGO_OVERLAY') mount(event.data.room);
  });
})();

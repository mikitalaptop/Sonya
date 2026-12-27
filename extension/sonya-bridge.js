(() => {
  if (window.__sonyaExtensionBridge) return;
  window.__sonyaExtensionBridge = true;
  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin) return;
    const data = event.data;
    if (data?.type === 'SONYA_WATCH_ROOM' && typeof data.code === 'string' && typeof data.name === 'string') {
      chrome.runtime.sendMessage({ type: 'SONYA_ROOM', code: data.code, name: data.name });
    }
  });
})();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'SONYA_ROOM') {
    chrome.storage.local.set({ sonyaRoom: { code: message.code, name: message.name, updatedAt: Date.now() } });
    sendResponse({ ok: true });
    return true;
  }
  if (message?.type === 'GET_SONYA_ROOM') {
    chrome.storage.local.get('sonyaRoom', data => sendResponse(data.sonyaRoom || null));
    return true;
  }
  if (message?.type === 'CLEAR_SONYA_ROOM') {
    chrome.storage.local.remove('sonyaRoom', () => sendResponse({ ok: true }));
    return true;
  }
});

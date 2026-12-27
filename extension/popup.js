const status = document.getElementById('status');
chrome.storage.local.get('sonyaRoom', ({ sonyaRoom }) => {
  status.textContent = sonyaRoom ? `Комната сохранена: ${sonyaRoom.code} · ${sonyaRoom.name}` : 'Сначала войдите в комнату на сайте «Соня». Расширение запомнит её автоматически.';
});
document.getElementById('connect').onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !/kinogo\.(online|no|ec|cc)|kinogohd\.online|ikinogo\.io/i.test(tab.url)) { status.textContent = 'Откройте страницу фильма на Kinogo.'; return; }
  chrome.tabs.sendMessage(tab.id, { type: 'SONYA_ACTIVATE' }, () => {
    status.textContent = chrome.runtime.lastError ? 'Обновите страницу Kinogo и попробуйте снова.' : 'Комната подключена.';
  });
};
document.getElementById('clear').onclick = () => chrome.runtime.sendMessage({ type: 'CLEAR_SONYA_ROOM' }, () => { status.textContent = 'Комната отключена.'; });

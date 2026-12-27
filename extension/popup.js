const status = document.getElementById('status');
chrome.storage.local.get('sonyaRoom', ({ sonyaRoom }) => {
  status.textContent = sonyaRoom ? `Комната сохранена: ${sonyaRoom.code} · ${sonyaRoom.name}` : 'Сначала войдите в комнату на сайте «Соня». Расширение запомнит её автоматически.';
});
document.getElementById('connect').onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !/kinogo\.(online|no|ec|cc)|kinogohd\.online|ikinogo\.io/i.test(tab.url)) { status.textContent = 'Откройте страницу фильма на Kinogo.'; return; }
  chrome.tabs.sendMessage(tab.id, { type: 'SONYA_ACTIVATE' }, response => {
    if (chrome.runtime.lastError) {
      status.textContent = 'Скрипт Сони не найден на этой вкладке. Обновите страницу Kinogo (Ctrl+Shift+R) и нажмите подключение снова.';
      return;
    }
    if (!response?.ok) {
      status.textContent = response?.reason || 'Не удалось добавить панель Сони.';
      return;
    }
    status.textContent = response.videoFound
      ? 'Панель Сони добавлена. HTML5-видеоплеер найден.'
      : 'Панель Сони добавлена, но видео не найдено. Возможно, плеер находится во внешнем iframe.';
  });
};
document.getElementById('clear').onclick = () => chrome.runtime.sendMessage({ type: 'CLEAR_SONYA_ROOM' }, () => { status.textContent = 'Комната отключена.'; });

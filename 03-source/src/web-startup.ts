import './web-startup.css';

function showStartupError(title: string, message: string) {
  const heading = document.createElement('h1');
  heading.textContent = title;
  const details = document.createElement('p');
  details.textContent = message;
  const notice = document.createElement('main');
  notice.className = 'web-startup-notice';
  notice.setAttribute('role', 'alert');
  notice.append(heading, details);
  document.getElementById('root')?.replaceChildren(notice);
}

if (!Array.prototype.at || !Object.hasOwn || typeof structuredClone !== 'function' ||
    !CSS.supports('color', 'color-mix(in srgb, black, white)')) {
  showStartupError('Эта версия браузера устарела',
    'Откройте Service Atlas в актуальной версии Edge, Chrome или Firefox. На тестовой ВМ воспользуйтесь ярлыком «Service Atlas Web» на рабочем столе.');
} else if (!window.isSecureContext || !crypto.randomUUID) {
  showStartupError('Требуется защищённое подключение',
    'Откройте Service Atlas по HTTPS. Внутри тестовой ВМ используйте адрес http://127.0.0.1:18080/.');
} else {
  void import('./main').catch(error => {
    console.error(error);
    showStartupError('Service Atlas не загрузился', 'Обновите страницу. Если ошибка повторится, сообщите администратору стенда.');
  });
}

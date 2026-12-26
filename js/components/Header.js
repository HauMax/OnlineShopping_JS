// ===== Header — бренд, навигация, админ-кнопка, эффекты, пользователь. =====
import { el } from './dom.js';
import { icon } from './icons.js';
import { createNavigation } from './Navigation.js';
// createHeader() — собирает шапку: бренд, навигация, ADMIN-кнопка, эффекты, пользователь.
export function createHeader({ version, onNavigate, onBrand, onFxToggle, onAdminToggle, onUserChip }) {
  const header = el('header', 'topbar');
  const inner = el('div', 'topbar__inner');
  const brand = el('button', 'brand'); brand.type = 'button'; brand.setAttribute('aria-label', 'На главную — каталог');
  brand.append(icon('brand'), el('span', 'brand__text', 'ONLINESHOPPING'), el('span', 'brand__ver', version));
  brand.addEventListener('click', onBrand);
  const nav = createNavigation({ onNavigate });
  const adminBtn = el('button', 'shieldbtn'); adminBtn.type = 'button'; adminBtn.hidden = true; adminBtn.setAttribute('aria-pressed', 'false');
  adminBtn.append(icon('shield'), el('span', 'shieldbtn__label', 'ADMIN'));
  adminBtn.addEventListener('click', onAdminToggle);
  const fxBtn = el('button', 'fxchip'); fxBtn.type = 'button'; fxBtn.setAttribute('aria-pressed', 'true');
  const fxLabel = el('span', 'fxchip__label', 'Эффекты: вкл');
  fxBtn.append(icon('fx'), fxLabel);
  fxBtn.addEventListener('click', onFxToggle);
  const userBtn = el('button', 'userchip'); userBtn.type = 'button';
  const dot = el('span', 'userchip__dot'); const userLabel = el('span', '', 'Гость');
  userBtn.append(dot, userLabel);
  userBtn.addEventListener('click', onUserChip);
  inner.append(brand, nav.el, adminBtn, fxBtn, userBtn);
  header.append(inner);
  // update() — частичное обновление шапки: имя/вход, админ, счётчик, активный раздел.
  function update(vm) {
    if (vm.userName !== undefined) userLabel.textContent = vm.loggedIn ? vm.userName : 'Гость';
    if (vm.loggedIn !== undefined) { dot.classList.toggle('is-on', !!vm.loggedIn); adminBtn.hidden = !vm.loggedIn; }
    if (vm.isAdmin !== undefined) {
      adminBtn.classList.toggle('is-on', vm.isAdmin);
      adminBtn.setAttribute('aria-pressed', String(vm.isAdmin));
      adminBtn.title = vm.isAdmin ? 'Выключить режим администратора' : 'Включить режим администратора';
    }
    nav.update(vm);
  }
  // setFx() — вид и подписи кнопки эффектов (вкл/выкл).
  function setFx(on) {
    fxBtn.classList.toggle('is-off', !on);
    fxBtn.setAttribute('aria-pressed', String(on));
    fxBtn.title = on ? 'Отключить анимации (для слабых ПК)' : 'Включить анимации';
    fxLabel.textContent = on ? 'Эффекты: вкл' : 'Эффекты: выкл';
  }
  return { el: header, update, setFx, bumpCartBadge: nav.bumpBadge };
}
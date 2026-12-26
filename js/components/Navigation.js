// ===== Navigation — разделы, активный пункт, доступность по входу/админ-режиму. =====
import { el } from './dom.js';
import { icon } from './icons.js';
const ITEMS = [
  { key: 'catalog', label: 'Каталог', icon: 'navCatalog' },
  { key: 'cart', label: 'Корзина', icon: 'navCart', badge: true },
  { key: 'account', label: 'Кабинет', icon: 'navAccount' },
  { key: 'bank', label: 'Банк', icon: 'navBank' },
  { key: 'history', label: 'История', icon: 'navHistory' },
  { key: 'admin', label: 'Админ', icon: 'shield', admin: true }
];
// createNavigation() — создаёт меню разделов; слушатели кликов подключаются один раз.
export function createNavigation({ onNavigate }) {
  const nav = el('nav', 'nav'); nav.setAttribute('aria-label', 'Разделы магазина');
  const buttons = new Map(); let badge = null;
  for (const it of ITEMS) {
    const b = el('button', 'nav__btn' + (it.admin ? ' nav__btn--admin' : ''));
    b.type = 'button'; b.dataset.nav = it.key;
    b.append(icon(it.icon), document.createTextNode(' ' + it.label + ' '));
    if (it.badge) { badge = el('span', 'nav__badge is-zero', '0'); b.append(badge); }
    if (it.admin) b.hidden = true;
    b.addEventListener('click', () => onNavigate(it.key)); // слушатель один раз
    buttons.set(it.key, b); nav.append(b);
  }
  // update() — активный пункт, видимость «Админ», счётчик корзины.
  function update({ active, isAdmin, cartUnits }) {
    if (active !== undefined) {
      const cur = active === 'checkout' ? 'cart' : active;
      buttons.forEach((b, k) => b.classList.toggle('is-active', k === cur));
    }
    if (isAdmin !== undefined) buttons.get('admin').hidden = !isAdmin;
    if (cartUnits !== undefined) { badge.textContent = String(cartUnits); badge.classList.toggle('is-zero', cartUnits === 0); }
  }
  // bumpBadge() — анимация «pop» счётчика корзины.
  function bumpBadge() { badge.classList.remove('pop'); void badge.offsetWidth; badge.classList.add('pop'); }
  return { el: nav, update, bumpBadge };
}
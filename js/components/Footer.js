// ===== Footer — один экземпляр на весь интерфейс. =====
import { el } from './dom.js';
// createFooter() — создаёт единственный подвал: версия и ключи хранения.
export function createFooter({ version }) {
  const f = el('footer', 'footer');
  f.append(el('div', 'footer__line'));
  const p1 = el('p');
  p1.append(el('strong', '', 'ONLINE SHOPPING ' + version), document.createTextNode(' · учебный проект (ТЗ №9) · HTML / CSS / JS / ES Modules / компоненты'));
  const p2 = el('p', '', 'Данные: ');
  ['os_profile', 'os_catalog', 'os_cart', 'os_orders', 'os_bank', 'os_order_admin'].forEach((k, i) => {
    if (i) p2.append(document.createTextNode(' '));
    p2.append(el('code', '', k));
  });
  p2.append(document.createTextNode(' · оплата и админ-режим — учебная имитация.'));
  f.append(p1, p2);
  return f;
}
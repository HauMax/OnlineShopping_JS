// ===== CartItem — актуальная цена каталога, количество, архив, готовая сумма. =====
import { el } from './dom.js';
import { icon } from './icons.js';
import { formatPrice } from '../format.js';
// createCartItem() — строка корзины: цена каталога, степпер, готовая сумма; вариант missing.
export function createCartItem(r, { onInc, onDec, onRemove }) {
  // removeBtn() — кнопка удаления строки, передаёт id товара.
  const removeBtn = () => {
    const b = el('button', 'iconbtn iconbtn--danger'); b.type = 'button'; b.setAttribute('aria-label', 'Удалить');
    b.append(icon('trash'));
    b.addEventListener('click', () => onRemove(r.id));
    return b;
  };
  if (r.missing) {
    const row = el('div', 'cart-item cart-item--blocked');
    const info = el('div', 'cart-item__info');
    const nm = el('div', 'cart-item__name', 'ID ' + r.id + ' ');
    nm.append(el('span', 'blocked-badge', 'недоступен'));
    info.append(nm, el('div', 'cart-item__unit', 'товар отсутствует в каталоге'));
    row.append(el('div', 'thumb hue-amber', '📦'), info, removeBtn());
    return row;
  }
  const row = el('div', 'cart-item' + (r.archived ? ' cart-item--blocked' : ''));
  const info = el('div', 'cart-item__info');
  const nm = el('div', 'cart-item__name', 'ID ' + r.id + ' · ' + r.name);
  if (r.archived) nm.append(document.createTextNode(' '), el('span', 'blocked-badge', '🗃️ АРХИВ · недоступен'));
  info.append(nm, el('div', 'cart-item__unit', formatPrice(r.price) + ' / шт'));
  const stepper = el('div', 'stepper');
  const dec = el('button', 'stepper__btn', '−'); dec.type = 'button'; dec.setAttribute('aria-label', 'Уменьшить количество');
  dec.addEventListener('click', () => onDec(r.id));
  const inc = el('button', 'stepper__btn', '+'); inc.type = 'button'; inc.disabled = !!r.archived; inc.setAttribute('aria-label', 'Увеличить количество');
  inc.addEventListener('click', () => onInc(r.id));
  stepper.append(dec, el('span', 'stepper__qty', String(r.quantity)), inc);
  row.append(el('div', 'thumb hue-' + (r.hue || 'amber'), r.emoji), info, stepper, el('div', 'cart-item__total', formatPrice(r.total)), removeBtn());
  return row;
}
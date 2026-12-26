// ===== CartSummary — готовые итоги и запрос Checkout; итог не считается из DOM. =====
import { el } from './dom.js';
import { createButton } from './Button.js';
// createCartSummary() — итоги корзины (готовые числа) + кнопки «Очистить» и Checkout.
export function createCartSummary({ positions, units, totalText, canClear, onClear, onCheckout }) {
  const box = el('div', 'card cart-summary');
  const stats = el('div', 'cart-stats');
  // stat() — одна плитка статистики (позиции/единицы/итого).
  const stat = (label, value, mod = '') => {
    const s = el('div', 'stat');
    s.append(el('span', 'stat__label', label), el('span', 'stat__value' + (mod ? ' ' + mod : ''), value));
    return s;
  };
  stats.append(stat('Позиций', String(positions)), stat('Единиц', String(units)), stat('Итого', totalText, 'stat__value--total'));
  const actions = el('div', 'cart-summary__actions');
  actions.append(
    createButton({ text: 'Очистить корзину', variant: 'danger', disabled: !canClear, onClick: onClear }),
    createButton({ text: 'Оформить заказ →', variant: 'primary', onClick: onCheckout })
  );
  box.append(stats, actions);
  return box;
}
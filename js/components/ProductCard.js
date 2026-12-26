// ===== ProductCard — ID, название, категория, цена, доступность; действия по ID. =====
import { el } from './dom.js';
import { createButton } from './Button.js';
import { formatPrice } from '../format.js';
// createProductCard() — карточка товара; клики передают стабильный productId (не индекс).
export function createProductCard(p, { onAdd, onDetails, index = 0 }) {
  const hue = p.hue || 'amber';
  const card = el('article', 'card product'); card.style.setProperty('--i', String(index % 12));
  const art = el('button', 'product__art hue-' + hue); art.type = 'button';
  art.setAttribute('aria-label', 'Подробнее: ' + p.name);
  art.append(el('span', 'product__emoji', p.emoji), el('span', 'tag hue-' + hue, p.category), el('span', 'product__id', '#' + p.id));
  art.addEventListener('click', () => onDetails(p.id));
  const body = el('div', 'product__body');
  const name = el('h3', 'product__name');
  const nameBtn = el('button', 'linklike', p.name); nameBtn.type = 'button';
  nameBtn.addEventListener('click', () => onDetails(p.id));
  name.append(nameBtn);
  const actions = el('div', 'product__actions');
  const addBtn = createButton({ text: 'В корзину', variant: 'primary', size: 'sm', onClick: () => onAdd(p.id, addBtn) });
  actions.append(createButton({ text: 'Подробнее', variant: 'ghost', size: 'sm', onClick: () => onDetails(p.id) }), addBtn);
  body.append(name, el('span', 'product__price', formatPrice(p.price)), actions);
  card.append(art, body);
  return card; // каждый вызов — новый независимый узел
}
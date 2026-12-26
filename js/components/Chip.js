// ===== Chip — пилюля категории/фильтра (каталог, банк, админка). =====
import { el } from './dom.js';
// createChip() — кнопка-фильтр: категория с точкой ('cat') или компактная ('sm'); клик передаёт ключ/название.
export function createChip({ text, count = null, active = false, hue = '', variant = 'sm', disabled = false, onClick = null, dataKey = '' } = {}) {
  const b = el('button', variant === 'cat' ? 'chip-cat' : 'chip-sm');
  b.type = 'button'; b.disabled = !!disabled;
  if (active) b.classList.add('is-active');
  if (dataKey) b.dataset.key = dataKey;
  if (variant === 'cat') { b.dataset.cat = text; b.append(el('span', 'dot dot--' + hue)); }
  b.append(document.createTextNode(text + (variant === 'cat' ? ' ' : '')));
  if (count !== null) b.append(el('b', '', String(count)));
  if (onClick) b.addEventListener('click', () => onClick(dataKey || text));
  return b;
}
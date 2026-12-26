// ===== AdminProductRow — строка таблицы; действия передают стабильный ID. =====
import { el } from './dom.js';
import { icon } from './icons.js';
import { createStatusBadge } from './StatusBadge.js';
import { formatPrice } from '../format.js';
// createAdminProductRow() — строка таблицы товаров; edit/archive/delete передают ID.
export function createAdminProductRow(p, { onEdit, onToggle, onDelete }) {
  const tr = el('tr', p.isArchived ? 'is-archived' : ''); tr.id = 'ap-row-' + p.id; tr.dataset.id = String(p.id);
  const tdId = el('td'); tdId.append(el('span', 'mono', '#' + p.id));
  const tdName = el('td'); const nm = el('div', 'atable__name');
  nm.append(el('span', 'atable__emoji', p.emoji), el('span', '', p.name)); tdName.append(nm);
  const tdCat = el('td'); tdCat.append(el('span', 'tag hue-' + (p.hue || 'amber'), p.category));
  const tdState = el('td');
  tdState.append(createStatusBadge(p.isArchived ? { text: 'Архив', kind: 'arch' } : { text: 'Активен', kind: 'active' }));
  const tdActs = el('td'); const acts = el('div', 'rowacts');
  // iconBtn() — иконка-кнопка действия с title и aria-label.
  const iconBtn = (cls, iconName, title, fn) => {
    const b = el('button', 'iconbtn' + (cls ? ' ' + cls : '')); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title);
    b.append(icon(iconName));
    b.addEventListener('click', () => fn(p.id));
    return b;
  };
  acts.append(
    iconBtn('iconbtn--violet', 'edit', 'Редактировать', onEdit),
    iconBtn('', p.isArchived ? 'rest' : 'arch', p.isArchived ? 'Восстановить' : 'Архивировать', onToggle),
    iconBtn('iconbtn--danger', 'trash', 'Удалить окончательно', onDelete)
  );
  tdActs.append(acts);
  tr.append(tdId, tdName, tdCat, el('td', 'mono', formatPrice(p.price)), tdState, tdActs);
  // клик по строке = правка; клики по кнопкам игнорируются (без дублей)
  tr.addEventListener('click', (e) => { if (e.target.closest('button')) return; onEdit(p.id); });
  return tr;
}
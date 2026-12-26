// ===== EmptyState — отсутствие данных; фиктивные данные не создаёт. =====
import { el } from './dom.js';
import { createButton } from './Button.js';
// createEmptyState() — блок «нет данных»: иконка, заголовок, текст, кнопка действия.
export function createEmptyState({ icon = '📦', title, text = '', action = null, card = false, variant = '', textClass = '' } = {}) {
  const box = el('div', ['empty', card && 'card', variant].filter(Boolean).join(' '));
  box.append(el('div', 'empty__icon', icon), el('h2', 'empty__title', title));
  if (text) box.append(el('p', 'empty__text' + (textClass ? ' ' + textClass : ''), text));
  if (action) box.append(createButton(action));
  return box;
}
// ===== Button — общая кнопка: текст, вариант, доступность, действие. =====
import { el } from './dom.js';
import { icon } from './icons.js';
// createButton() — создаёт кнопку: вариант, размер, type, disabled, aria; клик вызывает onClick-callback.
export function createButton({ text = '', variant = '', size = '', block = false, type = 'button', disabled = false, onClick = null, ariaLabel = '', title = '', iconName = '', className = '' } = {}) {
  const b = el('button', ['btn', variant && 'btn--' + variant, size && 'btn--' + size, block && 'btn--block', className].filter(Boolean).join(' '));
  b.type = type; // не-submit кнопки внутри форм — type="button"
  if (iconName) b.append(icon(iconName));
  if (text) b.append(document.createTextNode(text));
  b.disabled = !!disabled;
  if (ariaLabel) b.setAttribute('aria-label', ariaLabel);
  if (title) b.title = title;
  if (onClick) b.addEventListener('click', (e) => onClick(e));
  return b;
}
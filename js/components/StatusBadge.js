// ===== StatusBadge — готовый текст и вид статуса; вычисление статуса — вне компонента. =====
import { el } from './dom.js';
// createStatusBadge() — рисует метку готового статуса; сам статус не вычисляет.
export function createStatusBadge({ text, kind, dot = true, className = '' }) {
  const s = el('span', ['badge', 'badge--' + kind, className].filter(Boolean).join(' '));
  if (dot) s.append(el('i'));
  s.append(document.createTextNode(text));
  return s;
}
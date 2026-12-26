// ===== dom.js — мини-хелпер DOM. Пользовательские строки — только как текст. =====
// el() — создаёт DOM-узел с классом; текст вставляет через textContent (не HTML).
export function el(tag, className = '', text = '') {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== '') n.textContent = text;
  return n;
}
// ===== Notification — единый вывод сообщений: тост и inline-ошибка формы. =====
import { el } from './dom.js';
import { icon } from './icons.js';
const TOAST_ICON = { success: 'toastSuccess', error: 'toastError', warn: 'toastWarn', info: 'toastInfo' };
// createToast() — создаёт тост: иконка типа, текст, кнопка действия, автозакрытие.
export function createToast({ text, type = 'info', action = null }) {
  const duration = action ? 6000 : 4200;
  const t = el('div', 'toast toast--' + type);
  const ic = el('span', 'toast__icon'); ic.append(icon(TOAST_ICON[type] || 'toastInfo'));
  t.append(ic, el('div', 'toast__text', text));
  let timer = null;
  // dismiss() — закрывает тост: сбрасывает таймер, анимация «out», удаление узла.
  function dismiss() { clearTimeout(timer); if (!t.isConnected) return; t.classList.add('out'); setTimeout(() => t.remove(), 240); }
  if (action) {
    const a = el('button', 'toast__action', action.label); a.type = 'button';
    a.addEventListener('click', () => { action.fn(); dismiss(); });
    t.append(a);
  }
  const close = el('button', 'toast__close', '✕'); close.type = 'button';
  close.setAttribute('aria-label', 'Закрыть сообщение');
  close.addEventListener('click', dismiss);
  const bar = el('i', 'toast__bar'); bar.style.animationDuration = duration + 'ms';
  t.append(close, bar);
  timer = setTimeout(dismiss, duration);
  return t;
}
// createFormError() — создаёт скрытый inline-блок ошибки формы.
export function createFormError({ className = '' } = {}) {
  const box = el('div', ['form-error', className].filter(Boolean).join(' '));
  box.hidden = true;
  const textEl = el('span', 'form-error__text');
  box.append(el('span', 'form-error__icon', '!'), textEl);
  return {
    el: box,
    show(msg) { textEl.textContent = msg; box.hidden = false; }, // show() — показывает ошибку как текст
    hide() { box.hidden = true; }                                // hide() — скрывает блок ошибки
  };
}
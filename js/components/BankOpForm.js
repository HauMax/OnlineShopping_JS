// ===== BankOpForm — сумма, submit (один обработчик), ошибка, предпросмотр. =====
import { el } from './dom.js';
import { createButton } from './Button.js';
import { createFormError } from './Notification.js';
// createBankOpForm() — форма операции: один submit, быстрые суммы, ошибка, предпросмотр.
export function createBankOpForm({ code, label, placeholder, submitText, quick = null, onSubmit, onInput }) {
  const form = el('form', 'opform'); form.noValidate = true;
  const lab = el('div', 'opform__label', label + ' '); lab.append(el('code', '', code));
  const row = el('div', 'opform__row');
  const input = el('input', 'input'); input.type = 'text'; input.setAttribute('inputmode', 'numeric');
  input.placeholder = placeholder; input.autocomplete = 'off'; input.setAttribute('aria-label', label + ', сумма в рублях');
  row.append(input, createButton({ text: submitText, variant: 'primary', type: 'submit' }));
  form.append(lab, row);
  const err = createFormError();
  if (quick) {
    const q = el('div', 'quick');
    for (const amount of quick) {
      const b = el('button', 'quick__btn', '+' + amount.toLocaleString('ru-RU')); b.type = 'button'; b.dataset.amount = String(amount);
      b.addEventListener('click', () => { input.value = String(amount); err.hide(); onInput(); input.focus(); });
      q.append(b);
    }
    form.append(q);
  }
  form.append(err.el);
  const preview = el('div', 'op-preview'); form.append(preview);
  form.addEventListener('submit', (e) => { e.preventDefault(); onSubmit(input.value); }); // submit один раз
  input.addEventListener('input', () => onInput());
  return {
    el: form, input, error: err,
    reset() { form.reset(); err.hide(); }, // reset() — очищает форму и ошибку после успеха
    setPreview(v) { preview.textContent = v.text; preview.className = 'op-preview' + (v.cls ? ' ' + v.cls : ''); } // setPreview() — готовый текст предпросмотра
  };
}
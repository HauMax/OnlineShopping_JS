// ===== FormField — подпись, тип, уникальный ID, значение, сообщение ошибки. =====
import { el } from './dom.js';
import { createFormError } from './Notification.js';
// createFormField() — поле с подписью label[for=id], уникальным ID, подсказкой и блоком ошибки.
export function createFormField({ id, label, type = 'text', value = '', hint = '', required = false, placeholder = '', minlength = null, maxlength = null, autocomplete = '', inputmode = '', options = null } = {}) {
  const field = el('div', 'field');
  const lab = el('label', 'field__label'); lab.htmlFor = id;
  lab.append(document.createTextNode(label + ' '));
  if (required) lab.append(el('b', '', '*'));
  let input;
  if (type === 'select') {
    input = el('select', 'input input--select');
  } else {
    input = el('input', 'input'); input.type = type;
    if (placeholder) input.placeholder = placeholder;
    if (inputmode) input.setAttribute('inputmode', inputmode);
    if (minlength !== null) input.minLength = minlength;
    if (value) input.value = value;
  }
  input.id = id; input.required = !!required;
  if (maxlength !== null) input.maxLength = maxlength;
  if (autocomplete) input.autocomplete = autocomplete;
  field.append(lab, input);
  if (hint) field.append(el('span', 'field__hint', hint));
  const err = createFormError(); field.append(err.el);
  // setOptions() — заполняет select опциями, сохраняя текущий выбор.
  function setOptions(list, preferred) {
    const cur = preferred !== undefined ? preferred : input.value;
    input.replaceChildren(...list.map((c) => { const o = el('option', '', c); o.value = c; return o; }));
    if (list.includes(cur)) input.value = cur;
  }
  if (options) setOptions(options);
  // value — чтение/запись значения; setError/clearError — показать/скрыть ошибку поля.
  return { el: field, input, setOptions, setError: err.show, clearError: err.hide, get value() { return input.value; }, set value(v) { input.value = v; } };
}
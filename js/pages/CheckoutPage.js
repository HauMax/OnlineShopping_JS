// ===== CheckoutPage — FormField, сводка, экран успеха; submit один раз. =====
import { el } from '../components/dom.js';
import { icon } from '../components/icons.js';
import { createButton } from '../components/Button.js';
import { createFormField } from '../components/FormField.js';
import { createFormError } from '../components/Notification.js';
import { createStatusBadge } from '../components/StatusBadge.js';
import { formatPrice } from '../format.js';
// payOption() — radio-карточка способа оплаты (Debit/Credit).
function payOption(kind, name, sub) {
  const label = el('label', 'pay pay--' + kind);
  const radio = el('input'); radio.type = 'radio'; radio.name = 'payment'; radio.value = name;
  const cardEl = el('span', 'pay__card');
  const ic = el('span', 'pay__icon'); ic.append(icon(kind === 'debit' ? 'payDebit' : 'payCredit'));
  cardEl.append(ic, el('span', 'pay__name', name), el('span', 'pay__sub', sub), el('span', 'pay__check', '✓'));
  label.append(radio, cardEl);
  return label;
}
// mount() — форма получателя + сводка + экран успеха; submit подключён один раз.
export function mount(container, actions) {
  const head = el('div', 'view-head');
  const left = el('div');
  const h1 = el('h1', 'view-head__title', 'Оформление заказа'); h1.append(el('span', 'view-head__bar'));
  const sub = el('p', 'view-head__sub');
  sub.append(el('span', 'demo-chip', 'DEMO'), document.createTextNode(' Заказ создаётся со статусом '), el('code', '', 'DEMO_CREATED'), document.createTextNode('; оплата — отдельным действием в истории заказов.'));
  left.append(h1, sub); head.append(left);
  const body = el('div', 'checkout'); body.id = 'checkout-body';
  const form = el('form', 'card checkout__form'); form.id = 'checkout-form'; form.noValidate = true;
  form.append(el('h2', 'card__title', 'Данные получателя'));
  const nameF = createFormField({ id: 'recipient-name', label: 'Имя получателя', required: true, minlength: 2, maxlength: 60, autocomplete: 'name', hint: 'Минимум 2 символа после trim().' });
  const addrF = createFormField({ id: 'delivery-address', label: 'Адрес доставки', required: true, minlength: 5, maxlength: 120, autocomplete: 'street-address', placeholder: 'Город, улица, дом, квартира', hint: 'Вымышленный адрес, минимум 5 символов.' });
  const payField = el('div', 'field');
  const payLabel = el('span', 'field__label'); payLabel.append(document.createTextNode('Способ оплаты '), el('b', '', '*'));
  const payGrid = el('div', 'pay-grid');
  payGrid.append(payOption('debit', 'Debit', 'Собственные средства'), payOption('credit', 'Credit', 'Кредитные средства · +10%'));
  payField.append(payLabel, payGrid, el('span', 'field__hint', 'По умолчанию ничего не выбрано. Списание произойдёт при нажатии «Оплатить» в истории заказов.'));
  const err = createFormError();
  const acts = el('div', 'checkout__actions');
  const confirmBtn = createButton({ text: 'Подтвердить заказ', variant: 'primary', type: 'submit' });
  acts.append(createButton({ text: '← Назад в корзину', variant: 'ghost', onClick: () => actions.navigate('cart') }), confirmBtn);
  form.append(nameF.el, addrF.el, payField, err.el, acts);
  form.addEventListener('submit', (e) => { // один обработчик submit; значения уходят в main
    e.preventDefault();
    const checked = form.querySelector('input[name="payment"]:checked');
    actions.confirmOrder({ recipient: nameF.value, address: addrF.value, payment: checked ? checked.value : '' });
  });
  const aside = el('aside', 'card checkout__summary');
  const asideTitle = el('h2', 'card__title', 'Ваш заказ ');
  const countEl = el('span', 'muted'); asideTitle.append(countEl);
  const items = el('div', 'co-items');
  const totalRow = el('div', 'co-total'); const totalEl = el('strong', '', '0 ₽');
  totalRow.append(el('span', '', 'Предварительный итог'), totalEl);
  aside.append(asideTitle, items, totalRow, el('p', 'checkout__note', 'При подтверждении сумма заново считается по ценам каталога и сохраняется снимком. Заказ создаётся без списания; оплата выполняется в истории заказов через учебный Банк.'));
  body.append(form, aside);
  const success = el('div', 'card success'); success.hidden = true;
  const sTitle = el('h2', 'success__title', 'Заказ '); const sNum = el('span', '', '№1');
  sTitle.append(sNum, document.createTextNode(' оформлен'));
  const sMeta = el('div', 'success__meta');
  const sTotal = el('strong', '', '0 ₽'); const sPay = el('span', 'badge badge--debit', 'Debit');
  sMeta.append(sTotal, sPay, createStatusBadge({ text: 'DEMO_CREATED', kind: 'status' }));
  const sActs = el('div', 'success__actions');
  sActs.append(
    createButton({ text: 'Оплатить сейчас →', variant: 'primary', onClick: () => actions.successPay() }),
    createButton({ text: 'К истории заказов', onClick: () => actions.navigate('history') }),
    createButton({ text: 'Продолжить покупки', variant: 'ghost', onClick: () => actions.navigate('catalog') })
  );
  success.append(icon('successCheck'), sTitle, sMeta, el('p', 'success__note', 'Учебный заказ создан, корзина очищена. Оплата не выполнялась: откройте заказ и нажмите «Оплатить» — сумма спишется с выбранного счёта.'), sActs);
  container.append(head, body, success);
  return {
    error: err,
    // isFormVisible() — видима ли форма (а не экран успеха).
    isFormVisible() { return !body.hidden; },
    // showForm() — показывает форму; подставляет имя профиля, если поле пустое.
    showForm(prefillName) { success.hidden = true; body.hidden = false; err.hide(); if (nameF.value.trim() === '') nameF.value = prefillName; },
    // showSuccess() — экран успеха: номер, сумма, метод; форма сброшена.
    showSuccess(order) {
      form.reset(); body.hidden = true; success.hidden = false;
      sNum.textContent = '№' + order.id; sTotal.textContent = formatPrice(order.total);
      sPay.textContent = order.paymentMethod; sPay.className = 'badge badge--' + (order.paymentMethod === 'Debit' ? 'debit' : 'credit');
    },
    // setBusy() — блокирует кнопку подтверждения (защита от двойного submit).
    setBusy(b) { confirmBtn.disabled = b; },
    // updateSummary() — сводка позиций и готовый итог из корзины.
    updateSummary(vm) {
      const rows = vm.rows.map((r) => {
        const row = el('div', 'co-item' + (r.archived ? ' co-item--blocked' : ''));
        row.append(el('span', 'co-item__emoji', r.emoji), el('span', 'co-item__name', r.name + (r.archived ? ' · архив' : '')), el('span', 'co-item__qty', '× ' + r.quantity), el('span', 'co-item__sum', formatPrice(r.sum)));
        return row;
      });
      items.replaceChildren(...(rows.length ? rows : [el('p', 'muted', 'Корзина пуста')]));
      totalEl.textContent = vm.catalogDown ? '— ₽' : formatPrice(vm.total);
      countEl.textContent = '· ' + vm.positions + ' поз. / ' + vm.units + ' шт';
    }
  };
}
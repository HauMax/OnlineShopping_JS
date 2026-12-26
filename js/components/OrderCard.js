// ===== OrderCard — снимок заказа; цены/суммы из снимка, статусы готовы заранее. =====
import { STAGES, NEXT_STAGE, NEXT_LABEL, STAGE_META } from '../constants.js';
import { el } from './dom.js';
import { createButton } from './Button.js';
import { createStatusBadge } from './StatusBadge.js';
import { createFormError } from './Notification.js';
import { formatPrice, formatDate } from '../format.js';
// itemsList() — список позиций из снимка заказа (цены снимка, не каталога).
function itemsList(items, showIds) {
  const ul = el('ul', 'order__items');
  for (const it of items) {
    const li = el('li', 'oi');
    const nm = el('span', 'oi__name', it.name);
    if (showIds) nm.append(document.createTextNode(' '), el('span', 'muted mono', 'ID ' + it.productId));
    li.append(el('span', 'oi__emoji', it.emoji), nm, el('span', 'oi__qty', '× ' + it.qty), el('span', 'oi__sum', formatPrice(it.sum)));
    ul.append(li);
  }
  return ul;
}
// stageTrack() — цепочка стадий NEW→PROCESSING→SHIPPED→COMPLETED с текущей/пройденными.
function stageTrack(cur) {
  const idx = STAGES.indexOf(cur);
  const track = el('div', 'stage-track');
  STAGES.forEach((s, i) => {
    if (i > 0) track.append(el('span', 'stage-track__line' + (i <= idx ? ' is-done' : '')));
    const step = el('span', 'stage-track__step' + (i < idx ? ' is-done' : i === idx ? ' is-cur' : ''));
    step.append(el('i'), document.createTextNode(s));
    track.append(step);
  });
  return track;
}
// createOrderCard() — карточка заказа: history (оплата) или admin (стадии); действия по orderId.
export function createOrderCard(o, { mode = 'history', known = true, index = 0, idPrefix = 'order', onPay = null, onGotoTx = null, onNextStage = null }) {
  const card = el('article', 'card order');
  card.id = idPrefix + '-' + o.id; // order-N в истории, ao-order-N в админке — ID уникальны
  card.style.setProperty('--i', String(mode === 'admin' ? index % 10 : index));
  const head = el('div', 'order__head');
  head.append(el('span', 'order__num', 'Заказ №' + o.id), el('span', 'order__date', formatDate(o.createdAt)));
  if (mode === 'admin') head.append(el('span', 'order__customer', '👤 ' + o.userEmail));
  const badges = el('span', 'order__badges');
  badges.append(createStatusBadge({ text: o.paymentMethod, kind: o.paymentMethod === 'Credit' ? 'credit' : 'debit', dot: false }));
  if (mode === 'admin') {
    badges.append(!known ? createStatusBadge({ text: 'ОПЛАТА ?', kind: 'unknown' })
      : o.payTx ? createStatusBadge({ text: 'DEMO_PAID', kind: 'paid' })
        : createStatusBadge({ text: 'DEMO_CREATED', kind: 'status' }));
    badges.append(createStatusBadge({ text: o.stage, kind: STAGE_META[o.stage].cls }));
  } else {
    badges.append(createStatusBadge({ text: o.status, kind: o.payTx ? 'paid' : 'status' }));
  }
  head.append(badges);
  card.append(head);
  if (mode === 'admin') card.append(stageTrack(o.stage));
  card.append(itemsList(o.items, mode === 'admin'));
  const foot = el('div', 'order__foot');
  foot.append(el('span', '', 'Итого'), el('span', 'order__total', formatPrice(o.total)));
  const err = createFormError({ className: 'order__error' });
  if (mode === 'history') {
    if (o.payTx) foot.append(createButton({ text: 'Оплачено · операция №' + o.payTx.id + ' →', variant: 'ghost', size: 'sm', className: 'order__pay', onClick: () => onGotoTx(o.payTx.id) }));
    else foot.append(createButton({ text: 'Оплатить', variant: 'primary', size: 'sm', className: 'order__pay', onClick: () => onPay(o.id, err) }));
  } else {
    if (o.payTx && known) foot.append(createButton({ text: 'Операция №' + o.payTx.id + ' →', variant: 'ghost', size: 'sm', onClick: () => onGotoTx(o.payTx.id) }));
    const next = NEXT_STAGE[o.stage];
    if (!next) foot.append(createStatusBadge({ text: '✓ Обработка завершена', kind: 'completed', dot: false, className: 'order__pay' }));
    else if (!known) foot.append(el('span', 'order__hint order__pay', 'Стадии заблокированы: оплата неизвестна'));
    else {
      foot.append(createButton({ text: NEXT_LABEL[o.stage], variant: o.stage === 'NEW' ? 'primary' : 'admin-solid', size: 'sm', className: 'order__pay', onClick: () => onNextStage(o.id, err) }));
      if (o.stage === 'NEW' && !o.payTx) foot.append(el('span', 'order__hint', 'ожидает оплаты'));
    }
  }
  card.append(foot);
  if (mode === 'admin' || !o.payTx) card.append(err.el);
  return card;
}
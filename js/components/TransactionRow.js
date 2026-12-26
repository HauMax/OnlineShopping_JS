// ===== TransactionRow — дата, вид операции, сумма, статус, остатки. =====
import { el } from './dom.js';
import { icon } from './icons.js';
import { formatPrice, formatDate } from '../format.js';
const TX_META = { // display-метаданные видов операций
  TOP_UP:          { label: 'Пополнение Debit',           cls: 'tx--topup', sign: '+', icon: 'txTopup' },
  CREDIT_TO_DEBIT: { label: 'Credit → Debit',             cls: 'tx--c2d',   sign: '+', icon: 'txC2d' },
  DEBIT_TO_CREDIT: { label: 'Debit → Credit · погашение', cls: 'tx--d2c',   sign: '−', icon: 'txD2c' },
  PAYMENT_DEBIT:   { label: 'Оплата заказа · Debit',      cls: 'tx--payd',  sign: '−', icon: 'payDebit' },
  PAYMENT_CREDIT:  { label: 'Оплата заказа · Credit',     cls: 'tx--payc',  sign: '−', icon: 'payCredit' }
};
// createTransactionRow() — строка операции: тип, сумма, остатки; ссылка на заказ по orderId.
export function createTransactionRow(t, { index = 0, onGotoOrder }) {
  const m = TX_META[t.type];
  const row = el('div', 'tx ' + m.cls); row.id = 'tx-' + t.id; row.style.setProperty('--i', String(index % 10));
  const ic = el('div', 'tx__icon'); ic.append(icon(m.icon));
  const main = el('div', 'tx__main');
  const title = el('div', 'tx__title', m.label + ' '); title.append(el('span', 'tx__code', t.type));
  const meta = el('div', 'tx__meta');
  meta.append(el('span', '', '№' + t.id + ' · ' + formatDate(t.createdAt)));
  if (t.orderId !== null) {
    const b = el('button', 'tx__order', 'Заказ №' + t.orderId + ' →'); b.type = 'button';
    b.addEventListener('click', () => onGotoOrder(t.orderId));
    meta.append(b);
  }
  main.append(title, meta, el('div', 'tx__after', 'После: Debit ' + formatPrice(t.debitAfter) + ' · долг ' + formatPrice(t.debtAfter)));
  const sums = el('div', 'tx__sums');
  sums.append(el('span', 'tx__amount' + (m.sign === '+' ? ' tx__amount--in' : ''), m.sign + formatPrice(t.amount)));
  if (t.interest > 0) sums.append(el('span', 'tx__interest', 'проценты ' + formatPrice(t.interest)));
  row.append(ic, main, sums);
  return row;
}
// ===== BankAccountCard — Debit и Credit: один компонент, разные параметры. =====
import { el } from './dom.js';
import { icon } from './icons.js';
// createBankAccountCard() — карточка счёта Debit/Credit; формы операций принимает как children.
export function createBankAccountCard({ kind, title, subtitle, valueLabel, children = [] }) {
  const card = el('div', 'card account account--' + kind);
  const head = el('div', 'account__head');
  const ic = el('span', 'account__icon'); ic.append(icon(kind === 'debit' ? 'payDebit' : 'payCredit'));
  const names = el('div');
  names.append(el('div', 'account__name', title), el('div', 'account__sub', subtitle));
  head.append(ic, names, el('span', 'account__chip', kind.toUpperCase()));
  const value = el('div', 'account__value', '0 ₽');
  card.append(head, value, el('div', 'account__value-label', valueLabel));
  let topups = null, paid = null, gaugeFill = null, gaugeDebt = null, gaugePct = null, gaugeLimit = null;
  if (kind === 'debit') {
    const stats = el('div', 'account__stats');
    const s1 = el('span', 'account__stat', 'Пополнено всего: '); topups = el('b', '', '0 ₽'); s1.append(topups);
    const s2 = el('span', 'account__stat', 'Оплачено с Debit: '); paid = el('b', '', '0 ₽'); s2.append(paid);
    stats.append(s1, s2); card.append(stats);
  } else {
    const gauge = el('div', 'gauge');
    const track = el('div', 'gauge__track'); gaugeFill = el('div', 'gauge__fill'); track.append(gaugeFill);
    const row = el('div', 'gauge__row');
    const left = el('span', '', 'Долг: '); gaugeDebt = el('b', '', '0 ₽'); gaugePct = el('b', '', '0%');
    left.append(gaugeDebt, document.createTextNode(' · '), gaugePct);
    const right = el('span', '', 'Лимит: '); gaugeLimit = el('b', '', '30 000 ₽'); right.append(gaugeLimit);
    row.append(left, right); gauge.append(track, row); card.append(gauge);
  }
  card.append(...children);
  // update() — обновляет только суммы и шкалу долга; формы не трогает (фокус сохраняется).
  function update(vm) {
    value.textContent = vm.valueText;
    if (kind === 'debit') { topups.textContent = vm.topSumText; paid.textContent = vm.paySumText; }
    else {
      gaugeFill.style.setProperty('--p', String(vm.ratio));
      gaugeDebt.textContent = vm.debtText; gaugeLimit.textContent = vm.limitText; gaugePct.textContent = vm.pctText;
    }
  }
  return { el: card, update, valueEl: value };
}
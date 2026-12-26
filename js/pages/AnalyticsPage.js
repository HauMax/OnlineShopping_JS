// ===== AnalyticsPage — готовые показатели из analytics.js в MetricCard + рейтинг. =====
import { el } from '../components/dom.js';
import { createEmptyState } from '../components/EmptyState.js';
import { createMetricCard } from '../components/MetricCard.js';
import { formatPrice, formatMoney2 } from '../format.js';
// mount() — 8 MetricCard + рейтинг + примечание.
export function mount(container) {
  const grid = el('div', 'an-grid');
  const defs = [
    ['Активные товары', 'green'], ['Архивные товары', 'amber'], ['Всего заказов', ''], ['Оплаченные', 'green'],
    ['Неоплаченные', 'amber'], ['Сумма продаж', 'orange'], ['Средний чек', 'cyan'], ['Продано единиц', '']
  ];
  const metrics = defs.map(([label, tone], i) => createMetricCard({ label, tone, index: i }));
  grid.append(...metrics.map((m) => m.el));
  const ratingCard = el('div', 'card an-rating');
  const rHead = el('div', 'an-rating__head');
  const rTitle = el('h2', 'card__title', 'Популярные товары'); rTitle.style.margin = '0';
  rHead.append(rTitle, el('span', 'muted', 'топ-5 · по единицам из оплаченных снимков заказов'));
  const ratingList = el('div', 'rating-list'); ratingList.id = 'an-rating';
  const ratingEmpty = createEmptyState({ icon: '📭', title: 'Продаж пока нет', text: 'Оплатите заказ через Банк — рейтинг появится здесь.', textClass: 'u-m0' });
  ratingEmpty.hidden = true;
  const paySplit = el('p', 'admin-note u-mt-md');
  ratingCard.append(rHead, ratingList, ratingEmpty, paySplit);
  const note = el('p', 'admin-note', 'В сумму продаж входят только total оплаченных заказов (PAYMENT_DEBIT / PAYMENT_CREDIT в os_bank). Пополнения, переводы, погашения и проценты Credit не учитываются. Данные за всё время: фильтры таблицы заказов на аналитику не влияют. Архивные товары участвуют в исторических продажах по сохранённым снимкам.');
  container.append(grid, ratingCard, note);
  return {
    // update() — готовые показатели из analytics.js и топ-5; суммы из DOM не читает.
    update(a) {
      const values = [String(a.active), String(a.archived), String(a.total), String(a.paid), String(a.unpaid), formatPrice(a.sales), formatMoney2(a.avg), String(a.units)];
      metrics.forEach((m, i) => m.set(values[i]));
      if (a.top.length === 0) { ratingList.replaceChildren(); ratingEmpty.hidden = false; paySplit.textContent = ''; return; }
      ratingEmpty.hidden = true;
      const maxQty = a.top[0].qty;
      ratingList.replaceChildren(...a.top.map((r, i) => {
        const row = el('div', 'rating-row'); row.style.setProperty('--i', String(i));
        const bar = el('span', 'rating-bar');
        const fill = el('span', 'rating-bar__fill'); fill.style.setProperty('--w', String(r.qty / maxQty));
        bar.append(fill);
        row.append(el('span', 'rating-rank rating-rank--' + (i + 1), String(i + 1)), el('span', 'rating-id', 'ID ' + r.id), el('span', 'rating-name', r.name), bar, el('span', 'rating-qty', r.qty + ' шт.'));
        return row;
      }));
      paySplit.textContent = 'Оплаты: Debit — ' + a.debitN + ' заказ(ов) на ' + formatPrice(a.debitSum) + ' · Credit — ' + a.creditN + ' заказ(ов) на ' + formatPrice(a.creditSum) + '. Проценты Credit в продажи не входят.';
    }
  };
}
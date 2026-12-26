// ===== OrdersPage — история: OrderCard + StatusBadge, EmptyState. =====
import { el } from '../components/dom.js';
import { createEmptyState } from '../components/EmptyState.js';
import { createOrderCard } from '../components/OrderCard.js';
// mount() — экран истории: locked, предупреждение, список.
export function mount(container, actions) {
  const head = el('div', 'view-head');
  const left = el('div');
  const h1 = el('h1', 'view-head__title', 'История заказов'); h1.append(el('span', 'view-head__bar'));
  left.append(h1, el('p', 'view-head__sub', 'Снимки заказов хранятся в os_orders. Статус оплаты вычисляется по банковской истории.'));
  const counter = el('span', 'counter'); counter.hidden = true;
  head.append(left, counter);
  const warn = el('div', 'issuebox issuebox--soft', '⚠️ os_bank повреждён — статусы оплаты неизвестны. Откройте Банк.'); warn.hidden = true;
  const locked = createEmptyState({ icon: '🔒', title: 'История доступна после входа', text: 'Войдите по email или через Google, чтобы увидеть свои заказы.', card: true, variant: 'empty--locked', action: { text: 'Войти в кабинет', variant: 'primary', onClick: () => actions.navigate('account') } });
  const body = el('div'); body.hidden = true;
  const list = el('div', 'orders'); list.id = 'history-list';
  body.append(list);
  container.append(head, warn, locked, body);
  return {
    // update() — OrderCard/EmptyState/повреждённый os_orders; ничего не вычисляет сам.
    update(vm) {
      locked.hidden = vm.on; body.hidden = !vm.on; counter.hidden = !vm.on; warn.hidden = !vm.bankWarn;
      if (!vm.on) { list.replaceChildren(); return; }
      if (vm.ordersIssue) {
        counter.textContent = 'Заказов: —';
        list.replaceChildren(createEmptyState({ icon: '⚠️', title: 'os_orders повреждён', text: 'История недоступна, сохранённые данные не изменены. Исправьте запись в DevTools и обновите страницу.', card: true }));
        return;
      }
      counter.textContent = 'Заказов: ' + vm.count;
      if (vm.count === 0) {
        list.replaceChildren(createEmptyState({ icon: '📭', title: 'У вас пока нет заказов', text: 'Оформите первый учебный заказ.', card: true, action: { text: 'В каталог', variant: 'primary', onClick: () => actions.navigate('catalog') } }));
        return;
      }
      list.replaceChildren(...vm.orders.map((o, i) => createOrderCard(o, { mode: 'history', index: i, onPay: (id, err) => actions.payOrder(id, err), onGotoTx: (tx) => actions.gotoTx(tx) })));
    }
  };
}
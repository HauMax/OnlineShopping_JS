// ===== CartPage — CartItem + CartSummary, предупреждения, EmptyState. =====
import { el } from '../components/dom.js';
import { createEmptyState } from '../components/EmptyState.js';
import { createCartItem } from '../components/CartItem.js';
import { createCartSummary } from '../components/CartSummary.js';
import { formatPrice } from '../format.js';
// mount() — экран корзины: предупреждения, список, сводка.
export function mount(container, actions) {
  const head = el('div', 'view-head');
  const left = el('div');
  const h1 = el('h1', 'view-head__title', 'Корзина'); h1.append(el('span', 'view-head__bar'));
  left.append(h1, el('p', 'view-head__sub', 'Названия и цены берутся из каталога. Корзина хранится в os_cart.'));
  head.append(left);
  const catalogWarn = el('div', 'issuebox issuebox--soft'); catalogWarn.hidden = true;
  catalogWarn.append(document.createTextNode('⚠️ Каталог недоступен — суммы корзины не рассчитаны. Восстановите '), el('code', '', 'os_catalog'), document.createTextNode(' в админ-панели.'));
  const blocked = el('div', 'issuebox issuebox--soft'); blocked.hidden = true;
  const list = el('div', 'card cart-list'); list.id = 'cart-items';
  const summaryBox = el('div');
  container.append(head, catalogWarn, blocked, list, summaryBox);
  return {
    // blockedEl() — блок предупреждения о заблокированных позициях (для подсветки).
    blockedEl() { return blocked; },
    // update() — перерисовывает CartItem/CartSummary/EmptyState из готовых данных логики.
    update(vm) {
      catalogWarn.hidden = !vm.catalogDown;
      blocked.hidden = vm.blockedCount === 0 || vm.catalogDown;
      if (vm.blockedCount > 0 && !vm.catalogDown) blocked.textContent = '⚠️ Недоступных позиций: ' + vm.blockedCount + ' (товар в архиве или удалён). Заказ оформить нельзя — удалите эти позиции или восстановите товары в админ-панели.';
      if (vm.rows.length === 0) {
        list.replaceChildren(createEmptyState({ icon: '🛒', title: 'Корзина пуста', text: 'Добавьте товары из каталога.', action: { text: 'Перейти в каталог', variant: 'primary', onClick: () => actions.navigate('catalog') } }));
      } else {
        list.replaceChildren(...vm.rows.map((r) => createCartItem(r, { onInc: (id) => actions.cartInc(id), onDec: (id) => actions.cartDec(id), onRemove: (id) => actions.cartRemove(id) })));
      }
      summaryBox.replaceChildren(createCartSummary({
        positions: vm.positions, units: vm.units,
        totalText: vm.catalogDown ? '— ₽' : formatPrice(vm.total), // готовый итог из логики
        canClear: vm.rows.length > 0,
        onClear: () => actions.clearCart(), onCheckout: () => actions.openCheckout()
      }));
    }
  };
}
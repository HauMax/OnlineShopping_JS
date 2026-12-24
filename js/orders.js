// ===== orders.js — создание заказа со снимком данных и чтение истории. Факт оплаты приходит параметром. =====
import * as store from './store.js'; // общее состояние + подтверждённая запись

// заказы текущего профиля (фильтр по email)
export function getUserOrders() {
  const p = store.getProfile();
  return p ? store.getOrders().filter((o) => o.userEmail === p.email) : [];
}

// следующий номер заказа: max(id) + 1
function nextOrderId() {
  let m = 0;
  for (const o of store.getOrders()) if (Number.isSafeInteger(o.id) && o.id > m) m = o.id;
  return m + 1;
}

// создать заказ: проверки → снимок позиций → запись истории → очистка корзины
export function createOrder({ recipient, address, payment }) {
  // доступ и целостность данных
  if (!store.isLoggedIn() || !store.getProfile()) return { ok: false, error: 'Сессия завершена. Войдите заново.' };
  if (store.getOrdersIssue()) return { ok: false, error: 'os_orders повреждён — создание заказа заблокировано, чтобы не потерять данные.' };
  if (store.getCatalogIssue() || !store.getCatalog()) return { ok: false, error: 'Каталог недоступен (os_catalog) — заказ не создан.' };
  const cart = store.getCart();
  if (cart.length === 0) return { ok: false, error: 'Добавьте товары в корзину.' };
  let total = 0; const items = [];
  for (const ci of cart) { // пересчёт по текущим ценам каталога
    const p = store.getProductById(ci.productId);
    if (!p) return { ok: false, error: 'Товар ID ' + ci.productId + ' отсутствует в каталоге.' };
    if (p.isArchived) return { ok: false, error: 'Товар «' + p.name + '» (ID ' + p.id + ') архивирован и недоступен. Удалите позицию из корзины или восстановите товар — заказ не создан.' };
    if (!Number.isInteger(ci.quantity) || ci.quantity <= 0) return { ok: false, error: 'Некорректное количество «' + p.name + '».' };
    total += p.price * ci.quantity;
    items.push({ productId: p.id, name: p.name, price: p.price, quantity: ci.quantity }); // независимый снимок
  }
  if (!Number.isSafeInteger(total) || total <= 0) return { ok: false, error: 'Итоговая сумма выходит за допустимый диапазон.' };
  // данные получателя и способ оплаты
  if (recipient.trim().length < 2) return { ok: false, error: 'Имя получателя: минимум 2 символа.' };
  if (address.trim().length < 5) return { ok: false, error: 'Адрес доставки: минимум 5 символов.' };
  if (!payment) return { ok: false, error: 'Выберите способ оплаты: Debit или Credit.' };
  if (payment !== 'Debit' && payment !== 'Credit') return { ok: false, error: 'Недопустимый способ оплаты.' };
  const order = {
    id: nextOrderId(), createdAt: new Date().toISOString(), userEmail: store.getProfile().email,
    items, total, paymentMethod: payment, status: 'DEMO_CREATED' // создание НЕ списывает деньги
  };
  const res = store.commitOrders(store.getOrders().concat([order])); // сначала сохраняем историю
  if (!res.ok) { // при ошибке записи корзина остаётся нетронутой
    return { ok: false, writeFailed: res.reason === 'write', error: res.reason === 'write' ? 'Не удалось сохранить историю. Корзина не очищена — попробуйте ещё раз.' : 'Проверка заказа не пройдена — заказ не создан.' };
  }
  const cartRes = store.commitCart([]); // затем очищаем корзину
  store.setSession({ lastCreatedOrderId: order.id }); // для кнопки «Оплатить сейчас»
  return { ok: true, order, cartWriteOk: cartRes.ok };
}

// модель истории для ui: статус оплаты берётся из переданной карты (bank не импортируем)
export function buildHistoryView(paidMap) {
  const uo = getUserOrders().slice().sort((a, b) => b.id - a.id); // новые сверху
  return {
    count: uo.length,
    orders: uo.map((o) => ({
      id: o.id, createdAt: o.createdAt, paymentMethod: o.paymentMethod, total: o.total,
      payTx: paidMap.get(o.id) || null,
      status: paidMap.has(o.id) ? 'DEMO_PAID' : 'DEMO_CREATED',
      items: o.items.map((it) => { // суммы из снимка, эмодзи из текущего каталога
        const q = Number.isFinite(it.quantity) ? it.quantity : 0;
        const pr = Number.isFinite(it.price) ? it.price : 0;
        const p = store.getProductById(it.productId);
        return { name: it.name, emoji: p ? p.emoji : '📦', qty: q, sum: pr * q };
      })
    }))
  };
}
// ===== admin.js — допуск к административным изменениям и стадии NEW → PROCESSING → SHIPPED → COMPLETED. =====
import { NEXT_STAGE } from './constants.js';
import * as store from './store.js';

export function requireAdmin() {
  if (!store.isLoggedIn() || !store.getProfile()) return { ok: false, error: 'Админ-действия доступны только после учебного входа' };
  if (!store.isAdmin()) return { ok: false, error: 'Включите режим администратора в кабинете' };
  return { ok: true };
}
export function toggleAdmin() {
  if (!store.isLoggedIn() || !store.getProfile()) return { ok: false, error: 'Сначала выполните учебный вход' };
  store.setAdmin(!store.isAdmin());
  return { ok: true, isOn: store.isAdmin() };
}
export function getStage(orderId) {
  const r = store.getOrderAdmin().find((x) => x.orderId === orderId);
  return r ? r.fulfillmentStatus : 'NEW';
}
export function advanceStage(orderId, paidMap, known) { // проверка доступа — в функции изменения, не только в кнопке
  const ra = requireAdmin(); if (!ra.ok) return ra;
  if (store.getOrderAdminIssue()) return { ok: false, error: 'os_order_admin повреждён — стадии заблокированы, данные не перезаписаны.' };
  if (store.getOrdersIssue()) return { ok: false, error: 'os_orders повреждён — операции со стадиями заблокированы.' };
  const o = store.getOrders().find((x) => x.id === orderId);
  if (!o) return { ok: false, error: 'Заказ №' + orderId + ' не найден.' };
  if (!known) return { ok: false, error: 'os_bank повреждён или счета чужие — факт оплаты неизвестен, переводы стадий заблокированы.' };
  const cur = getStage(orderId);
  const target = NEXT_STAGE[cur];
  if (!target) return { ok: false, error: 'Заказ №' + orderId + ' уже COMPLETED — обратные переходы запрещены.' };
  if (cur === 'NEW' && !paidMap.has(orderId)) {
    return { ok: false, error: 'Заказ №' + orderId + ' не оплачен (DEMO_CREATED) — перевод в PROCESSING доступен только после оплаты. Ручной оплаты в админ-панели нет.' };
  }
  const rec = { orderId, fulfillmentStatus: target };
  const list = store.getOrderAdmin();
  const next = list.some((r) => r.orderId === orderId) ? list.map((r) => r.orderId === orderId ? rec : r) : list.concat([rec]);
  const res = store.commitOrderAdmin(next);
  if (!res.ok) return { ok: false, error: res.reason === 'write' ? 'Ошибка записи os_order_admin: стадия не изменена' : 'Проверка os_order_admin не пройдена — изменение отменено' };
  return { ok: true, from: cur, to: target };
}

export function adminIssueMode() { // какая ошибка мешает активной вкладке
  const tab = store.getSession().adminTab;
  if (tab === 'products' || tab === 'categories') {
    if (store.getCatalogIssue()) return 'catalog';
    if (!store.getCatalog()) return 'nocatalog';
  }
  if (tab === 'orders') {
    if (store.getOrdersIssue()) return 'orders';
    if (store.getOrderAdminIssue()) return 'orderadmin';
  }
  if (tab === 'analytics') {
    if (store.getOrdersIssue() || store.getBankIssue() === 'corrupt' || store.getCatalogIssue() || !store.getCatalog()) return 'analytics';
  }
  return null;
}
export function getAnalyticsProblems() {
  const probs = [];
  if (store.getOrdersIssue()) probs.push('os_orders повреждён');
  if (store.getBankIssue() === 'corrupt') probs.push('os_bank повреждён');
  if (store.getCatalogIssue()) probs.push('os_catalog повреждён');
  else if (!store.getCatalog()) probs.push('каталог не загружен');
  return probs;
}
export function buildAdminOrdersView(paidMap, known) {
  const s = store.getSession();
  if (!known && s.adminPayFilter !== 'all') store.setSession({ adminPayFilter: 'all' });
  const payFilter = store.getSession().adminPayFilter;
  let list = store.getOrders().slice().sort((a, b) => b.id - a.id);
  if (payFilter === 'paid') list = list.filter((o) => paidMap.has(o.id));
  else if (payFilter === 'unpaid') list = list.filter((o) => !paidMap.has(o.id));
  if (s.adminStageFilter !== 'all') list = list.filter((o) => getStage(o.id) === s.adminStageFilter);
  return {
    known, payFilter, stageFilter: s.adminStageFilter, shown: list.length, total: store.getOrders().length,
    orders: list.map((o) => ({
      id: o.id, createdAt: o.createdAt, userEmail: o.userEmail, paymentMethod: o.paymentMethod, total: o.total,
      stage: getStage(o.id), payTx: paidMap.get(o.id) || null,
      items: o.items.map((it) => {
        const q = Number.isFinite(it.quantity) ? it.quantity : 0;
        const pr = Number.isFinite(it.price) ? it.price : 0;
        const p = store.getProductById(it.productId);
        return { productId: it.productId, name: it.name, emoji: p ? p.emoji : '📦', qty: q, sum: pr * q };
      })
    }))
  };
}
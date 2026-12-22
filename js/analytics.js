// ===== analytics.js — итоги только по снимкам оплаченных заказов. Проценты и переводы — не продажи. =====
import * as store from './store.js';

export function computeAnalytics(paidMap) { // Map orderId → tx из bank.getPaidTxByOrder()
  const orders = store.getOrders();
  const products = store.getProducts();
  let paidCount = 0, sales = 0, units = 0;
  let debitN = 0, debitSum = 0, creditN = 0, creditSum = 0;
  const seen = new Set();
  const rating = new Map(); // productId → {qty, name из снимка}
  const sorted = orders.slice().sort((a, b) => a.id - b.id);
  for (const o of sorted) {
    if (seen.has(o.id)) continue;
    seen.add(o.id);
    if (!paidMap.has(o.id)) continue; // продажи — только оплаченные заказы
    paidCount++;
    sales += o.total;
    if (o.paymentMethod === 'Credit') { creditN++; creditSum += o.total; } else { debitN++; debitSum += o.total; }
    for (const it of o.items) {
      if (!Number.isSafeInteger(it.productId) || !Number.isFinite(it.quantity) || it.quantity <= 0) continue;
      units += it.quantity;
      const r = rating.get(it.productId) || { qty: 0, name: it.name };
      r.qty += it.quantity;
      r.name = it.name; // название из снимка заказа
      rating.set(it.productId, r);
    }
  }
  const top = Array.from(rating.entries())
    .map(([id, r]) => ({ id, qty: r.qty, name: r.name }))
    .sort((a, b) => b.qty - a.qty || a.id - b.id) // qty ↓, при равенстве ID ↑
    .slice(0, 5);
  return {
    active: products.filter((p) => !p.isArchived).length,
    archived: products.filter((p) => p.isArchived).length,
    total: orders.length, paid: paidCount, unpaid: orders.length - paidCount,
    sales, avg: paidCount > 0 ? sales / paidCount : 0, units, top,
    debitN, debitSum, creditN, creditSum
  };
}
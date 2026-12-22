// ===== cart.js — корзина: количество, пересчёт по текущему каталогу, блокировка архивных позиций. =====
import { MAX_QTY } from './constants.js';
import * as store from './store.js';

export function sanitizeCart() { // чинит сохранённую корзину; архивные СОХРАНЯЕМ — помечаем недоступными
  const raw = store.getCart();
  const merged = [];
  for (const it of raw) {
    if (!it || !Number.isInteger(it.productId) || !Number.isInteger(it.quantity) || it.quantity <= 0) continue;
    if (!store.getProductById(it.productId)) continue;
    const ex = merged.find((m) => m.productId === it.productId);
    const q = Math.min(MAX_QTY, it.quantity);
    if (ex) ex.quantity = Math.min(MAX_QTY, ex.quantity + q);
    else merged.push({ productId: it.productId, quantity: q });
  }
  store.setCartMemory(merged);
  return merged;
}
export function persistCart() { return store.commitCart(store.getCart()).ok; }
const clone = () => store.getCart().map((i) => ({ ...i }));

export function addToCart(id, qty = 1) {
  const p = store.getProductById(id);
  if (!p) return { ok: false, error: 'Товар не найден в каталоге' };
  if (p.isArchived) return { ok: false, error: '«' + p.name + '» в архиве — покупка недоступна' };
  const next = clone();
  const ex = next.find((i) => i.productId === id);
  if (ex) {
    if (ex.quantity + qty > MAX_QTY) return { ok: false, warn: true, error: 'Максимум ' + MAX_QTY + ' шт. одной позиции' };
    ex.quantity += qty;
  } else next.push({ productId: id, quantity: qty });
  if (!store.commitCart(next).ok) return { ok: false, error: 'Не удалось сохранить os_cart' };
  return { ok: true, product: p, qty };
}
export function changeQuantity(id, d) {
  const p = store.getProductById(id);
  if (d > 0 && p && p.isArchived) return { ok: false, warn: true, error: '«' + p.name + '» в архиве — увеличение недоступно' };
  const next = clone();
  for (let i = 0; i < next.length; i++) if (next[i].productId === id) {
    const nq = next[i].quantity + d;
    if (nq > MAX_QTY) return { ok: false, warn: true, error: 'Максимум ' + MAX_QTY + ' шт. одной позиции' };
    next[i].quantity = nq;
    if (next[i].quantity <= 0) next.splice(i, 1);
    break;
  }
  if (!store.commitCart(next).ok) return { ok: false, error: 'Не удалось сохранить os_cart' };
  return { ok: true };
}
export function removeItem(id) {
  const next = clone();
  const idx = next.findIndex((i) => i.productId === id);
  if (idx === -1) return { ok: false };
  const removed = { productId: next[idx].productId, quantity: next[idx].quantity };
  const p = store.getProductById(id);
  next.splice(idx, 1);
  if (!store.commitCart(next).ok) return { ok: false, error: 'Не удалось сохранить os_cart' };
  return { ok: true, removed, name: p ? p.name : 'ID ' + id };
}
export function clearCart() {
  const snap = clone();
  if (snap.length === 0) return { ok: false };
  if (!store.commitCart([]).ok) return { ok: false, error: 'Не удалось сохранить os_cart' };
  return { ok: true, snapshot: snap };
}
export function restoreItems(items) { // «Отменить» в тосте
  const next = clone();
  for (const it of items) {
    if (!store.getProductById(it.productId)) continue;
    const ex = next.find((i) => i.productId === it.productId);
    if (ex) ex.quantity = Math.min(MAX_QTY, ex.quantity + it.quantity);
    else next.push({ productId: it.productId, quantity: Math.min(MAX_QTY, it.quantity) });
  }
  store.commitCart(next);
}
export function getCartStats() {
  let positions = 0, units = 0, total = 0, missing = 0;
  for (const it of store.getCart()) {
    const p = store.getProductById(it.productId);
    if (!p) { missing++; continue; }
    positions++; units += it.quantity; total += p.price * it.quantity;
  }
  return { positions, units, total, missing };
}
export function getRawUnits() { return store.getCart().reduce((s, i) => s + i.quantity, 0); }
export function getBlockedItems() {
  const out = [];
  for (const it of store.getCart()) {
    const p = store.getProductById(it.productId);
    if (!p || p.isArchived) out.push({ it, p });
  }
  return out;
}
export function getCartRows() { // модель для ui
  return store.getCart().map((it) => {
    const p = store.getProductById(it.productId);
    if (!p) return { missing: true, id: it.productId, quantity: it.quantity };
    return { missing: false, id: p.id, name: p.name, emoji: p.emoji, hue: p.hue, price: p.price, quantity: it.quantity, total: p.price * it.quantity, archived: p.isArchived };
  });
}
export function getCheckoutRows() {
  const rows = [];
  for (const it of store.getCart()) {
    const p = store.getProductById(it.productId);
    if (!p) continue;
    rows.push({ name: p.name, emoji: p.emoji, quantity: it.quantity, sum: p.price * it.quantity, archived: p.isArchived });
  }
  return rows;
}
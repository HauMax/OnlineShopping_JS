// ===== validators.js — общие проверки строк, ID, количеств и денег. Не читает DOM и не пишет данные. =====
import { TX_TYPES, STAGES } from './constants.js';

export function normCat(s) { return String(s).trim().toLowerCase(); }

export function parseAmount(raw) { // сумма операции/цены
  const t = String(raw).trim();
  if (t === '') return { error: 'Введите сумму.' };
  const n = Number(t);
  if (!Number.isFinite(n)) return { error: 'Сумма должна быть числом (NaN и Infinity не принимаются).' };
  if (!Number.isSafeInteger(n)) return { error: 'Только целые безопасные числа рублей — без дробей.' };
  if (n <= 0) return { error: 'Сумма должна быть больше нуля.' };
  return { value: n };
}

export function parsePositiveId(raw) {
  const id = Number(String(raw).trim());
  if (!Number.isSafeInteger(id) || id <= 0) return { error: 'ID должен быть положительным целым числом' };
  return { value: id };
}

export function isValidOrder(o) { // структура заказа
  return o && Number.isSafeInteger(o.id) && o.id > 0 && typeof o.userEmail === 'string' &&
    Array.isArray(o.items) && Number.isSafeInteger(o.total) && o.total > 0 &&
    (o.paymentMethod === 'Debit' || o.paymentMethod === 'Credit');
}

export function isValidTx(t, limit) { // банковская операция
  return t && Number.isSafeInteger(t.id) && t.id > 0 &&
    typeof t.createdAt === 'string' && TX_TYPES.includes(t.type) &&
    Number.isSafeInteger(t.amount) && t.amount > 0 &&
    Number.isSafeInteger(t.interest) && t.interest >= 0 &&
    (t.orderId === null || Number.isSafeInteger(t.orderId)) &&
    Number.isSafeInteger(t.debitAfter) && t.debitAfter >= 0 &&
    Number.isSafeInteger(t.debtAfter) && t.debtAfter >= 0 && t.debtAfter <= limit;
}

export function isValidBank(b) { // целостность банка
  if (!b || typeof b !== 'object') return false;
  if (typeof b.userEmail !== 'string' || !b.userEmail) return false;
  if (!Number.isSafeInteger(b.creditLimit) || b.creditLimit <= 0) return false;
  if (!Number.isSafeInteger(b.debitBalance) || b.debitBalance < 0) return false;
  if (!Number.isSafeInteger(b.creditDebt) || b.creditDebt < 0 || b.creditDebt > b.creditLimit) return false;
  if (!Array.isArray(b.transactions)) return false;
  const ids = new Set();
  for (const t of b.transactions) {
    if (!isValidTx(t, b.creditLimit)) return false;
    if (ids.has(t.id)) return false;
    ids.add(t.id);
  }
  return true;
}

export function isValidCatalog(c) { // целостность каталога
  if (!c || typeof c !== 'object') return false;
  if (!Array.isArray(c.products) || !Array.isArray(c.categories)) return false;
  if (!Number.isSafeInteger(c.nextProductId) || c.nextProductId < 1) return false;
  const cats = new Set();
  for (const name of c.categories) {
    if (typeof name !== 'string' || name.trim().length < 2) return false;
    const k = normCat(name);
    if (cats.has(k)) return false;
    cats.add(k);
  }
  const ids = new Set(); let maxId = 0;
  for (const p of c.products) {
    if (!p || !Number.isSafeInteger(p.id) || p.id < 1 || ids.has(p.id)) return false;
    if (typeof p.name !== 'string' || p.name.trim().length < 2) return false;
    if (typeof p.category !== 'string' || !c.categories.includes(p.category)) return false;
    if (!Number.isSafeInteger(p.price) || p.price <= 0) return false;
    if (typeof p.isArchived !== 'boolean') return false;
    ids.add(p.id); if (p.id > maxId) maxId = p.id;
  }
  return c.nextProductId > maxId; // удалённые ID не переиспользуются
}

export function isValidOrderAdmin(a) { // записи стадий
  if (!Array.isArray(a)) return false;
  const ids = new Set();
  for (const r of a) {
    if (!r || !Number.isSafeInteger(r.orderId) || r.orderId < 1) return false;
    if (!STAGES.includes(r.fulfillmentStatus)) return false;
    if (ids.has(r.orderId)) return false;
    ids.add(r.orderId);
  }
  return true;
}

export function safePicture(u) {
  return (typeof u === 'string' && /^https:\/\/[a-z0-9.-]*googleusercontent\.com\//i.test(u)) ? u : '';
}
export function isClientId(v) {
  return typeof v === 'string' && /^[0-9A-Za-z_-]+\.apps\.googleusercontent\.com$/.test(v.trim()) && v.trim().length > 30;
}
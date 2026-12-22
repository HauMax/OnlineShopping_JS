// ===== store.js — единое состояние приложения: загрузка, чтение и подтверждённые изменения.
// Изменение = подготовить → проверить → записать через storage → только потом заменить в памяти. =====
import { KEYS, ALL_CATEGORY, START_CATEGORIES } from './constants.js';
import { readRaw, readJSON, writeJSON } from './storage.js';
import { isValidCatalog, isValidBank, isValidOrder, isValidOrderAdmin, safePicture } from './validators.js';

const state = {
  profile: null, isLoggedIn: false, isAdmin: false,      // доступ — временный, до перезагрузки
  catalog: null, catalogIssue: null, seedProducts: null,
  cart: [], orders: [], ordersIssue: false,
  bank: null, bankIssue: null,
  orderAdmin: [], orderAdminIssue: false,
  fxOn: true
};
// Локальная сессия интерфейса: фильтры, выбранный товар, временные состояния. Не финансовые данные.
const session = {
  currentView: 'catalog', selectedCategory: ALL_CATEGORY, sortDirection: 'none',
  searchQuery: '', priceMin: null, priceMax: null,
  txFilter: 'all', adminTab: 'products', apSearchQ: '', apStateFilter: 'all', apSort: 'id-asc',
  apfEditId: null, acRenameTarget: null, adminPayFilter: 'all', adminStageFilter: 'all',
  drawerProductId: null, drawerQty: 1, lastCreatedOrderId: null, foreignArm: false,
  gsiState: 'idle', gsiError: '', gsiInitId: ''
};

// ---- чтение ----
export const getSession = () => session;
export const getProfile = () => state.profile;
export const isLoggedIn = () => state.isLoggedIn;
export const isAdmin = () => state.isAdmin;
export const getCatalog = () => state.catalog;
export const getProducts = () => state.catalog ? state.catalog.products : [];
export const getCatalogIssue = () => state.catalogIssue;
export const getSeedProducts = () => state.seedProducts;
export const getCart = () => state.cart;
export const getOrders = () => state.orders;
export const getOrdersIssue = () => state.ordersIssue;
export const getBank = () => state.bank;
export const getBankIssue = () => state.bankIssue;
export const getOrderAdmin = () => state.orderAdmin;
export const getOrderAdminIssue = () => state.orderAdminIssue;
export const isFxOn = () => state.fxOn;
export function getProductById(id) {
  const list = getProducts();
  for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
  return null;
}

// ---- временные состояния ----
export function setSession(patch) { Object.assign(session, patch); }
export function setAuth(on) { state.isLoggedIn = !!on; }
export function setAdmin(on) { state.isAdmin = !!on; }
export function setSeedProducts(list) { state.seedProducts = list; }
export function setCartMemory(list) { state.cart = list; } // только загрузка/санитизация
export function setFx(on) { state.fxOn = !!on; writeJSON(KEYS.fx, state.fxOn); }

// ---- загрузка ключей (вызывается явно из main) ----
export function loadProfile() {
  const r = readJSON(KEYS.profile);
  if (!r.ok) return r.reason === 'access' ? 'Хранилище недоступно: os_profile' : 'Данные «os_profile» повреждены и не были изменены';
  if (!r.missing && r.value && typeof r.value.name === 'string' && typeof r.value.email === 'string') {
    state.profile = {
      name: r.value.name, email: r.value.email.toLowerCase(),
      provider: r.value.provider === 'google' ? 'google' : 'local',
      googleSub: typeof r.value.googleSub === 'string' ? r.value.googleSub : '',
      picture: safePicture(r.value.picture), emailVerified: r.value.emailVerified === true
    };
  }
  return null;
}
export function loadOrders() {
  state.ordersIssue = false; state.orders = [];
  const r = readRaw(KEYS.orders);
  if (!r.ok) { state.ordersIssue = true; return null; }
  if (r.raw === null) return null;
  try {
    const o = JSON.parse(r.raw);
    if (!Array.isArray(o) || !o.every(isValidOrder)) throw new Error('schema');
    state.orders = o; return null;
  } catch (e) {
    state.ordersIssue = true;
    return 'os_orders повреждён — история и аналитика заблокированы, данные не изменены';
  }
}
export function loadBank() { // повреждённый банк НЕ заменяем стартовыми счетами
  state.bank = null; state.bankIssue = null;
  const r = readRaw(KEYS.bank);
  if (!r.ok) { state.bankIssue = 'corrupt'; return; }
  if (r.raw === null) return;
  try {
    const b = JSON.parse(r.raw);
    if (isValidBank(b)) state.bank = b; else state.bankIssue = 'corrupt';
  } catch (e) { state.bankIssue = 'corrupt'; }
}
export function loadOrderAdmin() {
  state.orderAdminIssue = false; state.orderAdmin = [];
  const r = readRaw(KEYS.orderAdmin);
  if (!r.ok) { state.orderAdminIssue = true; return null; }
  if (r.raw === null) return null;
  try {
    const a = JSON.parse(r.raw);
    if (!isValidOrderAdmin(a)) throw new Error('schema');
    state.orderAdmin = a; return null;
  } catch (e) {
    state.orderAdminIssue = true;
    return 'os_order_admin повреждён — стадии заблокированы, данные не перезаписаны';
  }
}
export function loadFx() {
  const r = readJSON(KEYS.fx);
  if (!r.ok) return 'Данные «os_fx» повреждены и не были изменены';
  if (!r.missing) state.fxOn = r.value !== false;
  return null;
}
export function loadCartRaw() { // корзина санитизируется в cart.js после готовности каталога
  const r = readJSON(KEYS.cart);
  if (!r.ok) { state.cart = []; return r.reason === 'access' ? 'Хранилище недоступно: os_cart' : 'Данные «os_cart» повреждены и не были изменены'; }
  state.cart = (!r.missing && Array.isArray(r.value)) ? r.value : [];
  return null;
}
export function loadInitialData() {
  const warnings = [];
  const w1 = loadProfile(); if (w1) warnings.push(w1);
  const w2 = loadOrders(); if (w2) warnings.push(w2);
  loadBank();
  const w3 = loadOrderAdmin(); if (w3) warnings.push(w3);
  const w4 = loadFx(); if (w4) warnings.push(w4);
  return warnings;
}

// ---- каталог: инициализация и подтверждённые изменения ----
export function initCatalog() {
  state.catalogIssue = null;
  const r = readRaw(KEYS.catalog);
  if (!r.ok) { state.catalogIssue = 'corrupt'; state.catalog = null; return { status: 'corrupt' }; }
  if (r.raw === null) { // первый запуск — посев из products.json
    const seed = state.seedProducts;
    if (!seed) { state.catalog = null; return { status: 'noseed' }; }
    const fresh = {
      products: seed.map((p) => ({ ...p, isArchived: false })),
      categories: START_CATEGORIES.slice(),
      nextProductId: seed.reduce((m, p) => Math.max(m, p.id), 0) + 1 // = 10
    };
    const w = writeJSON(KEYS.catalog, fresh);
    state.catalog = fresh;
    return { status: 'ready', justSeeded: true, writeOk: w.ok };
  }
  try {
    const parsed = JSON.parse(r.raw);
    if (!isValidCatalog(parsed)) throw new Error('schema');
    state.catalog = parsed; // пустой products НЕ восстанавливаем начальными товарами
    return { status: 'ready', justSeeded: false };
  } catch (e) { state.catalogIssue = 'corrupt'; state.catalog = null; return { status: 'corrupt' }; }
}
export function commitCatalog(next) {
  if (!isValidCatalog(next)) return { ok: false, reason: 'validation' };
  if (!writeJSON(KEYS.catalog, next).ok) return { ok: false, reason: 'write' };
  state.catalog = next; state.catalogIssue = null; return { ok: true };
}
export function commitCart(next) {
  if (!writeJSON(KEYS.cart, next).ok) return { ok: false };
  state.cart = next; return { ok: true };
}
export function commitOrders(next) {
  if (!Array.isArray(next) || !next.every(isValidOrder)) return { ok: false, reason: 'validation' };
  if (!writeJSON(KEYS.orders, next).ok) return { ok: false, reason: 'write' };
  state.orders = next; state.ordersIssue = false; return { ok: true };
}
export function commitBank(next) {
  if (!isValidBank(next)) return { ok: false, reason: 'validation' };
  if (!writeJSON(KEYS.bank, next).ok) return { ok: false, reason: 'write' };
  state.bank = next; state.bankIssue = null; return { ok: true };
}
export function commitOrderAdmin(next) {
  if (!isValidOrderAdmin(next)) return { ok: false, reason: 'validation' };
  if (!writeJSON(KEYS.orderAdmin, next).ok) return { ok: false, reason: 'write' };
  state.orderAdmin = next; state.orderAdminIssue = false; return { ok: true };
}
export function commitProfile(p) {
  if (!writeJSON(KEYS.profile, p).ok) return { ok: false };
  state.profile = p; return { ok: true };
}
export function linkProfile(p) { // привязка Google: вход выполняется даже при ошибке записи
  const ok = writeJSON(KEYS.profile, p).ok;
  state.profile = p; return { ok };
}
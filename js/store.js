// ===== store.js — единое состояние приложения: загрузка, чтение и подтверждённые изменения.
// Изменение = подготовить → проверить → записать через storage → только потом заменить в памяти. =====
import { KEYS, ALL_CATEGORY, START_CATEGORIES } from './constants.js';                        // ключи и стартовые значения
import { readRaw, readJSON, writeJSON } from './storage.js';                                  // единственный доступ к localStorage
import { isValidCatalog, isValidBank, isValidOrder, isValidOrderAdmin, safePicture } from './validators.js'; // проверки перед записью

// постоянные данные приложения (восстанавливаются из localStorage)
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

// ---- чтение: геттеры ничего не создают и не меняют ----
export const getSession = () => session;                                   // временная сессия интерфейса
export const getProfile = () => state.profile;                             // профиль или null
export const isLoggedIn = () => state.isLoggedIn;                          // выполнен ли вход
export const isAdmin = () => state.isAdmin;                                // включён ли админ-режим
export const getCatalog = () => state.catalog;                             // {products, categories, nextProductId}
export const getProducts = () => state.catalog ? state.catalog.products : []; // товары, включая архивные
export const getCatalogIssue = () => state.catalogIssue;                   // 'corrupt' или null
export const getSeedProducts = () => state.seedProducts;                   // посев из products.json
export const getCart = () => state.cart;                                   // [{productId, quantity}]
export const getOrders = () => state.orders;                               // все заказы со снимками
export const getOrdersIssue = () => state.ordersIssue;                     // повреждён ли os_orders
export const getBank = () => state.bank;                                   // счета и операции
export const getBankIssue = () => state.bankIssue;                         // 'corrupt' или null
export const getOrderAdmin = () => state.orderAdmin;                       // стадии заказов
export const getOrderAdminIssue = () => state.orderAdminIssue;             // повреждён ли os_order_admin
export const isFxOn = () => state.fxOn;                                    // включены ли анимации

// поиск товара по ID (здесь, чтобы cart/orders/admin не импортировали catalog)
export function getProductById(id) {
  const list = getProducts();
  for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
  return null;
}

// ---- временные состояния ----
export function setSession(patch) { Object.assign(session, patch); } // обновить фильтры/вкладки/drawer
export function setAuth(on) { state.isLoggedIn = !!on; }             // вход/выход, в хранилище не пишется
export function setAdmin(on) { state.isAdmin = !!on; }               // админ-режим, сбрасывается перезагрузкой
export function setSeedProducts(list) { state.seedProducts = list; } // запомнить посев для пересоздания
export function setCartMemory(list) { state.cart = list; }           // только загрузка/санитизация, без записи
export function setFx(on) { state.fxOn = !!on; writeJSON(KEYS.fx, state.fxOn); } // эффекты сохраняются в os_fx

// ---- загрузка ключей: возвращают текст предупреждения или null ----

// читает os_profile и нормализует поля (email в нижний регистр, аватар через safePicture)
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

// читает заказы; при порче ставит ordersIssue и НЕ трогает сохранённые данные
export function loadOrders() {
  state.ordersIssue = false; state.orders = [];
  const r = readRaw(KEYS.orders);
  if (!r.ok) { state.ordersIssue = true; return null; }
  if (r.raw === null) return null; // ключа нет — это не повреждение
  try {
    const o = JSON.parse(r.raw);
    if (!Array.isArray(o) || !o.every(isValidOrder)) throw new Error('schema');
    state.orders = o; return null;
  } catch (e) {
    state.ordersIssue = true;
    return 'os_orders повреждён — история и аналитика заблокированы, данные не изменены';
  }
}

// читает банк; повреждённый банк НЕ заменяем стартовыми счетами
export function loadBank() {
  state.bank = null; state.bankIssue = null;
  const r = readRaw(KEYS.bank);
  if (!r.ok) { state.bankIssue = 'corrupt'; return; }
  if (r.raw === null) return;
  try {
    const b = JSON.parse(r.raw);
    if (isValidBank(b)) state.bank = b; else state.bankIssue = 'corrupt';
  } catch (e) { state.bankIssue = 'corrupt'; }
}

// читает стадии заказов; при порче блокирует их, запись не перезаписывается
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

// читает настройку эффектов (по умолчанию включены)
export function loadFx() {
  const r = readJSON(KEYS.fx);
  if (!r.ok) return 'Данные «os_fx» повреждены и не были изменены';
  if (!r.missing) state.fxOn = r.value !== false;
  return null;
}

// кладёт сырую корзину в память; корзина санитизируется в cart.js после готовности каталога
export function loadCartRaw() {
  const r = readJSON(KEYS.cart);
  if (!r.ok) { state.cart = []; return r.reason === 'access' ? 'Хранилище недоступно: os_cart' : 'Данные «os_cart» повреждены и не были изменены'; }
  state.cart = (!r.missing && Array.isArray(r.value)) ? r.value : [];
  return null;
}

// общий запуск загрузки: профиль, заказы, банк, стадии, эффекты → список предупреждений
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

// загружает os_catalog или сеет его при отсутствии ключа; возвращает status/justSeeded/writeOk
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

// каталог: проверка → запись → замена в памяти
export function commitCatalog(next) {
  if (!isValidCatalog(next)) return { ok: false, reason: 'validation' };
  if (!writeJSON(KEYS.catalog, next).ok) return { ok: false, reason: 'write' };
  state.catalog = next; state.catalogIssue = null; return { ok: true };
}

// корзина: сначала запись, потом память
export function commitCart(next) {
  if (!writeJSON(KEYS.cart, next).ok) return { ok: false };
  state.cart = next; return { ok: true };
}

// заказы: проверка каждого заказа → запись → память
export function commitOrders(next) {
  if (!Array.isArray(next) || !next.every(isValidOrder)) return { ok: false, reason: 'validation' };
  if (!writeJSON(KEYS.orders, next).ok) return { ok: false, reason: 'write' };
  state.orders = next; state.ordersIssue = false; return { ok: true };
}

// банк: проверка целостности → запись → память (при ошибке счета не меняются)
export function commitBank(next) {
  if (!isValidBank(next)) return { ok: false, reason: 'validation' };
  if (!writeJSON(KEYS.bank, next).ok) return { ok: false, reason: 'write' };
  state.bank = next; state.bankIssue = null; return { ok: true };
}

// стадии заказов: проверка → запись → память
export function commitOrderAdmin(next) {
  if (!isValidOrderAdmin(next)) return { ok: false, reason: 'validation' };
  if (!writeJSON(KEYS.orderAdmin, next).ok) return { ok: false, reason: 'write' };
  state.orderAdmin = next; state.orderAdminIssue = false; return { ok: true };
}

// профиль: запись → память (используется при регистрации/создании через Google)
export function commitProfile(p) {
  if (!writeJSON(KEYS.profile, p).ok) return { ok: false };
  state.profile = p; return { ok: true };
}

// привязка Google: вход выполняется даже при ошибке записи
export function linkProfile(p) {
  const ok = writeJSON(KEYS.profile, p).ok;
  state.profile = p; return { ok };
}
'use strict';
console.info('Online Shopping v6.0 — script.js подключён');

// ===== Константы =====
const KEYS = {
  profile: 'os_profile', catalog: 'os_catalog', cart: 'os_cart', orders: 'os_orders',
  bank: 'os_bank', orderAdmin: 'os_order_admin', fx: 'os_fx'
};
const BANK_START = { debit: 10000, limit: 30000 };
const CREDIT_RATE = 0.10;
const TX_TYPES = ['TOP_UP', 'CREDIT_TO_DEBIT', 'DEBIT_TO_CREDIT', 'PAYMENT_DEBIT', 'PAYMENT_CREDIT'];
const PAY_TYPES = ['PAYMENT_DEBIT', 'PAYMENT_CREDIT'];
const STAGES = ['NEW', 'PROCESSING', 'SHIPPED', 'COMPLETED'];
const NEXT_STAGE = { NEW: 'PROCESSING', PROCESSING: 'SHIPPED', SHIPPED: 'COMPLETED' };
const NEXT_LABEL = { NEW: 'В обработку →', PROCESSING: 'Отправить →', SHIPPED: 'Завершить ✓' };
const STAGE_META = {
  NEW: { label: 'Новый', cls: 'new' }, PROCESSING: { label: 'В обработке', cls: 'processing' },
  SHIPPED: { label: 'Отправлен', cls: 'shipped' }, COMPLETED: { label: 'Завершён', cls: 'completed' }
};
const START_CATEGORIES = ['Электроника', 'Одежда', 'Дом'];
const CAT_HUE_MAP = { 'Электроника': 'cyan', 'Одежда': 'magenta', 'Дом': 'lime' };
const CAT_HUES = ['amber', 'violet', 'teal', 'cyan', 'magenta', 'lime'];
const HUES = ['cyan', 'magenta', 'lime', 'amber', 'violet', 'teal'];
const MAX_QTY = 999;
const TX_META = {
  TOP_UP:          { label: 'Пополнение Debit',           cls: 'tx--topup', sign: '+', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 8.5v7M8.5 12h7"/></svg>' },
  CREDIT_TO_DEBIT: { label: 'Credit → Debit',             cls: 'tx--c2d',   sign: '+', icon: '<svg viewBox="0 0 24 24"><path d="M7 4 3.5 7.5 7 11M3.5 7.5H17M17 13l3.5 3.5L17 21M20.5 16.5H7"/></svg>' },
  DEBIT_TO_CREDIT: { label: 'Debit → Credit · погашение', cls: 'tx--d2c',   sign: '−', icon: '<svg viewBox="0 0 24 24"><path d="M17 4l3.5 3.5L17 11M20.5 7.5H7M7 13l-3.5 3.5L7 21M3.5 16.5H17"/></svg>' },
  PAYMENT_DEBIT:   { label: 'Оплата заказа · Debit',      cls: 'tx--payd',  sign: '−', icon: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6.5" width="19" height="11" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 12h.1M18 12h.1"/></svg>' },
  PAYMENT_CREDIT:  { label: 'Оплата заказа · Credit',     cls: 'tx--payc',  sign: '−', icon: '<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h5"/></svg>' }
};
const TOAST_ICONS = {
  success: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 5-5.5"/></svg>',
  error:   '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.1"/></svg>',
  warn:    '<svg viewBox="0 0 24 24"><path d="M12 3.5 21.5 20h-19L12 3.5Z"/><path d="M12 10v4M12 17v.1"/></svg>',
  info:    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.1"/></svg>'
};
const TRASH_SVG = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6.5 7l1 12a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-12M10 11v6M14 11v6"/></svg>';
const EDIT_SVG  = '<svg viewBox="0 0 24 24"><path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17l-1 4z"/><path d="m13.5 6.5 3 3"/></svg>';
const ARCH_SVG  = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/></svg>';
const REST_SVG  = '<svg viewBox="0 0 24 24"><path d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/><path d="M4 21h16"/></svg>';
const GOOGLE_G  = '<svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

// ===== Google OAuth =====
const GOOGLE_CLIENT_ID = '609622089518-8fmifbqqllp4o6r8d5582msur79tklpa.apps.googleusercontent.com';
const GSI_SRC = 'https://accounts.google.com/gsi/client';

// ===== Состояние =====
let seedProducts = null;          // посев из products.json (только первый запуск / явное пересоздание)
let catalog = null;               // {products, categories, nextProductId}
let catalogIssue = null;          // 'corrupt' | null
let catalogJustSeeded = false;
let products = [];                // ссылка на catalog.products (включая архивные)
let cart = [];
let orders = [];
let ordersIssue = false;
let profile = null;
let isLoggedIn = false;
let isAdmin = false;              // временный флаг, НЕ хранится в localStorage
let bank = null;
let bankIssue = null;             // 'corrupt' | null
let foreignArm = false;
let orderAdmin = [];
let orderAdminIssue = false;
let txFilter = 'all';
let fxOn = true;
let selectedCategory = 'Все товары';
let sortDirection = 'none';
let searchQuery = '';
let priceMin = null, priceMax = null;
let currentView = 'catalog';
let drawerProduct = null, drawerQty = 1;
let isSubmitting = false;
let lastFocus = null, scrimTimer = null;
let lastCreatedOrderId = null;
let gsiPromise = null, gsiState = 'idle', gsiError = '', gsiInitId = '';
let resizeTimer = null;
let adminTab = 'products';
let apSearchQ = '', apStateFilter = 'all';
let apfEditId = null;
let acRenameTarget = null;
let adminPayFilter = 'all', adminStageFilter = 'all';
let confirmCb = null, confirmLastFocus = null;

// ===== DOM =====
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const catalogGrid = $('#catalog-grid'), counter = $('#counter');
const catalogStatus = $('#catalog-status'), catalogError = $('#catalog-error'), catalogErrorText = $('#catalog-error-text');
const categoryChips = $('#category-chips');
const btnSortAsc = $('#btn-sort-asc'), btnSortDesc = $('#btn-sort-desc');
const sortButtons = [btnSortAsc, btnSortDesc];
const searchInput = $('#search-input'), priceMinInput = $('#price-min'), priceMaxInput = $('#price-max'), productIdInput = $('#product-id-input');
const cartBadge = $('#cart-badge'), cartItems = $('#cart-items'), cartBlocked = $('#cart-blocked'), cartCatalogWarn = $('#cart-catalog-warn');
const cartPositions = $('#cart-positions'), cartUnits = $('#cart-units'), cartTotal = $('#cart-total'), btnClearCart = $('#btn-clear-cart');
const checkoutBody = $('#checkout-body'), checkoutSuccess = $('#checkout-success'), checkoutForm = $('#checkout-form');
const checkoutItems = $('#checkout-items'), checkoutTotal = $('#checkout-total'), checkoutCount = $('#checkout-count'), checkoutError = $('#checkout-error');
const recipientName = $('#recipient-name'), deliveryAddress = $('#delivery-address'), btnConfirm = $('#btn-confirm');
const accountAuth = $('#account-auth'), accountProfile = $('#account-profile');
const loginForm = $('#login-form'), loginEmail = $('#login-email'), loginError = $('#login-error'), loginHint = $('#login-hint');
const registerForm = $('#register-form'), regName = $('#reg-name'), regEmail = $('#reg-email'), registerError = $('#register-error'), registerNotice = $('#register-notice');
const historyLocked = $('#history-locked'), historyBody = $('#history-body'), historyList = $('#history-list'), historyCount = $('#history-count'), historyBankWarn = $('#history-bank-warn');
const drawer = $('#drawer'), drawerScrim = $('#drawer-scrim'), toastsBox = $('#toasts');
const bankLocked = $('#bank-locked'), bankIssueBox = $('#bank-issue'), bankBody = $('#bank-body');
const bankIssueTitle = $('#bank-issue-title'), bankIssueText = $('#bank-issue-text');
const btnBankReread = $('#btn-bank-reread'), btnBankCreate = $('#btn-bank-create');
const debitValue = $('#debit-value'), debitTopups = $('#debit-topups'), debitPaid = $('#debit-paid');
const creditAvail = $('#credit-avail'), gaugeFill = $('#gauge-fill'), gaugeDebt = $('#gauge-debt'), gaugeLimit = $('#gauge-limit'), gaugePct = $('#gauge-pct');
const topupForm = $('#topup-form'), topupAmount = $('#topup-amount'), topupError = $('#topup-error'), topupPreview = $('#topup-preview');
const borrowForm = $('#borrow-form'), borrowAmount = $('#borrow-amount'), borrowError = $('#borrow-error'), borrowPreview = $('#borrow-preview');
const repayForm = $('#repay-form'), repayAmount = $('#repay-amount'), repayError = $('#repay-error'), repayPreview = $('#repay-preview');
const txCount = $('#tx-count'), txInterest = $('#tx-interest'), txFilters = $('#tx-filters'), txList = $('#tx-list');
const bankStrip = $('#bank-strip'), bankStripWarn = $('#bank-strip-warn');
const stripDebit = $('#strip-debit'), stripCredit = $('#strip-credit'), stripDebt = $('#strip-debt');
const views = { catalog: $('#view-catalog'), cart: $('#view-cart'), checkout: $('#view-checkout'), account: $('#view-account'), bank: $('#view-bank'), history: $('#view-history'), admin: $('#view-admin') };
const gSlots = [
  { slot: $('#gsi-login-slot'), btn: $('#gsi-login'), skel: $('#gsi-login-skel'), fail: $('#gsi-login-fail'), text: 'continue_with' },
  { slot: $('#gsi-register-slot'), btn: $('#gsi-register'), skel: $('#gsi-register-skel'), fail: $('#gsi-register-fail'), text: 'signup_with' }
];
const btnAdmin = $('#btn-admin'), navAdmin = $('#nav-admin'), btnAdminToggle = $('#btn-admin-toggle'), adminToggleLabel = $('#admin-toggle-label');
const adminSubnav = $('#admin-subnav');
const snbProducts = $('#snb-products'), snbCategories = $('#snb-categories'), snbOrders = $('#snb-orders'), snbPaid = $('#snb-paid');
const adminIssue = $('#admin-issue'), adminIssueTitle = $('#admin-issue-title'), adminIssueText = $('#admin-issue-text');
const btnAdminReread = $('#btn-admin-reread'), btnAdminRecreate = $('#btn-admin-recreate');
const tabPanels = { products: $('#admin-tab-products'), categories: $('#admin-tab-categories'), orders: $('#admin-tab-orders'), analytics: $('#admin-tab-analytics') };
const apSearch = $('#ap-search'), apState = $('#ap-state'), apSort = $('#ap-sort'), apCount = $('#ap-count'), apTableBody = $('#ap-table-body');
const adminProductForm = $('#admin-product-form'), apfTitle = $('#apf-title'), apfIdchip = $('#apf-idchip');
const apLookupId = $('#ap-lookup-id'), apfName = $('#apf-name'), apfCategory = $('#apf-category'), apfPrice = $('#apf-price'), apfEmoji = $('#apf-emoji');
const apfError = $('#apf-error'), btnApfCancel = $('#btn-apf-cancel'), btnApfSubmit = $('#btn-apf-submit');
const acAddForm = $('#ac-add-form'), acName = $('#ac-name'), acAddError = $('#ac-add-error'), acList = $('#ac-list'), acCount = $('#ac-count');
const acRename = $('#ac-rename'), acRenameLabel = $('#ac-rename-label'), acRenameForm = $('#ac-rename-form'), acRenameInput = $('#ac-rename-input'), acRenameError = $('#ac-rename-error');
const aoPayFilters = $('#ao-pay-filters'), aoStageFilter = $('#ao-stage-filter'), aoCount = $('#ao-count'), aoList = $('#ao-list'), aoBankWarn = $('#ao-bank-warn');
const analyticsBody = $('#analytics-body'), anRating = $('#an-rating'), anRatingEmpty = $('#an-rating-empty'), anPaySplit = $('#an-pay-split');

// ===== Утилиты =====
function formatPrice(price) {
  if (!Number.isFinite(price)) return '— ₽';
  const digits = String(Math.trunc(Math.abs(price)));
  let result = '', count = 0;
  for (let i = digits.length - 1; i >= 0; i--) {
    result = digits[i] + result; count++;
    if (count % 3 === 0 && i > 0) result = ' ' + result;
  }
  return (price < 0 ? '−' : '') + result + ' ₽';
}
function formatMoney2(n) { // средний чек: до 2 знаков после запятой
  if (!Number.isFinite(n)) return '— ₽';
  const r = Math.round(n * 100) / 100;
  const int = Math.trunc(r);
  const frac = Math.round((r - int) * 100);
  let s = formatPrice(int);
  if (frac > 0) {
    let f = String(frac).padStart(2, '0');
    if (f.endsWith('0')) f = f.slice(0, 1);
    s = s.slice(0, -2) + ',' + f + ' ₽';
  }
  return s;
}
function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso || '');
  return d.toLocaleString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function esc(v) { return String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function normCat(s) { return String(s).trim().toLowerCase(); }
function findProductById(id) { for (let i = 0; i < products.length; i++) if (products[i].id === id) return products[i]; return null; }
function emojiOf(productId) { const p = findProductById(productId); return p ? p.emoji : '📦'; }
function hueOf(p) { return p && HUES.includes(p.hue) ? p.hue : 'amber'; }
function catHue(cat, idx) {
  if (CAT_HUE_MAP[cat]) return CAT_HUE_MAP[cat];
  const p = products.find((x) => x.category === cat);
  if (p) return hueOf(p);
  return CAT_HUES[idx % CAT_HUES.length];
}
function popEl(el) { if (!el) return; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
function flashEl(el) {
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: fxOn ? 'smooth' : 'auto' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1800);
}
function flashRow(id) {
  const tr = $('#ap-row-' + id);
  if (!tr) return;
  tr.classList.remove('rowflash'); void tr.offsetWidth; tr.classList.add('rowflash');
  setTimeout(() => tr.classList.remove('rowflash'), 1600);
}
function inIframe() { try { return window.self !== window.top; } catch (_) { return true; } }
function isBadOrigin() { return location.protocol === 'file:' || location.origin === 'null'; }
function bankForeign() { return !!(bank && profile && bank.userEmail !== profile.email); }
function paymentKnown() { return !ordersIssue && bankIssue !== 'corrupt' && !bankForeign(); }

// ===== Эффекты =====
function applyFx() {
  document.body.classList.toggle('fx-off', !fxOn);
  document.documentElement.style.scrollBehavior = fxOn ? '' : 'auto';
  const btn = $('#btn-fx');
  btn.classList.toggle('is-off', !fxOn);
  btn.setAttribute('aria-pressed', String(fxOn));
  btn.title = fxOn ? 'Отключить анимации (для слабых ПК)' : 'Включить анимации';
  $('#fx-label').textContent = fxOn ? 'Эффекты: вкл' : 'Эффекты: выкл';
}
function toggleFx() {
  fxOn = !fxOn;
  writeJSON(KEYS.fx, fxOn);
  applyFx();
  toast(fxOn ? 'Анимации включены' : 'Анимации отключены — режим экономии ресурсов', 'info');
}

// ===== Тосты, ошибки форм, confirm-модал =====
function toast(text, type = 'info', action = null) {//показывает всплывающее уведомление
  const duration = action ? 6000 : 4200;
  const el = document.createElement('div');
  el.className = 'toast toast--' + type;
  el.innerHTML = '<span class="toast__icon">' + (TOAST_ICONS[type] || TOAST_ICONS.info) + '</span><div class="toast__text"></div>' +
    (action ? '<button class="toast__action" type="button"></button>' : '') +
    '<button class="toast__close" type="button">✕</button><i class="toast__bar" style="animation-duration:' + duration + 'ms"></i>';
  el.querySelector('.toast__text').textContent = text;
  let timer = null;
  function dismiss() { clearTimeout(timer); if (!el.isConnected) return; el.classList.add('out'); setTimeout(() => el.remove(), 240); }
  if (action) { const b = el.querySelector('.toast__action'); b.textContent = action.label; b.addEventListener('click', () => { action.fn(); dismiss(); }); }
  el.querySelector('.toast__close').addEventListener('click', dismiss);
  toastsBox.appendChild(el);
  while (toastsBox.children.length > 4) toastsBox.firstChild.remove();
  timer = setTimeout(dismiss, duration);
}
function showFormError(box, msg) { if (!box) { toast(msg, 'error'); return; } box.querySelector('.form-error__text').textContent = msg; box.hidden = false; }
function hideFormError(box) { if (box) box.hidden = true; }
function openConfirm(o) {
  confirmCb = o.onOk || null;
  $('#confirm-title').textContent = o.title;
  $('#confirm-text').textContent = o.text;
  const ok = $('#btn-confirm-ok');
  ok.textContent = o.okLabel || 'Подтвердить';
  ok.className = 'btn ' + (o.danger ? 'btn--danger' : 'btn--primary');
  confirmLastFocus = document.activeElement;
  const m = $('#confirm-modal');
  m.hidden = false;
  requestAnimationFrame(() => m.classList.add('is-open'));
  document.body.classList.add('no-scroll');
  $('#btn-confirm-cancel').focus();
}
function closeConfirm() {
  const m = $('#confirm-modal');
  if (m.hidden) return;
  m.classList.remove('is-open');
  setTimeout(() => { m.hidden = true; }, 200);
  confirmCb = null;
  if (!drawer.classList.contains('is-open')) document.body.classList.remove('no-scroll');
  if (confirmLastFocus && confirmLastFocus.isConnected) confirmLastFocus.focus();
}

// ===== localStorage: чтение/запись с проверкой =====
function storageProbe() { //проверяет доступность localStorage
  try { const k = '__os_probe__'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; }
  catch (e) { return false; }
}
function readRaw(key) { //безопасно читает сырую строку из localStorage
  try { return { ok: true, raw: localStorage.getItem(key) }; }
  catch (e) { return { ok: false, raw: null }; }
}
function readJSON(key, fallback) { //читает и парсит JSON с запасным значением
  const r = readRaw(key);
  if (!r.ok) { toast('Хранилище недоступно: ' + key, 'warn'); return fallback; }
  if (r.raw === null) return fallback;
  try { return JSON.parse(r.raw); }
  catch (e) { toast('Данные «' + key + '» повреждены и не были изменены', 'warn'); return fallback; }
}
function writeJSON(key, value, silent = false) { //записывает данные, возвращает успех
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch (e) { if (!silent) toast('Не удалось сохранить ' + key, 'error'); return false; }
}

// ===== Валидаторы моделей =====
function isValidOrder(o) { //проверяет структуру заказа
  return o && Number.isSafeInteger(o.id) && o.id > 0 && typeof o.userEmail === 'string' &&
    Array.isArray(o.items) && Number.isSafeInteger(o.total) && o.total > 0 &&
    (o.paymentMethod === 'Debit' || o.paymentMethod === 'Credit');
}
function isValidTx(t, limit) { //проверяет банковскую операцию
  return t && Number.isSafeInteger(t.id) && t.id > 0 &&
    typeof t.createdAt === 'string' && TX_TYPES.includes(t.type) &&
    Number.isSafeInteger(t.amount) && t.amount > 0 &&
    Number.isSafeInteger(t.interest) && t.interest >= 0 &&
    (t.orderId === null || Number.isSafeInteger(t.orderId)) &&
    Number.isSafeInteger(t.debitAfter) && t.debitAfter >= 0 &&
    Number.isSafeInteger(t.debtAfter) && t.debtAfter >= 0 && t.debtAfter <= limit;
}
function isValidBank(b) { //проверяет целостность банка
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
function isValidCatalog(c) { //проверяет целостность каталога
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
function isValidOrderAdmin(a) { //проверяет записи стадий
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
function safePicture(u) { return (typeof u === 'string' && /^https:\/\/[a-z0-9.-]*googleusercontent.com\//i.test(u)) ? u : ''; }

// ===== Загрузка профиля / заказов / настроек =====
function loadProfile() { //загружает профиль из os_profile
  const p = readJSON(KEYS.profile, null);
  profile = (p && typeof p.name === 'string' && typeof p.email === 'string')
    ? {
      name: p.name, email: p.email.toLowerCase(),
      provider: p.provider === 'google' ? 'google' : 'local',
      googleSub: typeof p.googleSub === 'string' ? p.googleSub : '',
      picture: safePicture(p.picture),
      emailVerified: p.emailVerified === true
    }
    : null;
}
function loadOrders() { //загружает заказы; при порче ставит ordersIssue
  ordersIssue = false;
  const r = readRaw(KEYS.orders);
  if (!r.ok) { ordersIssue = true; orders = []; return; }
  if (r.raw === null) { orders = []; return; }
  try {
    const o = JSON.parse(r.raw);
    if (!Array.isArray(o) || !o.every(isValidOrder)) throw new Error('schema');
    orders = o;
  } catch (e) {
    ordersIssue = true; orders = [];
    toast('os_orders повреждён — история и аналитика заблокированы, данные не изменены', 'warn');
  }
}
function loadOrderAdmin() { //загружает стадии; при порче блокирует их
  orderAdminIssue = false;
  const r = readRaw(KEYS.orderAdmin);
  if (!r.ok) { orderAdminIssue = true; orderAdmin = []; return; }
  if (r.raw === null) { orderAdmin = []; return; }
  try {
    const a = JSON.parse(r.raw);
    if (!isValidOrderAdmin(a)) throw new Error('schema');
    orderAdmin = a;
  } catch (e) {
    orderAdminIssue = true; orderAdmin = [];
    toast('os_order_admin повреждён — стадии заблокированы, данные не перезаписаны', 'warn');
  }
}

// ===== КАТАЛОГ: os_catalog — единый источник =====
function syncProducts() { products = catalog ? catalog.products : []; } //синхронизирует products с catalog
function initCatalogFromStorage() { //загружает или сеет каталог
  catalogIssue = null; catalogJustSeeded = false;
  const r = readRaw(KEYS.catalog);
  if (!r.ok) { catalogIssue = 'corrupt'; catalog = null; syncProducts(); return; }
  if (r.raw === null) {
    if (!seedProducts) { catalog = null; syncProducts(); return; }
    const fresh = {
      products: seedProducts.map((p) => ({ ...p, isArchived: false })),
      categories: START_CATEGORIES.slice(),
      nextProductId: seedProducts.reduce((m, p) => Math.max(m, p.id), 0) + 1 // = 10
    };
    catalog = fresh; catalogJustSeeded = true;
    if (!writeJSON(KEYS.catalog, fresh, true)) toast('Не удалось сохранить os_catalog — каталог работает без постоянного хранения', 'warn');
    syncProducts(); return;
  }
  try {
    const parsed = JSON.parse(r.raw);
    if (!isValidCatalog(parsed)) throw new Error('schema');
    catalog = parsed; // пустой products НЕ восстанавливаем начальными товарами
  } catch (e) { catalogIssue = 'corrupt'; catalog = null; }
  syncProducts();
}
function writeCatalog(next) { //проверяет и сохраняет каталог
  if (!isValidCatalog(next)) { toast('Проверка целостности каталога не пройдена — изменения отменены', 'error'); return false; }
  if (!writeJSON(KEYS.catalog, next, true)) { toast('Ошибка записи os_catalog: изменения не сохранены, прежние данные не тронуты', 'error'); return false; }
  catalog = next; catalogIssue = null; syncProducts();
  return true;
}
function refreshAfterCatalogChange() { //обновляет все разделы после правки каталога
  renderCategoryChips(); updateCatalog(); updateCartUI();
  if (currentView === 'checkout' && !checkoutBody.hidden) renderCheckoutSummary();
  renderHistory(); renderAdmin(); closeDrawer();
}
function requireAdmin() { //проверяет, что включён админ-режим
  if (!isLoggedIn || !profile) { toast('Админ-действия доступны только после учебного входа', 'error'); return false; }
  if (!isAdmin) { toast('Включите режим администратора в кабинете', 'error'); return false; }
  return true;
}
function requireCatalog(errBox) { //проверяет доступность каталога
  if (catalogIssue || !catalog) {
    const m = 'Каталог недоступен: os_catalog повреждён или не загружен. Перечитайте хранилище — данные не изменены.';
    if (errBox) showFormError(errBox, m); else toast(m, 'error');
    return false;
  }
  return true;
}
function setCatalogStatus(mode, text) { catalogStatus.className = 'status status--' + mode; catalogStatus.innerHTML = '<i></i>' + esc(text); }
function renderSkeletons() { // рисует скелетоны загрузки
  let h = '';
  for (let i = 0; i < 6; i++) h += '<div class="card skeleton"><div class="skeleton__art"></div><div class="skeleton__line"></div><div class="skeleton__line"></div></div>';
  catalogGrid.innerHTML = h;
}
function sanitizeCart(raw) { //чинит сохранённую корзину
  if (!Array.isArray(raw)) return [];
  const merged = [];
  for (const it of raw) {
    if (!it || !Number.isInteger(it.productId) || !Number.isInteger(it.quantity) || it.quantity <= 0) continue;
    if (!findProductById(it.productId)) continue; // архивные СОХРАНЯЕМ — помечаем недоступными
    const ex = merged.find((m) => m.productId === it.productId);
    const q = Math.min(MAX_QTY, it.quantity);
    if (ex) ex.quantity = Math.min(MAX_QTY, ex.quantity + q); else merged.push({ productId: it.productId, quantity: q });
  }
  return merged;
}
async function fetchSeed() { //тянет стартовые товары из products.json
  try {
    const res = await fetch('products.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('ожидался массив');
    const valid = data
      .filter((p) => p && Number.isInteger(p.id) && typeof p.name === 'string' && typeof p.category === 'string' && Number.isSafeInteger(p.price) && p.price > 0)
      .map((p) => ({
        id: p.id, name: p.name, category: p.category, price: p.price,
        emoji: typeof p.emoji === 'string' && p.emoji ? p.emoji : '📦',
        hue: typeof p.hue === 'string' && p.hue ? p.hue : 'amber',
        desc: typeof p.desc === 'string' ? p.desc : ''
      }));
    seedProducts = valid.length ? valid : null;
    return null;
  } catch (err) { seedProducts = null; return err; }
}
async function loadCatalog() { //полностью загружает и рисует каталог
  setCatalogStatus('loading', 'загрузка…');
  catalogError.hidden = true;
  renderSkeletons();
  const fetchErr = await fetchSeed();
  initCatalogFromStorage();
  if (catalog) {
    cart = sanitizeCart(readJSON(KEYS.cart, []));
    const active = products.filter((p) => !p.isArchived).length;
    setCatalogStatus('ok', 'os_catalog · ' + products.length + ' товаров · активных ' + active);
    if (catalogJustSeeded) toast('Каталог инициализирован из products.json: ' + products.length + ' товаров, nextProductId = ' + catalog.nextProductId, 'info');
    renderCategoryChips(); updateCatalog(); updateCartUI(); renderHistory(); renderAdmin();
  } else if (catalogIssue) {
    setCatalogStatus('error', 'os_catalog повреждён');
    catalogGrid.innerHTML = ''; counter.textContent = 'Всего товаров: 0';
    catalogErrorText.textContent = 'Запись os_catalog повреждена и НЕ была перезаписана начальными значениями. Откройте админ-панель → «Перечитать os_catalog», либо исправьте JSON в DevTools.';
    catalogError.hidden = false;
    updateCartUI(); renderCategoryChips(); renderAdmin();
  } else {
    setCatalogStatus('error', 'ошибка загрузки');
    catalogGrid.innerHTML = ''; counter.textContent = 'Всего товаров: 0';
    catalogErrorText.textContent = location.protocol === 'file:'
      ? 'Страница открыта как file:// — fetch работает только по HTTP. Запустите Live Server и откройте http://адрес.'
      : 'Не удалось загрузить products.json (' + (fetchErr ? fetchErr.message : 'нет данных') + '), а os_catalog отсутствует. Проверьте, что файл лежит рядом с index.html.';
    catalogError.hidden = false;
    updateCartUI(); renderCategoryChips(); renderAdmin();
  }
}

// ===== Фильтры и сортировка (каталог покупателя — только активные) =====
function renderCategoryChips() { //рисует кнопки категорий
  const cats = catalog ? catalog.categories : [];
  if (selectedCategory !== 'Все товары' && !cats.includes(selectedCategory)) selectedCategory = 'Все товары';
  const active = products.filter((p) => !p.isArchived);
  let h = '<button class="chip-cat' + (selectedCategory === 'Все товары' ? ' is-active' : '') + '" data-cat="Все товары" type="button"><span class="dot dot--all"></span>Все товары <b>' + active.length + '</b></button>';
  cats.forEach((c, i) => {
    h += '<button class="chip-cat' + (selectedCategory === c ? ' is-active' : '') + '" data-cat="' + esc(c) + '" type="button"><span class="dot dot--' + catHue(c, i) + '"></span>' + esc(c) + ' <b>' + active.filter((p) => p.category === c).length + '</b></button>';
  });
  categoryChips.innerHTML = h;
}
function filterBySearch(list, q) { //фильтрует по названию
  if (!q || q.trim() === '') return list;
  const lq = q.toLowerCase().trim(), out = [];
  for (let i = 0; i < list.length; i++) if (list[i].name.toLowerCase().includes(lq)) out.push(list[i]);
  return out;
}
function filterByPrice(list, min, max) { //фильтрует по цене
  const out = [];
  for (let i = 0; i < list.length; i++) { const p = list[i].price; if (min !== null && p < min) continue; if (max !== null && p > max) continue; out.push(list[i]); }
  return out;
}
function getProductsByCategory(cat) { //активные товары категории
  const out = [];
  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    if (p.isArchived) continue; // архив скрыт из каталога покупателя
    if (cat === 'Все товары' || p.category === cat) out.push(p);
  }
  return out;
}
function getFilteredProducts() { return filterByPrice(filterBySearch(getProductsByCategory(selectedCategory), searchQuery), priceMin, priceMax); }
function sortProducts(list, dir) { if (dir === 'asc') list.sort((a, b) => a.price - b.price); else if (dir === 'desc') list.sort((a, b) => b.price - a.price); }
function renderProducts(list) { //рисует карточки товаров
  if (products.length === 0) { catalogGrid.innerHTML = ''; return; }
  if (list.length === 0) {
    catalogGrid.innerHTML = '<div class="card empty empty--grid"><div class="empty__icon">🔍</div><h2 class="empty__title">Товары не найдены</h2><p class="empty__text">Измените запрос или сбросьте фильтры.</p><button class="btn" data-action="reset-filters" type="button">Сбросить фильтры</button></div>';
    return;
  }
  let h = '';
  for (let i = 0; i < list.length; i++) {
    const p = list[i], hue = hueOf(p);
    h += '<article class="card product" style="--i:' + (i % 12) + '">' +
      '<button class="product__art hue-' + hue + '" data-action="details" data-id="' + p.id + '" type="button"><span class="product__emoji">' + esc(p.emoji) + '</span><span class="tag hue-' + hue + '">' + esc(p.category) + '</span><span class="product__id">#' + p.id + '</span></button>' +
      '<div class="product__body"><h3 class="product__name"><button class="linklike" data-action="details" data-id="' + p.id + '" type="button">' + esc(p.name) + '</button></h3>' +
      '<span class="product__price">' + formatPrice(p.price) + '</span>' +
      '<div class="product__actions"><button class="btn btn--ghost btn--sm" data-action="details" data-id="' + p.id + '" type="button">Подробнее</button><button class="btn btn--primary btn--sm" data-action="add" data-id="' + p.id + '" type="button">В корзину</button></div></div></article>';
  }
  catalogGrid.innerHTML = h;
}
function updateCatalog() { const v = getFilteredProducts(); sortProducts(v, sortDirection); renderProducts(v); counter.textContent = 'Всего товаров: ' + v.length; }
function selectCategory(cat) { selectedCategory = cat; renderCategoryChips(); updateCatalog(); }
function selectSort(dir, btn) { sortDirection = dir; sortButtons.forEach((b) => b.classList.remove('is-active')); btn.classList.add('is-active'); updateCatalog(); }
function applyPriceFilter() { //применяет диапазон цен
  const minT = priceMinInput.value.trim(), maxT = priceMaxInput.value.trim();
  let min = null, max = null;
  if (minT !== '') { min = Number(minT); if (!Number.isFinite(min) || min < 0) { toast('Минимальная цена должна быть неотрицательным числом', 'error'); return; } }
  if (maxT !== '') { max = Number(maxT); if (!Number.isFinite(max) || max < 0) { toast('Максимальная цена должна быть неотрицательным числом', 'error'); return; } }
  if (min !== null && max !== null && min > max) { toast('Минимальная цена не может быть больше максимальной', 'error'); return; }
  priceMin = min; priceMax = max; updateCatalog();
}
function applyAllFilters() { searchQuery = searchInput.value; applyPriceFilter(); }
function resetFilters() { //сбрасывает все фильтры
  searchInput.value = ''; priceMinInput.value = ''; priceMaxInput.value = '';
  searchQuery = ''; priceMin = null; priceMax = null; selectedCategory = 'Все товары'; sortDirection = 'none';
  sortButtons.forEach((b) => b.classList.remove('is-active'));
  renderCategoryChips(); updateCatalog();
}

// ===== Drawer =====
function openDrawer(id) { //открывает карточку товара сбоку
  const p = findProductById(id);
  if (!p) { toast('Товар с ID ' + id + ' не найден', 'error'); return; }
  drawerProduct = p; drawerQty = 1;
  const hue = hueOf(p);
  $('#drawer-art').className = 'drawer__art hue-' + hue;
  $('#drawer-emoji').textContent = p.emoji;
  const c = $('#drawer-category'); c.className = 'tag hue-' + hue; c.textContent = p.category;
  $('#drawer-id').textContent = '#' + p.id;
  $('#drawer-name').textContent = p.name;
  $('#drawer-desc').textContent = p.desc || 'Описание появится позже.';
  $('#drawer-price').textContent = formatPrice(p.price);
  $('#drawer-qty').textContent = '1';
  $('#btn-drawer-minus').disabled = true; $('#btn-drawer-plus').disabled = p.isArchived;
  const add = $('#btn-drawer-add');
  add.disabled = p.isArchived;
  add.textContent = p.isArchived ? 'Недоступен · архив' : 'Добавить в корзину';
  $('#drawer-archive-note').hidden = !p.isArchived;
  lastFocus = document.activeElement;
  clearTimeout(scrimTimer); drawerScrim.hidden = false;
  requestAnimationFrame(() => drawerScrim.classList.add('is-open'));
  drawer.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll'); $('#btn-drawer-close').focus();
}
function closeDrawer() { //закрывает карточку
  if (!drawer.classList.contains('is-open')) return;
  drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true');
  drawerScrim.classList.remove('is-open');
  scrimTimer = setTimeout(() => { drawerScrim.hidden = true; }, 300);
  if ($('#confirm-modal').hidden) document.body.classList.remove('no-scroll');
  if (lastFocus && lastFocus.isConnected) lastFocus.focus();
}
function setDrawerQty(q) { //меняет количество в карточке
  drawerQty = Math.min(99, Math.max(1, q));
  $('#drawer-qty').textContent = String(drawerQty);
  $('#btn-drawer-minus').disabled = drawerQty <= 1;
  $('#btn-drawer-plus').disabled = drawerQty >= 99 || (drawerProduct && drawerProduct.isArchived);
}
function showProductDetails() { //открывает товар по введённому ID
  const t = productIdInput.value.trim();
  if (t === '') { toast('Введите ID товара', 'warn'); return; }
  const id = Number(t);
  if (!Number.isSafeInteger(id) || id <= 0) { toast('ID должен быть положительным целым числом', 'error'); return; }
  openDrawer(id);
}

// ===== Корзина =====
function persistCart() { writeJSON(KEYS.cart, cart); } //сохраняет корзину
function bumpBadge() { cartBadge.classList.remove('pop'); void cartBadge.offsetWidth; cartBadge.classList.add('pop'); } //анимирует счётчик корзины
function flashAdded(btn) { const o = btn.innerHTML; btn.classList.add('is-added'); btn.innerHTML = '✓ Добавлено'; setTimeout(() => { btn.classList.remove('is-added'); btn.innerHTML = o; }, 900); }
function getBlockedItems() { //находит недоступные позиции
  const out = [];
  for (const it of cart) { const p = findProductById(it.productId); if (!p || p.isArchived) out.push({ it, p }); }
  return out;
}
function addToCart(id, qty = 1, src = null) { //добавляет товар в корзину
  const p = findProductById(id);
  if (!p) { toast('Товар не найден в каталоге', 'error'); return; }
  if (p.isArchived) { toast('«' + p.name + '» в архиве — покупка недоступна', 'error'); return; }
  const ex = cart.find((i) => i.productId === id);
  if (ex) {
    if (ex.quantity + qty > MAX_QTY) { toast('Максимум ' + MAX_QTY + ' шт. одной позиции', 'warn'); return; }
    ex.quantity += qty;
  } else cart.push({ productId: id, quantity: qty });
  persistCart(); updateCartUI(); bumpBadge();
  toast('«' + p.name + '» × ' + qty + ' — в корзине', 'success');
  if (src) flashAdded(src);
}
function changeQuantity(id, d) { //меняет количество позиции
  const p = findProductById(id);
  if (d > 0 && p && p.isArchived) { toast('«' + p.name + '» в архиве — увеличение недоступно', 'warn'); return; }
  for (let i = 0; i < cart.length; i++) if (cart[i].productId === id) {
    const next = cart[i].quantity + d;
    if (next > MAX_QTY) { toast('Максимум ' + MAX_QTY + ' шт. одной позиции', 'warn'); return; }
    cart[i].quantity = next;
    if (cart[i].quantity <= 0) cart.splice(i, 1);
    break;
  }
  persistCart(); updateCartUI();
}
function restoreItems(items) { //восстанавливает позиции («Отменить»)
  for (const it of items) {
    if (!findProductById(it.productId)) continue;
    const ex = cart.find((i) => i.productId === it.productId);
    if (ex) ex.quantity = Math.min(MAX_QTY, ex.quantity + it.quantity);
    else cart.push({ productId: it.productId, quantity: Math.min(MAX_QTY, it.quantity) });
  }
  persistCart(); updateCartUI(); bumpBadge();
}
function removeFromCart(id) { //удаляет позицию
  const idx = cart.findIndex((i) => i.productId === id);
  if (idx === -1) return;
  const removed = { productId: cart[idx].productId, quantity: cart[idx].quantity };
  const p = findProductById(id);
  cart.splice(idx, 1); persistCart(); updateCartUI();
  toast('«' + (p ? p.name : 'ID ' + id) + '» удалён', 'info', { label: 'Отменить', fn: () => restoreItems([removed]) });
}
function clearCart() { //очищает корзину
  if (cart.length === 0) return;
  const snap = cart.map((i) => ({ productId: i.productId, quantity: i.quantity }));
  cart = []; persistCart(); updateCartUI();
  toast('Корзина очищена', 'info', { label: 'Отменить', fn: () => restoreItems(snap) });
}
function getCartStats() { //считает позиции, единицы, сумму
  let positions = 0, units = 0, total = 0, missing = 0;
  for (const it of cart) {
    const p = findProductById(it.productId);
    if (!p) { missing++; continue; }
    positions++; units += it.quantity; total += p.price * it.quantity;
  }
  return { positions, units, total, missing };
}
function updateCartUI() { //перерисовывает корзину и счётчики
  const s = getCartStats();
  const rawUnits = cart.reduce((sum, i) => sum + i.quantity, 0);
  cartBadge.textContent = String(rawUnits); cartBadge.classList.toggle('is-zero', rawUnits === 0);
  const catalogDown = catalogIssue || !catalog;
  cartCatalogWarn.hidden = !catalogDown;
  const blocked = getBlockedItems();
  cartBlocked.hidden = blocked.length === 0 || catalogDown;
  if (blocked.length > 0 && !catalogDown) {
    cartBlocked.textContent = '⚠️ Недоступных позиций: ' + blocked.length + ' (товар в архиве или удалён). Заказ оформить нельзя — удалите эти позиции или восстановите товары в админ-панели.';
  }
  if (cart.length === 0) {
    cartItems.innerHTML = '<div class="empty"><div class="empty__icon">🛒</div><h2 class="empty__title">Корзина пуста</h2><p class="empty__text">Добавьте товары из каталога.</p><button class="btn btn--primary" data-action="go-catalog" type="button">Перейти в каталог</button></div>';
  } else {
    let h = '';
    for (const it of cart) {
      const p = findProductById(it.productId);
      if (!p) {
        h += '<div class="cart-item cart-item--blocked"><div class="thumb hue-amber">📦</div>' +
          '<div class="cart-item__info"><div class="cart-item__name">ID ' + it.productId + ' <span class="blocked-badge">недоступен</span></div>' +
          '<div class="cart-item__unit">товар отсутствует в каталоге</div></div>' +
          '<button class="iconbtn iconbtn--danger" data-action="remove" data-id="' + it.productId + '" aria-label="Удалить" type="button">' + TRASH_SVG + '</button></div>';
        continue;
      }
      const hue = hueOf(p);
      const bad = p.isArchived;
      h += '<div class="cart-item' + (bad ? ' cart-item--blocked' : '') + '"><div class="thumb hue-' + hue + '">' + esc(p.emoji) + '</div>' +
        '<div class="cart-item__info"><div class="cart-item__name">ID ' + p.id + ' · ' + esc(p.name) + (bad ? ' <span class="blocked-badge">🗃️ АРХИВ · недоступен</span>' : '') + '</div><div class="cart-item__unit">' + formatPrice(p.price) + ' / шт</div></div>' +
        '<div class="stepper"><button class="stepper__btn" data-action="dec" data-id="' + p.id + '" type="button">−</button><span class="stepper__qty">' + it.quantity + '</span><button class="stepper__btn" data-action="inc" data-id="' + p.id + '" type="button"' + (bad ? ' disabled' : '') + '>+</button></div>' +
        '<div class="cart-item__total">' + formatPrice(p.price * it.quantity) + '</div>' +
        '<button class="iconbtn iconbtn--danger" data-action="remove" data-id="' + p.id + '" aria-label="Удалить" type="button">' + TRASH_SVG + '</button></div>';
    }
    cartItems.innerHTML = h;
  }
  cartPositions.textContent = String(s.positions); cartUnits.textContent = String(s.units);
  cartTotal.textContent = catalogDown ? '— ₽' : formatPrice(s.total);
  btnClearCart.disabled = cart.length === 0;
  if (currentView === 'checkout' && !checkoutBody.hidden) renderCheckoutSummary();
}

// ===== Навигация и админ-режим =====
function switchView(name) { //переключает разделы
  if (name === 'admin' && !isAdmin) { toast('Админ-панель: войдите и включите режим администратора', 'warn'); name = 'account'; }
  if (!views[name]) return;
  currentView = name;
  for (const k of Object.keys(views)) views[k].classList.toggle('is-active', k === name);
  $$('.nav__btn').forEach((b) => b.classList.toggle('is-active', b.dataset.nav === (name === 'checkout' ? 'cart' : name)));
  if (name === 'account') renderAccount();
  if (name === 'history') renderHistory();
  if (name === 'bank') renderBank();
  if (name === 'cart') updateCartUI();
  if (name === 'admin') renderAdmin();
  closeDrawer(); window.scrollTo(0, 0);
}
function gotoOrder(id) { switchView('history'); requestAnimationFrame(() => flashEl($('#order-' + id))); } //переход к заказу в истории
function gotoTx(id) { txFilter = 'all'; switchView('bank'); requestAnimationFrame(() => flashEl($('#tx-' + id))); } //переход к банковской операции
function updateAdminUI() { //обновляет видимость админ-кнопок
  btnAdmin.hidden = !isLoggedIn;
  btnAdmin.classList.toggle('is-on', isAdmin);
  btnAdmin.setAttribute('aria-pressed', String(isAdmin));
  btnAdmin.title = isAdmin ? 'Выключить режим администратора' : 'Включить режим администратора';
  navAdmin.hidden = !isAdmin;
  btnAdminToggle.classList.toggle('is-on', isAdmin);
  adminToggleLabel.textContent = isAdmin ? 'Админ-режим включён — открыть панель' : 'Режим администратора';
  if (!isAdmin && currentView === 'admin') switchView('account');
  if (isAdmin && currentView === 'admin') renderAdmin();
}
function toggleAdmin() { //включает и выключает админ-режим
  if (!isLoggedIn || !profile) { toast('Сначала выполните учебный вход', 'error'); return; }
  isAdmin = !isAdmin;
  updateAdminUI();
  if (isAdmin) { switchView('admin'); toast('Режим администратора включён (учебная имитация, до выхода/перезагрузки)', 'success'); }
  else { if (currentView === 'admin') switchView('account'); toast('Режим администратора выключен', 'info'); }
}

// ===== Регистрация / вход / выход =====
function updateUserChip() { //обновляет имя в шапке
  const on = isLoggedIn && profile;
  $('#user-chip-label').textContent = on ? profile.name : 'Гость';
  $('#user-chip-dot').classList.toggle('is-on', !!on);
}
function finishAuthUI() { //общий финал после входа
  registerForm.reset(); loginForm.reset();
  hideFormError(loginError); hideFormError(registerError);
  ensureBank();
  updateUserChip(); updateAdminUI(); renderAccount(); renderHistory(); renderBank();
}
function handleRegister(e) { //регистрирует профиль
  e.preventDefault(); hideFormError(registerError);
  if (profile) { showFormError(registerError, 'Профиль уже создан. Войдите по email.'); return; }
  const name = regName.value.trim(), emailRaw = regEmail.value.trim();
  if (name.length < 2) { showFormError(registerError, 'Имя: минимум 2 символа после trim().'); return; }
  if (emailRaw === '' || !regEmail.checkValidity()) { showFormError(registerError, 'Введите корректный email.'); return; }
  const p = { name, email: emailRaw.toLowerCase(), provider: 'local', googleSub: '', picture: '', emailVerified: false };
  if (!writeJSON(KEYS.profile, p)) { showFormError(registerError, 'Не удалось сохранить профиль (os_profile).'); return; }
  profile = p; isLoggedIn = true;
  finishAuthUI(); switchView('account');
  toast('Профиль создан. Добро пожаловать, ' + name + '!', 'success');
}
function handleLogin(e) { //входит по сохранённому профилю
  e.preventDefault(); hideFormError(loginError);
  const raw = loginEmail.value.trim();
  if (raw === '' || !loginEmail.checkValidity()) { showFormError(loginError, 'Введите корректный email.'); return; }
  if (!profile || raw.toLowerCase() !== profile.email) { showFormError(loginError, 'Профиль не найден.'); return; }
  isLoggedIn = true;
  finishAuthUI(); switchView('account');
  toast('Вход выполнен: ' + profile.name, 'success');
}
function handleLogout() { //выходит и сбрасывает режимы
  isLoggedIn = false;
  isAdmin = false; // выход сбрасывает админ-режим
  try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (_) {}
  updateUserChip(); updateAdminUI(); renderAccount(); renderHistory(); renderBank();
  if (currentView === 'admin' || currentView === 'checkout') switchView('catalog');
  toast('Вы вышли. Каталог и корзина доступны.', 'info');
}
function getUserOrders() { return profile ? orders.filter((o) => o.userEmail === profile.email) : []; } //заказы текущего профиля

// ===== GOOGLE OAUTH =====
function isClientId(v) { return typeof v === 'string' && /^[0-9A-Za-z_-]+\.apps\.googleusercontent\.com$/.test(v.trim()) && v.trim().length > 30; }
function getGoogleClientId() { return isClientId(GOOGLE_CLIENT_ID) ? GOOGLE_CLIENT_ID.trim() : ''; }
function decodeJwtPayload(jwt) { //декодирует токен Google
  const parts = String(jwt).split('.');
  if (parts.length !== 3) throw new Error('некорректный формат токена');
  const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder('utf-8').decode(bytes));
}
function validateIdToken(p, clientId) { //проверяет токен
  const iss = String(p.iss || '');
  if (iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') throw new Error('неверный издатель токена');
  if (p.aud !== clientId) throw new Error('токен выдан для другого Client ID');
  if (!Number.isFinite(p.exp) || p.exp * 1000 < Date.now() - 60000) throw new Error('токен истёк — повторите вход');
  if (!p.email) throw new Error('Google не вернул email');
  if (p.email_verified !== true && p.email_verified !== 'true') throw new Error('email Google не подтверждён');
}
function applyGoogleProfile(g) { //создаёт/привязывает профиль из Google
  const picture = safePicture(g.picture);
  if (profile && profile.email !== g.email) {
    toast('На устройстве уже есть профиль ' + profile.email + '. Один профиль: войдите по его email или используйте Google-аккаунт с тем же адресом.', 'error');
    switchView('account'); return;
  }
  if (!profile) {
    const p = { name: g.name.length >= 2 ? g.name : 'Пользователь Google', email: g.email, provider: 'google', googleSub: g.sub, picture, emailVerified: true };
    if (!writeJSON(KEYS.profile, p)) { toast('Не удалось сохранить профиль (os_profile).', 'error'); return; }
    profile = p; isLoggedIn = true;
    finishAuthUI(); switchView('account');
    toast('Профиль создан через Google OAuth: ' + p.name, 'success');
    return;
  }
  const linked = { ...profile, provider: 'google', googleSub: g.sub, picture: picture || profile.picture || '', emailVerified: true };
  const saved = writeJSON(KEYS.profile, linked, true);
  profile = linked; isLoggedIn = true;
  finishAuthUI(); switchView('account');
  toast(saved ? 'Вход через Google выполнен: ' + profile.name : 'Вход выполнен; привязку Google сохранить не удалось', saved ? 'success' : 'warn');
}
function handleGoogleCredential(response) { //обрабатывает ответ Google
  try {
    if (!response || !response.credential) throw new Error('пустой ответ Google');
    const p = decodeJwtPayload(response.credential);
    validateIdToken(p, getGoogleClientId());
    applyGoogleProfile({
      name: String(p.name || p.given_name || String(p.email).split('@')[0]).trim(),
      email: String(p.email).toLowerCase(),
      picture: typeof p.picture === 'string' ? p.picture : '',
      sub: String(p.sub || '')
    });
  } catch (e) { toast('Google-вход не выполнен: ' + e.message, 'error'); }
}
function loadScriptOnce(src, timeoutMs) { //подгружает скрипт с таймаутом
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = true;
    const t = setTimeout(() => { s.remove(); reject(new Error('timeout')); }, timeoutMs);
    s.onload = () => { clearTimeout(t); if (window.google && google.accounts && google.accounts.id) resolve(); else reject(new Error('sdk')); };
    s.onerror = () => { clearTimeout(t); s.remove(); reject(new Error('network')); };
    document.head.appendChild(s);
  });
}
function ensureGsi() { //гарантирует загрузку Google SDK
  if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
  if (gsiPromise) return gsiPromise;
  gsiPromise = (async () => {
    if (!navigator.onLine) throw new Error('offline');
    try { await loadScriptOnce(GSI_SRC, 9000); }
    catch (e1) { await loadScriptOnce(GSI_SRC + '?hl=ru', 9000); }
  })().catch((e) => { gsiPromise = null; throw e; });
  return gsiPromise;
}
function describeGsiError(err) { //текст ошибки загрузки Google
  if (isBadOrigin()) return 'Google работает только по http(s). Откройте сайт через Live Server (http://localhost:…). Вход по email доступен.';
  if (!navigator.onLine) return 'Нет подключения к интернету. Вход по email доступен.';
  if (inIframe()) return 'Встроенное окно предпросмотра блокирует Google. Откройте приложение в отдельной вкладке. Вход по email доступен.';
  if (err && err.message === 'timeout') return 'Google не ответил вовремя. Проверьте сеть и блокировщики, затем повторите. Вход по email доступен.';
  return 'Не удалось загрузить Google Identity Services (сеть, блокировщик или CSP). Вход по email доступен.';
}
function renderGoogleSlot(s) { //рисует кнопку Google
  const cw = Math.floor(s.slot.clientWidth || 0);
  if (!cw) return;
  const w = Math.max(200, Math.min(400, cw));
  if (s.btn.dataset.rendered === '1' && Math.abs(Number(s.btn.dataset.w || 0) - w) < 8) return;
  s.btn.innerHTML = '';
  google.accounts.id.renderButton(s.btn, { theme: 'outline', size: 'large', shape: 'pill', text: s.text, logo_alignment: 'center', locale: 'ru', width: w });
  s.btn.dataset.rendered = '1'; s.btn.dataset.w = String(w);
}
function updateGoogleSlots() { //обновляет состояния кнопок Google
  if (accountAuth.hidden) return;
  for (const s of gSlots) {
    if (gsiState === 'ready') {
      s.skel.hidden = true; s.fail.hidden = true; s.btn.hidden = false;
      try { renderGoogleSlot(s); }
      catch (e) { gsiState = 'failed'; gsiError = 'Кнопка Google не отрисовалась: ' + e.message + '. Вход по email доступен.'; updateGoogleSlots(); return; }
    } else if (gsiState === 'failed') {
      s.skel.hidden = true; s.btn.hidden = true; s.fail.hidden = false;
      s.fail.querySelector('.gfail__text').textContent = gsiError;
      s.fail.querySelector('[data-gaction="newtab"]').hidden = !inIframe();
    } else { s.skel.hidden = false; s.btn.hidden = true; s.fail.hidden = true; }
  }
}
async function loadGoogle() { //инициализирует вход через Google
  const id = getGoogleClientId();
  if (!id) { gsiState = 'failed'; gsiError = 'Не указан Client ID. Вход по email доступен.'; updateGoogleSlots(); return; }
  if (isBadOrigin()) { gsiState = 'failed'; gsiError = describeGsiError(null); updateGoogleSlots(); return; }
  gsiState = 'loading'; updateGoogleSlots();
  try {
    await ensureGsi();
    if (gsiInitId !== id) {
      google.accounts.id.initialize({ client_id: id, callback: handleGoogleCredential, auto_select: false, cancel_on_tap_outside: true, context: 'signin' });
      gsiInitId = id;
      gSlots.forEach((s) => { s.btn.dataset.rendered = ''; });
    }
    gsiState = 'ready'; gsiError = '';
  } catch (err) { gsiState = 'failed'; gsiError = describeGsiError(err); }
  updateGoogleSlots();
}
function retryGoogle() { //повторяет загрузку Google
  gsiPromise = null; gsiInitId = '';
  gSlots.forEach((s) => { s.btn.dataset.rendered = ''; s.btn.innerHTML = ''; });
  loadGoogle();
}

// ===== БАНК =====
function loadBank() { //загружает банк из os_bank
  bank = null; bankIssue = null;
  const r = readRaw(KEYS.bank);
  if (!r.ok) { bankIssue = 'corrupt'; return; }
  if (r.raw === null) return;
  let parsed = null;
  try { parsed = JSON.parse(r.raw); } catch (e) { bankIssue = 'corrupt'; return; }
  if (!isValidBank(parsed)) { bankIssue = 'corrupt'; return; }
  bank = parsed;
}
function bankStatus() { //статус банка (гость/ошибка/готов)
  if (!isLoggedIn || !profile) return 'guest';
  if (bankIssue === 'corrupt') return 'corrupt';
  if (bank && bank.userEmail !== profile.email) return 'foreign';
  if (!bank) return 'missing';
  return 'ready';
}
function createBankFresh() { //создаёт счета с нуля
  const fresh = { userEmail: profile.email, debitBalance: BANK_START.debit, creditLimit: BANK_START.limit, creditDebt: 0, transactions: [] };
  if (!writeJSON(KEYS.bank, fresh, true)) { toast('Не удалось сохранить os_bank — счета не созданы', 'error'); return; }
  bank = fresh; bankIssue = null; foreignArm = false;
  renderBank(); renderAccount(); renderHistory(); renderAdmin();
  toast('Учебные счета созданы: Debit ' + formatPrice(BANK_START.debit) + ' · лимит ' + formatPrice(BANK_START.limit), 'success');
}
function ensureBank() { if (bankStatus() === 'missing') createBankFresh(); } // создаёт счета, если их нет
function parseAmount(raw) {  //проверяет сумму
  const t = String(raw).trim();
  if (t === '') return { error: 'Введите сумму.' };
  const n = Number(t);
  if (!Number.isFinite(n)) return { error: 'Сумма должна быть числом (NaN и Infinity не принимаются).' };
  if (!Number.isSafeInteger(n)) return { error: 'Только целые безопасные числа рублей — без дробей.' };
  if (n <= 0) return { error: 'Сумма должна быть больше нуля.' };
  return { value: n };
}
function creditInterest(amount) { return Math.round(amount * CREDIT_RATE); } //считает проценты
function computeOperation(b, type, amount) { //считает новые остатки операции
  let debit = b.debitBalance, debt = b.creditDebt, interest = 0;
  const avail = b.creditLimit - debt;
  switch (type) {
    case 'TOP_UP': debit += amount; break;
    case 'CREDIT_TO_DEBIT':
      interest = creditInterest(amount);
      if (amount + interest > avail) return { error: 'Недостаточно доступного кредита: нужно ' + formatPrice(amount + interest) + ' (с процентами ' + formatPrice(interest) + '), доступно ' + formatPrice(avail) + '.' };
      debit += amount; debt += amount + interest;
      break;
    case 'DEBIT_TO_CREDIT':
      if (debt === 0) return { error: 'Задолженности нет — погашать нечего.' };
      if (amount > debt) return { error: 'Сумма больше текущего долга (' + formatPrice(debt) + ').' };
      if (amount > debit) return { error: 'Недостаточно средств на Debit (' + formatPrice(debit) + ').' };
      debit -= amount; debt -= amount;
      break;
    case 'PAYMENT_DEBIT':
      if (amount > debit) return { error: 'Недостаточно средств на Debit: нужно ' + formatPrice(amount) + ', доступно ' + formatPrice(debit) + '.' };
      debit -= amount;
      break;
    case 'PAYMENT_CREDIT':
      interest = creditInterest(amount);
      if (amount + interest > avail) return { error: 'Кредитный лимит превышен: нужно ' + formatPrice(amount + interest) + ' (с процентами ' + formatPrice(interest) + '), доступно ' + formatPrice(avail) + '.' };
      debt += amount + interest;
      break;
    default: return { error: 'Неизвестный тип операции.' };
  }
  if (!Number.isSafeInteger(debit) || debit < 0) return { error: 'Итоговый баланс выходит за допустимый диапазон.' };
  if (!Number.isSafeInteger(debt) || debt < 0 || debt > b.creditLimit) return { error: 'Итоговый долг выходит за допустимый диапазон.' };
  return { debit, debt, interest };
}
function nextTxId(b) { let m = 0; for (const t of b.transactions) if (t.id > m) m = t.id; return m + 1; } //следующий номер операции
function getPaidTxByOrder() { //карта оплаченных заказов
  const map = new Map();
  if (bank && !bankForeign()) for (const t of bank.transactions) if (PAY_TYPES.includes(t.type) && t.orderId !== null) map.set(t.orderId, t);
  return map;
}
function commitBankOp(type, amount, orderId, errBox) { //выполняет банковскую операцию
  const fail = (m) => { if (errBox) showFormError(errBox, m); else toast(m, 'error'); return false; };
  const st = bankStatus();
  if (st === 'guest') return fail('Сначала выполните учебный вход.');
  if (st === 'corrupt') return fail('os_bank повреждён — операции заблокированы, счета не перезаписаны.');
  if (st === 'foreign') return fail('Счета принадлежат другому профилю — операции заблокированы.');
  if (st !== 'ready') return fail('Учебные счета не созданы.');
  if (orderId !== null && getPaidTxByOrder().has(orderId)) return fail('Заказ №' + orderId + ' уже оплачен — повторное списание запрещено.');
  const calc = computeOperation(bank, type, amount);
  if (calc.error) return fail(calc.error);
  const tx = {
    id: nextTxId(bank), createdAt: new Date().toISOString(), type,
    amount, interest: calc.interest, orderId: orderId === null ? null : orderId,
    debitAfter: calc.debit, debtAfter: calc.debt
  };
  const next = { userEmail: bank.userEmail, creditLimit: bank.creditLimit, debitBalance: calc.debit, creditDebt: calc.debt, transactions: bank.transactions.concat([tx]) };
  if (!isValidBank(next)) return fail('Проверка целостности не пройдена — операция отменена.');
  if (!writeJSON(KEYS.bank, next, true)) {
    toast('Ошибка записи os_bank: операция не выполнена', 'error');
    return fail('Не удалось сохранить os_bank. Счета не изменены — попробуйте ещё раз.');
  }
  bank = next;
  renderBank(); renderHistory(); renderAccount(); renderAdmin();
  popEl(debitValue); popEl(creditAvail);
  return true;
}
function handleTopUp(e) { //пополнение
  e.preventDefault(); hideFormError(topupError);
  const p = parseAmount(topupAmount.value);
  if (p.error) { showFormError(topupError, p.error); return; }
  if (commitBankOp('TOP_UP', p.value, null, topupError)) {
    topupForm.reset(); updatePreviews();
    toast('Пополнение выполнено: +' + formatPrice(p.value) + ' на Debit', 'success');
  }
}
function handleBorrow(e) { //перевод Credit в Debit
  e.preventDefault(); hideFormError(borrowError);
  const p = parseAmount(borrowAmount.value);
  if (p.error) { showFormError(borrowError, p.error); return; }
  if (commitBankOp('CREDIT_TO_DEBIT', p.value, null, borrowError)) {
    const i = creditInterest(p.value);
    borrowForm.reset(); updatePreviews();
    toast('Перевод выполнен: +' + formatPrice(p.value) + ' на Debit · проценты ' + formatPrice(i), 'success');
  }
}
function handleRepay(e) { //погашение долга
  e.preventDefault(); hideFormError(repayError);
  const p = parseAmount(repayAmount.value);
  if (p.error) { showFormError(repayError, p.error); return; }
  if (commitBankOp('DEBIT_TO_CREDIT', p.value, null, repayError)) {
    repayForm.reset(); updatePreviews();
    toast('Погашение выполнено: долг уменьшен на ' + formatPrice(p.value), 'success');
  }
}
function payOrder(orderId, errBox) { //оплата заказа
  const fail = (m) => { if (errBox) showFormError(errBox, m); else toast(m, 'error'); };
  if (!isLoggedIn || !profile) { fail('Сначала выполните учебный вход.'); return; }
  if (ordersIssue) { fail('os_orders повреждён — оплата заблокирована.'); return; }
  const o = orders.find((x) => x.id === orderId);
  if (!o || o.userEmail !== profile.email) { fail('Заказ не найден или принадлежит другому профилю.'); return; }
  if (getPaidTxByOrder().has(orderId)) { fail('Заказ №' + orderId + ' уже оплачен — повторное списание запрещено.'); return; }
  if (!Number.isSafeInteger(o.total) || o.total <= 0) { fail('Некорректная сумма в сохранённом заказе.'); return; }
  const type = o.paymentMethod === 'Debit' ? 'PAYMENT_DEBIT' : o.paymentMethod === 'Credit' ? 'PAYMENT_CREDIT' : null;
  if (!type) { fail('Недопустимый способ оплаты в заказе.'); return; }
  if (commitBankOp(type, o.total, orderId, errBox)) {
    toast('Учебная оплата выполнена: заказ №' + orderId + ' · ' + formatPrice(o.total), 'success');
  }
}
function previewFor(type, raw) { //предпросмотр операции
  if (bankStatus() !== 'ready') return { text: '', cls: '' };
  const t = String(raw).trim();
  if (t === '') {
    if (type === 'TOP_UP') return { text: 'Целое число рублей, например 500 или 2500.', cls: '' };
    if (type === 'CREDIT_TO_DEBIT') {
      const avail = bank.creditLimit - bank.creditDebt;
      return avail <= 0 ? { text: 'Доступный кредит исчерпан — сначала погасите долг.', cls: 'is-bad' }
        : { text: 'Разовые проценты 10% сразу входят в долг. Доступно: ' + formatPrice(avail) + '.', cls: '' };
    }
    return bank.creditDebt === 0
      ? { text: 'Задолженности нет — погашение недоступно.', cls: '' }
      : { text: 'Не больше долга (' + formatPrice(bank.creditDebt) + ') и не больше баланса Debit.', cls: '' };
  }
  const p = parseAmount(t);
  if (p.error) return { text: p.error, cls: 'is-bad' };
  const c = computeOperation(bank, type, p.value);
  if (c.error) return { text: c.error, cls: 'is-bad' };
  if (type === 'TOP_UP') return { text: 'Debit после пополнения: ' + formatPrice(c.debit), cls: 'is-ok' };
  if (type === 'CREDIT_TO_DEBIT') return { text: 'Проценты: ' + formatPrice(c.interest) + ' · долг после: ' + formatPrice(c.debt) + ' · доступно: ' + formatPrice(bank.creditLimit - c.debt), cls: 'is-ok' };
  return { text: 'Долг после: ' + formatPrice(c.debt) + ' · Debit после: ' + formatPrice(c.debit), cls: 'is-ok' };
}
function setPreview(el, p) { el.textContent = p.text; el.className = 'op-preview' + (p.cls ? ' ' + p.cls : ''); } //выводит предпросмотр
function updatePreviews() { //обновляет все предпросмотры
  setPreview(topupPreview, previewFor('TOP_UP', topupAmount.value));
  setPreview(borrowPreview, previewFor('CREDIT_TO_DEBIT', borrowAmount.value));
  setPreview(repayPreview, previewFor('DEBIT_TO_CREDIT', repayAmount.value));
}
function updateBankStrip() { //полоса счетов в кабинете
  if (!isLoggedIn || !profile) { bankStrip.hidden = true; bankStripWarn.hidden = true; return; }
  const st = bankStatus();
  const ok = st === 'ready';
  bankStrip.hidden = !ok; bankStripWarn.hidden = ok;
  if (ok) {
    stripDebit.textContent = formatPrice(bank.debitBalance);
    stripCredit.textContent = formatPrice(bank.creditLimit - bank.creditDebt);
    stripDebt.textContent = formatPrice(bank.creditDebt);
  } else {
    bankStripWarn.textContent = st === 'corrupt' ? '⚠️ os_bank повреждён — операции заблокированы, счета не перезаписаны. Откройте Банк.'
      : st === 'foreign' ? '⚠️ Счета принадлежат другому профилю — откройте Банк для решения.'
      : '⚠️ Учебные счета не созданы — откройте Банк.';
  }
}
function renderBank() { //рисует раздел банка
  const st = bankStatus();
  bankLocked.hidden = st !== 'guest';
  bankIssueBox.hidden = !(st === 'corrupt' || st === 'foreign' || st === 'missing');
  bankBody.hidden = st !== 'ready';
  foreignArm = false;
  btnBankCreate.classList.remove('btn--danger');
  btnBankCreate.textContent = 'Создать учебные счета';
  if (st === 'corrupt') {
    bankIssueTitle.textContent = 'Хранилище os_bank повреждено';
    bankIssueText.textContent = 'Запись os_bank не прошла проверку. Сохранённые счета НЕ перезаписаны начальными значениями. Исправьте запись в DevTools и перечитайте её.';
    btnBankReread.hidden = false; btnBankCreate.hidden = true;
  } else if (st === 'foreign') {
    bankIssueTitle.textContent = 'Счета принадлежат другому профилю';
    bankIssueText.textContent = 'Сохранённые счета созданы для ' + bank.userEmail + ', а вход выполнен как ' + profile.email + '. Операции заблокированы. Можно перечитать хранилище или (с подтверждением) создать новые счета для текущего профиля — старые будут удалены.';
    btnBankReread.hidden = false; btnBankCreate.hidden = false;
  } else if (st === 'missing') {
    bankIssueTitle.textContent = 'Счета не созданы';
    bankIssueText.textContent = 'Не удалось сохранить начальное состояние при входе (ошибка localStorage). Попробуйте создать счета ещё раз.';
    btnBankReread.hidden = true; btnBankCreate.hidden = false;
  }
  if (st === 'ready') {
    $('#bank-owner').textContent = bank.userEmail;
    debitValue.textContent = formatPrice(bank.debitBalance);
    const topSum = bank.transactions.filter((t) => t.type === 'TOP_UP').reduce((s, t) => s + t.amount, 0);
    const paySum = bank.transactions.filter((t) => t.type === 'PAYMENT_DEBIT').reduce((s, t) => s + t.amount, 0);
    debitTopups.textContent = formatPrice(topSum);
    debitPaid.textContent = formatPrice(paySum);
    const avail = bank.creditLimit - bank.creditDebt;
    creditAvail.textContent = formatPrice(avail);
    gaugeFill.style.setProperty('--p', String(bank.creditDebt / bank.creditLimit));
    gaugeDebt.textContent = formatPrice(bank.creditDebt);
    gaugeLimit.textContent = formatPrice(bank.creditLimit);
    gaugePct.textContent = Math.round((bank.creditDebt / bank.creditLimit) * 100) + '%';
    renderTransactions();
    updatePreviews();
  }
  updateBankStrip();
}
function renderTransactions() { //рисует список операций
  if (!bank) return;
  const all = bank.transactions;
  txCount.textContent = String(all.length);
  txInterest.textContent = formatPrice(all.reduce((s, t) => s + t.interest, 0));
  txFilters.querySelectorAll('.chip-sm').forEach((b) => b.classList.toggle('is-active', b.dataset.txf === txFilter));
  const match = (t) => txFilter === 'all' //фильтрует операции по типу
    || (txFilter === 'topup' && t.type === 'TOP_UP')
    || (txFilter === 'transfers' && (t.type === 'CREDIT_TO_DEBIT' || t.type === 'DEBIT_TO_CREDIT'))
    || (txFilter === 'payments' && PAY_TYPES.includes(t.type));
  const list = all.slice().sort((a, b) => b.id - a.id).filter(match);
  if (all.length === 0) {
    txList.innerHTML = '<div class="empty"><div class="empty__icon">🧾</div><h2 class="empty__title">Операций пока нет</h2><p class="empty__text">Пополните Debit или выполните перевод — запись появится здесь.</p></div>';
    return;
  }
  if (list.length === 0) {
    txList.innerHTML = '<div class="empty"><div class="empty__icon">🔍</div><h2 class="empty__title">Нет операций этого типа</h2><p class="empty__text">Смените фильтр.</p></div>';
    return;
  }
  let h = '';
  for (let i = 0; i < list.length; i++) {
    const t = list[i], m = TX_META[t.type];
    h += '<div class="tx ' + m.cls + '" id="tx-' + t.id + '" style="--i:' + (i % 10) + '">' +
      '<div class="tx__icon">' + m.icon + '</div>' +
      '<div class="tx__main">' +
      '<div class="tx__title">' + m.label + ' <span class="tx__code">' + t.type + '</span></div>' +
      '<div class="tx__meta"><span>№' + t.id + ' · ' + esc(formatDate(t.createdAt)) + '</span>' +
      (t.orderId !== null ? '<button class="tx__order" type="button" data-action="goto-order" data-id="' + t.orderId + '">Заказ №' + t.orderId + ' →</button>' : '') +
      '</div>' +
      '<div class="tx__after">После: Debit ' + formatPrice(t.debitAfter) + ' · долг ' + formatPrice(t.debtAfter) + '</div>' +
      '</div>' +
      '<div class="tx__sums"><span class="tx__amount' + (m.sign === '+' ? ' tx__amount--in' : '') + '">' + m.sign + formatPrice(t.amount) + '</span>' +
      (t.interest > 0 ? '<span class="tx__interest">проценты ' + formatPrice(t.interest) + '</span>' : '') +
      '</div></div>';
  }
  txList.innerHTML = h;
}
function handleBankReread() { //перечитывает банк
  loadBank(); renderBank(); renderAccount(); renderHistory(); renderAdmin();
  const st = bankStatus();
  if (st === 'ready') toast('Счета восстановлены из os_bank', 'success');
  else if (st === 'corrupt') toast('Запись os_bank по-прежнему повреждена — счета не перезаписаны', 'warn');
  else toast('Запись os_bank перечитана', 'info');
}
function handleBankCreate() { //создаёт счета вручную
  const st = bankStatus();
  if (st === 'foreign' && !foreignArm) {
    foreignArm = true;
    btnBankCreate.textContent = 'Точно создать новые? Старые счета будут удалены';
    btnBankCreate.classList.add('btn--danger');
    return;
  }
  createBankFresh();
}

// ===== Кабинет =====
function renderAccount() {
  const on = isLoggedIn && profile;
  accountAuth.hidden = !!on; accountProfile.hidden = !on;
  if (!on) {
    registerNotice.hidden = !profile; loginHint.hidden = !profile;
    if (profile) loginHint.innerHTML = 'На этом устройстве есть профиль: <b>' + esc(profile.email) + '</b>';
    updateGoogleSlots();
    updateBankStrip();
    return;
  }
  const uo = getUserOrders();
  const paid = getPaidTxByOrder();
  const paidOrders = uo.filter((o) => paid.has(o.id));
  const img = $('#profile-avatar-img'), init = $('#profile-avatar');
  if (profile.picture) {
    img.onerror = () => { img.hidden = true; init.hidden = false; };
    img.src = profile.picture; img.hidden = false; init.hidden = true;
  } else { img.hidden = true; img.removeAttribute('src'); init.hidden = false; }
  init.textContent = (profile.name.trim()[0] || '?').toUpperCase();
  $('#profile-name').textContent = profile.name;
  $('#profile-email').textContent = profile.email;
  const isGoogle = profile.provider === 'google';
  $('#profile-g').hidden = !isGoogle;
  if (isGoogle) $('#profile-g').innerHTML = GOOGLE_G;
  const pb = $('#profile-provider');
  if (isGoogle) { pb.className = 'badge badge--google'; pb.innerHTML = GOOGLE_G + ' GOOGLE OAUTH'; }
  else { pb.className = 'badge badge--profile'; pb.textContent = 'DEMO PROFILE'; }
  $('#profile-auth-note').textContent = isGoogle
    ? 'Вход: Google OAuth 2.0 · email подтверждён Google'
    : 'Вход: учебный email (демо) · можно привязать Google с тем же адресом';
  $('#profile-orders').textContent = ordersIssue ? '—' : String(uo.length);
  $('#profile-paid').textContent = paymentKnown() ? String(paidOrders.length) : '—';
  $('#profile-spent').textContent = paymentKnown() ? formatPrice(paidOrders.reduce((s, o) => s + o.total, 0)) : '—';
  $('#profile-no-orders').hidden = ordersIssue || uo.length > 0;
  updateBankStrip();
  updateAdminUI();
}

// ===== Checkout =====
function openCheckout() { //открывает оформление
  if (cart.length === 0) { toast('Добавьте товары в корзину', 'warn'); return; }
  if (!isLoggedIn || !profile) { toast('Сначала выполните вход — корзина сохранена', 'warn'); switchView('account'); loginEmail.focus(); return; }
  if (catalogIssue || !catalog) { toast('Каталог недоступен — заказ не создан', 'error'); return; }
  const blocked = getBlockedItems();
  if (blocked.length > 0) {
    const first = blocked[0].p;
    toast('Ошибка: «' + (first ? first.name : 'ID ' + blocked[0].it.productId) + '» недоступен (архив). Удалите позицию или восстановите товар — заказ не создан.', 'error');
    flashEl(cartBlocked);
    return;
  }
  checkoutSuccess.hidden = true; checkoutBody.hidden = false; hideFormError(checkoutError);
  if (recipientName.value.trim() === '') recipientName.value = profile.name;
  renderCheckoutSummary(); switchView('checkout');
}
function renderCheckoutSummary() { //сводка заказа
  const s = getCartStats(); let h = '';
  for (const it of cart) {
    const p = findProductById(it.productId); if (!p) continue;
    h += '<div class="co-item' + (p.isArchived ? ' co-item--blocked' : '') + '"><span class="co-item__emoji">' + esc(p.emoji) + '</span><span class="co-item__name">' + esc(p.name) + (p.isArchived ? ' · архив' : '') + '</span><span class="co-item__qty">× ' + it.quantity + '</span><span class="co-item__sum">' + formatPrice(p.price * it.quantity) + '</span></div>';
  }
  checkoutItems.innerHTML = h || '<p class="muted">Корзина пуста</p>';
  checkoutTotal.textContent = (catalogIssue || !catalog) ? '— ₽' : formatPrice(s.total);
  checkoutCount.textContent = '· ' + s.positions + ' поз. / ' + s.units + ' шт';
}
function nextOrderId() { let m = 0; for (const o of orders) if (Number.isSafeInteger(o.id) && o.id > m) m = o.id; return m + 1; } //номер нового заказа
function handleConfirmOrder(e) { //создаёт заказ
  e.preventDefault();
  if (isSubmitting) return;
  hideFormError(checkoutError);
  const fail = (m) => { showFormError(checkoutError, m); checkoutError.scrollIntoView({ block: 'nearest', behavior: fxOn ? 'smooth' : 'auto' }); };
  if (!isLoggedIn || !profile) { fail('Сессия завершена. Войдите заново.'); return; }
  if (ordersIssue) { fail('os_orders повреждён — создание заказа заблокировано, чтобы не потерять данные.'); return; }
  if (catalogIssue || !catalog) { fail('Каталог недоступен (os_catalog) — заказ не создан.'); return; }
  if (cart.length === 0) { fail('Добавьте товары в корзину.'); return; }
  let total = 0; const items = [];
  for (const ci of cart) {
    const p = findProductById(ci.productId);
    if (!p) { fail('Товар ID ' + ci.productId + ' отсутствует в каталоге.'); return; }
    if (p.isArchived) { fail('Товар «' + p.name + '» (ID ' + p.id + ') архивирован и недоступен. Удалите позицию из корзины или восстановите товар — заказ не создан.'); return; }
    if (!Number.isInteger(ci.quantity) || ci.quantity <= 0) { fail('Некорректное количество «' + p.name + '».'); return; }
    total += p.price * ci.quantity;
    items.push({ productId: p.id, name: p.name, price: p.price, quantity: ci.quantity });
  }
  if (!Number.isSafeInteger(total) || total <= 0) { fail('Итоговая сумма выходит за допустимый диапазон.'); return; }
  if (recipientName.value.trim().length < 2) { fail('Имя получателя: минимум 2 символа.'); return; }
  if (deliveryAddress.value.trim().length < 5) { fail('Адрес доставки: минимум 5 символов.'); return; }
  const pay = checkoutForm.querySelector('input[name="payment"]:checked');
  if (!pay) { fail('Выберите способ оплаты: Debit или Credit.'); return; }
  if (pay.value !== 'Debit' && pay.value !== 'Credit') { fail('Недопустимый способ оплаты.'); return; }
  isSubmitting = true; btnConfirm.disabled = true;
  const order = { id: nextOrderId(), createdAt: new Date().toISOString(), userEmail: profile.email, items, total, paymentMethod: pay.value, status: 'DEMO_CREATED' };
  const updated = orders.concat([order]);
  if (!writeJSON(KEYS.orders, updated, true)) {
    isSubmitting = false; btnConfirm.disabled = false;
    fail('Не удалось сохранить историю. Корзина не очищена — попробуйте ещё раз.');
    toast('Ошибка записи истории: заказ не создан', 'error'); return;
  }
  orders = updated; cart = [];
  if (!writeJSON(KEYS.cart, cart)) toast('Заказ создан, но корзину не удалось сохранить очищенной', 'warn');
  lastCreatedOrderId = order.id;
  updateCartUI(); renderAccount(); renderHistory(); renderAdmin();
  checkoutForm.reset(); checkoutBody.hidden = true; checkoutSuccess.hidden = false;
  $('#success-number').textContent = '№' + order.id;
  $('#success-total').textContent = formatPrice(order.total);
  const sp = $('#success-payment'); sp.textContent = order.paymentMethod;
  sp.className = 'badge badge--' + (order.paymentMethod === 'Debit' ? 'debit' : 'credit');
  bumpBadge();
  toast('Учебный заказ №' + order.id + ' создан. Оплата не выполнялась.', 'success');
  isSubmitting = false; btnConfirm.disabled = false;
}

// ===== История заказов (покупатель) =====
function renderHistory() {
  const on = isLoggedIn && profile;
  historyLocked.hidden = !!on; historyBody.hidden = !on; historyCount.hidden = !on;
  historyBankWarn.hidden = !(on && (bankIssue === 'corrupt' || bankForeign()));
  if (!on) { historyList.innerHTML = ''; return; }
  if (ordersIssue) {
    historyCount.textContent = 'Заказов: —';
    historyList.innerHTML = '<div class="card empty"><div class="empty__icon">⚠️</div><h2 class="empty__title">os_orders повреждён</h2><p class="empty__text">История недоступна, сохранённые данные не изменены. Исправьте запись в DevTools и обновите страницу.</p></div>';
    return;
  }
  const uo = getUserOrders().slice().sort((a, b) => b.id - a.id);
  const paid = getPaidTxByOrder();
  historyCount.textContent = 'Заказов: ' + uo.length;
  if (uo.length === 0) {
    historyList.innerHTML = '<div class="card empty"><div class="empty__icon">📭</div><h2 class="empty__title">У вас пока нет заказов</h2><p class="empty__text">Оформите первый учебный заказ.</p><button class="btn btn--primary" data-action="go-catalog" type="button">В каталог</button></div>';
    return;
  }
  let h = '';
  for (let i = 0; i < uo.length; i++) {
    const o = uo[i], pc = o.paymentMethod === 'Credit' ? 'credit' : 'debit';
    const payTx = paid.get(o.id) || null;
    const status = payTx ? 'DEMO_PAID' : 'DEMO_CREATED';
    let ih = '';
    for (const it of o.items) {
      const q = Number.isFinite(it.quantity) ? it.quantity : 0, pr = Number.isFinite(it.price) ? it.price : 0;
      ih += '<li class="oi"><span class="oi__emoji">' + esc(emojiOf(it.productId)) + '</span><span class="oi__name">' + esc(it.name) + '</span><span class="oi__qty">× ' + q + '</span><span class="oi__sum">' + formatPrice(pr * q) + '</span></li>';
    }
    h += '<article class="card order" id="order-' + o.id + '" style="--i:' + i + '">' +
      '<div class="order__head"><span class="order__num">Заказ №' + o.id + '</span><span class="order__date">' + esc(formatDate(o.createdAt)) + '</span>' +
      '<span class="order__badges"><span class="badge badge--' + pc + '">' + esc(o.paymentMethod) + '</span>' +
      '<span class="badge ' + (payTx ? 'badge--paid' : 'badge--status') + '"><i></i>' + status + '</span></span></div>' +
      '<ul class="order__items">' + ih + '</ul>' +
      '<div class="order__foot"><span>Итого</span><span class="order__total">' + formatPrice(o.total) + '</span>' +
      (payTx
        ? '<button class="btn btn--ghost btn--sm order__pay" data-action="goto-tx" data-tx="' + payTx.id + '" type="button">Оплачено · операция №' + payTx.id + ' →</button>'
        : '<button class="btn btn--primary btn--sm order__pay" data-action="pay-order" data-id="' + o.id + '" type="button">Оплатить</button>') +
      '</div>' +
      (payTx ? '' : '<div class="form-error order__error" hidden><span class="form-error__icon">!</span><span class="form-error__text"></span></div>') +
      '</article>';
  }
  historyList.innerHTML = h;
}

// ===== АДМИН: общий каркас, ошибки хранилища =====
function getStage(orderId) { //стадия заказа
  const r = orderAdmin.find((x) => x.orderId === orderId);
  return r ? r.fulfillmentStatus : 'NEW';
}
function writeOrderAdmin(next) { //сохраняет стадии
  if (!isValidOrderAdmin(next)) { toast('Проверка os_order_admin не пройдена — изменение отменено', 'error'); return false; }
  if (!writeJSON(KEYS.orderAdmin, next, true)) { toast('Ошибка записи os_order_admin: стадия не изменена', 'error'); return false; }
  orderAdmin = next; orderAdminIssue = false;
  return true;
}
function adminIssueMode() { //какая ошибка мешает вкладке
  if (adminTab === 'products' || adminTab === 'categories') {
    if (catalogIssue) return 'catalog';
    if (!catalog) return 'nocatalog';
  }
  if (adminTab === 'orders') {
    if (ordersIssue) return 'orders';
    if (orderAdminIssue) return 'orderadmin';
  }
  if (adminTab === 'analytics') {
    if (ordersIssue || bankIssue === 'corrupt' || catalogIssue || !catalog) return 'analytics';
  }
  return null;
}
function renderAdmin() { //рисует админ-панель
  if (!isAdmin || currentView !== 'admin') return;
  adminSubnav.querySelectorAll('[data-atab]').forEach((b) => b.classList.toggle('is-active', b.dataset.atab === adminTab));
  snbProducts.textContent = String(products.length);
  snbCategories.textContent = String(catalog ? catalog.categories.length : 0);
  snbOrders.textContent = ordersIssue ? '—' : String(orders.length);
  snbPaid.textContent = paymentKnown() ? String(orders.filter((o) => getPaidTxByOrder().has(o.id)).length) : '—';
  const mode = adminIssueMode();
  adminIssue.hidden = !mode;
  btnAdminRecreate.hidden = true;
  btnAdminReread.hidden = false;
  if (mode === 'catalog') {
    adminIssueTitle.textContent = 'Хранилище os_catalog повреждено';
    adminIssueText.textContent = 'Запись не прошла проверку и НЕ была перезаписана начальными значениями. Исправьте JSON в DevTools и перечитайте — либо явно пересоздайте каталог из products.json (все правки будут потеряны).';
    btnAdminReread.textContent = '↻ Перечитать os_catalog';
    btnAdminRecreate.hidden = !seedProducts;
  } else if (mode === 'nocatalog') {
    adminIssueTitle.textContent = 'Каталог не загружен';
    adminIssueText.textContent = 'os_catalog отсутствует, а products.json получить не удалось. Запустите сайт по HTTP (Live Server) и повторите загрузку.';
    btnAdminReread.textContent = '↻ Повторить загрузку';
  } else if (mode === 'orders') {
    adminIssueTitle.textContent = 'Хранилище os_orders повреждено';
    adminIssueText.textContent = 'Список заказов и аналитика заблокированы, чтобы не показывать вымышленные данные. Сохранённая запись не изменена.';
    btnAdminReread.textContent = '↻ Перечитать os_orders';
  } else if (mode === 'orderadmin') {
    adminIssueTitle.textContent = 'Хранилище os_order_admin повреждено';
    adminIssueText.textContent = 'Стадии обработки недоступны и заблокированы. Запись НЕ перезаписана начальными значениями — исправьте её в DevTools и перечитайте.';
    btnAdminReread.textContent = '↻ Перечитать os_order_admin';
  } else if (mode === 'analytics') {
    const probs = [];
    if (ordersIssue) probs.push('os_orders повреждён');
    if (bankIssue === 'corrupt') probs.push('os_bank повреждён');
    if (catalogIssue) probs.push('os_catalog повреждён');
    else if (!catalog) probs.push('каталог не загружен');
    adminIssueTitle.textContent = 'Аналитика не рассчитана';
    adminIssueText.textContent = 'Проблемы: ' + probs.join(' · ') + '. Нулевые значения не показываются как успешный расчёт. Исправьте записи и перечитайте хранилище.';
    btnAdminReread.textContent = '↻ Перечитать хранилище';
  }
  for (const k of Object.keys(tabPanels)) tabPanels[k].hidden = k !== adminTab;
  if (adminTab === 'products') {
    $('#admin-products-body').hidden = !!mode;
    if (!mode) renderAdminProducts();
  } else if (adminTab === 'categories') {
    $('#admin-cats-body').hidden = !!mode;
    if (!mode) renderAdminCategories();
  } else if (adminTab === 'orders') {
    $('#admin-orders-body').hidden = !!mode;
    if (!mode) renderAdminOrders();
  } else if (adminTab === 'analytics') {
    analyticsBody.hidden = !!mode;
    if (!mode) renderAnalytics();
  }
}
async function handleAdminReread() { //перечитывает повреждённые данные
  const mode = adminIssueMode();
  if (mode === 'catalog' || mode === 'nocatalog') {
    await loadCatalog();
    if (catalog) { cart = sanitizeCart(cart); persistCart(); updateCartUI(); toast('Каталог восстановлен из os_catalog', 'success'); }
    else toast('Каталог по-прежнему недоступен — данные не перезаписаны', 'warn');
  } else if (mode === 'orders') {
    loadOrders(); renderHistory(); renderAccount(); renderAdmin();
    toast(ordersIssue ? 'os_orders по-прежнему повреждён' : 'os_orders перечитан', ordersIssue ? 'warn' : 'success');
  } else if (mode === 'orderadmin') {
    loadOrderAdmin(); renderAdmin();
    toast(orderAdminIssue ? 'os_order_admin по-прежнему повреждён' : 'os_order_admin перечитан', orderAdminIssue ? 'warn' : 'success');
  } else {
    loadOrders(); loadBank(); loadOrderAdmin();
    await loadCatalog();
    renderBank(); renderAccount(); renderHistory(); renderAdmin();
    toast('Хранилище перечитано', 'info');
  }
  renderAdmin();
}
function handleAdminRecreate() { //пересоздаёт каталог из products.json
  if (!requireAdmin()) return;
  if (!seedProducts) { toast('Нет исходных данных products.json — перечитайте каталог', 'error'); return; }
  openConfirm({
    title: 'Пересоздать каталог?',
    text: 'Все правки товаров и категорий будут потеряны: каталог вернётся к исходным 9 товарам из products.json. Заказы, корзина, банк и профиль не изменяются. nextProductId не будет переиспользовать занятые ID.',
    okLabel: 'Пересоздать каталог', danger: true,
    onOk: () => {
      let maxUsed = 0;
      for (const o of orders) for (const it of o.items) if (Number.isSafeInteger(it.productId) && it.productId > maxUsed) maxUsed = it.productId;
      for (const it of cart) if (it.productId > maxUsed) maxUsed = it.productId;
      const seedMax = seedProducts.reduce((m, p) => Math.max(m, p.id), 0);
      const fresh = {
        products: seedProducts.map((p) => ({ ...p, isArchived: false })),
        categories: START_CATEGORIES.slice(),
        nextProductId: Math.max(10, seedMax + 1, maxUsed + 1)
      };
      if (writeCatalog(fresh)) {
        cart = sanitizeCart(cart); persistCart();
        apfEditId = null; resetProductForm();
        catalogError.hidden = true;
        setCatalogStatus('ok', 'os_catalog · ' + products.length + ' товаров');
        refreshAfterCatalogChange();
        toast('Каталог пересоздан из products.json · nextProductId = ' + catalog.nextProductId, 'success');
      }
    }
  });
}

// ===== АДМИН: товары =====
function updateApfMode() { //режим «создать/редактировать»
  if (!catalog) return;
  if (apfEditId === null) {
    apfTitle.textContent = 'Новый товар';
    apfIdchip.textContent = 'ID auto → ' + catalog.nextProductId;
    btnApfSubmit.textContent = 'Создать товар';
    btnApfCancel.hidden = true;
  } else {
    apfTitle.textContent = 'Редактирование товара';
    apfIdchip.textContent = '#' + apfEditId + ' · ID сохраняется';
    btnApfSubmit.textContent = 'Сохранить изменения';
    btnApfCancel.hidden = false;
  }
}
function resetProductForm() { //сбрасывает форму товара
  apfEditId = null;
  adminProductForm.reset();
  hideFormError(apfError);
  updateApfMode();
}
function loadProductIntoForm(id) { //загружает товар в форму
  if (!requireAdmin() || !requireCatalog(apfError)) return;
  const p = findProductById(id);
  if (!p) { showFormError(apfError, 'Товар с ID ' + id + ' не найден — изменения не выполнены.'); return; }
  apfEditId = id;
  apfName.value = p.name;
  apfPrice.value = String(p.price);
  apfEmoji.value = p.emoji;
  renderApfCategoryOptions(p.category);
  hideFormError(apfError);
  updateApfMode();
  apfName.focus();
}
function renderApfCategoryOptions(preferred) { //список категорий в форме
  if (!catalog) return;
  const cur = preferred !== undefined ? preferred : apfCategory.value;
  apfCategory.innerHTML = catalog.categories.map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');
  if (catalog.categories.includes(cur)) apfCategory.value = cur;
}
function renderAdminProducts() { //таблица товаров
  renderApfCategoryOptions();
  updateApfMode();
  const nActive = products.filter((p) => !p.isArchived).length;
  const nArch = products.length - nActive;
  apState.querySelectorAll('[data-aps]').forEach((b) => {
    const k = b.dataset.aps;
    b.classList.toggle('is-active', apStateFilter === k);
    b.querySelector('b').textContent = String(k === 'all' ? products.length : k === 'active' ? nActive : nArch);
  });
  let list = products.slice();
  const q = apSearchQ.trim().toLowerCase();
  if (q) list = list.filter((p) => p.name.toLowerCase().includes(q) || String(p.id).includes(q));
  if (apStateFilter === 'active') list = list.filter((p) => !p.isArchived);
  else if (apStateFilter === 'archived') list = list.filter((p) => p.isArchived);
  const s = apSort.value;
  if (s === 'id-asc') list.sort((a, b) => a.id - b.id);
  else if (s === 'id-desc') list.sort((a, b) => b.id - a.id);
  else if (s === 'price-asc') list.sort((a, b) => a.price - b.price);
  else if (s === 'price-desc') list.sort((a, b) => b.price - a.price);
  else if (s === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  apCount.textContent = 'Показано ' + list.length + ' из ' + products.length + ' · активных ' + nActive + ' · архив ' + nArch;
  if (list.length === 0) {
    apTableBody.innerHTML = '<tr><td colspan="6"><div class="empty empty--table"><div class="empty__icon">🔍</div><h2 class="empty__title">Товары не найдены</h2><p class="empty__text" style="margin:0">Измените поиск или фильтр состояния.</p></div></td></tr>';
    return;
  }
  let h = '';
  for (const p of list) {
    h += '<tr id="ap-row-' + p.id + '" class="' + (p.isArchived ? 'is-archived' : '') + '" data-id="' + p.id + '">' +
      '<td><span class="mono">#' + p.id + '</span></td>' +
      '<td><div class="atable__name"><span class="atable__emoji">' + esc(p.emoji) + '</span><span>' + esc(p.name) + '</span></div></td>' +
      '<td><span class="tag hue-' + hueOf(p) + '">' + esc(p.category) + '</span></td>' +
      '<td class="mono">' + formatPrice(p.price) + '</td>' +
      '<td>' + (p.isArchived ? '<span class="badge badge--arch"><i></i>Архив</span>' : '<span class="badge badge--active"><i></i>Активен</span>') + '</td>' +
      '<td><div class="rowacts">' +
      '<button class="iconbtn iconbtn--violet" data-action="ap-edit" data-id="' + p.id + '" title="Редактировать" type="button">' + EDIT_SVG + '</button>' +
      '<button class="iconbtn" data-action="ap-toggle" data-id="' + p.id + '" title="' + (p.isArchived ? 'Восстановить' : 'Архивировать') + '" type="button">' + (p.isArchived ? REST_SVG : ARCH_SVG) + '</button>' +
      '<button class="iconbtn iconbtn--danger" data-action="ap-del" data-id="' + p.id + '" title="Удалить окончательно" type="button">' + TRASH_SVG + '</button>' +
      '</div></td></tr>';
  }
  apTableBody.innerHTML = h;
}
function handleApLookup() { //открывает товар по ID
  if (!requireAdmin() || !requireCatalog(apfError)) return;
  const t = apLookupId.value.trim();
  if (t === '') { showFormError(apfError, 'Введите ID товара для редактирования.'); return; }
  const id = Number(t);
  if (!Number.isSafeInteger(id) || id <= 0) { showFormError(apfError, 'ID должен быть положительным целым числом.'); return; }
  loadProductIntoForm(id);
}
function handleApSave(e) { //создаёт/сохраняет товар
  e.preventDefault();
  if (!requireAdmin() || !requireCatalog(apfError)) return;
  hideFormError(apfError);
  const name = apfName.value.trim();
  if (name.length < 2) { showFormError(apfError, 'Название: минимум 2 символа после trim().'); return; }
  const cat = apfCategory.value;
  if (!catalog.categories.includes(cat)) { showFormError(apfError, 'Категория должна существовать в списке категорий.'); return; }
  const priceParsed = parseAmount(apfPrice.value);
  if (priceParsed.error) { showFormError(apfError, 'Цена: ' + priceParsed.error); return; }
  const price = priceParsed.value;
  const emoji = apfEmoji.value.trim() || '📦';
  if (apfEditId === null) {
    const id = catalog.nextProductId; // ID вручную не вводится
    const hue = catHue(cat, catalog.categories.indexOf(cat));
    const p = { id, name, category: cat, price, emoji, hue, desc: '', isArchived: false };
    const next = { ...catalog, products: catalog.products.concat([p]), nextProductId: id + 1 };
    if (writeCatalog(next)) {
      refreshAfterCatalogChange();
      resetProductForm();
      flashRow(id);
      toast('Товар «' + name + '» создан · ID ' + id + ' · ' + formatPrice(price), 'success');
    }
  } else {
    const old = findProductById(apfEditId);
    if (!old) { showFormError(apfError, 'Товар с ID ' + apfEditId + ' не найден — изменения не выполнены.'); return; }
    const next = { ...catalog, products: catalog.products.map((p) => p.id === apfEditId ? { ...p, name, category: cat, price, emoji } : p) };
    const cartItem = cart.find((i) => i.productId === apfEditId);
    const oldPrice = old.price;
    if (writeCatalog(next)) {
      refreshAfterCatalogChange();
      updateApfMode();
      flashRow(apfEditId);
      toast('Товар #' + apfEditId + ' сохранён: «' + name + '» · ' + formatPrice(price), 'success');
      if (cartItem && oldPrice !== price) {
        toast('Цена «' + name + '» в корзине пересчитана по каталогу: ' + formatPrice(oldPrice) + ' → ' + formatPrice(price) + '. Суммы старых заказов не изменились.', 'info');
      }
    }
  }
}
function handleApToggle(id) { //архивирует/восстанавливает товар
  if (!requireAdmin() || !requireCatalog(null)) return;
  const p = findProductById(id);
  if (!p) { toast('Товар с ID ' + id + ' не найден', 'error'); return; }
  const toArch = !p.isArchived;
  const next = { ...catalog, products: catalog.products.map((x) => x.id === id ? { ...x, isArchived: toArch } : x) };
  if (writeCatalog(next)) {
    refreshAfterCatalogChange();
    flashRow(id);
    if (toArch) {
      toast('«' + p.name + '» архивирован: скрыт из каталога, история сохранена', 'success');
      if (cart.some((i) => i.productId === id)) toast('Товар есть в корзине — позиция помечена недоступной. Заказ оформить нельзя, пока её не удалить или товар не восстановить.', 'warn');
    } else {
      toast('«' + p.name + '» восстановлен — снова доступен для покупки', 'success');
    }
  }
}
function handleApDelete(id) { //удаляет товар навсегда
  if (!requireAdmin() || !requireCatalog(null)) return;
  const p = findProductById(id);
  if (!p) { toast('Товар с ID ' + id + ' не найден', 'error'); return; }
  const inCart = cart.some((i) => i.productId === id);
  const inOrders = orders.some((o) => o.items.some((it) => it.productId === id));
  if (inCart || inOrders) {
    toast('Отказ: товар ID ' + id + ' встречается ' + (inOrders ? 'в заказах (включая неоплаченные)' : '') + (inCart && inOrders ? ' и ' : '') + (inCart ? 'в корзине' : '') + '. Окончательное удаление запрещено — используйте архивирование.', 'error');
    return;
  }
  openConfirm({
    title: 'Удалить товар навсегда?',
    text: '«' + p.name + '» (ID ' + id + ') будет удалён без восстановления. ID ' + id + ' больше никогда не будет использован. Отмена не меняет данные.',
    okLabel: 'Удалить навсегда', danger: true,
    onOk: () => {
      if (!requireAdmin() || !requireCatalog(null)) return;
      const next = { ...catalog, products: catalog.products.filter((x) => x.id !== id) }; // nextProductId НЕ уменьшается
      if (writeCatalog(next)) {
        if (apfEditId === id) resetProductForm();
        refreshAfterCatalogChange();
        toast('Товар «' + p.name + '» (ID ' + id + ') удалён окончательно. Следующий ID: ' + catalog.nextProductId, 'success');
      }
    }
  });
}

// ===== АДМИН: категории =====
function renderAdminCategories() { //список категорий
  acCount.textContent = '· ' + catalog.categories.length;
  let h = '';
  catalog.categories.forEach((c, i) => {
    const all = catalog.products.filter((p) => p.category === c);
    const arch = all.filter((p) => p.isArchived).length;
    h += '<div class="cat-row">' +
      '<span class="cat-row__name"><span class="dot dot--' + catHue(c, i) + '"></span>' + esc(c) + '</span>' +
      '<span class="cat-row__count">' + all.length + ' товар(ов)' + (arch > 0 ? ' · ' + arch + ' в архиве' : '') + '</span>' +
      '<span class="cat-row__actions">' +
      '<button class="btn btn--sm" data-acr="' + esc(c) + '" type="button">Переименовать</button>' +
      '<button class="btn btn--sm btn--danger" data-acd="' + esc(c) + '" type="button">Удалить</button>' +
      '</span></div>';
  });
  acList.innerHTML = h || '<div class="empty empty--table"><div class="empty__icon">🏷️</div><h2 class="empty__title">Категорий нет</h2><p class="empty__text" style="margin:0">Добавьте первую категорию выше.</p></div>';
  if (acRenameTarget && !catalog.categories.includes(acRenameTarget)) { acRenameTarget = null; acRename.hidden = true; }
}
function handleAcAdd(e) { //добавляет категорию
  e.preventDefault();
  if (!requireAdmin() || !requireCatalog(acAddError)) return;
  hideFormError(acAddError);
  const name = acName.value.trim();
  if (name.length < 2) { showFormError(acAddError, 'Название: минимум 2 символа после trim().'); return; }
  if (catalog.categories.some((c) => normCat(c) === normCat(name))) {
    showFormError(acAddError, 'Дубль: категория «' + name + '» уже существует (без учёта регистра и пробелов по краям).');
    return;
  }
  const next = { ...catalog, categories: catalog.categories.concat([name]) };
  if (writeCatalog(next)) {
    acAddForm.reset();
    refreshAfterCatalogChange();
    toast('Категория «' + name + '» добавлена · всего ' + catalog.categories.length, 'success');
  }
}
function handleAcRenameStart(name) { //открывает переименование
  if (!requireAdmin() || !requireCatalog(null)) return;
  acRenameTarget = name;
  acRename.hidden = false;
  acRenameLabel.textContent = 'Текущее название: «' + name + '»';
  acRenameInput.value = name;
  hideFormError(acRenameError);
  acRenameInput.focus();
}
function handleAcRenameSave(e) { //переименовывает категорию
  e.preventDefault();
  if (!requireAdmin() || !requireCatalog(acRenameError)) return;
  hideFormError(acRenameError);
  if (!acRenameTarget) { showFormError(acRenameError, 'Выберите категорию для переименования.'); return; }
  const name = acRenameInput.value.trim();
  if (name.length < 2) { showFormError(acRenameError, 'Название: минимум 2 символа после trim().'); return; }
  if (catalog.categories.some((c) => c !== acRenameTarget && normCat(c) === normCat(name))) {
    showFormError(acRenameError, 'Дубль: категория «' + name + '» уже существует (без учёта регистра).');
    return;
  }
  const old = acRenameTarget;
  let touched = 0;
  const nextProducts = catalog.products.map((p) => {
    if (p.category !== old) return p;
    touched++;
    return { ...p, category: name }; // включая архивные; старые заказы не трогаем
  });
  const next = { ...catalog, categories: catalog.categories.map((c) => c === old ? name : c), products: nextProducts };
  if (writeCatalog(next)) { // одна запись os_catalog: products + categories
    if (selectedCategory === old) selectedCategory = name;
    acRenameTarget = null; acRename.hidden = true;
    refreshAfterCatalogChange();
    toast('Категория «' + old + '» → «' + name + '» · обновлено товаров: ' + touched, 'success');
  }
}
function handleAcDelete(name) { //удаляет пустую категорию
  if (!requireAdmin() || !requireCatalog(null)) return;
  const count = catalog.products.filter((p) => p.category === name).length;
  if (count > 0) {
    toast('Отказ: категория «' + name + '» содержит ' + count + ' товар(ов), включая архивные. Удаление запрещено.', 'error');
    return;
  }
  const next = { ...catalog, categories: catalog.categories.filter((c) => c !== name) };
  if (writeCatalog(next)) {
    if (acRenameTarget === name) { acRenameTarget = null; acRename.hidden = true; }
    refreshAfterCatalogChange(); // renderCategoryChips сам переключит фильтр на «Все товары»
    toast('Категория «' + name + '» удалена · осталось ' + catalog.categories.length, 'success');
  }
}

// ===== АДМИН: заказы и стадии =====
function stageTrackHtml(cur) { //цепочка стадий заказа
  const idx = STAGES.indexOf(cur);
  let h = '<div class="stage-track">';
  STAGES.forEach((s, i) => {
    if (i > 0) h += '<span class="stage-track__line' + (i <= idx ? ' is-done' : '') + '"></span>';
    h += '<span class="stage-track__step' + (i < idx ? ' is-done' : i === idx ? ' is-cur' : '') + '"><i></i>' + s + '</span>';
  });
  return h + '</div>';
}
function renderAdminOrders() { //список заказов админа
  const known = paymentKnown();
  aoBankWarn.hidden = known;
  if (!known) adminPayFilter = 'all';
  aoPayFilters.querySelectorAll('[data-aop]').forEach((b) => {
    b.classList.toggle('is-active', adminPayFilter === b.dataset.aop);
    b.disabled = !known && b.dataset.aop !== 'all';
  });
  const paid = getPaidTxByOrder();
  let list = orders.slice().sort((a, b) => b.id - a.id);
  if (adminPayFilter === 'paid') list = list.filter((o) => paid.has(o.id));
  else if (adminPayFilter === 'unpaid') list = list.filter((o) => !paid.has(o.id));
  if (adminStageFilter !== 'all') list = list.filter((o) => getStage(o.id) === adminStageFilter);
  aoCount.textContent = 'Показано ' + list.length + ' из ' + orders.length;
  if (orders.length === 0) {
    aoList.innerHTML = '<div class="card empty"><div class="empty__icon">📭</div><h2 class="empty__title">Заказов пока нет</h2><p class="empty__text">Оформите заказ через обычный Checkout покупателя.</p></div>';
    return;
  }
  if (list.length === 0) {
    aoList.innerHTML = '<div class="card empty"><div class="empty__icon">🔍</div><h2 class="empty__title">Заказов не найдено</h2><p class="empty__text">Измените фильтры оплаты или стадии.</p></div>';
    return;
  }
  let h = '';
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    const payTx = paid.get(o.id) || null;
    const stage = getStage(o.id);
    const sm = STAGE_META[stage];
    const pc = o.paymentMethod === 'Credit' ? 'credit' : 'debit';
    const next = NEXT_STAGE[stage];
    let ih = '';
    for (const it of o.items) {
      const q = Number.isFinite(it.quantity) ? it.quantity : 0, pr = Number.isFinite(it.price) ? it.price : 0;
      ih += '<li class="oi"><span class="oi__emoji">' + esc(emojiOf(it.productId)) + '</span><span class="oi__name">' + esc(it.name) + ' <span class="muted mono">ID ' + esc(it.productId) + '</span></span><span class="oi__qty">× ' + q + '</span><span class="oi__sum">' + formatPrice(pr * q) + '</span></li>';
    }
    const payBadge = !known
      ? '<span class="badge badge--unknown"><i></i>ОПЛАТА ?</span>'
      : payTx ? '<span class="badge badge--paid"><i></i>DEMO_PAID</span>' : '<span class="badge badge--status"><i></i>DEMO_CREATED</span>';
    let action;
    if (!next) action = '<span class="badge badge--completed order__pay">✓ Обработка завершена</span>';
    else if (!known) action = '<span class="order__hint order__pay">Стадии заблокированы: оплата неизвестна</span>';
    else action = '<button class="btn btn--sm ' + (stage === 'NEW' ? 'btn--primary' : 'btn--admin-solid') + ' order__pay" data-action="ao-next" data-id="' + o.id + '" type="button">' + NEXT_LABEL[stage] + '</button>' +
      (stage === 'NEW' && !payTx ? '<span class="order__hint">ожидает оплаты</span>' : '');
    h += '<article class="card order" id="ao-order-' + o.id + '" style="--i:' + (i % 10) + '">' +
      '<div class="order__head"><span class="order__num">Заказ №' + o.id + '</span><span class="order__date">' + esc(formatDate(o.createdAt)) + '</span>' +
      '<span class="order__customer">👤 ' + esc(o.userEmail) + '</span>' +
      '<span class="order__badges"><span class="badge badge--' + pc + '">' + esc(o.paymentMethod) + '</span>' + payBadge +
      '<span class="badge badge--' + sm.cls + '"><i></i>' + stage + '</span></span></div>' +
      stageTrackHtml(stage) +
      '<ul class="order__items">' + ih + '</ul>' +
      '<div class="order__foot"><span>Итого</span><span class="order__total">' + formatPrice(o.total) + '</span>' +
      (payTx && known ? '<button class="btn btn--ghost btn--sm" data-action="goto-tx" data-tx="' + payTx.id + '" type="button">Операция №' + payTx.id + ' →</button>' : '') +
      action + '</div>' +
      '<div class="form-error order__error" hidden><span class="form-error__icon">!</span><span class="form-error__text"></span></div>' +
      '</article>';
  }
  aoList.innerHTML = h;
}
function handleStageNext(orderId, errBox) { //переводит заказ на следующую стадию
  const fail = (m) => { if (errBox) showFormError(errBox, m); else toast(m, 'error'); };
  if (!requireAdmin()) return;
  if (orderAdminIssue) { fail('os_order_admin повреждён — стадии заблокированы, данные не перезаписаны.'); return; }
  if (ordersIssue) { fail('os_orders повреждён — операции со стадиями заблокированы.'); return; }
  const o = orders.find((x) => x.id === orderId);
  if (!o) { fail('Заказ №' + orderId + ' не найден.'); return; }
  if (bankIssue === 'corrupt') { fail('os_bank повреждён — факт оплаты неизвестен, переводы стадий заблокированы.'); return; }
  const cur = getStage(orderId);
  const target = NEXT_STAGE[cur];
  if (!target) { fail('Заказ №' + orderId + ' уже COMPLETED — обратные переходы запрещены.'); return; }
  if (cur === 'NEW' && !getPaidTxByOrder().has(orderId)) {
    fail('Заказ №' + orderId + ' не оплачен (DEMO_CREATED) — перевод в PROCESSING доступен только после оплаты. Ручной оплаты в админ-панели нет.');
    return;
  }
  const rec = { orderId, fulfillmentStatus: target };
  const next = orderAdmin.some((r) => r.orderId === orderId)
    ? orderAdmin.map((r) => r.orderId === orderId ? rec : r)
    : orderAdmin.concat([rec]);
  if (writeOrderAdmin(next)) {
    renderAdmin();
    toast('Заказ №' + orderId + ': ' + cur + ' → ' + target, 'success');
  }
}

// ===== АДМИН: аналитика =====
function computeAnalytics() { // считает статистику продаж
  const paidMap = getPaidTxByOrder(); // Map orderId → tx: один заказ учитывается один раз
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
    total: orders.length,
    paid: paidCount,
    unpaid: orders.length - paidCount,
    sales, avg: paidCount > 0 ? sales / paidCount : 0, units, top,
    debitN, debitSum, creditN, creditSum
  };
}
function renderAnalytics() { // рисует аналитику
  const a = computeAnalytics();
  $('#an-active').textContent = String(a.active);
  $('#an-archived').textContent = String(a.archived);
  $('#an-total').textContent = String(a.total);
  $('#an-paid').textContent = String(a.paid);
  $('#an-unpaid').textContent = String(a.unpaid);
  $('#an-sales').textContent = formatPrice(a.sales);
  $('#an-avg').textContent = formatMoney2(a.avg);
  $('#an-units').textContent = String(a.units);
  analyticsBody.querySelectorAll('.an-tile').forEach((t, i) => t.style.setProperty('--i', String(i)));
  if (a.top.length === 0) {
    anRating.innerHTML = '';
    anRatingEmpty.hidden = false;
    anPaySplit.textContent = '';
    return;
  }
  anRatingEmpty.hidden = true;
  const maxQty = a.top[0].qty;
  let h = '';
  a.top.forEach((r, i) => {
    h += '<div class="rating-row" style="--i:' + i + '">' +
      '<span class="rating-rank rating-rank--' + (i + 1) + '">' + (i + 1) + '</span>' +
      '<span class="rating-id">ID ' + r.id + '</span>' +
      '<span class="rating-name">' + esc(r.name) + '</span>' +
      '<span class="rating-bar"><span class="rating-bar__fill" style="--w:' + (r.qty / maxQty) + '"></span></span>' +
      '<span class="rating-qty">' + r.qty + ' шт.</span></div>';
  });
  anRating.innerHTML = h;
  anPaySplit.textContent = 'Оплаты: Debit — ' + a.debitN + ' заказ(ов) на ' + formatPrice(a.debitSum) + ' · Credit — ' + a.creditN + ' заказ(ов) на ' + formatPrice(a.creditSum) + '. Проценты Credit в продажи не входят.';
}

// ===== События =====
function bindEvents() { // подключает все обработчики один раз
  $$('[data-nav]').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.nav)));
  $('#brand').addEventListener('click', () => switchView('catalog'));
  $('#user-chip').addEventListener('click', () => switchView('account'));
  $('#btn-fx').addEventListener('click', toggleFx);
  // админ-режим
  btnAdmin.addEventListener('click', toggleAdmin);
  btnAdminToggle.addEventListener('click', toggleAdmin);
  $('#btn-admin-exit').addEventListener('click', toggleAdmin);
  adminSubnav.addEventListener('click', (e) => {
    const b = e.target.closest('[data-atab]'); if (!b) return;
    adminTab = b.dataset.atab; renderAdmin();
  });
  btnAdminReread.addEventListener('click', handleAdminReread);
  btnAdminRecreate.addEventListener('click', handleAdminRecreate);
  // каталог
  categoryChips.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    selectCategory(b.dataset.cat);
  });
  btnSortAsc.addEventListener('click', () => selectSort('asc', btnSortAsc));
  btnSortDesc.addEventListener('click', () => selectSort('desc', btnSortDesc));
  $('#btn-apply').addEventListener('click', applyAllFilters);
  $('#btn-reset').addEventListener('click', resetFilters);
  [searchInput, priceMinInput, priceMaxInput].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyAllFilters(); } }));
  $('#btn-show-details').addEventListener('click', showProductDetails);
  productIdInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); showProductDetails(); } });
  catalogGrid.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    if (b.dataset.action === 'reset-filters') { resetFilters(); return; }
    const id = Number(b.dataset.id);
    if (b.dataset.action === 'add') addToCart(id, 1, b);
    else if (b.dataset.action === 'details') openDrawer(id);
  });
  // корзина
  cartItems.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    if (b.dataset.action === 'go-catalog') { switchView('catalog'); return; }
    const id = Number(b.dataset.id);
    if (b.dataset.action === 'inc') changeQuantity(id, 1);
    else if (b.dataset.action === 'dec') changeQuantity(id, -1);
    else if (b.dataset.action === 'remove') removeFromCart(id);
  });
  btnClearCart.addEventListener('click', clearCart);
  $('#btn-checkout').addEventListener('click', openCheckout);
  checkoutForm.addEventListener('submit', handleConfirmOrder);
  $('#btn-back-cart').addEventListener('click', () => switchView('cart'));
  $('#btn-success-pay').addEventListener('click', () => { if (lastCreatedOrderId !== null) gotoOrder(lastCreatedOrderId); else switchView('history'); });
  $('#btn-success-history').addEventListener('click', () => switchView('history'));
  $('#btn-success-catalog').addEventListener('click', () => switchView('catalog'));
  // кабинет
  loginForm.addEventListener('submit', handleLogin);
  registerForm.addEventListener('submit', handleRegister);
  $('#btn-logout').addEventListener('click', handleLogout);
  $('#btn-profile-history').addEventListener('click', () => switchView('history'));
  $('#btn-profile-catalog').addEventListener('click', () => switchView('catalog'));
  $('#btn-profile-bank').addEventListener('click', () => switchView('bank'));
  $('#btn-history-login').addEventListener('click', () => switchView('account'));
  $('#btn-bank-login').addEventListener('click', () => switchView('account'));
  historyList.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    if (b.dataset.action === 'go-catalog') { switchView('catalog'); return; }
    if (b.dataset.action === 'pay-order') {
      const card = b.closest('.order');
      const errBox = card ? card.querySelector('.order__error') : null;
      if (errBox) hideFormError(errBox);
      payOrder(Number(b.dataset.id), errBox);
      return;
    }
    if (b.dataset.action === 'goto-tx') gotoTx(Number(b.dataset.tx));
  });
  // банк
  topupForm.addEventListener('submit', handleTopUp);
  borrowForm.addEventListener('submit', handleBorrow);
  repayForm.addEventListener('submit', handleRepay);
  topupAmount.addEventListener('input', updatePreviews);
  borrowAmount.addEventListener('input', updatePreviews);
  repayAmount.addEventListener('input', updatePreviews);
  $('#topup-quick').addEventListener('click', (e) => {
    const b = e.target.closest('[data-amount]'); if (!b) return;
    topupAmount.value = b.dataset.amount; hideFormError(topupError); updatePreviews(); topupAmount.focus();
  });
  txFilters.addEventListener('click', (e) => {
    const b = e.target.closest('[data-txf]'); if (!b) return;
    txFilter = b.dataset.txf; renderTransactions();
  });
  txList.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action="goto-order"]'); if (!b) return;
    gotoOrder(Number(b.dataset.id));
  });
  btnBankReread.addEventListener('click', handleBankReread);
  btnBankCreate.addEventListener('click', handleBankCreate);
  // админ: товары
  apSearch.addEventListener('input', () => { apSearchQ = apSearch.value; renderAdminProducts(); });
  apState.addEventListener('click', (e) => {
    const b = e.target.closest('[data-aps]'); if (!b) return;
    apStateFilter = b.dataset.aps; renderAdminProducts();
  });
  apSort.addEventListener('change', renderAdminProducts);
  apTableBody.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (b) {
      const id = Number(b.dataset.id);
      if (b.dataset.action === 'ap-edit') loadProductIntoForm(id);
      else if (b.dataset.action === 'ap-toggle') handleApToggle(id);
      else if (b.dataset.action === 'ap-del') handleApDelete(id);
      return;
    }
    const tr = e.target.closest('tr[data-id]');
    if (tr) loadProductIntoForm(Number(tr.dataset.id));
  });
  $('#btn-ap-lookup').addEventListener('click', handleApLookup);
  apLookupId.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); handleApLookup(); } });
  adminProductForm.addEventListener('submit', handleApSave);
  btnApfCancel.addEventListener('click', resetProductForm);
  // админ: категории
  acAddForm.addEventListener('submit', handleAcAdd);
  acList.addEventListener('click', (e) => {
    const r = e.target.closest('[data-acr]');
    if (r) { handleAcRenameStart(r.dataset.acr); return; }
    const d = e.target.closest('[data-acd]');
    if (d) handleAcDelete(d.dataset.acd);
  });
  acRenameForm.addEventListener('submit', handleAcRenameSave);
  $('#btn-ac-rename-cancel').addEventListener('click', () => { acRenameTarget = null; acRename.hidden = true; });
  // админ: заказы
  aoPayFilters.addEventListener('click', (e) => {
    const b = e.target.closest('[data-aop]'); if (!b || b.disabled) return;
    adminPayFilter = b.dataset.aop; renderAdminOrders();
  });
  aoStageFilter.addEventListener('change', () => { adminStageFilter = aoStageFilter.value; renderAdminOrders(); });
  aoList.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    if (b.dataset.action === 'ao-next') {
      const card = b.closest('.order');
      const errBox = card ? card.querySelector('.order__error') : null;
      if (errBox) hideFormError(errBox);
      handleStageNext(Number(b.dataset.id), errBox);
      return;
    }
    if (b.dataset.action === 'goto-tx') gotoTx(Number(b.dataset.tx));
  });
  // confirm-модал
  $('#btn-confirm-cancel').addEventListener('click', closeConfirm);
  $('#confirm-scrim').addEventListener('click', closeConfirm);
  $('#btn-confirm-ok').addEventListener('click', () => { const cb = confirmCb; closeConfirm(); if (cb) cb(); });
  // Google
  gSlots.forEach((s) => s.fail.addEventListener('click', (e) => {
    const b = e.target.closest('[data-gaction]'); if (!b) return;
    if (b.dataset.gaction === 'retry') retryGoogle();
    else if (b.dataset.gaction === 'newtab') window.open(location.href, '_blank', 'noopener');
  }));
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (gsiState === 'ready') updateGoogleSlots(); }, 220);
  });
  $('#btn-retry').addEventListener('click', loadCatalog);
  // drawer
  $('#btn-drawer-close').addEventListener('click', closeDrawer);
  drawerScrim.addEventListener('click', closeDrawer);
  $('#btn-drawer-minus').addEventListener('click', () => setDrawerQty(drawerQty - 1));
  $('#btn-drawer-plus').addEventListener('click', () => setDrawerQty(drawerQty + 1));
  $('#btn-drawer-add').addEventListener('click', (e) => { if (drawerProduct) addToCart(drawerProduct.id, drawerQty, e.currentTarget); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('#confirm-modal').hidden) closeConfirm();
    else closeDrawer();
  });
}

// ===== Запуск =====
if (!storageProbe()) toast('localStorage недоступен: данные не будут сохраняться между перезагрузками', 'warn');
loadProfile();
loadOrders();
loadBank();
loadOrderAdmin();
fxOn = readJSON(KEYS.fx, true) !== false;
applyFx();
bindEvents();
updateUserChip(); updateAdminUI(); renderAccount(); renderHistory(); renderBank(); updateCartUI();
loadCatalog();
loadGoogle();
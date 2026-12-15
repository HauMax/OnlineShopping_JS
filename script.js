// ===== Online Shopping v4.0 — ТЗ №4: Banking & Payment System + настоящий Google OAuth 2.0 =====
// Каталог (id, name, category, price, emoji, hue, desc) — только в products.json (fetch).
// localStorage: os_profile, os_cart, os_orders (ТЗ №3) + os_bank (счета и операции)
//               + os_google_client_id (необязательное переопределение Client ID).
// Google-вход: официальная кнопка Google Identity Services встроена прямо в карточки
// «Вход» и «Регистрация». Один клик по ней сразу открывает окно выбора аккаунта Google.
// Никаких промежуточных окон приложения и никакого redirect_uri — поэтому ошибка
// redirect_uri_mismatch невозможна: нужен только Authorized JavaScript origins.
// Банковский модуль — учебная имитация по ТЗ №4.
console.info('Online Shopping v4.0 — script.js подключён');

// ===== GOOGLE OAUTH: Client ID из Google Cloud Console =====
// Credentials → OAuth client ID → Web application.
// В Authorized JavaScript origins добавьте точный origin сайта (http://127.0.0.1:5500 и т.п.).
const GOOGLE_CLIENT_ID = '609622089518-8fmifbqqllp4o6r8d5582msur79tklpa.apps.googleusercontent.com';
const LEGACY_CLIENT_IDS = ['469964262613-3rqati8cq3ftbpss71q45q7a9d6rhft8.apps.googleusercontent.com'];
const GSI_SRC = 'https://accounts.google.com/gsi/client';

// ===== Константы =====
const KEYS = { profile: 'os_profile', cart: 'os_cart', orders: 'os_orders', bank: 'os_bank', fx: 'os_fx', googleCfg: 'os_google_client_id' };
const BANK_START = { debit: 10000, limit: 30000 };
const CREDIT_RATE = 0.10; // разовая надбавка 10% при каждом новом использовании кредита
const TX_TYPES = ['TOP_UP', 'CREDIT_TO_DEBIT', 'DEBIT_TO_CREDIT', 'PAYMENT_DEBIT', 'PAYMENT_CREDIT'];
const PAY_TYPES = ['PAYMENT_DEBIT', 'PAYMENT_CREDIT'];

const TX_META = {
  TOP_UP:          { label: 'Пополнение Debit',            cls: 'tx--topup', sign: '+', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 8.5v7M8.5 12h7"/></svg>' },
  CREDIT_TO_DEBIT: { label: 'Credit → Debit',              cls: 'tx--c2d',   sign: '+', icon: '<svg viewBox="0 0 24 24"><path d="M7 4 3.5 7.5 7 11M3.5 7.5H17M17 13l3.5 3.5L17 21M20.5 16.5H7"/></svg>' },
  DEBIT_TO_CREDIT: { label: 'Debit → Credit · погашение',  cls: 'tx--d2c',   sign: '−', icon: '<svg viewBox="0 0 24 24"><path d="M17 4l3.5 3.5L17 11M20.5 7.5H7M7 13l-3.5 3.5L7 21M3.5 16.5H17"/></svg>' },
  PAYMENT_DEBIT:   { label: 'Оплата заказа · Debit',       cls: 'tx--payd',  sign: '−', icon: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6.5" width="19" height="11" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 12h.1M18 12h.1"/></svg>' },
  PAYMENT_CREDIT:  { label: 'Оплата заказа · Credit',      cls: 'tx--payc',  sign: '−', icon: '<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h5"/></svg>' }
};

const GOOGLE_G = '<svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

const TOAST_ICONS = {
  success: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 5-5.5"/></svg>',
  error:   '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.1"/></svg>',
  warn:    '<svg viewBox="0 0 24 24"><path d="M12 3.5 21.5 20h-19L12 3.5Z"/><path d="M12 10v4M12 17v.1"/></svg>',
  info:    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.1"/></svg>'
};
const TRASH_SVG = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6.5 7l1 12a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-12M10 11v6M14 11v6"/></svg>';
const HUES = ['cyan', 'magenta', 'lime', 'amber'];

// ===== Состояние =====
let products = [];
let cart = [];
let orders = [];
let profile = null;
let isLoggedIn = false;
let bank = null;
let bankIssue = null;
let foreignArm = false;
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

// ===== DOM =====
const $ = (s) => document.querySelector(s);
const catalogGrid = $('#catalog-grid'), counter = $('#counter');
const catalogStatus = $('#catalog-status'), catalogError = $('#catalog-error'), catalogErrorText = $('#catalog-error-text');
const btnAll = $('#btn-all'), btnElectronics = $('#btn-electronics'), btnClothes = $('#btn-clothes'), btnHome = $('#btn-home');
const btnSortAsc = $('#btn-sort-asc'), btnSortDesc = $('#btn-sort-desc');
const categoryButtons = [btnAll, btnElectronics, btnClothes, btnHome];
const sortButtons = [btnSortAsc, btnSortDesc];
const searchInput = $('#search-input'), priceMinInput = $('#price-min'), priceMaxInput = $('#price-max'), productIdInput = $('#product-id-input');
const cartBadge = $('#cart-badge'), cartItems = $('#cart-items');
const cartPositions = $('#cart-positions'), cartUnits = $('#cart-units'), cartTotal = $('#cart-total'), btnClearCart = $('#btn-clear-cart');
const checkoutBody = $('#checkout-body'), checkoutSuccess = $('#checkout-success'), checkoutForm = $('#checkout-form');
const checkoutItems = $('#checkout-items'), checkoutTotal = $('#checkout-total'), checkoutCount = $('#checkout-count'), checkoutError = $('#checkout-error');
const recipientName = $('#recipient-name'), deliveryAddress = $('#delivery-address'), btnConfirm = $('#btn-confirm');
const accountAuth = $('#account-auth'), accountProfile = $('#account-profile');
const loginForm = $('#login-form'), loginEmail = $('#login-email'), loginError = $('#login-error'), loginHint = $('#login-hint');
const registerForm = $('#register-form'), regName = $('#reg-name'), regEmail = $('#reg-email'), registerError = $('#register-error'), registerNotice = $('#register-notice');
const historyLocked = $('#history-locked'), historyBody = $('#history-body'), historyList = $('#history-list'), historyCount = $('#history-count');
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
const views = { catalog: $('#view-catalog'), cart: $('#view-cart'), checkout: $('#view-checkout'), account: $('#view-account'), bank: $('#view-bank'), history: $('#view-history') };
const gSlots = [
  { slot: $('#gsi-login-slot'), btn: $('#gsi-login'), skel: $('#gsi-login-skel'), fail: $('#gsi-login-fail'), text: 'continue_with' },
  { slot: $('#gsi-register-slot'), btn: $('#gsi-register'), skel: $('#gsi-register-skel'), fail: $('#gsi-register-fail'), text: 'signup_with' }
];

// ===== Утилиты =====
function formatPrice(price) {
  if (!Number.isFinite(price)) return '— ₽';
  const digits = String(Math.trunc(price));
  let result = '', count = 0;
  for (let i = digits.length - 1; i >= 0; i--) {
    result = digits[i] + result; count++;
    if (count % 3 === 0 && i > 0) result = ' ' + result;
  }
  return result + ' ₽';
}
function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso || '');
  return d.toLocaleString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function esc(v) { return String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function findProductById(id) { for (let i = 0; i < products.length; i++) if (products[i].id === id) return products[i]; return null; }
function emojiOf(productId) { const p = findProductById(productId); return p ? p.emoji : '📦'; }
function hueOf(p) { return p && HUES.includes(p.hue) ? p.hue : 'amber'; }
function popEl(el) { if (!el) return; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
function flashEl(el) {
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: fxOn ? 'smooth' : 'auto' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1800);
}
function inIframe() { try { return window.self !== window.top; } catch (_) { return true; } }
function isBadOrigin() { return location.protocol === 'file:' || location.origin === 'null'; }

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

// ===== Тосты и ошибки форм =====
function toast(text, type = 'info', action = null) {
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
function showFormError(box, msg) { box.querySelector('.form-error__text').textContent = msg; box.hidden = false; }
function hideFormError(box) { box.hidden = true; }

// ===== localStorage =====
function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (e) { toast('Данные «' + key + '» повреждены и не были изменены', 'warn'); return fallback; }
}
function writeJSON(key, value, silent = false) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch (e) { if (!silent) toast('Не удалось сохранить ' + key, 'error'); return false; }
}
function isValidOrder(o) { return o && Number.isFinite(o.id) && typeof o.userEmail === 'string' && Array.isArray(o.items) && Number.isFinite(o.total); }
function safePicture(u) { return (typeof u === 'string' && /^https:\/\/[a-z0-9.-]*googleusercontent\.com\//i.test(u)) ? u : ''; }
function loadState() {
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
  const o = readJSON(KEYS.orders, []);
  orders = Array.isArray(o) ? o.filter(isValidOrder) : [];
  fxOn = readJSON(KEYS.fx, true) !== false;
}

// ===== Каталог: fetch =====
function setCatalogStatus(mode, text) { catalogStatus.className = 'status status--' + mode; catalogStatus.innerHTML = '<i></i>' + esc(text); }
function renderSkeletons() {
  let h = '';
  for (let i = 0; i < 6; i++) h += '<div class="card skeleton"><div class="skeleton__art"></div><div class="skeleton__line"></div><div class="skeleton__line"></div></div>';
  catalogGrid.innerHTML = h;
}
function sanitizeCart(raw) {
  if (!Array.isArray(raw)) return [];
  const merged = [];
  for (const it of raw) {
    if (!it || !Number.isInteger(it.productId) || !Number.isInteger(it.quantity) || it.quantity <= 0) continue;
    if (!findProductById(it.productId)) continue;
    const ex = merged.find((m) => m.productId === it.productId);
    if (ex) ex.quantity += it.quantity; else merged.push({ productId: it.productId, quantity: it.quantity });
  }
  return merged;
}
async function loadCatalog() {
  setCatalogStatus('loading', 'загрузка…');
  catalogError.hidden = true;
  renderSkeletons();
  try {
    const res = await fetch('products.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('ожидался массив');
    const valid = data
      .filter((p) => p && Number.isInteger(p.id) && typeof p.name === 'string' && typeof p.category === 'string' && Number.isFinite(p.price) && p.price >= 0)
      .map((p) => ({
        id: p.id, name: p.name, category: p.category, price: p.price,
        emoji: typeof p.emoji === 'string' && p.emoji ? p.emoji : '📦',
        hue: typeof p.hue === 'string' && p.hue ? p.hue : 'amber',
        desc: typeof p.desc === 'string' ? p.desc : ''
      }));
    if (valid.length === 0) throw new Error('нет корректных товаров');
    products = valid;
    cart = sanitizeCart(readJSON(KEYS.cart, []));
    setCatalogStatus('ok', 'products.json · ' + products.length + ' товаров');
    console.info('Каталог загружен через fetch:', products.length, 'товаров');
    renderCategoryCounts(); updateCatalog(); updateCartUI();
    if (isLoggedIn) renderHistory();
  } catch (err) {
    products = [];
    setCatalogStatus('error', 'ошибка fetch');
    catalogGrid.innerHTML = '';
    counter.textContent = 'Всего товаров: 0';
    catalogErrorText.textContent = location.protocol === 'file:'
      ? 'Страница открыта как file:// — fetch работает только по HTTP. Запустите Live Server и откройте http://адрес.'
      : 'Не удалось загрузить products.json (' + err.message + '). Проверьте, что файл лежит рядом с index.html.';
    catalogError.hidden = false;
  }
}
function renderCategoryCounts() {
  document.querySelectorAll('[data-count]').forEach((el) => {
    const cat = el.dataset.count;
    el.textContent = cat === 'Все товары' ? products.length : products.filter((p) => p.category === cat).length;
  });
}

// ===== Фильтры и сортировка =====
function filterBySearch(list, q) {
  if (!q || q.trim() === '') return list;
  const lq = q.toLowerCase().trim(), out = [];
  for (let i = 0; i < list.length; i++) if (list[i].name.toLowerCase().includes(lq)) out.push(list[i]);
  return out;
}
function filterByPrice(list, min, max) {
  const out = [];
  for (let i = 0; i < list.length; i++) { const p = list[i].price; if (min !== null && p < min) continue; if (max !== null && p > max) continue; out.push(list[i]); }
  return out;
}
function getProductsByCategory(cat) {
  const out = [];
  for (let i = 0; i < products.length; i++) if (cat === 'Все товары' || products[i].category === cat) out.push(products[i]);
  return out;
}
function getFilteredProducts() { return filterByPrice(filterBySearch(getProductsByCategory(selectedCategory), searchQuery), priceMin, priceMax); }
function sortProducts(list, dir) { if (dir === 'asc') list.sort((a, b) => a.price - b.price); else if (dir === 'desc') list.sort((a, b) => b.price - a.price); }
function renderProducts(list) {
  if (products.length === 0) { catalogGrid.innerHTML = ''; return; }
  if (list.length === 0) {
    catalogGrid.innerHTML = '<div class="card empty empty--grid"><div class="empty__icon">🔍</div><h2 class="empty__title">Товары не найдены</h2><p class="empty__text">Измените запрос или сбросьте фильтры.</p><button class="btn" data-action="reset-filters">Сбросить фильтры</button></div>';
    return;
  }
  let h = '';
  for (let i = 0; i < list.length; i++) {
    const p = list[i], hue = hueOf(p);
    h += '<article class="card product" style="--i:' + (i % 12) + '">' +
      '<button class="product__art hue-' + hue + '" data-action="details" data-id="' + p.id + '"><span class="product__emoji">' + p.emoji + '</span><span class="tag hue-' + hue + '">' + esc(p.category) + '</span><span class="product__id">#' + p.id + '</span></button>' +
      '<div class="product__body"><h3 class="product__name"><button class="linklike" data-action="details" data-id="' + p.id + '">' + esc(p.name) + '</button></h3>' +
      '<span class="product__price">' + formatPrice(p.price) + '</span>' +
      '<div class="product__actions"><button class="btn btn--ghost btn--sm" data-action="details" data-id="' + p.id + '">Подробнее</button><button class="btn btn--primary btn--sm" data-action="add" data-id="' + p.id + '">В корзину</button></div></div></article>';
  }
  catalogGrid.innerHTML = h;
}
function updateCatalog() { const v = getFilteredProducts(); sortProducts(v, sortDirection); renderProducts(v); counter.textContent = 'Всего товаров: ' + v.length; }
function markActive(btns, active) { btns.forEach((b) => b.classList.remove('is-active')); active.classList.add('is-active'); }
function selectCategory(cat, btn) { selectedCategory = cat; markActive(categoryButtons, btn); updateCatalog(); }
function selectSort(dir, btn) { sortDirection = dir; markActive(sortButtons, btn); updateCatalog(); }
function applyPriceFilter() {
  const minT = priceMinInput.value.trim(), maxT = priceMaxInput.value.trim();
  let min = null, max = null;
  if (minT !== '') { min = Number(minT); if (!Number.isFinite(min) || min < 0) { toast('Минимальная цена должна быть неотрицательным числом', 'error'); return; } }
  if (maxT !== '') { max = Number(maxT); if (!Number.isFinite(max) || max < 0) { toast('Максимальная цена должна быть неотрицательным числом', 'error'); return; } }
  if (min !== null && max !== null && min > max) { toast('Минимальная цена не может быть больше максимальной', 'error'); return; }
  priceMin = min; priceMax = max; updateCatalog();
}
function applyAllFilters() { searchQuery = searchInput.value; applyPriceFilter(); }
function resetFilters() {
  searchInput.value = ''; priceMinInput.value = ''; priceMaxInput.value = '';
  searchQuery = ''; priceMin = null; priceMax = null; selectedCategory = 'Все товары'; sortDirection = 'none';
  markActive(categoryButtons, btnAll); sortButtons.forEach((b) => b.classList.remove('is-active')); updateCatalog();
}

// ===== Drawer =====
function openDrawer(id) {
  const p = findProductById(id);
  if (!p) { toast('Товар с ID ' + id + ' не найден', 'error'); return; }
  drawerProduct = p; drawerQty = 1;
  const hue = hueOf(p);
  $('#drawer-art').className = 'drawer__art hue-' + hue;
  $('#drawer-emoji').textContent = p.emoji;
  const c = $('#drawer-category'); c.className = 'tag hue-' + hue; c.textContent = p.category;
  $('#drawer-id').textContent = '#' + p.id;
  $('#drawer-name').textContent = p.name;
  $('#drawer-desc').textContent = p.desc;
  $('#drawer-price').textContent = formatPrice(p.price);
  $('#drawer-qty').textContent = '1';
  $('#btn-drawer-minus').disabled = true; $('#btn-drawer-plus').disabled = false;
  lastFocus = document.activeElement;
  clearTimeout(scrimTimer); drawerScrim.hidden = false;
  requestAnimationFrame(() => drawerScrim.classList.add('is-open'));
  drawer.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll'); $('#btn-drawer-close').focus();
}
function closeDrawer() {
  if (!drawer.classList.contains('is-open')) return;
  drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true');
  drawerScrim.classList.remove('is-open');
  scrimTimer = setTimeout(() => { drawerScrim.hidden = true; }, 300);
  document.body.classList.remove('no-scroll');
  if (lastFocus && lastFocus.isConnected) lastFocus.focus();
}
function setDrawerQty(q) {
  drawerQty = Math.min(99, Math.max(1, q));
  $('#drawer-qty').textContent = String(drawerQty);
  $('#btn-drawer-minus').disabled = drawerQty <= 1; $('#btn-drawer-plus').disabled = drawerQty >= 99;
}
function showProductDetails() {
  const t = productIdInput.value.trim();
  if (t === '') { toast('Введите ID товара', 'warn'); return; }
  const id = Number(t);
  if (!Number.isFinite(id)) { toast('ID должен быть числом', 'error'); return; }
  openDrawer(id);
}

// ===== Корзина =====
function persistCart() { writeJSON(KEYS.cart, cart); }
function bumpBadge() { cartBadge.classList.remove('pop'); void cartBadge.offsetWidth; cartBadge.classList.add('pop'); }
function flashAdded(btn) { const o = btn.innerHTML; btn.classList.add('is-added'); btn.innerHTML = '✓ Добавлено'; setTimeout(() => { btn.classList.remove('is-added'); btn.innerHTML = o; }, 900); }
function addToCart(id, qty = 1, src = null) {
  const p = findProductById(id);
  if (!p) { toast('Товар не найден в каталоге', 'error'); return; }
  const ex = cart.find((i) => i.productId === id);
  if (ex) ex.quantity += qty; else cart.push({ productId: id, quantity: qty });
  persistCart(); updateCartUI(); bumpBadge();
  toast('«' + p.name + '» × ' + qty + ' — в корзине', 'success');
  if (src) flashAdded(src);
}
function changeQuantity(id, d) {
  for (let i = 0; i < cart.length; i++) if (cart[i].productId === id) { cart[i].quantity += d; if (cart[i].quantity <= 0) cart.splice(i, 1); break; }
  persistCart(); updateCartUI();
}
function restoreItems(items) {
  for (const it of items) {
    if (!findProductById(it.productId)) continue;
    const ex = cart.find((i) => i.productId === it.productId);
    if (ex) ex.quantity += it.quantity; else cart.push({ productId: it.productId, quantity: it.quantity });
  }
  persistCart(); updateCartUI(); bumpBadge();
}
function removeFromCart(id) {
  const idx = cart.findIndex((i) => i.productId === id);
  if (idx === -1) return;
  const removed = { productId: cart[idx].productId, quantity: cart[idx].quantity };
  const p = findProductById(id);
  cart.splice(idx, 1); persistCart(); updateCartUI();
  toast('«' + (p ? p.name : 'ID ' + id) + '» удалён', 'info', { label: 'Отменить', fn: () => restoreItems([removed]) });
}
function clearCart() {
  if (cart.length === 0) return;
  const snap = cart.map((i) => ({ productId: i.productId, quantity: i.quantity }));
  cart = []; persistCart(); updateCartUI();
  toast('Корзина очищена', 'info', { label: 'Отменить', fn: () => restoreItems(snap) });
}
function getCartStats() {
  let positions = 0, units = 0, total = 0;
  for (const it of cart) { const p = findProductById(it.productId); if (!p) continue; positions++; units += it.quantity; total += p.price * it.quantity; }
  return { positions, units, total };
}
function updateCartUI() {
  const s = getCartStats();
  cartBadge.textContent = String(s.units); cartBadge.classList.toggle('is-zero', s.units === 0);
  if (cart.length === 0) {
    cartItems.innerHTML = '<div class="empty"><div class="empty__icon">🛒</div><h2 class="empty__title">Корзина пуста</h2><p class="empty__text">Добавьте товары из каталога.</p><button class="btn btn--primary" data-action="go-catalog">Перейти в каталог</button></div>';
  } else {
    let h = '';
    for (const it of cart) {
      const p = findProductById(it.productId); if (!p) continue;
      const hue = hueOf(p);
      h += '<div class="cart-item"><div class="thumb hue-' + hue + '">' + p.emoji + '</div>' +
        '<div class="cart-item__info"><div class="cart-item__name">ID ' + p.id + ' · ' + esc(p.name) + '</div><div class="cart-item__unit">' + formatPrice(p.price) + ' / шт</div></div>' +
        '<div class="stepper"><button class="stepper__btn" data-action="dec" data-id="' + p.id + '">−</button><span class="stepper__qty">' + it.quantity + '</span><button class="stepper__btn" data-action="inc" data-id="' + p.id + '">+</button></div>' +
        '<div class="cart-item__total">' + formatPrice(p.price * it.quantity) + '</div>' +
        '<button class="iconbtn iconbtn--danger" data-action="remove" data-id="' + p.id + '" aria-label="Удалить">' + TRASH_SVG + '</button></div>';
    }
    cartItems.innerHTML = h;
  }
  cartPositions.textContent = String(s.positions); cartUnits.textContent = String(s.units); cartTotal.textContent = formatPrice(s.total);
  btnClearCart.disabled = cart.length === 0;
  if (currentView === 'checkout' && !checkoutBody.hidden) renderCheckoutSummary();
}

// ===== Навигация =====
function switchView(name) {
  if (!views[name]) return;
  currentView = name;
  for (const k of Object.keys(views)) views[k].classList.toggle('is-active', k === name);
  document.querySelectorAll('.nav__btn').forEach((b) => b.classList.toggle('is-active', b.dataset.nav === (name === 'checkout' ? 'cart' : name)));
  if (name === 'account') renderAccount();
  if (name === 'history') renderHistory();
  if (name === 'bank') renderBank();
  if (name === 'cart') updateCartUI();
  closeDrawer(); window.scrollTo(0, 0);
}
function gotoOrder(id) { switchView('history'); requestAnimationFrame(() => flashEl($('#order-' + id))); }
function gotoTx(id) { txFilter = 'all'; switchView('bank'); requestAnimationFrame(() => flashEl($('#tx-' + id))); }

// ===== Регистрация / вход / выход =====
function updateUserChip() {
  const on = isLoggedIn && profile;
  $('#user-chip-label').textContent = on ? profile.name : 'Гость';
  $('#user-chip-dot').classList.toggle('is-on', !!on);
}
function finishAuthUI() {
  registerForm.reset(); loginForm.reset();
  hideFormError(loginError); hideFormError(registerError);
  ensureBank();
  updateUserChip(); renderAccount(); renderHistory(); renderBank();
}
function handleRegister(e) {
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
function handleLogin(e) {
  e.preventDefault(); hideFormError(loginError);
  const raw = loginEmail.value.trim();
  if (raw === '' || !loginEmail.checkValidity()) { showFormError(loginError, 'Введите корректный email.'); return; }
  if (!profile || raw.toLowerCase() !== profile.email) { showFormError(loginError, 'Профиль не найден.'); return; }
  isLoggedIn = true;
  finishAuthUI(); switchView('account');
  toast('Вход выполнен: ' + profile.name, 'success');
}
function handleLogout() {
  isLoggedIn = false;
  try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (_) {}
  updateUserChip(); renderAccount(); renderHistory(); renderBank();
  toast('Вы вышли. Каталог и корзина доступны.', 'info');
}
function getUserOrders() { return profile ? orders.filter((o) => o.userEmail === profile.email) : []; }

// ===== GOOGLE OAUTH 2.0 — официальная кнопка GIS прямо в карточках =====
function isClientId(v) { return typeof v === 'string' && /^[0-9A-Za-z_-]+\.apps\.googleusercontent\.com$/.test(v.trim()) && v.trim().length > 30; }
function getGoogleClientId() {
  const stored = readJSON(KEYS.googleCfg, '');
  if (isClientId(stored)) return stored.trim();
  return isClientId(GOOGLE_CLIENT_ID) ? GOOGLE_CLIENT_ID.trim() : '';
}
function migrateGoogleClientId() {
  try {
    const raw = localStorage.getItem(KEYS.googleCfg);
    if (raw === null) return;
    const stored = JSON.parse(raw);
    if (typeof stored === 'string' && LEGACY_CLIENT_IDS.includes(stored.trim())) {
      localStorage.removeItem(KEYS.googleCfg);
      console.info('Google OAuth: старый Client ID удалён, используется', GOOGLE_CLIENT_ID);
    }
  } catch (_) {}
}
function decodeJwtPayload(jwt) {
  const parts = String(jwt).split('.');
  if (parts.length !== 3) throw new Error('некорректный формат токена');
  const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder('utf-8').decode(bytes));
}
function validateIdToken(p, clientId) {
  const iss = String(p.iss || '');
  if (iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') throw new Error('неверный издатель токена');
  if (p.aud !== clientId) throw new Error('токен выдан для другого Client ID');
  if (!Number.isFinite(p.exp) || p.exp * 1000 < Date.now() - 60000) throw new Error('токен истёк — повторите вход');
  if (!p.email) throw new Error('Google не вернул email');
  if (p.email_verified !== true && p.email_verified !== 'true') throw new Error('email Google не подтверждён');
}
function applyGoogleProfile(g) {
  const picture = safePicture(g.picture);
  if (profile && profile.email !== g.email) {
    toast('На устройстве уже есть профиль ' + profile.email + '. По ТЗ один профиль: войдите по его email или используйте Google-аккаунт с тем же адресом.', 'error');
    switchView('account');
    return;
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
function handleGoogleCredential(response) {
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
  } catch (e) {
    toast('Google-вход не выполнен: ' + e.message, 'error');
  }
}
function loadScriptOnce(src, timeoutMs) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = true;
    const t = setTimeout(() => { s.remove(); reject(new Error('timeout')); }, timeoutMs);
    s.onload = () => {
      clearTimeout(t);
      if (window.google && google.accounts && google.accounts.id) resolve();
      else reject(new Error('sdk'));
    };
    s.onerror = () => { clearTimeout(t); s.remove(); reject(new Error('network')); };
    document.head.appendChild(s);
  });
}
function ensureGsi() {
  if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
  if (gsiPromise) return gsiPromise;
  gsiPromise = (async () => {
    if (!navigator.onLine) throw new Error('offline');
    try { await loadScriptOnce(GSI_SRC, 9000); }
    catch (e1) { await loadScriptOnce(GSI_SRC + '?hl=ru', 9000); }
  })().catch((e) => { gsiPromise = null; throw e; });
  return gsiPromise;
}
function describeGsiError(err) {
  if (isBadOrigin()) return 'Google работает только по http(s). Откройте сайт через Live Server (http://localhost:…). Вход по email доступен.';
  if (!navigator.onLine) return 'Нет подключения к интернету. Вход по email доступен.';
  if (inIframe()) return 'Встроенное окно предпросмотра блокирует Google. Откройте приложение в отдельной вкладке. Вход по email доступен.';
  if (err && err.message === 'timeout') return 'Google не ответил вовремя. Проверьте сеть и блокировщики, затем повторите. Вход по email доступен.';
  return 'Не удалось загрузить Google Identity Services (сеть, блокировщик или CSP). Вход по email доступен.';
}
function renderGoogleSlot(s) {
  const w = Math.max(200, Math.min(400, Math.floor(s.slot.clientWidth || 0)));
  if (!w) return;
  if (s.btn.dataset.rendered === '1' && Math.abs(Number(s.btn.dataset.w || 0) - w) < 8) return;
  s.btn.innerHTML = '';
  google.accounts.id.renderButton(s.btn, {
    theme: 'outline', size: 'large', shape: 'pill',
    text: s.text, logo_alignment: 'center', locale: 'ru', width: w
  });
  s.btn.dataset.rendered = '1';
  s.btn.dataset.w = String(w);
}
function updateGoogleSlots() {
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
    } else {
      s.skel.hidden = false; s.btn.hidden = true; s.fail.hidden = true;
    }
  }
}
async function loadGoogle() {
  const id = getGoogleClientId();
  if (!id) { gsiState = 'failed'; gsiError = 'Не указан Client ID (константа GOOGLE_CLIENT_ID в script.js). Вход по email доступен.'; updateGoogleSlots(); return; }
  if (isBadOrigin()) { gsiState = 'failed'; gsiError = describeGsiError(null); updateGoogleSlots(); return; }
  gsiState = 'loading'; updateGoogleSlots();
  try {
    await ensureGsi();
    if (gsiInitId !== id) {
      google.accounts.id.initialize({
        client_id: id,
        callback: handleGoogleCredential,
        auto_select: false,
        cancel_on_tap_outside: true,
        context: 'signin'
      });
      gsiInitId = id;
      gSlots.forEach((s) => { s.btn.dataset.rendered = ''; });
    }
    gsiState = 'ready'; gsiError = '';
  } catch (err) {
    gsiState = 'failed'; gsiError = describeGsiError(err);
  }
  updateGoogleSlots();
}
function retryGoogle() {
  gsiPromise = null; gsiInitId = '';
  gSlots.forEach((s) => { s.btn.dataset.rendered = ''; s.btn.innerHTML = ''; });
  loadGoogle();
}

// ===== БАНК: модель, проверки, операции =====
function isValidTx(t, limit) {
  return t && Number.isSafeInteger(t.id) && t.id > 0
    && typeof t.createdAt === 'string'
    && TX_TYPES.includes(t.type)
    && Number.isSafeInteger(t.amount) && t.amount > 0
    && Number.isSafeInteger(t.interest) && t.interest >= 0
    && (t.orderId === null || Number.isSafeInteger(t.orderId))
    && Number.isSafeInteger(t.debitAfter) && t.debitAfter >= 0
    && Number.isSafeInteger(t.debtAfter) && t.debtAfter >= 0 && t.debtAfter <= limit;
}
function isValidBank(b) {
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
function loadBank() {
  bank = null; bankIssue = null;
  let raw = null;
  try { raw = localStorage.getItem(KEYS.bank); }
  catch (e) { bankIssue = 'corrupt'; return; }
  if (raw === null) return;
  let parsed = null;
  try { parsed = JSON.parse(raw); } catch (e) { bankIssue = 'corrupt'; return; }
  if (!isValidBank(parsed)) { bankIssue = 'corrupt'; return; }
  bank = parsed;
}
function bankStatus() {
  if (!isLoggedIn || !profile) return 'guest';
  if (bankIssue === 'corrupt') return 'corrupt';
  if (bank && bank.userEmail !== profile.email) return 'foreign';
  if (!bank) return 'missing';
  return 'ready';
}
function createBankFresh() {
  const fresh = { userEmail: profile.email, debitBalance: BANK_START.debit, creditLimit: BANK_START.limit, creditDebt: 0, transactions: [] };
  if (!writeJSON(KEYS.bank, fresh, true)) { toast('Не удалось сохранить os_bank — счета не созданы', 'error'); return; }
  bank = fresh; bankIssue = null; foreignArm = false;
  renderBank(); renderAccount(); renderHistory();
  toast('Учебные счета созданы: Debit ' + formatPrice(BANK_START.debit) + ' · лимит ' + formatPrice(BANK_START.limit), 'success');
}
function ensureBank() { if (bankStatus() === 'missing') createBankFresh(); }

function parseAmount(raw) {
  const t = String(raw).trim();
  if (t === '') return { error: 'Введите сумму.' };
  const n = Number(t);
  if (!Number.isFinite(n)) return { error: 'Сумма должна быть числом (NaN и Infinity не принимаются).' };
  if (!Number.isSafeInteger(n)) return { error: 'Только целые безопасные числа рублей — без дробей.' };
  if (n <= 0) return { error: 'Сумма должна быть больше нуля.' };
  return { value: n };
}
function creditInterest(amount) { return Math.round(amount * CREDIT_RATE); }

function computeOperation(b, type, amount) {
  let debit = b.debitBalance, debt = b.creditDebt, interest = 0;
  const avail = b.creditLimit - debt;
  switch (type) {
    case 'TOP_UP':
      debit += amount;
      break;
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
    default:
      return { error: 'Неизвестный тип операции.' };
  }
  if (!Number.isSafeInteger(debit) || debit < 0) return { error: 'Итоговый баланс выходит за допустимый диапазон.' };
  if (!Number.isSafeInteger(debt) || debt < 0 || debt > b.creditLimit) return { error: 'Итоговый долг выходит за допустимый диапазон.' };
  return { debit, debt, interest };
}
function nextTxId(b) { let m = 0; for (const t of b.transactions) if (t.id > m) m = t.id; return m + 1; }
function getPaidTxByOrder() {
  const map = new Map();
  if (bank) for (const t of bank.transactions) if (PAY_TYPES.includes(t.type) && t.orderId !== null) map.set(t.orderId, t);
  return map;
}
function orderStatus(o) { return getPaidTxByOrder().has(o.id) ? 'DEMO_PAID' : 'DEMO_CREATED'; }

function commitBankOp(type, amount, orderId, errBox) {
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
  renderBank(); renderHistory(); renderAccount();
  popEl(debitValue); popEl(creditAvail);
  return true;
}
function handleTopUp(e) {
  e.preventDefault(); hideFormError(topupError);
  const p = parseAmount(topupAmount.value);
  if (p.error) { showFormError(topupError, p.error); return; }
  if (commitBankOp('TOP_UP', p.value, null, topupError)) {
    topupForm.reset(); updatePreviews();
    toast('Пополнение выполнено: +' + formatPrice(p.value) + ' на Debit', 'success');
  }
}
function handleBorrow(e) {
  e.preventDefault(); hideFormError(borrowError);
  const p = parseAmount(borrowAmount.value);
  if (p.error) { showFormError(borrowError, p.error); return; }
  if (commitBankOp('CREDIT_TO_DEBIT', p.value, null, borrowError)) {
    const i = creditInterest(p.value);
    borrowForm.reset(); updatePreviews();
    toast('Перевод выполнен: +' + formatPrice(p.value) + ' на Debit · проценты ' + formatPrice(i), 'success');
  }
}
function handleRepay(e) {
  e.preventDefault(); hideFormError(repayError);
  const p = parseAmount(repayAmount.value);
  if (p.error) { showFormError(repayError, p.error); return; }
  if (commitBankOp('DEBIT_TO_CREDIT', p.value, null, repayError)) {
    repayForm.reset(); updatePreviews();
    toast('Погашение выполнено: долг уменьшен на ' + formatPrice(p.value), 'success');
  }
}
function payOrder(orderId, errBox) {
  const fail = (m) => { if (errBox) showFormError(errBox, m); else toast(m, 'error'); };
  if (!isLoggedIn || !profile) { fail('Сначала выполните учебный вход.'); return; }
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

function previewFor(type, raw) {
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
function setPreview(el, p) { el.textContent = p.text; el.className = 'op-preview' + (p.cls ? ' ' + p.cls : ''); }
function updatePreviews() {
  setPreview(topupPreview, previewFor('TOP_UP', topupAmount.value));
  setPreview(borrowPreview, previewFor('CREDIT_TO_DEBIT', borrowAmount.value));
  setPreview(repayPreview, previewFor('DEBIT_TO_CREDIT', repayAmount.value));
}

// ===== БАНК: рендер =====
function updateBankStrip() {
  if (!isLoggedIn || !profile) return;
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
function renderBank() {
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
function renderTransactions() {
  if (!bank) return;
  const all = bank.transactions;
  txCount.textContent = String(all.length);
  txInterest.textContent = formatPrice(all.reduce((s, t) => s + t.interest, 0));
  txFilters.querySelectorAll('.chip-sm').forEach((b) => b.classList.toggle('is-active', b.dataset.txf === txFilter));
  const match = (t) => txFilter === 'all'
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
function handleBankReread() {
  loadBank(); renderBank(); renderAccount(); renderHistory();
  const st = bankStatus();
  if (st === 'ready') toast('Счета восстановлены из os_bank', 'success');
  else if (st === 'corrupt') toast('Запись os_bank по-прежнему повреждена — счета не перезаписаны', 'warn');
  else toast('Запись os_bank перечитана', 'info');
}
function handleBankCreate() {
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
  const pb = $('#profile-provider');
  if (isGoogle) { pb.className = 'badge badge--google'; pb.innerHTML = GOOGLE_G + ' GOOGLE OAUTH'; }
  else { pb.className = 'badge badge--profile'; pb.textContent = 'DEMO PROFILE'; }
  $('#profile-auth-note').textContent = isGoogle
    ? 'Вход: Google OAuth 2.0 · email подтверждён Google'
    : 'Вход: учебный email (демо) · можно привязать Google с тем же адресом';
  $('#profile-orders').textContent = String(uo.length);
  $('#profile-paid').textContent = String(paidOrders.length);
  $('#profile-spent').textContent = formatPrice(paidOrders.reduce((s, o) => s + o.total, 0));
  $('#profile-no-orders').hidden = uo.length > 0;
  updateBankStrip();
}

// ===== Checkout =====
function openCheckout() {
  if (cart.length === 0) { toast('Добавьте товары в корзину', 'warn'); return; }
  if (!isLoggedIn || !profile) { toast('Сначала выполните вход — корзина сохранена', 'warn'); switchView('account'); loginEmail.focus(); return; }
  checkoutSuccess.hidden = true; checkoutBody.hidden = false; hideFormError(checkoutError);
  if (recipientName.value.trim() === '') recipientName.value = profile.name;
  renderCheckoutSummary(); switchView('checkout');
}
function renderCheckoutSummary() {
  const s = getCartStats(); let h = '';
  for (const it of cart) {
    const p = findProductById(it.productId); if (!p) continue;
    h += '<div class="co-item"><span class="co-item__emoji">' + p.emoji + '</span><span class="co-item__name">' + esc(p.name) + '</span><span class="co-item__qty">× ' + it.quantity + '</span><span class="co-item__sum">' + formatPrice(p.price * it.quantity) + '</span></div>';
  }
  checkoutItems.innerHTML = h || '<p class="muted">Корзина пуста</p>';
  checkoutTotal.textContent = formatPrice(s.total);
  checkoutCount.textContent = '· ' + s.positions + ' поз. / ' + s.units + ' шт';
}
function nextOrderId() { let m = 0; for (const o of orders) if (Number.isFinite(o.id) && o.id > m) m = o.id; return m + 1; }
function handleConfirmOrder(e) {
  e.preventDefault();
  if (isSubmitting) return;
  hideFormError(checkoutError);
  const fail = (m) => { showFormError(checkoutError, m); checkoutError.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  if (!isLoggedIn || !profile) { fail('Сессия завершена. Войдите заново.'); return; }
  if (cart.length === 0) { fail('Добавьте товары в корзину.'); return; }
  let total = 0; const items = [];
  for (const ci of cart) {
    const p = findProductById(ci.productId);
    if (!p) { fail('Товар ID ' + ci.productId + ' отсутствует в каталоге.'); return; }
    if (!Number.isInteger(ci.quantity) || ci.quantity <= 0) { fail('Некорректное количество «' + p.name + '».'); return; }
    total += p.price * ci.quantity;
    items.push({ productId: p.id, name: p.name, price: p.price, quantity: ci.quantity });
  }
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
  orders = updated; cart = []; writeJSON(KEYS.cart, cart);
  lastCreatedOrderId = order.id;
  updateCartUI(); renderAccount(); renderHistory();
  checkoutForm.reset(); checkoutBody.hidden = true; checkoutSuccess.hidden = false;
  $('#success-number').textContent = '№' + order.id;
  $('#success-total').textContent = formatPrice(order.total);
  const sp = $('#success-payment'); sp.textContent = order.paymentMethod;
  sp.className = 'badge badge--' + (order.paymentMethod === 'Debit' ? 'debit' : 'credit');
  bumpBadge();
  toast('Учебный заказ №' + order.id + ' создан. Оплата не выполнялась.', 'success');
  isSubmitting = false; btnConfirm.disabled = false;
}

// ===== История заказов =====
function renderHistory() {
  const on = isLoggedIn && profile;
  historyLocked.hidden = !!on; historyBody.hidden = !on; historyCount.hidden = !on;
  if (!on) { historyList.innerHTML = ''; return; }
  const uo = getUserOrders().slice().sort((a, b) => b.id - a.id);
  const paid = getPaidTxByOrder();
  historyCount.textContent = 'Заказов: ' + uo.length;
  if (uo.length === 0) {
    historyList.innerHTML = '<div class="card empty"><div class="empty__icon">📭</div><h2 class="empty__title">У вас пока нет заказов</h2><p class="empty__text">Оформите первый учебный заказ.</p><button class="btn btn--primary" data-action="go-catalog">В каталог</button></div>';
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
      ih += '<li class="oi"><span class="oi__emoji">' + emojiOf(it.productId) + '</span><span class="oi__name">' + esc(it.name) + '</span><span class="oi__qty">× ' + q + '</span><span class="oi__sum">' + formatPrice(pr * q) + '</span></li>';
    }
    h += '<article class="card order" id="order-' + o.id + '" style="--i:' + i + '">' +
      '<div class="order__head"><span class="order__num">Заказ №' + o.id + '</span><span class="order__date">' + esc(formatDate(o.createdAt)) + '</span>' +
      '<span class="order__badges"><span class="badge badge--' + pc + '">' + esc(o.paymentMethod) + '</span>' +
      '<span class="badge ' + (payTx ? 'badge--paid' : 'badge--status') + '"><i></i>' + status + '</span></span></div>' +
      '<ul class="order__items">' + ih + '</ul>' +
      '<div class="order__foot"><span>Итого</span><span class="order__total">' + formatPrice(o.total) + '</span>' +
      (payTx
        ? '<button class="btn btn--ghost btn--sm order__pay" data-action="goto-tx" data-tx="' + payTx.id + '">Оплачено · операция №' + payTx.id + ' →</button>'
        : '<button class="btn btn--primary btn--sm order__pay" data-action="pay-order" data-id="' + o.id + '">Оплатить</button>') +
      '</div>' +
      (payTx ? '' : '<div class="form-error order__error" hidden><span class="form-error__icon">!</span><span class="form-error__text"></span></div>') +
      '</article>';
  }
  historyList.innerHTML = h;
}

// ===== События =====
function bindEvents() {
  document.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.nav)));
  $('#user-chip').addEventListener('click', () => switchView('account'));
  $('#btn-fx').addEventListener('click', toggleFx);

  btnAll.addEventListener('click', () => selectCategory('Все товары', btnAll));
  btnElectronics.addEventListener('click', () => selectCategory('Электроника', btnElectronics));
  btnClothes.addEventListener('click', () => selectCategory('Одежда', btnClothes));
  btnHome.addEventListener('click', () => selectCategory('Дом', btnHome));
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

  // Банк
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

  // Google: кнопка GIS уже в карточке; здесь только повтор загрузки и открытие вкладки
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
  $('#btn-drawer-close').addEventListener('click', closeDrawer);
  drawerScrim.addEventListener('click', closeDrawer);
  $('#btn-drawer-minus').addEventListener('click', () => setDrawerQty(drawerQty - 1));
  $('#btn-drawer-plus').addEventListener('click', () => setDrawerQty(drawerQty + 1));
  $('#btn-drawer-add').addEventListener('click', (e) => { if (drawerProduct) addToCart(drawerProduct.id, drawerQty, e.currentTarget); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });
}

// ===== Запуск =====
loadState();
loadBank();
migrateGoogleClientId();
applyFx();
bindEvents();
updateUserChip(); renderAccount(); renderHistory(); renderBank(); updateCartUI();
loadCatalog();
loadGoogle();
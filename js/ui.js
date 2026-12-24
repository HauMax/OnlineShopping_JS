// ===== ui.js — отрисовка DOM, сообщения и отображение переданных данных.
// Не выполняет финансовых операций, не выдаёт ID и не пишет хранилище. =====
import { ALL_CATEGORY, STAGES, NEXT_STAGE, NEXT_LABEL, STAGE_META } from './constants.js'; // статусы и подписи
import { formatPrice, formatMoney2, formatDate } from './format.js';                       // форматирование для экрана

const $ = (s) => document.querySelector(s);                    // один элемент по селектору
const $$ = (s) => Array.from(document.querySelectorAll(s));    // массив элементов
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); // защита от HTML-инъекций

// ===== иконки (display-only) =====
const TX_META = { // вид каждой банковской операции: подпись, класс, знак, иконка
  TOP_UP:          { label: 'Пополнение Debit',            cls: 'tx--topup', sign: '+', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 8.5v7M8.5 12h7"/></svg>' },
  CREDIT_TO_DEBIT: { label: 'Credit → Debit',              cls: 'tx--c2d',   sign: '+', icon: '<svg viewBox="0 0 24 24"><path d="M7 4 3.5 7.5 7 11M3.5 7.5H17M17 13l3.5 3.5L17 21M20.5 16.5H7"/></svg>' },
  DEBIT_TO_CREDIT: { label: 'Debit → Credit · погашение',  cls: 'tx--d2c',   sign: '−', icon: '<svg viewBox="0 0 24 24"><path d="M17 4l3.5 3.5L17 11M20.5 7.5H7M7 13l-3.5 3.5L7 21M3.5 16.5H17"/></svg>' },
  PAYMENT_DEBIT:   { label: 'Оплата заказа · Debit',       cls: 'tx--payd',  sign: '−', icon: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6.5" width="19" height="11" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 12h.1M18 12h.1"/></svg>' },
  PAYMENT_CREDIT:  { label: 'Оплата заказа · Credit',      cls: 'tx--payc',  sign: '−', icon: '<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h5"/></svg>' }
};
const TOAST_ICONS = { // иконки тостов по типу
  success: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 5-5.5"/></svg>',
  error:   '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.1"/></svg>',
  warn:    '<svg viewBox="0 0 24 24"><path d="M12 3.5 21.5 20h-19L12 3.5Z"/><path d="M12 10v4M12 17v.1"/></svg>',
  info:    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.1"/></svg>'
};
const TRASH_SVG = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6.5 7l1 12a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-12M10 11v6M14 11v6"/></svg>'; // удалить
const EDIT_SVG  = '<svg viewBox="0 0 24 24"><path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17l-1 4z"/><path d="m13.5 6.5 3 3"/></svg>'; // редактировать
const ARCH_SVG  = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/></svg>'; // в архив
const REST_SVG  = '<svg viewBox="0 0 24 24"><path d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/><path d="M4 21h16"/></svg>'; // восстановить
const GOOGLE_G  = '<svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>'; // логотип Google

// ===== DOM-ссылки (единственный кэш элементов; main берёт их отсюда для событий) =====
export const els = {
  brand: $('#brand'), navAdmin: $('#nav-admin'), btnAdmin: $('#btn-admin'), btnFx: $('#btn-fx'), fxLabel: $('#fx-label'),
  userChip: $('#user-chip'), userChipLabel: $('#user-chip-label'), userChipDot: $('#user-chip-dot'),
  views: { catalog: $('#view-catalog'), cart: $('#view-cart'), checkout: $('#view-checkout'), account: $('#view-account'), bank: $('#view-bank'), history: $('#view-history'), admin: $('#view-admin') },
  catalogGrid: $('#catalog-grid'), counter: $('#counter'), catalogStatus: $('#catalog-status'),
  catalogError: $('#catalog-error'), catalogErrorText: $('#catalog-error-text'), btnRetry: $('#btn-retry'),
  categoryChips: $('#category-chips'), btnSortAsc: $('#btn-sort-asc'), btnSortDesc: $('#btn-sort-desc'),
  searchInput: $('#search-input'), priceMin: $('#price-min'), priceMax: $('#price-max'),
  btnApply: $('#btn-apply'), btnReset: $('#btn-reset'), productIdInput: $('#product-id-input'), btnShowDetails: $('#btn-show-details'),
  cartBadge: $('#cart-badge'), cartItems: $('#cart-items'), cartBlocked: $('#cart-blocked'), cartCatalogWarn: $('#cart-catalog-warn'),
  cartPositions: $('#cart-positions'), cartUnits: $('#cart-units'), cartTotal: $('#cart-total'),
  btnClearCart: $('#btn-clear-cart'), btnCheckout: $('#btn-checkout'),
  checkoutBody: $('#checkout-body'), checkoutSuccess: $('#checkout-success'), checkoutForm: $('#checkout-form'),
  checkoutItems: $('#checkout-items'), checkoutTotal: $('#checkout-total'), checkoutCount: $('#checkout-count'), checkoutError: $('#checkout-error'),
  recipientName: $('#recipient-name'), deliveryAddress: $('#delivery-address'), btnConfirm: $('#btn-confirm'), btnBackCart: $('#btn-back-cart'),
  successNumber: $('#success-number'), successTotal: $('#success-total'), successPayment: $('#success-payment'),
  btnSuccessPay: $('#btn-success-pay'), btnSuccessHistory: $('#btn-success-history'), btnSuccessCatalog: $('#btn-success-catalog'),
  accountAuth: $('#account-auth'), accountProfile: $('#account-profile'),
  loginForm: $('#login-form'), loginEmail: $('#login-email'), loginError: $('#login-error'), loginHint: $('#login-hint'),
  registerForm: $('#register-form'), regName: $('#reg-name'), regEmail: $('#reg-email'), registerError: $('#register-error'), registerNotice: $('#register-notice'),
  btnLogout: $('#btn-logout'), profileAvatar: $('#profile-avatar'), profileAvatarImg: $('#profile-avatar-img'), profileG: $('#profile-g'),
  profileName: $('#profile-name'), profileEmail: $('#profile-email'), profileProvider: $('#profile-provider'), profileAuthNote: $('#profile-auth-note'),
  profileOrders: $('#profile-orders'), profilePaid: $('#profile-paid'), profileSpent: $('#profile-spent'), profileNoOrders: $('#profile-no-orders'),
  bankStrip: $('#bank-strip'), bankStripWarn: $('#bank-strip-warn'), stripDebit: $('#strip-debit'), stripCredit: $('#strip-credit'), stripDebt: $('#strip-debt'),
  btnProfileBank: $('#btn-profile-bank'), btnProfileCatalog: $('#btn-profile-catalog'), btnProfileHistory: $('#btn-profile-history'),
  btnAdminToggle: $('#btn-admin-toggle'), adminToggleLabel: $('#admin-toggle-label'),
  bankLocked: $('#bank-locked'), bankIssue: $('#bank-issue'), bankBody: $('#bank-body'),
  bankIssueTitle: $('#bank-issue-title'), bankIssueText: $('#bank-issue-text'), btnBankReread: $('#btn-bank-reread'), btnBankCreate: $('#btn-bank-create'),
  bankOwner: $('#bank-owner'), debitValue: $('#debit-value'), debitTopups: $('#debit-topups'), debitPaid: $('#debit-paid'),
  creditAvail: $('#credit-avail'), gaugeFill: $('#gauge-fill'), gaugeDebt: $('#gauge-debt'), gaugeLimit: $('#gauge-limit'), gaugePct: $('#gauge-pct'),
  topupForm: $('#topup-form'), topupAmount: $('#topup-amount'), topupError: $('#topup-error'), topupPreview: $('#topup-preview'), topupQuick: $('#topup-quick'),
  borrowForm: $('#borrow-form'), borrowAmount: $('#borrow-amount'), borrowError: $('#borrow-error'), borrowPreview: $('#borrow-preview'),
  repayForm: $('#repay-form'), repayAmount: $('#repay-amount'), repayError: $('#repay-error'), repayPreview: $('#repay-preview'),
  txCount: $('#tx-count'), txInterest: $('#tx-interest'), txFilters: $('#tx-filters'), txList: $('#tx-list'), btnBankLogin: $('#btn-bank-login'),
  historyLocked: $('#history-locked'), historyBody: $('#history-body'), historyList: $('#history-list'), historyCount: $('#history-count'),
  historyBankWarn: $('#history-bank-warn'), btnHistoryLogin: $('#btn-history-login'),
  drawer: $('#drawer'), drawerScrim: $('#drawer-scrim'), drawerArt: $('#drawer-art'), drawerEmoji: $('#drawer-emoji'),
  drawerCategory: $('#drawer-category'), drawerId: $('#drawer-id'), drawerName: $('#drawer-name'), drawerDesc: $('#drawer-desc'),
  drawerPrice: $('#drawer-price'), drawerQty: $('#drawer-qty'), btnDrawerMinus: $('#btn-drawer-minus'), btnDrawerPlus: $('#btn-drawer-plus'),
  btnDrawerAdd: $('#btn-drawer-add'), drawerArchiveNote: $('#drawer-archive-note'), btnDrawerClose: $('#btn-drawer-close'),
  toasts: $('#toasts'), confirmModal: $('#confirm-modal'), confirmScrim: $('#confirm-scrim'),
  confirmTitle: $('#confirm-title'), confirmText: $('#confirm-text'), btnConfirmOk: $('#btn-confirm-ok'), btnConfirmCancel: $('#btn-confirm-cancel'),
  btnAdminExit: $('#btn-admin-exit'), adminSubnav: $('#admin-subnav'),
  snbProducts: $('#snb-products'), snbCategories: $('#snb-categories'), snbOrders: $('#snb-orders'), snbPaid: $('#snb-paid'),
  adminIssue: $('#admin-issue'), adminIssueTitle: $('#admin-issue-title'), adminIssueText: $('#admin-issue-text'),
  btnAdminReread: $('#btn-admin-reread'), btnAdminRecreate: $('#btn-admin-recreate'),
  tabPanels: { products: $('#admin-tab-products'), categories: $('#admin-tab-categories'), orders: $('#admin-tab-orders'), analytics: $('#admin-tab-analytics') },
  adminProductsBody: $('#admin-products-body'), adminCatsBody: $('#admin-cats-body'), adminOrdersBody: $('#admin-orders-body'), analyticsBody: $('#analytics-body'),
  apSearch: $('#ap-search'), apState: $('#ap-state'), apSort: $('#ap-sort'), apCount: $('#ap-count'), apTableBody: $('#ap-table-body'),
  adminProductForm: $('#admin-product-form'), apfTitle: $('#apf-title'), apfIdchip: $('#apf-idchip'),
  apLookupId: $('#ap-lookup-id'), btnApLookup: $('#btn-ap-lookup'), apfName: $('#apf-name'), apfCategory: $('#apf-category'),
  apfPrice: $('#apf-price'), apfEmoji: $('#apf-emoji'), apfError: $('#apf-error'), btnApfCancel: $('#btn-apf-cancel'), btnApfSubmit: $('#btn-apf-submit'),
  acAddForm: $('#ac-add-form'), acName: $('#ac-name'), acAddError: $('#ac-add-error'), acList: $('#ac-list'), acCount: $('#ac-count'),
  acRename: $('#ac-rename'), acRenameLabel: $('#ac-rename-label'), acRenameForm: $('#ac-rename-form'), acRenameInput: $('#ac-rename-input'),
  acRenameError: $('#ac-rename-error'), btnAcRenameCancel: $('#btn-ac-rename-cancel'),
  aoPayFilters: $('#ao-pay-filters'), aoStageFilter: $('#ao-stage-filter'), aoCount: $('#ao-count'), aoList: $('#ao-list'), aoBankWarn: $('#ao-bank-warn'),
  anActive: $('#an-active'), anArchived: $('#an-archived'), anTotal: $('#an-total'), anPaid: $('#an-paid'), anUnpaid: $('#an-unpaid'),
  anSales: $('#an-sales'), anAvg: $('#an-avg'), anUnits: $('#an-units'), anRating: $('#an-rating'), anRatingEmpty: $('#an-rating-empty'), anPaySplit: $('#an-pay-split')
};
const gSlots = [ // два места для кнопки Google: вход и регистрация
  { slot: $('#gsi-login-slot'), btn: $('#gsi-login'), skel: $('#gsi-login-skel'), fail: $('#gsi-login-fail'), text: 'continue_with' },
  { slot: $('#gsi-register-slot'), btn: $('#gsi-register'), skel: $('#gsi-register-skel'), fail: $('#gsi-register-fail'), text: 'signup_with' }
];

// ===== эффекты, анимации =====
let fxSmooth = true; // плавный скролл зависит от режима эффектов

// вкл/выкл все анимации и плавный скролл
export function applyFx(on) {
  fxSmooth = on;
  document.body.classList.toggle('fx-off', !on);
  document.documentElement.style.scrollBehavior = on ? '' : 'auto';
  els.btnFx.classList.toggle('is-off', !on);
  els.btnFx.setAttribute('aria-pressed', String(on));
  els.btnFx.title = on ? 'Отключить анимации (для слабых ПК)' : 'Включить анимации';
  els.fxLabel.textContent = on ? 'Эффекты: вкл' : 'Эффекты: выкл';
}
// перезапуск анимации pop (reflow между remove/add)
export function popEl(el) { if (!el) return; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
// прокрутить к элементу и подсветить рамкой
export function flashEl(el) {
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: fxSmooth ? 'smooth' : 'auto' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1800);
}
// подсветить строку админ-таблицы после правки
export function flashRow(id) {
  const tr = $('#ap-row-' + id);
  if (!tr) return;
  tr.classList.remove('rowflash'); void tr.offsetWidth; tr.classList.add('rowflash');
  setTimeout(() => tr.classList.remove('rowflash'), 1600);
}
// «подпрыгивание» счётчика корзины
export function bumpBadge() { els.cartBadge.classList.remove('pop'); void els.cartBadge.offsetWidth; els.cartBadge.classList.add('pop'); }
// кнопка на 0.9 с показывает «✓ Добавлено»
export function flashAdded(btn) {
  const o = btn.innerHTML;
  btn.classList.add('is-added'); btn.innerHTML = '✓ Добавлено';
  setTimeout(() => { btn.classList.remove('is-added'); btn.innerHTML = o; }, 900);
}
// анимировать оба значения счетов после операции
export function popBankValues() { popEl(els.debitValue); popEl(els.creditAvail); }

// ===== тосты / ошибки форм / confirm =====
// всплывающее уведомление; action — кнопка «Отменить»
export function toast(text, type = 'info', action = null) {
  const duration = action ? 6000 : 4200; // с кнопкой живёт дольше
  const el = document.createElement('div');
  el.className = 'toast toast--' + type;
  el.innerHTML = '<span class="toast__icon">' + (TOAST_ICONS[type] || TOAST_ICONS.info) + '</span><div class="toast__text"></div>' +
    (action ? '<button class="toast__action" type="button"></button>' : '') +
    '<button class="toast__close" type="button">✕</button><i class="toast__bar" style="animation-duration:' + duration + 'ms"></i>';
  el.querySelector('.toast__text').textContent = text; // текст не как HTML
  let timer = null;
  function dismiss() { clearTimeout(timer); if (!el.isConnected) return; el.classList.add('out'); setTimeout(() => el.remove(), 240); } // закрытие с анимацией
  if (action) { const b = el.querySelector('.toast__action'); b.textContent = action.label; b.addEventListener('click', () => { action.fn(); dismiss(); }); }
  el.querySelector('.toast__close').addEventListener('click', dismiss);
  els.toasts.appendChild(el);
  while (els.toasts.children.length > 4) els.toasts.firstChild.remove(); // максимум 4 тоста
  timer = setTimeout(dismiss, duration);
}
// показать ошибку формы (если блока нет — тост)
export function showFormError(box, msg) { if (!box) { toast(msg, 'error'); return; } box.querySelector('.form-error__text').textContent = msg; box.hidden = false; }
// скрыть ошибку формы
export function hideFormError(box) { if (box) box.hidden = true; }

let confirmCb = null, confirmLastFocus = null; // колбэк подтверждения и возврат фокуса
// открыть модалку подтверждения
export function openConfirm(o) {
  confirmCb = o.onOk || null;
  els.confirmTitle.textContent = o.title;
  els.confirmText.textContent = o.text;
  els.btnConfirmOk.textContent = o.okLabel || 'Подтвердить';
  els.btnConfirmOk.className = 'btn ' + (o.danger ? 'btn--danger' : 'btn--primary');
  confirmLastFocus = document.activeElement;
  els.confirmModal.hidden = false;
  requestAnimationFrame(() => els.confirmModal.classList.add('is-open')); // кадр для анимации
  document.body.classList.add('no-scroll');
  els.btnConfirmCancel.focus();
}
// закрыть модалку и вернуть фокус
export function closeConfirm() {
  if (els.confirmModal.hidden) return;
  els.confirmModal.classList.remove('is-open');
  setTimeout(() => { els.confirmModal.hidden = true; }, 200);
  confirmCb = null;
  if (!els.drawer.classList.contains('is-open')) document.body.classList.remove('no-scroll');
  if (confirmLastFocus && confirmLastFocus.isConnected) confirmLastFocus.focus();
}
// открыта ли модалка (для Escape)
export function isConfirmOpen() { return !els.confirmModal.hidden; }
// кнопка «Подтвердить»: сначала закрыть, потом выполнить действие
export function runConfirmOk() { const cb = confirmCb; closeConfirm(); if (cb) cb(); }

// ===== навигация (только DOM) =====
// переключить раздел и активную кнопку меню
export function switchView(name) {
  for (const k of Object.keys(els.views)) els.views[k].classList.toggle('is-active', k === name);
  $$('.nav__btn').forEach((b) => b.classList.toggle('is-active', b.dataset.nav === (name === 'checkout' ? 'cart' : name))); // checkout подсвечивает «Корзина»
  closeDrawer();
  window.scrollTo(0, 0);
}
// имя пользователя и зелёная точка в шапке
export function updateUserChip(profile, on) {
  els.userChipLabel.textContent = on ? profile.name : 'Гость';
  els.userChipDot.classList.toggle('is-on', !!on);
}
// видимость и состояние админ-кнопок
export function updateAdminUI({ loggedIn, isAdmin }) {
  els.btnAdmin.hidden = !loggedIn;
  els.btnAdmin.classList.toggle('is-on', isAdmin);
  els.btnAdmin.setAttribute('aria-pressed', String(isAdmin));
  els.btnAdmin.title = isAdmin ? 'Выключить режим администратора' : 'Включить режим администратора';
  els.navAdmin.hidden = !isAdmin;
  els.btnAdminToggle.classList.toggle('is-on', isAdmin);
  els.adminToggleLabel.textContent = isAdmin ? 'Админ-режим включён — открыть панель' : 'Режим администратора';
}

// ===== каталог =====
// пилюля статуса каталога: загрузка / ok / ошибка
export function setCatalogStatus(mode, text) { els.catalogStatus.className = 'status status--' + mode; els.catalogStatus.innerHTML = '<i></i>' + esc(text); }
// счётчик «Всего товаров»
export function setCounter(n) { els.counter.textContent = 'Всего товаров: ' + n; }
// показать блок ошибки каталога
export function showCatalogError(text) { els.catalogErrorText.textContent = text; els.catalogError.hidden = false; }
// скрыть блок ошибки
export function hideCatalogError() { els.catalogError.hidden = true; }
// очистить сетку товаров
export function clearCatalogGrid() { els.catalogGrid.innerHTML = ''; }
// 6 скелетон-карточек на время загрузки
export function renderSkeletons() {
  let h = '';
  for (let i = 0; i < 6; i++) h += '<div class="card skeleton"><div class="skeleton__art"></div><div class="skeleton__line"></div><div class="skeleton__line"></div></div>';
  els.catalogGrid.innerHTML = h;
}
// чипы категорий из готовой модели
export function renderCategoryChips(chips) {
  els.categoryChips.innerHTML = chips.map((c) =>
    '<button class="chip-cat' + (c.active ? ' is-active' : '') + '" data-cat="' + esc(c.name) + '" type="button"><span class="dot dot--' + c.hue + '"></span>' + esc(c.name) + ' <b>' + c.count + '</b></button>'
  ).join('');
}
// подсветить активную сортировку
export function setSortButtons(dir) {
  els.btnSortAsc.classList.toggle('is-active', dir === 'asc');
  els.btnSortDesc.classList.toggle('is-active', dir === 'desc');
}
// очистить поля фильтров
export function resetFilterInputs() { els.searchInput.value = ''; els.priceMin.value = ''; els.priceMax.value = ''; }
// карточки товаров или пустое состояние
export function renderProducts(list, { catalogEmpty }) {
  if (catalogEmpty) { // товаров нет вообще — исходные не возвращаются автоматически
    els.catalogGrid.innerHTML = '<div class="card empty empty--grid"><div class="empty__icon">📦</div><h2 class="empty__title">Каталог пуст</h2><p class="empty__text" style="margin:0">Товары появятся после добавления в админ-панели. Исходные товары автоматически не возвращаются.</p></div>';
    return;
  }
  if (list.length === 0) { // фильтры ничего не нашли
    els.catalogGrid.innerHTML = '<div class="card empty empty--grid"><div class="empty__icon">🔍</div><h2 class="empty__title">Товары не найдены</h2><p class="empty__text">Измените запрос или сбросьте фильтры.</p><button class="btn" data-action="reset-filters" type="button">Сбросить фильтры</button></div>';
    return;
  }
  let h = '';
  for (let i = 0; i < list.length; i++) {
    const p = list[i], hue = p.hue;
    h += '<article class="card product" style="--i:' + (i % 12) + '">' +
      '<button class="product__art hue-' + hue + '" data-action="details" data-id="' + p.id + '" type="button"><span class="product__emoji">' + esc(p.emoji) + '</span><span class="tag hue-' + hue + '">' + esc(p.category) + '</span><span class="product__id">#' + p.id + '</span></button>' +
      '<div class="product__body"><h3 class="product__name"><button class="linklike" data-action="details" data-id="' + p.id + '" type="button">' + esc(p.name) + '</button></h3>' +
      '<span class="product__price">' + formatPrice(p.price) + '</span>' +
      '<div class="product__actions"><button class="btn btn--ghost btn--sm" data-action="details" data-id="' + p.id + '" type="button">Подробнее</button><button class="btn btn--primary btn--sm" data-action="add" data-id="' + p.id + '" type="button">В корзину</button></div></div></article>';
  }
  els.catalogGrid.innerHTML = h;
}

// ===== drawer =====
let lastFocus = null, scrimTimer = null; // возврат фокуса и таймер скрытия подложки
// открыть боковую карточку товара
export function openDrawer(p) {
  els.drawerArt.className = 'drawer__art hue-' + p.hue;
  els.drawerEmoji.textContent = p.emoji;
  els.drawerCategory.className = 'tag hue-' + p.hue;
  els.drawerCategory.textContent = p.category;
  els.drawerId.textContent = '#' + p.id;
  els.drawerName.textContent = p.name;
  els.drawerDesc.textContent = p.desc || 'Описание появится позже.';
  els.drawerPrice.textContent = formatPrice(p.price);
  els.btnDrawerAdd.disabled = p.isArchived; // архивный товар купить нельзя
  els.btnDrawerAdd.textContent = p.isArchived ? 'Недоступен · архив' : 'Добавить в корзину';
  els.drawerArchiveNote.hidden = !p.isArchived;
  lastFocus = document.activeElement;
  clearTimeout(scrimTimer);
  els.drawerScrim.hidden = false;
  requestAnimationFrame(() => els.drawerScrim.classList.add('is-open'));
  els.drawer.classList.add('is-open');
  els.drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  els.btnDrawerClose.focus();
}
// закрыть карточку (подложка прячется после анимации)
export function closeDrawer() {
  if (!els.drawer.classList.contains('is-open')) return;
  els.drawer.classList.remove('is-open');
  els.drawer.setAttribute('aria-hidden', 'true');
  els.drawerScrim.classList.remove('is-open');
  scrimTimer = setTimeout(() => { els.drawerScrim.hidden = true; }, 300);
  if (els.confirmModal.hidden) document.body.classList.remove('no-scroll');
  if (lastFocus && lastFocus.isConnected) lastFocus.focus();
}
// открыт ли drawer
export function isDrawerOpen() { return els.drawer.classList.contains('is-open'); }
// количество и доступность кнопок −/+ (лимиты решает main)
export function setDrawerQty(q, { canDec, canInc }) {
  els.drawerQty.textContent = String(q);
  els.btnDrawerMinus.disabled = !canDec;
  els.btnDrawerPlus.disabled = !canInc;
}

// ===== корзина / checkout =====
// счётчик товаров в шапке
export function updateCartBadge(rawUnits) {
  els.cartBadge.textContent = String(rawUnits);
  els.cartBadge.classList.toggle('is-zero', rawUnits === 0);
}
// строки корзины, предупреждения и статистика
export function renderCart(vm) {
  els.cartCatalogWarn.hidden = !vm.catalogDown;
  els.cartBlocked.hidden = vm.blockedCount === 0 || vm.catalogDown;
  if (vm.blockedCount > 0 && !vm.catalogDown) {
    els.cartBlocked.textContent = '⚠️ Недоступных позиций: ' + vm.blockedCount + ' (товар в архиве или удалён). Заказ оформить нельзя — удалите эти позиции или восстановите товары в админ-панели.';
  }
  if (vm.rows.length === 0) {
    els.cartItems.innerHTML = '<div class="empty"><div class="empty__icon">🛒</div><h2 class="empty__title">Корзина пуста</h2><p class="empty__text">Добавьте товары из каталога.</p><button class="btn btn--primary" data-action="go-catalog" type="button">Перейти в каталог</button></div>';
  } else {
    let h = '';
    for (const r of vm.rows) {
      if (r.missing) { // товара нет в каталоге — только удаление
        h += '<div class="cart-item cart-item--blocked"><div class="thumb hue-amber">📦</div>' +
          '<div class="cart-item__info"><div class="cart-item__name">ID ' + r.id + ' <span class="blocked-badge">недоступен</span></div>' +
          '<div class="cart-item__unit">товар отсутствует в каталоге</div></div>' +
          '<button class="iconbtn iconbtn--danger" data-action="remove" data-id="' + r.id + '" aria-label="Удалить" type="button">' + TRASH_SVG + '</button></div>';
        continue;
      }
      h += '<div class="cart-item' + (r.archived ? ' cart-item--blocked' : '') + '"><div class="thumb hue-' + r.hue + '">' + esc(r.emoji) + '</div>' +
        '<div class="cart-item__info"><div class="cart-item__name">ID ' + r.id + ' · ' + esc(r.name) + (r.archived ? ' <span class="blocked-badge">🗃️ АРХИВ · недоступен</span>' : '') + '</div><div class="cart-item__unit">' + formatPrice(r.price) + ' / шт</div></div>' +
        '<div class="stepper"><button class="stepper__btn" data-action="dec" data-id="' + r.id + '" type="button">−</button><span class="stepper__qty">' + r.quantity + '</span><button class="stepper__btn" data-action="inc" data-id="' + r.id + '" type="button"' + (r.archived ? ' disabled' : '') + '>+</button></div>' +
        '<div class="cart-item__total">' + formatPrice(r.total) + '</div>' +
        '<button class="iconbtn iconbtn--danger" data-action="remove" data-id="' + r.id + '" aria-label="Удалить" type="button">' + TRASH_SVG + '</button></div>';
    }
    els.cartItems.innerHTML = h;
  }
  els.cartPositions.textContent = String(vm.positions);
  els.cartUnits.textContent = String(vm.units);
  els.cartTotal.textContent = vm.catalogDown ? '— ₽' : formatPrice(vm.total); // без каталога сумму не показываем
  els.btnClearCart.disabled = vm.rows.length === 0;
}
// сводка заказа справа в checkout
export function renderCheckoutSummary(vm) {
  let h = '';
  for (const r of vm.rows) {
    h += '<div class="co-item' + (r.archived ? ' co-item--blocked' : '') + '"><span class="co-item__emoji">' + esc(r.emoji) + '</span><span class="co-item__name">' + esc(r.name) + (r.archived ? ' · архив' : '') + '</span><span class="co-item__qty">× ' + r.quantity + '</span><span class="co-item__sum">' + formatPrice(r.sum) + '</span></div>';
  }
  els.checkoutItems.innerHTML = h || '<p class="muted">Корзина пуста</p>';
  els.checkoutTotal.textContent = vm.catalogDown ? '— ₽' : formatPrice(vm.total);
  els.checkoutCount.textContent = '· ' + vm.positions + ' поз. / ' + vm.units + ' шт';
}
// показать форму оформления и подставить имя профиля
export function showCheckoutForm(prefillName) {
  els.checkoutSuccess.hidden = true;
  els.checkoutBody.hidden = false;
  hideFormError(els.checkoutError);
  if (els.recipientName.value.trim() === '') els.recipientName.value = prefillName;
}
// экран успеха: номер, сумма, способ оплаты
export function showCheckoutSuccess(order) {
  els.checkoutForm.reset();
  els.checkoutBody.hidden = true;
  els.checkoutSuccess.hidden = false;
  els.successNumber.textContent = '№' + order.id;
  els.successTotal.textContent = formatPrice(order.total);
  els.successPayment.textContent = order.paymentMethod;
  els.successPayment.className = 'badge badge--' + (order.paymentMethod === 'Debit' ? 'debit' : 'credit');
}
// блокировка кнопки «Подтвердить заказ»
export function setConfirmBusy(b) { els.btnConfirm.disabled = b; }
// сброс форм входа и регистрации
export function resetAuthForms() {
  els.registerForm.reset(); els.loginForm.reset();
  hideFormError(els.loginError); hideFormError(els.registerError);
}
// фокус на поле email
export function focusLoginEmail() { els.loginEmail.focus(); }

// ===== кабинет =====
// формы входа или карточка профиля со статистикой
export function renderAccount(vm) {
  els.accountAuth.hidden = vm.on;
  els.accountProfile.hidden = !vm.on;
  if (!vm.on) { // гость: подсказки о существующем профиле
    els.registerNotice.hidden = !vm.hasProfile;
    els.loginHint.hidden = !vm.hasProfile;
    if (vm.hasProfile) els.loginHint.innerHTML = 'На этом устройстве есть профиль: <b>' + esc(vm.profile.email) + '</b>';
    return;
  }
  const p = vm.profile;
  const img = els.profileAvatarImg, init = els.profileAvatar;
  if (p.picture) { // аватар Google с запасной буквой
    img.onerror = () => { img.hidden = true; init.hidden = false; };
    img.src = p.picture; img.hidden = false; init.hidden = true;
  } else { img.hidden = true; img.removeAttribute('src'); init.hidden = false; }
  init.textContent = (p.name.trim()[0] || '?').toUpperCase();
  els.profileName.textContent = p.name;
  els.profileEmail.textContent = p.email;
  const isGoogle = p.provider === 'google';
  els.profileG.hidden = !isGoogle;
  if (isGoogle) els.profileG.innerHTML = GOOGLE_G;
  if (isGoogle) { els.profileProvider.className = 'badge badge--google'; els.profileProvider.innerHTML = GOOGLE_G + ' GOOGLE OAUTH'; }
  else { els.profileProvider.className = 'badge badge--profile'; els.profileProvider.textContent = 'DEMO PROFILE'; }
  els.profileAuthNote.textContent = isGoogle
    ? 'Вход: Google OAuth 2.0 · email подтверждён Google'
    : 'Вход: учебный email (демо) · можно привязать Google с тем же адресом';
  els.profileOrders.textContent = vm.stats.orders; // «—» если данные неизвестны
  els.profilePaid.textContent = vm.stats.paid;
  els.profileSpent.textContent = vm.stats.spent;
  els.profileNoOrders.hidden = !vm.noOrders;
}
// полоса счетов в кабинете или предупреждение
export function updateBankStrip(vm) {
  if (vm.mode === 'hidden') { els.bankStrip.hidden = true; els.bankStripWarn.hidden = true; return; }
  const ok = vm.mode === 'ok';
  els.bankStrip.hidden = !ok;
  els.bankStripWarn.hidden = ok;
  if (ok) {
    els.stripDebit.textContent = formatPrice(vm.debit);
    els.stripCredit.textContent = formatPrice(vm.credit);
    els.stripDebt.textContent = formatPrice(vm.debt);
  } else els.bankStripWarn.textContent = vm.warn;
}

// ===== банк =====
// что видно в разделе: замок / блок проблемы / счета
export function renderBankShell(vm) {
  els.bankLocked.hidden = vm.status !== 'guest';
  els.bankIssue.hidden = !(vm.status === 'corrupt' || vm.status === 'foreign' || vm.status === 'missing');
  els.bankBody.hidden = vm.status !== 'ready';
  els.btnBankCreate.classList.remove('btn--danger');
  els.btnBankCreate.textContent = 'Создать учебные счета';
  if (vm.status === 'corrupt') { // повреждённые счета не перезаписываем
    els.bankIssueTitle.textContent = 'Хранилище os_bank повреждено';
    els.bankIssueText.textContent = 'Запись os_bank не прошла проверку. Сохранённые счета НЕ перезаписаны начальными значениями. Исправьте запись в DevTools и перечитайте её.';
    els.btnBankReread.hidden = false; els.btnBankCreate.hidden = true;
  } else if (vm.status === 'foreign') { // счета другого профиля
    els.bankIssueTitle.textContent = 'Счета принадлежат другому профилю';
    els.bankIssueText.textContent = 'Сохранённые счета созданы для ' + vm.foreignOwner + ', а вход выполнен как ' + vm.profileEmail + '. Операции заблокированы. Можно перечитать хранилище или (с подтверждением) создать новые счета для текущего профиля — старые будут удалены.';
    els.btnBankReread.hidden = false; els.btnBankCreate.hidden = false;
    if (vm.armed) setBankCreateArmed(true);
  } else if (vm.status === 'missing') {
    els.bankIssueTitle.textContent = 'Счета не созданы';
    els.bankIssueText.textContent = 'Не удалось сохранить начальное состояние при входе (ошибка localStorage). Попробуйте создать счета ещё раз.';
    els.btnBankReread.hidden = true; els.btnBankCreate.hidden = false;
  }
}
// двухшаговое подтверждение пересоздания чужих счетов
export function setBankCreateArmed(armed) {
  els.btnBankCreate.textContent = armed ? 'Точно создать новые? Старые счета будут удалены' : 'Создать учебные счета';
  els.btnBankCreate.classList.toggle('btn--danger', armed);
}
// суммы счетов и шкала долга
export function renderBankAccounts(s) {
  els.bankOwner.textContent = s.owner;
  els.debitValue.textContent = formatPrice(s.debit);
  els.debitTopups.textContent = formatPrice(s.topSum);
  els.debitPaid.textContent = formatPrice(s.paySum);
  els.creditAvail.textContent = formatPrice(s.avail);
  els.gaugeFill.style.setProperty('--p', String(s.ratio)); // доля долга для scaleX
  els.gaugeDebt.textContent = formatPrice(s.debt);
  els.gaugeLimit.textContent = formatPrice(s.limit);
  els.gaugePct.textContent = s.pct + '%';
}
// список операций с фильтром и итогами
export function renderTransactions(vm) {
  els.txCount.textContent = String(vm.count);
  els.txInterest.textContent = formatPrice(vm.interest);
  els.txFilters.querySelectorAll('.chip-sm').forEach((b) => b.classList.toggle('is-active', b.dataset.txf === vm.filter));
  if (vm.empty) {
    els.txList.innerHTML = '<div class="empty"><div class="empty__icon">🧾</div><h2 class="empty__title">Операций пока нет</h2><p class="empty__text">Пополните Debit или выполните перевод — запись появится здесь.</p></div>';
    return;
  }
  if (vm.rows.length === 0) {
    els.txList.innerHTML = '<div class="empty"><div class="empty__icon">🔍</div><h2 class="empty__title">Нет операций этого типа</h2><p class="empty__text">Смените фильтр.</p></div>';
    return;
  }
  let h = '';
  for (let i = 0; i < vm.rows.length; i++) {
    const t = vm.rows[i], m = TX_META[t.type];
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
  els.txList.innerHTML = h;
}
// три строки предпросмотра под формами банка
export function setPreviews(p) {
  const set = (el, v) => { el.textContent = v.text; el.className = 'op-preview' + (v.cls ? ' ' + v.cls : ''); };
  set(els.topupPreview, p.topup); set(els.borrowPreview, p.borrow); set(els.repayPreview, p.repay);
}

// ===== история =====
// карточки заказов со статусом оплаты
export function renderHistory(vm) {
  els.historyLocked.hidden = vm.on;
  els.historyBody.hidden = !vm.on;
  els.historyCount.hidden = !vm.on;
  els.historyBankWarn.hidden = !vm.bankWarn;
  if (!vm.on) { els.historyList.innerHTML = ''; return; }
  if (vm.ordersIssue) { // повреждённую историю не подменяем
    els.historyCount.textContent = 'Заказов: —';
    els.historyList.innerHTML = '<div class="card empty"><div class="empty__icon">⚠️</div><h2 class="empty__title">os_orders повреждён</h2><p class="empty__text">История недоступна, сохранённые данные не изменены. Исправьте запись в DevTools и обновите страницу.</p></div>';
    return;
  }
  els.historyCount.textContent = 'Заказов: ' + vm.count;
  if (vm.count === 0) {
    els.historyList.innerHTML = '<div class="card empty"><div class="empty__icon">📭</div><h2 class="empty__title">У вас пока нет заказов</h2><p class="empty__text">Оформите первый учебный заказ.</p><button class="btn btn--primary" data-action="go-catalog" type="button">В каталог</button></div>';
    return;
  }
  let h = '';
  for (let i = 0; i < vm.orders.length; i++) {
    const o = vm.orders[i], pc = o.paymentMethod === 'Credit' ? 'credit' : 'debit';
    let ih = '';
    for (const it of o.items) {
      ih += '<li class="oi"><span class="oi__emoji">' + esc(it.emoji) + '</span><span class="oi__name">' + esc(it.name) + '</span><span class="oi__qty">× ' + it.qty + '</span><span class="oi__sum">' + formatPrice(it.sum) + '</span></li>';
    }
    h += '<article class="card order" id="order-' + o.id + '" style="--i:' + i + '">' +
      '<div class="order__head"><span class="order__num">Заказ №' + o.id + '</span><span class="order__date">' + esc(formatDate(o.createdAt)) + '</span>' +
      '<span class="order__badges"><span class="badge badge--' + pc + '">' + esc(o.paymentMethod) + '</span>' +
      '<span class="badge ' + (o.payTx ? 'badge--paid' : 'badge--status') + '"><i></i>' + o.status + '</span></span></div>' +
      '<ul class="order__items">' + ih + '</ul>' +
      '<div class="order__foot"><span>Итого</span><span class="order__total">' + formatPrice(o.total) + '</span>' +
      (o.payTx // оплачен — ссылка на операцию, иначе кнопка оплаты
        ? '<button class="btn btn--ghost btn--sm order__pay" data-action="goto-tx" data-tx="' + o.payTx.id + '" type="button">Оплачено · операция №' + o.payTx.id + ' →</button>'
        : '<button class="btn btn--primary btn--sm order__pay" data-action="pay-order" data-id="' + o.id + '" type="button">Оплатить</button>') +
      '</div>' +
      (o.payTx ? '' : '<div class="form-error order__error" hidden><span class="form-error__icon">!</span><span class="form-error__text"></span></div>') +
      '</article>';
  }
  els.historyList.innerHTML = h;
}

// ===== админ =====
// подменю, счётчики, блок проблемы и видимость вкладок
export function renderAdminChrome(vm) {
  els.adminSubnav.querySelectorAll('[data-atab]').forEach((b) => b.classList.toggle('is-active', b.dataset.atab === vm.tab));
  els.snbProducts.textContent = String(vm.counts.products);
  els.snbCategories.textContent = String(vm.counts.categories);
  els.snbOrders.textContent = String(vm.counts.orders);
  els.snbPaid.textContent = String(vm.counts.paid);
  const mode = vm.mode;
  els.adminIssue.hidden = !mode;
  els.btnAdminRecreate.hidden = true;
  els.btnAdminReread.hidden = false;
  if (mode === 'catalog') {
    els.adminIssueTitle.textContent = 'Хранилище os_catalog повреждено';
    els.adminIssueText.textContent = 'Запись не прошла проверку и НЕ была перезаписана начальными значениями. Исправьте JSON в DevTools и перечитайте — либо явно пересоздайте каталог из products.json (все правки будут потеряны).';
    els.btnAdminReread.textContent = '↻ Перечитать os_catalog';
    els.btnAdminRecreate.hidden = !vm.canRecreate;
  } else if (mode === 'nocatalog') {
    els.adminIssueTitle.textContent = 'Каталог не загружен';
    els.adminIssueText.textContent = 'os_catalog отсутствует, а products.json получить не удалось. Запустите сайт по HTTP (Live Server) и повторите загрузку.';
    els.btnAdminReread.textContent = '↻ Повторить загрузку';
  } else if (mode === 'orders') {
    els.adminIssueTitle.textContent = 'Хранилище os_orders повреждено';
    els.adminIssueText.textContent = 'Список заказов и аналитика заблокированы, чтобы не показывать вымышленные данные. Сохранённая запись не изменена.';
    els.btnAdminReread.textContent = '↻ Перечитать os_orders';
  } else if (mode === 'orderadmin') {
    els.adminIssueTitle.textContent = 'Хранилище os_order_admin повреждено';
    els.adminIssueText.textContent = 'Стадии обработки недоступны и заблокированы. Запись НЕ перезаписана начальными значениями — исправьте её в DevTools и перечитайте.';
    els.btnAdminReread.textContent = '↻ Перечитать os_order_admin';
  } else if (mode === 'analytics') {
    els.adminIssueTitle.textContent = 'Аналитика не рассчитана';
    els.adminIssueText.textContent = 'Проблемы: ' + vm.probs.join(' · ') + '. Нулевые значения не показываются как успешный расчёт. Исправьте записи и перечитайте хранилище.';
    els.btnAdminReread.textContent = '↻ Перечитать хранилище';
  }
  for (const k of Object.keys(els.tabPanels)) els.tabPanels[k].hidden = k !== vm.tab;
  els.adminProductsBody.hidden = vm.tab === 'products' && !!mode; // при ошибке тело вкладки скрыто
  els.adminCatsBody.hidden = vm.tab === 'categories' && !!mode;
  els.adminOrdersBody.hidden = vm.tab === 'orders' && !!mode;
  els.analyticsBody.hidden = vm.tab === 'analytics' && !!mode;
}
// options селекта категорий с сохранением выбора
function renderApfCategoryOptions(categories, preferred) {
  const cur = preferred !== undefined ? preferred : els.apfCategory.value;
  els.apfCategory.innerHTML = categories.map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');
  if (categories.includes(cur)) els.apfCategory.value = cur;
}
// режим формы: новый товар или редактирование
export function setApfMode({ editId, nextProductId }) {
  if (editId === null) {
    els.apfTitle.textContent = 'Новый товар';
    els.apfIdchip.textContent = 'ID auto → ' + nextProductId;
    els.btnApfSubmit.textContent = 'Создать товар';
    els.btnApfCancel.hidden = true;
  } else {
    els.apfTitle.textContent = 'Редактирование товара';
    els.apfIdchip.textContent = '#' + editId + ' · ID сохраняется';
    els.btnApfSubmit.textContent = 'Сохранить изменения';
    els.btnApfCancel.hidden = false;
  }
}
// таблица товаров: чипы, сортировка, строки с действиями
export function renderAdminProducts(vm) {
  renderApfCategoryOptions(vm.categories);
  setApfMode(vm.apf);
  els.apState.querySelectorAll('[data-aps]').forEach((b) => {
    const k = b.dataset.aps;
    b.classList.toggle('is-active', vm.stateFilter === k);
    b.querySelector('b').textContent = String(k === 'all' ? vm.total : k === 'active' ? vm.active : vm.archived);
  });
  els.apSort.value = vm.sort;
  els.apCount.textContent = 'Показано ' + vm.shown + ' из ' + vm.total + ' · активных ' + vm.active + ' · архив ' + vm.archived;
  if (vm.list.length === 0) {
    els.apTableBody.innerHTML = '<tr><td colspan="6"><div class="empty empty--table"><div class="empty__icon">🔍</div><h2 class="empty__title">Товары не найдены</h2><p class="empty__text" style="margin:0">Измените поиск или фильтр состояния.</p></div></td></tr>';
    return;
  }
  let h = '';
  for (const p of vm.list) {
    h += '<tr id="ap-row-' + p.id + '" class="' + (p.isArchived ? 'is-archived' : '') + '" data-id="' + p.id + '">' +
      '<td><span class="mono">#' + p.id + '</span></td>' +
      '<td><div class="atable__name"><span class="atable__emoji">' + esc(p.emoji) + '</span><span>' + esc(p.name) + '</span></div></td>' +
      '<td><span class="tag hue-' + p.hue + '">' + esc(p.category) + '</span></td>' +
      '<td class="mono">' + formatPrice(p.price) + '</td>' +
      '<td>' + (p.isArchived ? '<span class="badge badge--arch"><i></i>Архив</span>' : '<span class="badge badge--active"><i></i>Активен</span>') + '</td>' +
      '<td><div class="rowacts">' +
      '<button class="iconbtn iconbtn--violet" data-action="ap-edit" data-id="' + p.id + '" title="Редактировать" type="button">' + EDIT_SVG + '</button>' +
      '<button class="iconbtn" data-action="ap-toggle" data-id="' + p.id + '" title="' + (p.isArchived ? 'Восстановить' : 'Архивировать') + '" type="button">' + (p.isArchived ? REST_SVG : ARCH_SVG) + '</button>' +
      '<button class="iconbtn iconbtn--danger" data-action="ap-del" data-id="' + p.id + '" title="Удалить окончательно" type="button">' + TRASH_SVG + '</button>' +
      '</div></td></tr>';
  }
  els.apTableBody.innerHTML = h;
}
// заполнить форму данными товара
export function fillProductForm(p, categories) {
  els.apfName.value = p.name;
  els.apfPrice.value = String(p.price);
  els.apfEmoji.value = p.emoji;
  renderApfCategoryOptions(categories, p.category);
  hideFormError(els.apfError);
  els.apfName.focus();
}
// сбросить форму в режим создания
export function resetProductForm(nextProductId) {
  els.adminProductForm.reset();
  hideFormError(els.apfError);
  setApfMode({ editId: null, nextProductId });
}
// список категорий с количеством товаров
export function renderAdminCategories(vm) {
  els.acCount.textContent = '· ' + vm.rows.length;
  let h = '';
  for (const r of vm.rows) {
    h += '<div class="cat-row">' +
      '<span class="cat-row__name"><span class="dot dot--' + r.hue + '"></span>' + esc(r.name) + '</span>' +
      '<span class="cat-row__count">' + r.count + ' товар(ов)' + (r.arch > 0 ? ' · ' + r.arch + ' в архиве' : '') + '</span>' +
      '<span class="cat-row__actions">' +
      '<button class="btn btn--sm" data-acr="' + esc(r.name) + '" type="button">Переименовать</button>' +
      '<button class="btn btn--sm btn--danger" data-acd="' + esc(r.name) + '" type="button">Удалить</button>' +
      '</span></div>';
  }
  els.acList.innerHTML = h || '<div class="empty empty--table"><div class="empty__icon">🏷️</div><h2 class="empty__title">Категорий нет</h2><p class="empty__text" style="margin:0">Добавьте первую категорию выше.</p></div>';
  if (!vm.renameTarget) els.acRename.hidden = true; // цель переименования исчезла
}
// открыть карточку переименования
export function showRename(name) {
  els.acRename.hidden = false;
  els.acRenameLabel.textContent = 'Текущее название: «' + name + '»';
  els.acRenameInput.value = name;
  hideFormError(els.acRenameError);
  els.acRenameInput.focus();
}
// скрыть карточку переименования
export function hideRename() { els.acRename.hidden = true; }
// цепочка стадий: пройденные зелёные, текущая фиолетовая
function stageTrackHtml(cur) {
  const idx = STAGES.indexOf(cur);
  let h = '<div class="stage-track">';
  STAGES.forEach((s, i) => {
    if (i > 0) h += '<span class="stage-track__line' + (i <= idx ? ' is-done' : '') + '"></span>';
    h += '<span class="stage-track__step' + (i < idx ? ' is-done' : i === idx ? ' is-cur' : '') + '"><i></i>' + s + '</span>';
  });
  return h + '</div>';
}
// заказы всех покупателей: бейджи, стадии, кнопка следующего шага
export function renderAdminOrders(vm) {
  els.aoBankWarn.hidden = vm.known;
  els.aoPayFilters.querySelectorAll('[data-aop]').forEach((b) => {
    b.classList.toggle('is-active', vm.payFilter === b.dataset.aop);
    b.disabled = !vm.known && b.dataset.aop !== 'all'; // без факта оплаты фильтры недоступны
  });
  els.aoStageFilter.value = vm.stageFilter;
  els.aoCount.textContent = 'Показано ' + vm.shown + ' из ' + vm.total;
  if (vm.total === 0) {
    els.aoList.innerHTML = '<div class="card empty"><div class="empty__icon">📭</div><h2 class="empty__title">Заказов пока нет</h2><p class="empty__text">Оформите заказ через обычный Checkout покупателя.</p></div>';
    return;
  }
  if (vm.shown === 0) {
    els.aoList.innerHTML = '<div class="card empty"><div class="empty__icon">🔍</div><h2 class="empty__title">Заказов не найдено</h2><p class="empty__text">Измените фильтры оплаты или стадии.</p></div>';
    return;
  }
  let h = '';
  for (let i = 0; i < vm.orders.length; i++) {
    const o = vm.orders[i];
    const sm = STAGE_META[o.stage];
    const pc = o.paymentMethod === 'Credit' ? 'credit' : 'debit';
    const next = NEXT_STAGE[o.stage];
    let ih = '';
    for (const it of o.items) {
      ih += '<li class="oi"><span class="oi__emoji">' + esc(it.emoji) + '</span><span class="oi__name">' + esc(it.name) + ' <span class="muted mono">ID ' + esc(it.productId) + '</span></span><span class="oi__qty">× ' + it.qty + '</span><span class="oi__sum">' + formatPrice(it.sum) + '</span></li>';
    }
    const payBadge = !vm.known
      ? '<span class="badge badge--unknown"><i></i>ОПЛАТА ?</span>'
      : o.payTx ? '<span class="badge badge--paid"><i></i>DEMO_PAID</span>' : '<span class="badge badge--status"><i></i>DEMO_CREATED</span>';
    let action; // COMPLETED — терминал; неизвестная оплата — блокировка
    if (!next) action = '<span class="badge badge--completed order__pay">✓ Обработка завершена</span>';
    else if (!vm.known) action = '<span class="order__hint order__pay">Стадии заблокированы: оплата неизвестна</span>';
    else action = '<button class="btn btn--sm ' + (o.stage === 'NEW' ? 'btn--primary' : 'btn--admin-solid') + ' order__pay" data-action="ao-next" data-id="' + o.id + '" type="button">' + NEXT_LABEL[o.stage] + '</button>' +
      (o.stage === 'NEW' && !o.payTx ? '<span class="order__hint">ожидает оплаты</span>' : '');
    h += '<article class="card order" id="ao-order-' + o.id + '" style="--i:' + (i % 10) + '">' +
      '<div class="order__head"><span class="order__num">Заказ №' + o.id + '</span><span class="order__date">' + esc(formatDate(o.createdAt)) + '</span>' +
      '<span class="order__customer">👤 ' + esc(o.userEmail) + '</span>' +
      '<span class="order__badges"><span class="badge badge--' + pc + '">' + esc(o.paymentMethod) + '</span>' + payBadge +
      '<span class="badge badge--' + sm.cls + '"><i></i>' + o.stage + '</span></span></div>' +
      stageTrackHtml(o.stage) +
      '<ul class="order__items">' + ih + '</ul>' +
      '<div class="order__foot"><span>Итого</span><span class="order__total">' + formatPrice(o.total) + '</span>' +
      (o.payTx && vm.known ? '<button class="btn btn--ghost btn--sm" data-action="goto-tx" data-tx="' + o.payTx.id + '" type="button">Операция №' + o.payTx.id + ' →</button>' : '') +
      action + '</div>' +
      '<div class="form-error order__error" hidden><span class="form-error__icon">!</span><span class="form-error__text"></span></div>' +
      '</article>';
  }
  els.aoList.innerHTML = h;
}
// плитки статистики, топ-5 и разбивка Debit/Credit
export function renderAnalytics(a) {
  els.anActive.textContent = String(a.active);
  els.anArchived.textContent = String(a.archived);
  els.anTotal.textContent = String(a.total);
  els.anPaid.textContent = String(a.paid);
  els.anUnpaid.textContent = String(a.unpaid);
  els.anSales.textContent = formatPrice(a.sales);
  els.anAvg.textContent = formatMoney2(a.avg); // средний чек с копейками
  els.anUnits.textContent = String(a.units);
  els.analyticsBody.querySelectorAll('.an-tile').forEach((t, i) => t.style.setProperty('--i', String(i))); // задержка анимации
  if (a.top.length === 0) {
    els.anRating.innerHTML = '';
    els.anRatingEmpty.hidden = false;
    els.anPaySplit.textContent = '';
    return;
  }
  els.anRatingEmpty.hidden = true;
  const maxQty = a.top[0].qty; // длина бара относительно лидера
  let h = '';
  a.top.forEach((r, i) => {
    h += '<div class="rating-row" style="--i:' + i + '">' +
      '<span class="rating-rank rating-rank--' + (i + 1) + '">' + (i + 1) + '</span>' +
      '<span class="rating-id">ID ' + r.id + '</span>' +
      '<span class="rating-name">' + esc(r.name) + '</span>' +
      '<span class="rating-bar"><span class="rating-bar__fill" style="--w:' + (r.qty / maxQty) + '"></span></span>' +
      '<span class="rating-qty">' + r.qty + ' шт.</span></div>';
  });
  els.anRating.innerHTML = h;
  els.anPaySplit.textContent = 'Оплаты: Debit — ' + a.debitN + ' заказ(ов) на ' + formatPrice(a.debitSum) + ' · Credit — ' + a.creditN + ' заказ(ов) на ' + formatPrice(a.creditSum) + '. Проценты Credit в продажи не входят.';
}

// ===== Google-слоты (отрисовка кнопки SDK) =====
// рисует кнопку по ширине слота; не перерисовывает без нужды
function renderGoogleSlot(s) {
  const cw = Math.floor(s.slot.clientWidth || 0);
  if (!cw) return; // скрытый слот — рисуем позже
  const w = Math.max(200, Math.min(400, cw));
  if (s.btn.dataset.rendered === '1' && Math.abs(Number(s.btn.dataset.w || 0) - w) < 8) return;
  s.btn.innerHTML = '';
  window.google.accounts.id.renderButton(s.btn, { theme: 'outline', size: 'large', shape: 'pill', text: s.text, logo_alignment: 'center', locale: 'ru', width: w });
  s.btn.dataset.rendered = '1'; s.btn.dataset.w = String(w);
}
// состояния слотов: скелетон / кнопка / ошибка
export function updateGoogleSlots(g) {
  if (els.accountAuth.hidden) return { renderError: null };
  for (const s of gSlots) {
    if (g.state === 'ready') {
      s.skel.hidden = true; s.fail.hidden = true; s.btn.hidden = false;
      try { renderGoogleSlot(s); }
      catch (e) { return { renderError: 'Кнопка Google не отрисовалась: ' + e.message + '. Вход по email доступен.' }; } // состояние меняет main
    } else if (g.state === 'failed') {
      s.skel.hidden = true; s.btn.hidden = true; s.fail.hidden = false;
      s.fail.querySelector('.gfail__text').textContent = g.error;
      s.fail.querySelector('[data-gaction="newtab"]').hidden = !g.showNewTab;
    } else { s.skel.hidden = false; s.btn.hidden = true; s.fail.hidden = true; }
  }
  return { renderError: null };
}
// очистить кнопки перед повторной инициализацией
export function resetGoogleButtons() { gSlots.forEach((s) => { s.btn.dataset.rendered = ''; s.btn.innerHTML = ''; }); }
// обработчик кликов по кнопкам ошибки Google
export function onGoogleFailClick(handler) { gSlots.forEach((s) => s.fail.addEventListener('click', handler)); }
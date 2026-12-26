// ===== ui.js — сборка оболочки и экранов из компонентов; оверлеи, тосты, Google-слоты. =====
// Не выполняет финансовых операций и не пишет хранилище.
// Направление зависимостей: main → ui → pages → components (без обратных импортов).
import { formatPrice } from './format.js';
import { createHeader } from './components/Header.js';
import { createFooter } from './components/Footer.js';
import { createToast } from './components/Notification.js';
import * as CatalogPage from './pages/CatalogPage.js';
import * as CartPage from './pages/CartPage.js';
import * as CheckoutPage from './pages/CheckoutPage.js';
import * as AccountPage from './pages/AccountPage.js';
import * as BankPage from './pages/BankPage.js';
import * as OrdersPage from './pages/OrdersPage.js';
import * as AdminPage from './pages/AdminPage.js';
import * as AnalyticsPage from './pages/AnalyticsPage.js';

const $ = (s) => document.querySelector(s);
const VERSION = 'v9.0';
let header = null;
const pages = {};
const sections = {};
export const formErrors = {}; // единые inline-блоки ошибок (Notification)

// постоянные оверлеи из index.html
export const overlayEls = {
  drawer: $('#drawer'), drawerScrim: $('#drawer-scrim'), drawerArt: $('#drawer-art'), drawerEmoji: $('#drawer-emoji'),
  drawerCategory: $('#drawer-category'), drawerId: $('#drawer-id'), drawerName: $('#drawer-name'), drawerDesc: $('#drawer-desc'),
  drawerPrice: $('#drawer-price'), drawerQty: $('#drawer-qty'), btnDrawerMinus: $('#btn-drawer-minus'), btnDrawerPlus: $('#btn-drawer-plus'),
  btnDrawerAdd: $('#btn-drawer-add'), drawerArchiveNote: $('#drawer-archive-note'), btnDrawerClose: $('#btn-drawer-close'),
  toasts: $('#toasts'), confirmModal: $('#confirm-modal'), confirmScrim: $('#confirm-scrim'),
  confirmTitle: $('#confirm-title'), confirmText: $('#confirm-text'), btnConfirmOk: $('#btn-confirm-ok'), btnConfirmCancel: $('#btn-confirm-cancel')
};

// mountApp() — один раз собирает оболочку и все страницы; регистрирует блоки ошибок форм.
export function mountApp(actions) {
  header = createHeader({
    version: VERSION,
    onNavigate: (name) => actions.navigate(name),
    onBrand: () => actions.navigate('catalog'),
    onUserChip: () => actions.navigate('account'),
    onAdminToggle: () => actions.toggleAdmin(),
    onFxToggle: () => actions.fxToggle()
  });
  $('#app-header').replaceWith(header.el);
  const main = $('#app-main');
  for (const name of ['catalog', 'cart', 'checkout', 'account', 'bank', 'history', 'admin']) {
    const sec = document.createElement('section');
    sec.className = 'view' + (name === 'catalog' ? ' is-active' : '');
    sec.id = 'view-' + name;
    sections[name] = sec; main.append(sec);
  }
  pages.catalog = CatalogPage.mount(sections.catalog, actions);
  pages.cart = CartPage.mount(sections.cart, actions);
  pages.checkout = CheckoutPage.mount(sections.checkout, actions);
  pages.account = AccountPage.mount(sections.account, actions);
  pages.bank = BankPage.mount(sections.bank, actions);
  pages.orders = OrdersPage.mount(sections.history, actions);
  pages.admin = AdminPage.mount(sections.admin, actions);
  pages.analytics = AnalyticsPage.mount(pages.admin.analyticsMount, actions);
  $('#app-footer').replaceWith(createFooter({ version: VERSION }));
  header.update({ active: 'catalog' });
  Object.assign(formErrors, {
    checkout: pages.checkout.error,
    login: pages.account.errors.login, register: pages.account.errors.register,
    apf: pages.admin.errors.apf, acAdd: pages.admin.errors.acAdd, acRename: pages.admin.errors.acRename,
    topup: pages.bank.opErrors.topup, borrow: pages.bank.opErrors.borrow, repay: pages.bank.opErrors.repay
  });
}

// ===== эффекты и анимации =====
let fxSmooth = true;
// applyFx() — вкл/выкл анимации: класс fx-off, scroll-behavior, кнопка в шапке.
export function applyFx(on) {
  fxSmooth = on;
  document.body.classList.toggle('fx-off', !on);
  document.documentElement.style.scrollBehavior = on ? '' : 'auto';
  header.setFx(on);
}
// popEl() — анимация «pop» узла.
export function popEl(elm) { if (!elm) return; elm.classList.remove('pop'); void elm.offsetWidth; elm.classList.add('pop'); }
// flashEl() — прокрутка к узлу + подсветка «flash».
export function flashEl(elm) {
  if (!elm) return;
  elm.scrollIntoView({ block: 'center', behavior: fxSmooth ? 'smooth' : 'auto' });
  elm.classList.remove('flash'); void elm.offsetWidth; elm.classList.add('flash');
  setTimeout(() => elm.classList.remove('flash'), 1800);
}
// flashRow() — подсветка строки товара #ap-row-id.
export function flashRow(id) {
  const tr = $('#ap-row-' + id);
  if (!tr) return;
  tr.classList.remove('rowflash'); void tr.offsetWidth; tr.classList.add('rowflash');
  setTimeout(() => tr.classList.remove('rowflash'), 1600);
}
// bumpBadge() — анимация счётчика корзины в шапке.
export function bumpBadge() { header.bumpCartBadge(); }
// flashAdded() — временная подпись «✓ Добавлено» на кнопке.
export function flashAdded(btn) {
  const t = btn.textContent;
  btn.classList.add('is-added'); btn.textContent = '✓ Добавлено';
  setTimeout(() => { btn.classList.remove('is-added'); btn.textContent = t; }, 900);
}
// popBankValues() — анимация сумм на карточках счетов.
export function popBankValues() { pages.bank.popValues().forEach(popEl); }
// flashCartBlocked() — подсветка предупреждения о заблокированных позициях корзины.
export function flashCartBlocked() { flashEl(pages.cart.blockedEl()); }

// ===== тосты / ошибки форм =====
// toast() — добавляет тост; максимум 4 на экране.
export function toast(text, type = 'info', action = null) {
  overlayEls.toasts.appendChild(createToast({ text, type, action }));
  while (overlayEls.toasts.children.length > 4) overlayEls.toasts.firstChild.remove();
}
// showFormError() — показывает ошибку формы (или тост, если блока нет).
export function showFormError(api, msg) { if (!api) { toast(msg, 'error'); return; } api.show(msg); }
// hideFormError() — скрывает ошибку формы.
export function hideFormError(api) { if (api) api.hide(); }
// scrollToFormError() — прокручивает к блоку ошибки.
export function scrollToFormError(api) { if (api && api.el) api.el.scrollIntoView({ block: 'nearest', behavior: fxSmooth ? 'smooth' : 'auto' }); }

// ===== confirm-модалка (подтверждение удаления из №5) =====
let confirmCb = null, confirmLastFocus = null;
// openConfirm() — открывает модалку подтверждения с callback onOk.
export function openConfirm(o) {
  confirmCb = o.onOk || null;
  overlayEls.confirmTitle.textContent = o.title;
  overlayEls.confirmText.textContent = o.text;
  overlayEls.btnConfirmOk.textContent = o.okLabel || 'Подтвердить';
  overlayEls.btnConfirmOk.className = 'btn ' + (o.danger ? 'btn--danger' : 'btn--primary');
  confirmLastFocus = document.activeElement;
  overlayEls.confirmModal.hidden = false;
  requestAnimationFrame(() => overlayEls.confirmModal.classList.add('is-open'));
  document.body.classList.add('no-scroll');
  overlayEls.btnConfirmCancel.focus();
}
// closeConfirm() — закрывает модалку, возвращает фокус.
export function closeConfirm() {
  if (overlayEls.confirmModal.hidden) return;
  overlayEls.confirmModal.classList.remove('is-open');
  setTimeout(() => { overlayEls.confirmModal.hidden = true; }, 200);
  confirmCb = null;
  if (!overlayEls.drawer.classList.contains('is-open')) document.body.classList.remove('no-scroll');
  if (confirmLastFocus && confirmLastFocus.isConnected) confirmLastFocus.focus();
}
// isConfirmOpen() — открыта ли модалка.
export function isConfirmOpen() { return !overlayEls.confirmModal.hidden; }
// runConfirmOk() — выполняет подтверждённое действие и закрывает модалку.
export function runConfirmOk() { const cb = confirmCb; closeConfirm(); if (cb) cb(); }

// ===== навигация и оболочка =====
// switchView() — переключает активный раздел, обновляет меню, закрывает drawer.
export function switchView(name) {
  for (const k of Object.keys(sections)) sections[k].classList.toggle('is-active', k === name);
  header.update({ active: name });
  closeDrawer();
  window.scrollTo(0, 0);
}
// updateUserChip() — имя/«Гость» и индикатор входа в шапке.
export function updateUserChip(profile, on) { header.update({ userName: profile ? profile.name : '', loggedIn: !!on }); }
// updateAdminUI() — ADMIN-кнопка в шапке и кнопка в кабинете.
export function updateAdminUI({ loggedIn, isAdmin }) { header.update({ loggedIn, isAdmin }); pages.account.setAdminState({ isAdmin }); }
// updateCartBadge() — счётчик единиц корзины в шапке.
export function updateCartBadge(rawUnits) { header.update({ cartUnits: rawUnits }); }

// ===== каталог (делегаты CatalogPage) =====
// setCatalogStatus() — статус загрузки каталога.
export function setCatalogStatus(mode, text) { pages.catalog.setStatus(mode, text); }
// setCounter() — счётчик найденных товаров.
export function setCounter(n) { pages.catalog.setCounter(n); }
// showCatalogError() — блок ошибки каталога.
export function showCatalogError(text) { pages.catalog.showError(text); }
// hideCatalogError() — скрыть блок ошибки каталога.
export function hideCatalogError() { pages.catalog.hideError(); }
// clearCatalogGrid() — очистить сетку.
export function clearCatalogGrid() { pages.catalog.clearGrid(); }
// renderSkeletons() — скелетоны загрузки.
export function renderSkeletons() { pages.catalog.skeletons(); }
// renderCategoryChips() — чипы категорий.
export function renderCategoryChips(chips) { pages.catalog.renderChips(chips); }
// setSortButtons() — активная сортировка.
export function setSortButtons(dir) { pages.catalog.setSort(dir); }
// resetFilterInputs() — сброс полей фильтров.
export function resetFilterInputs() { pages.catalog.resetInputs(); }
// renderProducts() — сетка карточек или EmptyState.
export function renderProducts(list, opts) { pages.catalog.renderProducts(list, opts); }

// ===== drawer =====
let lastFocus = null, scrimTimer = null;
// openDrawer() — заполняет и открывает drawer товара.
export function openDrawer(p) {
  overlayEls.drawerArt.className = 'drawer__art hue-' + p.hue;
  overlayEls.drawerEmoji.textContent = p.emoji;
  overlayEls.drawerCategory.className = 'tag hue-' + p.hue;
  overlayEls.drawerCategory.textContent = p.category;
  overlayEls.drawerId.textContent = '#' + p.id;
  overlayEls.drawerName.textContent = p.name;
  overlayEls.drawerDesc.textContent = p.desc || 'Описание появится позже.';
  overlayEls.drawerPrice.textContent = formatPrice(p.price);
  overlayEls.btnDrawerAdd.disabled = p.isArchived;
  overlayEls.btnDrawerAdd.textContent = p.isArchived ? 'Недоступен · архив' : 'Добавить в корзину';
  overlayEls.drawerArchiveNote.hidden = !p.isArchived;
  lastFocus = document.activeElement;
  clearTimeout(scrimTimer);
  overlayEls.drawerScrim.hidden = false;
  requestAnimationFrame(() => overlayEls.drawerScrim.classList.add('is-open'));
  overlayEls.drawer.classList.add('is-open');
  overlayEls.drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  overlayEls.btnDrawerClose.focus();
}
// closeDrawer() — закрывает drawer, возвращает фокус.
export function closeDrawer() {
  if (!overlayEls.drawer.classList.contains('is-open')) return;
  overlayEls.drawer.classList.remove('is-open');
  overlayEls.drawer.setAttribute('aria-hidden', 'true');
  overlayEls.drawerScrim.classList.remove('is-open');
  scrimTimer = setTimeout(() => { overlayEls.drawerScrim.hidden = true; }, 300);
  if (overlayEls.confirmModal.hidden) document.body.classList.remove('no-scroll');
  if (lastFocus && lastFocus.isConnected) lastFocus.focus();
}
// isDrawerOpen() — открыт ли drawer.
export function isDrawerOpen() { return overlayEls.drawer.classList.contains('is-open'); }
// setDrawerQty() — количество и доступность кнопок степпера drawer.
export function setDrawerQty(q, { canDec, canInc }) {
  overlayEls.drawerQty.textContent = String(q);
  overlayEls.btnDrawerMinus.disabled = !canDec;
  overlayEls.btnDrawerPlus.disabled = !canInc;
}

// ===== корзина / checkout / кабинет (делегаты страниц) =====
// renderCart() — обновление корзины.
export function renderCart(vm) { pages.cart.update(vm); }
// renderCheckoutSummary() — сводка Checkout.
export function renderCheckoutSummary(vm) { pages.checkout.updateSummary(vm); }
// showCheckoutForm() — показать форму Checkout.
export function showCheckoutForm(prefillName) { pages.checkout.showForm(prefillName); }
// showCheckoutSuccess() — экран успеха Checkout.
export function showCheckoutSuccess(order) { pages.checkout.showSuccess(order); }
// setConfirmBusy() — блокировка кнопки подтверждения заказа.
export function setConfirmBusy(b) { pages.checkout.setBusy(b); }
// isCheckoutFormVisible() — видима ли форма Checkout.
export function isCheckoutFormVisible() { return pages.checkout.isFormVisible(); }
// renderAccount() — профиль/гость.
export function renderAccount(vm) { pages.account.update(vm); }
// updateBankStrip() — полоска банка в профиле.
export function updateBankStrip(vm) { pages.account.setBankStrip(vm); }
// resetAuthForms() — сброс форм входа.
export function resetAuthForms() { pages.account.resetAuthForms(); }
// focusLoginEmail() — фокус на email.
export function focusLoginEmail() { pages.account.focusLoginEmail(); }

// ===== банк (делегаты BankPage) =====
// renderBankShell() — состояние экрана банка.
export function renderBankShell(vm) { pages.bank.renderShell(vm); }
// setBankCreateArmed() — подтверждение пересоздания счетов.
export function setBankCreateArmed(armed) { pages.bank.setCreateArmed(armed); }
// renderBankAccounts() — суммы счетов.
export function renderBankAccounts(s) { pages.bank.updateAccounts(s); }
// renderTransactions() — история операций.
export function renderTransactions(vm) { pages.bank.renderTransactions(vm); }
// setPreviews() — предпросмотр операций.
export function setPreviews(p) { pages.bank.setPreviews(p); }
// getBankOpValues() — значения полей сумм.
export function getBankOpValues() { return pages.bank.getOpValues(); }
// resetBankOpForm() — сброс формы операции.
export function resetBankOpForm(type) { pages.bank.resetOpForm(type); }

// ===== история / админ / аналитика (делегаты страниц) =====
// renderHistory() — история заказов.
export function renderHistory(vm) { pages.orders.update(vm); }
// renderAdminChrome() — вкладки и issue-блок админки.
export function renderAdminChrome(vm) { pages.admin.updateChrome(vm); }
// renderAdminProducts() — таблица товаров.
export function renderAdminProducts(vm) { pages.admin.updateProducts(vm); }
// renderAdminCategories() — список категорий.
export function renderAdminCategories(vm) { pages.admin.updateCategories(vm); }
// renderAdminOrders() — заказы со стадиями.
export function renderAdminOrders(vm) { pages.admin.updateOrders(vm); }
// setApfMode() — режим формы товара.
export function setApfMode(vm) { pages.admin.setApfMode(vm); }
// fillProductForm() — заполнение формы товара.
export function fillProductForm(p, categories) { pages.admin.fillProductForm(p, categories); }
// resetProductForm() — сброс формы товара.
export function resetProductForm(nextProductId) { pages.admin.resetProductForm(nextProductId); }
// showRename() — карточка переименования.
export function showRename(name) { pages.admin.showRename(name); }
// hideRename() — скрыть карточку переименования.
export function hideRename() { pages.admin.hideRename(); }
// getApLookupId() — ID из поля поиска товара.
export function getApLookupId() { return pages.admin.getLookupId(); }
// resetAcAddForm() — сброс формы категории.
export function resetAcAddForm() { pages.admin.resetAcAddForm(); }
// renderAnalytics() — готовые показатели аналитики.
export function renderAnalytics(a) { pages.analytics.update(a); }

// ===== Google-слоты (состояние решает main) =====
// renderGoogleSlot() — рисует кнопку Google SDK по ширине слота (с кэшем ширины).
function renderGoogleSlot(s) {
  const cw = Math.floor(s.slot.clientWidth || 0);
  if (!cw) return;
  const w = Math.max(200, Math.min(400, cw));
  if (s.btn.dataset.rendered === '1' && Math.abs(Number(s.btn.dataset.w || 0) - w) < 8) return;
  s.btn.innerHTML = '';
  window.google.accounts.id.renderButton(s.btn, { theme: 'outline', size: 'large', shape: 'pill', text: s.text, logo_alignment: 'center', locale: 'ru', width: w });
  s.btn.dataset.rendered = '1'; s.btn.dataset.w = String(w);
}
// updateGoogleSlots() — состояние слотов: loading / ready / failed.
export function updateGoogleSlots(g) {
  if (!pages.account.isAuthVisible()) return { renderError: null };
  for (const s of pages.account.googleSlots) {
    if (g.state === 'ready') {
      s.skel.hidden = true; s.fail.hidden = true; s.btn.hidden = false;
      try { renderGoogleSlot(s); }
      catch (e) { return { renderError: 'Кнопка Google не отрисовалась: ' + e.message + '. Вход по email доступен.' }; }
    } else if (g.state === 'failed') {
      s.skel.hidden = true; s.btn.hidden = true; s.fail.hidden = false;
      s.fail.querySelector('.gfail__text').textContent = g.error;
      s.fail.querySelector('[data-gaction="newtab"]').hidden = !g.showNewTab;
    } else { s.skel.hidden = false; s.btn.hidden = true; s.fail.hidden = true; }
  }
  return { renderError: null };
}
// resetGoogleButtons() — сбрасывает кэш отрисовки кнопок Google.
export function resetGoogleButtons() { pages.account.googleSlots.forEach((s) => { s.btn.dataset.rendered = ''; s.btn.innerHTML = ''; }); }
// onGoogleFailClick() — один обработчик кликов по кнопкам ошибки Google.
export function onGoogleFailClick(handler) { pages.account.googleSlots.forEach((s) => s.fail.addEventListener('click', handler)); }
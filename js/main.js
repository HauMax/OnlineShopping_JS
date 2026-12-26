// ===== main.js — точка входа: действия (callbacks), вызов логики, обновление экрана. =====
// Компонент сообщает о действии → main вызывает логику → store/storage → новое состояние → ui.
import { BANK_START, GSI_SRC, DRAWER_MAX_QTY } from './constants.js';
import { parseAmount, parsePositiveId } from './validators.js';
import { formatPrice } from './format.js';
import { probeStorage } from './storage.js';
import * as store from './store.js';
import * as catalog from './catalog.js';
import * as cart from './cart.js';
import * as account from './account.js';
import * as orders from './orders.js';
import * as bank from './bank.js';
import * as admin from './admin.js';
import * as analytics from './analytics.js';
import * as ui from './ui.js';

console.info('Online Shopping v9.0 — Component-Based Architecture: main.js подключён');
// S() — короткий доступ к сессии store.
const S = () => store.getSession();
const F = ui.formErrors;
let isSubmitting = false;
let resizeTimer = null;
let gsiPromise = null;

// ===== обновление экрана =====
// renderChips() — чипы категорий из catalog.getCategoryChips().
function renderChips() { ui.renderCategoryChips(catalog.getCategoryChips()); }
// updateCatalogUI() — фильтр+сортировка из логики → сетка карточек и счётчик.
function updateCatalogUI() {
  const list = catalog.getFilteredProducts();
  catalog.sortProducts(list, S().sortDirection);
  ui.renderProducts(list.map((p) => ({ ...p, hue: catalog.hueOf(p) })), { catalogEmpty: store.getProducts().length === 0 });
  ui.setCounter(list.length);
}
// refreshCheckoutSummary() — сводка Checkout из cart.getCheckoutRows()/getCartStats().
function refreshCheckoutSummary() {
  const s = cart.getCartStats();
  ui.renderCheckoutSummary({ rows: cart.getCheckoutRows(), total: s.total, positions: s.positions, units: s.units, catalogDown: !!store.getCatalogIssue() || !store.getCatalog() });
}
// refreshCartUI() — бейдж + корзина; обновляет сводку Checkout, если она открыта.
function refreshCartUI() {
  const s = cart.getCartStats();
  ui.updateCartBadge(cart.getRawUnits());
  ui.renderCart({
    catalogDown: !!store.getCatalogIssue() || !store.getCatalog(),
    blockedCount: cart.getBlockedItems().length,
    rows: cart.getCartRows(), positions: s.positions, units: s.units, total: s.total
  });
  if (S().currentView === 'checkout' && ui.isCheckoutFormVisible()) refreshCheckoutSummary();
}
// refreshBankStrip() — полоска банка в профиле по статусу os_bank.
function refreshBankStrip() {
  if (!store.isLoggedIn() || !store.getProfile()) { ui.updateBankStrip({ mode: 'hidden' }); return; }
  const st = bank.bankStatus();
  if (st === 'ready') {
    const b = store.getBank();
    ui.updateBankStrip({ mode: 'ok', debit: b.debitBalance, credit: b.creditLimit - b.creditDebt, debt: b.creditDebt });
  } else {
    ui.updateBankStrip({
      mode: 'warn',
      warn: st === 'corrupt' ? '⚠️ os_bank повреждён — операции заблокированы, счета не перезаписаны. Откройте Банк.'
        : st === 'foreign' ? '⚠️ Счета принадлежат другому профилю — откройте Банк для решения.'
          : '⚠️ Учебные счета не созданы — откройте Банк.'
    });
  }
}
// refreshPreviews() — предпросмотр трёх операций из текущих значений полей.
function refreshPreviews() {
  const v = ui.getBankOpValues();
  ui.setPreviews({
    topup: bank.previewFor('TOP_UP', v.topup),
    borrow: bank.previewFor('CREDIT_TO_DEBIT', v.borrow),
    repay: bank.previewFor('DEBIT_TO_CREDIT', v.repay)
  });
}
// refreshBank() — экран банка по bankStatus(); при ready — счета, операции, предпросмотр.
function refreshBank() {
  store.setSession({ foreignArm: false });
  const st = bank.bankStatus();
  ui.renderBankShell({
    status: st, armed: false,
    foreignOwner: st === 'foreign' ? store.getBank().userEmail : '',
    profileEmail: store.getProfile() ? store.getProfile().email : ''
  });
  if (st === 'ready') {
    ui.renderBankAccounts(bank.getBankStats());
    ui.renderTransactions(bank.getTransactionsView());
    refreshPreviews();
  }
  refreshBankStrip();
}
// refreshHistory() — история из снимков + факт оплаты по транзакциям банка.
function refreshHistory() {
  const on = store.isLoggedIn() && !!store.getProfile();
  const vm = on && !store.getOrdersIssue() ? orders.buildHistoryView(bank.getPaidTxByOrder()) : { count: 0, orders: [] };
  ui.renderHistory({
    on, ordersIssue: store.getOrdersIssue(),
    bankWarn: on && (store.getBankIssue() === 'corrupt' || bank.isForeign()),
    count: vm.count, orders: vm.orders
  });
}
// refreshAccount() — профиль/гость, статистика, админ-кнопка, Google-слоты.
function refreshAccount() {
  const on = store.isLoggedIn() && !!store.getProfile();
  const paid = bank.getPaidTxByOrder();
  const uo = orders.getUserOrders();
  const known = bank.paymentKnown();
  const paidOrders = uo.filter((o) => paid.has(o.id));
  ui.renderAccount({
    on, hasProfile: !!store.getProfile(), profile: store.getProfile(),
    stats: {
      orders: store.getOrdersIssue() ? '—' : String(uo.length),
      paid: known ? String(paidOrders.length) : '—',
      spent: known ? formatPrice(paidOrders.reduce((s, o) => s + o.total, 0)) : '—'
    },
    noOrders: !store.getOrdersIssue() && uo.length === 0
  });
  refreshBankStrip();
  ui.updateAdminUI({ loggedIn: on, isAdmin: store.isAdmin() });
  updateGoogleSlotsFlow();
}
// refreshAdmin() — активная вкладка админки из готовых данных; блокировки при проблемах хранилища.
function refreshAdmin() {
  if (!store.isAdmin() || S().currentView !== 'admin') return;
  const paid = bank.getPaidTxByOrder();
  const known = bank.paymentKnown();
  const mode = admin.adminIssueMode();
  const c = store.getCatalog();
  ui.renderAdminChrome({
    tab: S().adminTab, mode, probs: admin.getAnalyticsProblems(), canRecreate: !!store.getSeedProducts(),
    counts: {
      products: store.getProducts().length,
      categories: c ? c.categories.length : 0,
      orders: store.getOrdersIssue() ? '—' : store.getOrders().length,
      paid: known ? String(store.getOrders().filter((o) => paid.has(o.id)).length) : '—'
    }
  });
  if (mode) return;
  if (S().adminTab === 'products') {
    ui.renderAdminProducts({ ...catalog.getAdminProductsView(), categories: c.categories, apf: { editId: S().apfEditId, nextProductId: c.nextProductId } });
  } else if (S().adminTab === 'categories') {
    ui.renderAdminCategories({ rows: catalog.getCategoryRows(), renameTarget: S().acRenameTarget });
  } else if (S().adminTab === 'orders') {
    ui.renderAdminOrders(admin.buildAdminOrdersView(paid, known));
  } else if (S().adminTab === 'analytics') {
    ui.renderAnalytics(analytics.computeAnalytics(paid));
  }
}
// refreshAfterBankChange() — обновление затронутых экранов после банковской операции + анимация сумм.
function refreshAfterBankChange() { refreshBank(); refreshHistory(); refreshAccount(); refreshAdmin(); ui.popBankValues(); }
// refreshAfterCatalogChange() — обновление экранов после изменения каталога.
function refreshAfterCatalogChange() {
  renderChips(); updateCatalogUI(); refreshCartUI();
  if (S().currentView === 'checkout' && ui.isCheckoutFormVisible()) refreshCheckoutSummary();
  refreshHistory(); refreshAdmin(); ui.closeDrawer();
}
// switchViewFlow() — проверка доступа, переключение раздела, обновление его данных.
function switchViewFlow(name) {
  if (name === 'admin' && !store.isAdmin()) { ui.toast('Админ-панель: войдите и включите режим администратора', 'warn'); name = 'account'; }
  if (!['catalog', 'cart', 'checkout', 'account', 'bank', 'history', 'admin'].includes(name)) return;
  store.setSession({ currentView: name });
  ui.switchView(name);
  if (name === 'account') refreshAccount();
  if (name === 'history') refreshHistory();
  if (name === 'bank') refreshBank();
  if (name === 'cart') refreshCartUI();
  if (name === 'admin') refreshAdmin();
}
// gotoOrder() — переход в историю и подсветка заказа.
function gotoOrder(id) { switchViewFlow('history'); requestAnimationFrame(() => ui.flashEl(document.querySelector('#order-' + id))); }
// gotoTx() — переход в банк и подсветка операции.
function gotoTx(id) { store.setSession({ txFilter: 'all' }); switchViewFlow('bank'); requestAnimationFrame(() => ui.flashEl(document.querySelector('#tx-' + id))); }

// ===== загрузка каталога =====
// loadCatalogFlow() — fetch products.json → initCatalog → статус/сетка/чипы или понятная ошибка.
async function loadCatalogFlow() {
  ui.setCatalogStatus('loading', 'загрузка…');
  ui.hideCatalogError();
  ui.renderSkeletons();
  const seedRes = await catalog.fetchSeedProducts();
  store.setSeedProducts(seedRes.ok ? seedRes.products : null);
  const init = store.initCatalog();
  if (init.status === 'ready') {
    const w = store.loadCartRaw(); if (w) ui.toast(w, 'warn');
    cart.sanitizeCart();
    const active = store.getProducts().filter((p) => !p.isArchived).length;
    ui.setCatalogStatus('ok', 'os_catalog · ' + store.getProducts().length + ' товаров · активных ' + active);
    if (init.justSeeded) {
      if (!init.writeOk) ui.toast('Не удалось сохранить os_catalog — каталог работает без постоянного хранения', 'warn');
      ui.toast('Каталог инициализирован из products.json: ' + store.getProducts().length + ' товаров, nextProductId = ' + store.getCatalog().nextProductId, 'info');
    }
    renderChips(); updateCatalogUI(); refreshCartUI(); refreshHistory(); refreshAdmin();
  } else if (init.status === 'corrupt') {
    ui.setCatalogStatus('error', 'os_catalog повреждён');
    ui.clearCatalogGrid(); ui.setCounter(0);
    ui.showCatalogError('Запись os_catalog повреждена и НЕ была перезаписана начальными значениями. Откройте админ-панель → «Перечитать os_catalog», либо исправьте JSON в DevTools.');
    refreshCartUI(); renderChips(); refreshAdmin();
  } else {
    ui.setCatalogStatus('error', 'ошибка загрузки');
    ui.clearCatalogGrid(); ui.setCounter(0);
    ui.showCatalogError(location.protocol === 'file:'
      ? 'Страница открыта как file:// — fetch работает только по HTTP. Запустите Live Server и откройте http://адрес.'
      : 'Не удалось загрузить products.json (' + (seedRes.error ? seedRes.error.message : 'нет данных') + '), а os_catalog отсутствует. Проверьте, что файл лежит рядом с index.html.');
    refreshCartUI(); renderChips(); refreshAdmin();
  }
}

// ===== Google GSI =====
// loadScriptOnce() — одноразовая загрузка скрипта с таймаутом.
function loadScriptOnce(src, timeoutMs) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = true;
    const t = setTimeout(() => { s.remove(); reject(new Error('timeout')); }, timeoutMs);
    s.onload = () => { clearTimeout(t); if (window.google && google.accounts && google.accounts.id) resolve(); else reject(new Error('sdk')); };
    s.onerror = () => { clearTimeout(t); s.remove(); reject(new Error('network')); };
    document.head.appendChild(s);
  });
}
// ensureGsi() — один promise загрузки Google SDK (повтор с ?hl=ru).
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
// updateGoogleSlotsFlow() — передаёт состояние GSI в ui; фиксирует ошибку отрисовки.
function updateGoogleSlotsFlow() {
  const s = S();
  const res = ui.updateGoogleSlots({ state: s.gsiState, error: s.gsiError, showNewTab: account.inIframe() });
  if (res.renderError) {
    store.setSession({ gsiState: 'failed', gsiError: res.renderError });
    ui.updateGoogleSlots({ state: 'failed', error: res.renderError, showNewTab: account.inIframe() });
  }
}
// loadGoogleFlow() — проверка Client ID/origin → загрузка SDK → initialize.
async function loadGoogleFlow() {
  const id = account.getGoogleClientId();
  if (!id) { store.setSession({ gsiState: 'failed', gsiError: 'Не указан Client ID. Вход по email доступен.' }); updateGoogleSlotsFlow(); return; }
  if (account.isBadOrigin()) { store.setSession({ gsiState: 'failed', gsiError: account.describeGsiError(null) }); updateGoogleSlotsFlow(); return; }
  store.setSession({ gsiState: 'loading' }); updateGoogleSlotsFlow();
  try {
    await ensureGsi();
    if (S().gsiInitId !== id) {
      google.accounts.id.initialize({ client_id: id, callback: onGoogleCredential, auto_select: false, cancel_on_tap_outside: true, context: 'signin' });
      store.setSession({ gsiInitId: id });
      ui.resetGoogleButtons();
    }
    store.setSession({ gsiState: 'ready', gsiError: '' });
  } catch (err) { store.setSession({ gsiState: 'failed', gsiError: account.describeGsiError(err) }); }
  updateGoogleSlotsFlow();
}
// retryGoogle() — сброс кэша SDK и повторная загрузка.
function retryGoogle() {
  gsiPromise = null;
  store.setSession({ gsiInitId: '' });
  ui.resetGoogleButtons();
  loadGoogleFlow();
}
// onGoogleCredential() — обработка JWT Google → вход/создание профиля.
function onGoogleCredential(response) {
  const res = account.processGoogleCredential(response);
  if (!res.ok) { ui.toast(res.error, 'error'); if (res.redirect) switchViewFlow('account'); return; }
  finishAuthFlow();
  switchViewFlow('account');
  if (res.created) ui.toast('Профиль создан через Google OAuth: ' + res.profile.name, 'success');
  else ui.toast(res.saved ? 'Вход через Google выполнен: ' + res.profile.name : 'Вход выполнен; привязку Google сохранить не удалось', res.saved ? 'success' : 'warn');
}

// ===== вход / выход / админ-режим =====
// finishAuthFlow() — после входа: сброс форм, ensureBank, обновление шапки и экранов.
function finishAuthFlow() {
  ui.resetAuthForms();
  const created = bank.ensureBank();
  if (created) {
    if (created.ok) ui.toast('Учебные счета созданы: Debit ' + formatPrice(BANK_START.debit) + ' · лимит ' + formatPrice(BANK_START.limit), 'success');
    else ui.toast(created.error, 'error');
  }
  ui.updateUserChip(store.getProfile(), true);
  ui.updateAdminUI({ loggedIn: true, isAdmin: store.isAdmin() });
  refreshAccount(); refreshHistory(); refreshBank(); refreshAdmin();
}
// loginFlow() — вход по email; ошибка в форме или finishAuthFlow.
function loginFlow(values) {
  ui.hideFormError(F.login);
  const res = account.login(values);
  if (!res.ok) { ui.showFormError(F.login, res.error); return; }
  finishAuthFlow(); switchViewFlow('account');
  ui.toast('Вход выполнен: ' + res.profile.name, 'success');
}
// registerFlow() — регистрация; ошибка в форме или finishAuthFlow.
function registerFlow(values) {
  ui.hideFormError(F.register);
  const res = account.register(values);
  if (!res.ok) { ui.showFormError(F.register, res.error); return; }
  finishAuthFlow(); switchViewFlow('account');
  ui.toast('Профиль создан. Добро пожаловать, ' + res.profile.name + '!', 'success');
}
// logoutFlow() — выход: сброс входа/админа, обновление экранов, уход из личных разделов.
function logoutFlow() {
  account.logout();
  ui.updateUserChip(null, false);
  ui.updateAdminUI({ loggedIn: false, isAdmin: false });
  refreshAccount(); refreshHistory(); refreshBank();
  if (S().currentView === 'admin' || S().currentView === 'checkout') switchViewFlow('catalog');
  ui.toast('Вы вышли. Каталог и корзина доступны.', 'info');
}
// toggleAdminFlow() — вкл/выкл учебного админ-режима.
function toggleAdminFlow() {
  const res = admin.toggleAdmin();
  if (!res.ok) { ui.toast(res.error, 'error'); return; }
  ui.updateAdminUI({ loggedIn: true, isAdmin: res.isOn });
  if (res.isOn) { switchViewFlow('admin'); ui.toast('Режим администратора включён (учебная имитация, до выхода/перезагрузки)', 'success'); }
  else { if (S().currentView === 'admin') switchViewFlow('account'); ui.toast('Режим администратора выключен', 'info'); }
}
// fxToggleFlow() — переключение анимаций с сохранением выбора.
function fxToggleFlow() {
  store.setFx(!store.isFxOn());
  ui.applyFx(store.isFxOn());
  ui.toast(store.isFxOn() ? 'Анимации включены' : 'Анимации отключены — режим экономии ресурсов', 'info');
}

// ===== checkout =====
// openCheckoutFlow() — проверки (вход, каталог, архив) → показ формы Checkout.
function openCheckoutFlow() {
  if (store.getCart().length === 0) { ui.toast('Добавьте товары в корзину', 'warn'); return; }
  if (!store.isLoggedIn() || !store.getProfile()) { ui.toast('Сначала выполните вход — корзина сохранена', 'warn'); switchViewFlow('account'); ui.focusLoginEmail(); return; }
  if (store.getCatalogIssue() || !store.getCatalog()) { ui.toast('Каталог недоступен — заказ не создан', 'error'); return; }
  const blocked = cart.getBlockedItems();
  if (blocked.length > 0) {
    const first = blocked[0].p;
    ui.toast('Ошибка: «' + (first ? first.name : 'ID ' + blocked[0].it.productId) + '» недоступен (архив). Удалите позицию или восстановите товар — заказ не создан.', 'error');
    refreshCartUI(); ui.flashCartBlocked();
    return;
  }
  ui.showCheckoutForm(store.getProfile().name);
  refreshCheckoutSummary();
  switchViewFlow('checkout');
}
// confirmOrderFlow() — создаёт заказ без оплаты; защита от двойного submit.
function confirmOrderFlow(values) {
  if (isSubmitting) return;
  ui.hideFormError(F.checkout);
  // fail() — показывает ошибку Checkout и прокручивает к ней.
  const fail = (m) => { ui.showFormError(F.checkout, m); ui.scrollToFormError(F.checkout); };
  isSubmitting = true; ui.setConfirmBusy(true);
  const res = orders.createOrder({ recipient: values.recipient, address: values.address, payment: values.payment });
  isSubmitting = false; ui.setConfirmBusy(false);
  if (!res.ok) { fail(res.error); if (res.writeFailed) ui.toast('Ошибка записи истории: заказ не создан', 'error'); return; }
  if (!res.cartWriteOk) ui.toast('Заказ создан, но корзину не удалось сохранить очищенной', 'warn');
  refreshCartUI(); refreshAccount(); refreshHistory(); refreshAdmin();
  ui.showCheckoutSuccess(res.order);
  ui.bumpBadge();
  ui.toast('Учебный заказ №' + res.order.id + ' создан. Оплата не выполнялась.', 'success');
}
// successPayFlow() — с экрана успеха к заказу в истории.
function successPayFlow() { const id = S().lastCreatedOrderId; if (id !== null) gotoOrder(id); else switchViewFlow('history'); }

// ===== банк =====
// bankOpFlow() — валидация суммы → commitBankOp → сброс формы и обновление экранов.
function bankOpFlow(type, raw) {
  const errBox = type === 'TOP_UP' ? F.topup : type === 'CREDIT_TO_DEBIT' ? F.borrow : F.repay;
  ui.hideFormError(errBox);
  const p = parseAmount(raw);
  if (p.error) { ui.showFormError(errBox, p.error); return; }
  const res = bank.commitBankOp(type, p.value, null);
  if (!res.ok) { ui.showFormError(errBox, res.error); return; }
  ui.resetBankOpForm(type);
  refreshAfterBankChange();
  if (type === 'TOP_UP') ui.toast('Пополнение выполнено: +' + formatPrice(p.value) + ' на Debit', 'success');
  else if (type === 'CREDIT_TO_DEBIT') ui.toast('Перевод выполнен: +' + formatPrice(p.value) + ' на Debit · проценты ' + formatPrice(bank.creditInterest(p.value)), 'success');
  else ui.toast('Погашение выполнено: долг уменьшен на ' + formatPrice(p.value), 'success');
}
// payOrderFlow() — оплата заказа; повторное списание отклоняет логика банка.
function payOrderFlow(orderId, errBox) {
  const res = bank.payOrder(orderId);
  if (!res.ok) { if (errBox) ui.showFormError(errBox, res.error); else ui.toast(res.error, 'error'); return; }
  refreshAfterBankChange();
  ui.toast('Учебная оплата выполнена: заказ №' + orderId + ' · ' + formatPrice(res.order.total), 'success');
}
// handleBankCreate() — создание счетов; для чужих — двухшаговое подтверждение.
function handleBankCreate() {
  const st = bank.bankStatus();
  if (st === 'foreign' && !S().foreignArm) {
    store.setSession({ foreignArm: true });
    ui.setBankCreateArmed(true);
    return;
  }
  const res = bank.createBankFresh();
  if (!res.ok) { ui.toast(res.error, 'error'); return; }
  refreshAfterBankChange();
  ui.toast('Учебные счета созданы: Debit ' + formatPrice(BANK_START.debit) + ' · лимит ' + formatPrice(BANK_START.limit), 'success');
}
// bankRereadFlow() — перечитывание os_bank без перезаписи данных.
function bankRereadFlow() {
  store.loadBank(); refreshBank(); refreshAccount(); refreshHistory(); refreshAdmin();
  const st = bank.bankStatus();
  if (st === 'ready') ui.toast('Счета восстановлены из os_bank', 'success');
  else if (st === 'corrupt') ui.toast('Запись os_bank по-прежнему повреждена — счета не перезаписаны', 'warn');
  else ui.toast('Запись os_bank перечитана', 'info');
}
// txFilterFlow() — фильтр истории операций.
function txFilterFlow(key) { store.setSession({ txFilter: key }); ui.renderTransactions(bank.getTransactionsView()); }

// ===== админ =====
// handleAdminReread() — перечитывание повреждённого хранилища по типу проблемы.
async function handleAdminReread() {
  const mode = admin.adminIssueMode();
  if (mode === 'catalog' || mode === 'nocatalog') {
    await loadCatalogFlow();
    if (store.getCatalog()) { cart.sanitizeCart(); cart.persistCart(); refreshCartUI(); ui.toast('Каталог восстановлен из os_catalog', 'success'); }
    else ui.toast('Каталог по-прежнему недоступен — данные не перезаписаны', 'warn');
  } else if (mode === 'orders') {
    store.loadOrders(); refreshHistory(); refreshAccount();
    ui.toast(store.getOrdersIssue() ? 'os_orders по-прежнему повреждён' : 'os_orders перечитан', store.getOrdersIssue() ? 'warn' : 'success');
  } else if (mode === 'orderadmin') {
    store.loadOrderAdmin();
    ui.toast(store.getOrderAdminIssue() ? 'os_order_admin по-прежнему повреждён' : 'os_order_admin перечитан', store.getOrderAdminIssue() ? 'warn' : 'success');
  } else {
    store.loadOrders(); store.loadBank(); store.loadOrderAdmin();
    await loadCatalogFlow();
    refreshBank(); refreshAccount(); refreshHistory();
    ui.toast('Хранилище перечитано', 'info');
  }
  refreshAdmin();
}
// handleAdminRecreate() — пересоздание каталога из products.json через confirm-модалку.
function handleAdminRecreate() {
  const ra = admin.requireAdmin(); if (!ra.ok) { ui.toast(ra.error, 'error'); return; }
  const seed = store.getSeedProducts();
  if (!seed) { ui.toast('Нет исходных данных products.json — перечитайте каталог', 'error'); return; }
  ui.openConfirm({
    title: 'Пересоздать каталог?',
    text: 'Все правки товаров и категорий будут потеряны: каталог вернётся к исходным ' + seed.length + ' товарам из products.json. Заказы, корзина, банк и профиль не изменяются. nextProductId не будет переиспользовать занятые ID.',
    okLabel: 'Пересоздать каталог', danger: true,
    onOk: () => {
      const res = catalog.recreateCatalog();
      if (!res.ok) { ui.toast(res.error, 'error'); return; }
      cart.sanitizeCart(); cart.persistCart();
      ui.resetProductForm(res.nextProductId);
      ui.hideCatalogError();
      ui.setCatalogStatus('ok', 'os_catalog · ' + store.getProducts().length + ' товаров');
      refreshAfterCatalogChange();
      ui.toast('Каталог пересоздан из products.json · nextProductId = ' + res.nextProductId, 'success');
    }
  });
}
// requireAdminCatalog() — проверка админ-режима и целостности каталога перед правкой.
function requireAdminCatalog(errBox) {
  const ra = admin.requireAdmin();
  if (!ra.ok) { if (errBox) ui.showFormError(errBox, ra.error); else ui.toast(ra.error, 'error'); return false; }
  const rc = catalog.requireCatalogOk();
  if (!rc.ok) { if (errBox) ui.showFormError(errBox, rc.error); else ui.toast(rc.error, 'error'); return false; }
  return true;
}
// loadProductIntoFormFlow() — открывает товар в форме редактирования.
function loadProductIntoFormFlow(id) {
  if (!requireAdminCatalog(F.apf)) return;
  const res = catalog.loadProductForEdit(id);
  if (!res.ok) { ui.showFormError(F.apf, res.error); return; }
  ui.fillProductForm(res.product, store.getCatalog().categories);
  ui.setApfMode({ editId: id, nextProductId: store.getCatalog().nextProductId });
}
// apLookupFlow() — поиск товара по введённому ID.
function apLookupFlow() {
  if (!requireAdminCatalog(F.apf)) return;
  const t = ui.getApLookupId().trim();
  if (t === '') { ui.showFormError(F.apf, 'Введите ID товара для редактирования.'); return; }
  const id = parsePositiveId(t);
  if (id.error) { ui.showFormError(F.apf, id.error + '.'); return; }
  loadProductIntoFormFlow(id.value);
}
// apSaveFlow() — создание/сохранение товара; корзина пересчитывается по новой цене.
function apSaveFlow(values) {
  if (!requireAdminCatalog(F.apf)) return;
  ui.hideFormError(F.apf);
  const data = { name: values.name, category: values.category, priceRaw: values.priceRaw, emojiRaw: values.emojiRaw };
  const editId = S().apfEditId;
  if (editId === null) {
    const res = catalog.createProduct(data);
    if (!res.ok) { ui.showFormError(F.apf, res.error); return; }
    refreshAfterCatalogChange();
    ui.resetProductForm(store.getCatalog().nextProductId);
    ui.flashRow(res.product.id);
    ui.toast('Товар «' + res.product.name + '» создан · ID ' + res.product.id + ' · ' + formatPrice(res.product.price), 'success');
  } else {
    const res = catalog.updateProduct(editId, data);
    if (!res.ok) { ui.showFormError(F.apf, res.error); return; }
    refreshAfterCatalogChange();
    ui.setApfMode({ editId, nextProductId: store.getCatalog().nextProductId });
    ui.flashRow(editId);
    ui.toast('Товар #' + editId + ' сохранён: «' + res.product.name + '» · ' + formatPrice(res.product.price), 'success');
    if (res.inCart && res.oldPrice !== res.product.price) {
      ui.toast('Цена «' + res.product.name + '» в корзине пересчитана по каталогу: ' + formatPrice(res.oldPrice) + ' → ' + formatPrice(res.product.price) + '. Суммы старых заказов не изменились.', 'info');
    }
  }
}
// apToggleFlow() — архив/восстановление товара.
function apToggleFlow(id) {
  if (!requireAdminCatalog(null)) return;
  const res = catalog.toggleArchive(id);
  if (!res.ok) { ui.toast(res.error, 'error'); return; }
  refreshAfterCatalogChange();
  ui.flashRow(id);
  if (res.toArch) {
    ui.toast('«' + res.product.name + '» архивирован: скрыт из каталога, история сохранена', 'success');
    if (res.inCart) ui.toast('Товар есть в корзине — позиция помечена недоступной. Заказ оформить нельзя, пока её не удалить или товар не восстановить.', 'warn');
  } else ui.toast('«' + res.product.name + '» восстановлен — снова доступен для покупки', 'success');
}
// apDeleteFlow() — окончательное удаление: запрет при ссылках, подтверждение.
function apDeleteFlow(id) {
  if (!requireAdminCatalog(null)) return;
  const p = store.getProductById(id);
  if (!p) { ui.toast('Товар с ID ' + id + ' не найден', 'error'); return; }
  const refs = catalog.getDeleteRefs(id);
  if (refs.inCart || refs.inOrders) {
    ui.toast('Отказ: товар ID ' + id + ' встречается ' + (refs.inOrders ? 'в заказах (включая неоплаченные)' : '') + (refs.inCart && refs.inOrders ? ' и ' : '') + (refs.inCart ? 'в корзине' : '') + '. Окончательное удаление запрещено — используйте архивирование.', 'error');
    return;
  }
  ui.openConfirm({
    title: 'Удалить товар навсегда?',
    text: '«' + p.name + '» (ID ' + id + ') будет удалён без восстановления. ID ' + id + ' больше никогда не будет использован. Отмена не меняет данные.',
    okLabel: 'Удалить навсегда', danger: true,
    onOk: () => {
      if (!requireAdminCatalog(null)) return;
      const res = catalog.deleteProduct(id);
      if (!res.ok) { ui.toast(res.error === 'ref' ? 'Товар используется — удаление запрещено' : res.error, 'error'); return; }
      if (S().apfEditId === null) ui.resetProductForm(res.nextProductId);
      refreshAfterCatalogChange();
      ui.toast('Товар «' + p.name + '» (ID ' + id + ') удалён окончательно. Следующий ID: ' + res.nextProductId, 'success');
    }
  });
}
// stageNextFlow() — перевод стадии заказа (только оплаченного).
function stageNextFlow(orderId, errBox) {
  const res = admin.advanceStage(orderId, bank.getPaidTxByOrder(), bank.paymentKnown());
  if (!res.ok) { if (errBox) ui.showFormError(errBox, res.error); else ui.toast(res.error, 'error'); return; }
  refreshAdmin();
  ui.toast('Заказ №' + orderId + ': ' + res.from + ' → ' + res.to, 'success');
}
// acAddFlow() — добавление категории.
function acAddFlow(nameRaw) {
  if (!requireAdminCatalog(F.acAdd)) return;
  ui.hideFormError(F.acAdd);
  const res = catalog.addCategory(nameRaw);
  if (!res.ok) { ui.showFormError(F.acAdd, res.error); return; }
  ui.resetAcAddForm();
  refreshAfterCatalogChange();
  ui.toast('Категория «' + res.name + '» добавлена · всего ' + res.count, 'success');
}
// acRenameStartFlow() — открывает карточку переименования.
function acRenameStartFlow(name) {
  if (!requireAdminCatalog(null)) return;
  catalog.startRename(name);
  ui.showRename(name);
}
// acDeleteFlow() — удаление пустой категории.
function acDeleteFlow(name) {
  if (!requireAdminCatalog(null)) return;
  const res = catalog.deleteCategory(name);
  if (!res.ok) { ui.toast(res.error, 'error'); return; }
  refreshAfterCatalogChange();
  ui.toast('Категория «' + name + '» удалена · осталось ' + res.remaining, 'success');
}
// acRenameSubmitFlow() — переименование категории у всех связанных товаров.
function acRenameSubmitFlow(nameRaw) {
  if (!requireAdminCatalog(F.acRename)) return;
  ui.hideFormError(F.acRename);
  const res = catalog.renameCategory(nameRaw);
  if (!res.ok) { ui.showFormError(F.acRename, res.error); return; }
  ui.hideRename();
  refreshAfterCatalogChange();
  ui.toast('Категория «' + res.old + '» → «' + res.name + '» · обновлено товаров: ' + res.touched, 'success');
}

// ===== корзина и каталог =====
// addToCartFlow() — добавление в корзину + тост, бейдж, анимация кнопки.
function addToCartFlow(id, qty, srcBtn) {
  const res = cart.addToCart(id, qty);
  if (!res.ok) { ui.toast(res.error, res.warn ? 'warn' : 'error'); return; }
  refreshCartUI(); ui.bumpBadge();
  ui.toast('«' + res.product.name + '» × ' + qty + ' — в корзине', 'success');
  if (srcBtn) ui.flashAdded(srcBtn);
}
// cartQuantityFlow() — изменение количества на ±1.
function cartQuantityFlow(id, d) {
  const res = cart.changeQuantity(id, d);
  if (!res.ok && res.error) ui.toast(res.error, res.warn ? 'warn' : 'error');
  refreshCartUI();
}
// cartRemoveFlow() — удаление позиции с тостом «Отменить».
function cartRemoveFlow(id) {
  const res = cart.removeItem(id);
  if (!res.ok) { if (res.error) ui.toast(res.error, 'error'); return; }
  refreshCartUI();
  ui.toast('«' + res.name + '» удалён', 'info', { label: 'Отменить', fn: () => { cart.restoreItems([res.removed]); refreshCartUI(); ui.bumpBadge(); } });
}
// clearCartFlow() — очистка корзины с тостом «Отменить».
function clearCartFlow() {
  const res = cart.clearCart();
  if (!res.ok) { if (res.error) ui.toast(res.error, 'error'); return; }
  refreshCartUI();
  ui.toast('Корзина очищена', 'info', { label: 'Отменить', fn: () => { cart.restoreItems(res.snapshot); refreshCartUI(); ui.bumpBadge(); } });
}
// drawerQtyFlow() — количество в drawer (1…99) и доступность кнопок.
function drawerQtyFlow(q) {
  const p = store.getProductById(S().drawerProductId);
  const nq = Math.min(DRAWER_MAX_QTY, Math.max(1, q));
  store.setSession({ drawerQty: nq });
  ui.setDrawerQty(nq, { canDec: nq > 1, canInc: nq < DRAWER_MAX_QTY && !(p && p.isArchived) });
}
// openDrawerFlow() — открывает drawer товара по ID.
function openDrawerFlow(id) {
  const p = store.getProductById(id);
  if (!p) { ui.toast('Товар с ID ' + id + ' не найден', 'error'); return; }
  store.setSession({ drawerProductId: id, drawerQty: 1 });
  ui.openDrawer({ ...p, hue: catalog.hueOf(p) });
  ui.setDrawerQty(1, { canDec: false, canInc: !p.isArchived });
}
// showProductDetailsFlow() — разбор введённого ID → drawer.
function showProductDetailsFlow(raw) {
  const t = String(raw).trim();
  if (t === '') { ui.toast('Введите ID товара', 'warn'); return; }
  const id = parsePositiveId(t);
  if (id.error) { ui.toast(id.error, 'error'); return; }
  openDrawerFlow(id.value);
}
// applyFiltersFlow() — применяет поиск/цены через catalog.applyFilters.
function applyFiltersFlow(values) {
  const res = catalog.applyFilters(values.query, values.min, values.max);
  if (!res.ok) { ui.toast(res.error, 'error'); return; }
  updateCatalogUI();
}
// resetFiltersFlow() — сброс фильтров, сортировки и полей.
function resetFiltersFlow() {
  catalog.resetFilters();
  ui.resetFilterInputs();
  ui.setSortButtons('none');
  renderChips(); updateCatalogUI();
}

// actions — объект callbacks для компонентов: клик → логика → обновление экрана.
const actions = {
  navigate: switchViewFlow,
  toggleAdmin: toggleAdminFlow,
  fxToggle: fxToggleFlow,
  retryCatalog: loadCatalogFlow,
  selectCategory: (name) => { catalog.setCategory(name); renderChips(); updateCatalogUI(); },
  sort: (dir) => { catalog.setSort(dir); ui.setSortButtons(dir); updateCatalogUI(); },
  applyFilters: applyFiltersFlow,
  resetFilters: resetFiltersFlow,
  showDetails: showProductDetailsFlow,
  addToCart: addToCartFlow,
  openDetails: openDrawerFlow,
  cartInc: (id) => cartQuantityFlow(id, 1),
  cartDec: (id) => cartQuantityFlow(id, -1),
  cartRemove: cartRemoveFlow,
  clearCart: clearCartFlow,
  openCheckout: openCheckoutFlow,
  confirmOrder: confirmOrderFlow,
  successPay: successPayFlow,
  login: loginFlow,
  register: registerFlow,
  logout: logoutFlow,
  bankOp: bankOpFlow,
  bankInput: refreshPreviews,
  bankReread: bankRereadFlow,
  bankCreate: handleBankCreate,
  txFilter: txFilterFlow,
  gotoOrder,
  gotoTx,
  payOrder: payOrderFlow,
  adminTab: (key) => { store.setSession({ adminTab: key }); refreshAdmin(); },
  adminReread: handleAdminReread,
  adminRecreate: handleAdminRecreate,
  apSearch: (v) => { store.setSession({ apSearchQ: v }); refreshAdmin(); },
  apState: (k) => { store.setSession({ apStateFilter: k }); refreshAdmin(); },
  apSort: (v) => { store.setSession({ apSort: v }); refreshAdmin(); },
  apLookup: apLookupFlow,
  apEdit: loadProductIntoFormFlow,
  apToggle: apToggleFlow,
  apDelete: apDeleteFlow,
  apSave: apSaveFlow,
  apCancel: () => { catalog.resetProductFormState(); ui.resetProductForm(store.getCatalog() ? store.getCatalog().nextProductId : 1); },
  acAdd: acAddFlow,
  acRenameStart: acRenameStartFlow,
  acDelete: acDeleteFlow,
  acRenameSubmit: acRenameSubmitFlow,
  acRenameCancel: () => { catalog.cancelRename(); ui.hideRename(); },
  aoPayFilter: (k) => { store.setSession({ adminPayFilter: k }); refreshAdmin(); },
  aoStageFilter: (v) => { store.setSession({ adminStageFilter: v }); refreshAdmin(); },
  stageNext: stageNextFlow
};

// bindOverlayEvents() — одноразовые слушатели drawer/confirm/Google/resize/Escape.
function bindOverlayEvents() {
  const o = ui.overlayEls;
  o.btnDrawerClose.addEventListener('click', ui.closeDrawer);
  o.drawerScrim.addEventListener('click', ui.closeDrawer);
  o.btnDrawerMinus.addEventListener('click', () => drawerQtyFlow(S().drawerQty - 1));
  o.btnDrawerPlus.addEventListener('click', () => drawerQtyFlow(S().drawerQty + 1));
  o.btnDrawerAdd.addEventListener('click', (e) => {
    const id = S().drawerProductId;
    if (id !== null) addToCartFlow(id, S().drawerQty, e.currentTarget);
  });
  o.btnConfirmCancel.addEventListener('click', ui.closeConfirm);
  o.confirmScrim.addEventListener('click', ui.closeConfirm);
  o.btnConfirmOk.addEventListener('click', ui.runConfirmOk);
  ui.onGoogleFailClick((e) => {
    const b = e.target.closest('[data-gaction]'); if (!b) return;
    if (b.dataset.gaction === 'retry') retryGoogle();
    else if (b.dataset.gaction === 'newtab') window.open(location.href, '_blank', 'noopener');
  });
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (S().gsiState === 'ready') updateGoogleSlotsFlow(); }, 220);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (ui.isConfirmOpen()) ui.closeConfirm();
    else ui.closeDrawer();
  });
}

// ===== запуск: данные → сборка интерфейса → оверлеи → отрисовка =====
if (!probeStorage()) ui.toast('localStorage недоступен: данные не будут сохраняться между перезагрузками', 'warn');
const warnings = store.loadInitialData();
ui.mountApp(actions); // оболочка + страницы из компонентов
warnings.forEach((w) => ui.toast(w, 'warn'));
ui.applyFx(store.isFxOn());
bindOverlayEvents();
ui.updateUserChip(store.getProfile(), false); // вход после перезагрузки сброшен
ui.updateAdminUI({ loggedIn: false, isAdmin: false });
refreshAccount(); refreshHistory(); refreshBank(); refreshCartUI();
loadCatalogFlow(); // асинхронно: fetch + инициализация os_catalog
loadGoogleFlow();  // асинхронно: SDK Google или понятная ошибка
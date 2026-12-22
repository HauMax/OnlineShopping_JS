// ===== main.js — единственная точка входа: запуск, обработчики действий, вызов логики и обновление экрана. =====
import { BANK_START, GSI_SRC, DRAWER_MAX_QTY, ALL_CATEGORY } from './constants.js';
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

console.info('Online Shopping v7.0 — ES Modules: main.js подключён');
const els = ui.els;
const S = () => store.getSession();
let isSubmitting = false;
let resizeTimer = null;
let gsiPromise = null;

// ===== обновление экрана (main получает данные и передаёт их в ui) =====
function renderChips() { ui.renderCategoryChips(catalog.getCategoryChips()); }
function updateCatalogUI() {
  const list = catalog.getFilteredProducts();
  catalog.sortProducts(list, S().sortDirection);
  ui.renderProducts(list.map((p) => ({ ...p, hue: catalog.hueOf(p) })), { catalogEmpty: store.getProducts().length === 0 });
  ui.setCounter(list.length);
}
function refreshCheckoutSummary() {
  const s = cart.getCartStats();
  ui.renderCheckoutSummary({ rows: cart.getCheckoutRows(), total: s.total, positions: s.positions, units: s.units, catalogDown: !!store.getCatalogIssue() || !store.getCatalog() });
}
function refreshCartUI() {
  const s = cart.getCartStats();
  ui.updateCartBadge(cart.getRawUnits());
  ui.renderCart({
    catalogDown: !!store.getCatalogIssue() || !store.getCatalog(),
    blockedCount: cart.getBlockedItems().length,
    rows: cart.getCartRows(), positions: s.positions, units: s.units, total: s.total
  });
  if (S().currentView === 'checkout' && !els.checkoutBody.hidden) refreshCheckoutSummary();
}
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
function refreshPreviews() {
  ui.setPreviews({
    topup: bank.previewFor('TOP_UP', els.topupAmount.value),
    borrow: bank.previewFor('CREDIT_TO_DEBIT', els.borrowAmount.value),
    repay: bank.previewFor('DEBIT_TO_CREDIT', els.repayAmount.value)
  });
}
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
function refreshHistory() {
  const on = store.isLoggedIn() && !!store.getProfile();
  const vm = on && !store.getOrdersIssue() ? orders.buildHistoryView(bank.getPaidTxByOrder()) : { count: 0, orders: [] };
  ui.renderHistory({
    on, ordersIssue: store.getOrdersIssue(),
    bankWarn: on && (store.getBankIssue() === 'corrupt' || bank.isForeign()),
    count: vm.count, orders: vm.orders
  });
}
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
function refreshAfterBankChange() { refreshBank(); refreshHistory(); refreshAccount(); refreshAdmin(); ui.popBankValues(); }
function refreshAfterCatalogChange() {
  renderChips(); updateCatalogUI(); refreshCartUI();
  if (S().currentView === 'checkout' && !els.checkoutBody.hidden) refreshCheckoutSummary();
  refreshHistory(); refreshAdmin(); ui.closeDrawer();
}
function switchViewFlow(name) {
  if (name === 'admin' && !store.isAdmin()) { ui.toast('Админ-панель: войдите и включите режим администратора', 'warn'); name = 'account'; }
  if (!els.views[name]) return;
  store.setSession({ currentView: name });
  ui.switchView(name);
  if (name === 'account') refreshAccount();
  if (name === 'history') refreshHistory();
  if (name === 'bank') refreshBank();
  if (name === 'cart') refreshCartUI();
  if (name === 'admin') refreshAdmin();
}
function gotoOrder(id) { switchViewFlow('history'); requestAnimationFrame(() => ui.flashEl(document.querySelector('#order-' + id))); }
function gotoTx(id) { store.setSession({ txFilter: 'all' }); switchViewFlow('bank'); requestAnimationFrame(() => ui.flashEl(document.querySelector('#tx-' + id))); }

// ===== загрузка каталога =====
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

// ===== Google GSI: загрузка SDK — инфраструктура запуска =====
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
function updateGoogleSlotsFlow() {
  const s = S();
  const res = ui.updateGoogleSlots({ state: s.gsiState, error: s.gsiError, showNewTab: account.inIframe() });
  if (res.renderError) {
    store.setSession({ gsiState: 'failed', gsiError: res.renderError });
    ui.updateGoogleSlots({ state: 'failed', error: res.renderError, showNewTab: account.inIframe() });
  }
}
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
function retryGoogle() {
  gsiPromise = null;
  store.setSession({ gsiInitId: '' });
  ui.resetGoogleButtons();
  loadGoogleFlow();
}
function onGoogleCredential(response) {
  const res = account.processGoogleCredential(response);
  if (!res.ok) { ui.toast(res.error, 'error'); if (res.redirect) switchViewFlow('account'); return; }
  finishAuthFlow();
  switchViewFlow('account');
  if (res.created) ui.toast('Профиль создан через Google OAuth: ' + res.profile.name, 'success');
  else ui.toast(res.saved ? 'Вход через Google выполнен: ' + res.profile.name : 'Вход выполнен; привязку Google сохранить не удалось', res.saved ? 'success' : 'warn');
}

// ===== вход / выход / админ-режим =====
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
function toggleAdminFlow() {
  const res = admin.toggleAdmin();
  if (!res.ok) { ui.toast(res.error, 'error'); return; }
  ui.updateAdminUI({ loggedIn: true, isAdmin: res.isOn });
  if (res.isOn) { switchViewFlow('admin'); ui.toast('Режим администратора включён (учебная имитация, до выхода/перезагрузки)', 'success'); }
  else { if (S().currentView === 'admin') switchViewFlow('account'); ui.toast('Режим администратора выключен', 'info'); }
}

// ===== checkout =====
function openCheckoutFlow() {
  if (store.getCart().length === 0) { ui.toast('Добавьте товары в корзину', 'warn'); return; }
  if (!store.isLoggedIn() || !store.getProfile()) { ui.toast('Сначала выполните вход — корзина сохранена', 'warn'); switchViewFlow('account'); ui.focusLoginEmail(); return; }
  if (store.getCatalogIssue() || !store.getCatalog()) { ui.toast('Каталог недоступен — заказ не создан', 'error'); return; }
  const blocked = cart.getBlockedItems();
  if (blocked.length > 0) {
    const first = blocked[0].p;
    ui.toast('Ошибка: «' + (first ? first.name : 'ID ' + blocked[0].it.productId) + '» недоступен (архив). Удалите позицию или восстановите товар — заказ не создан.', 'error');
    refreshCartUI(); ui.flashEl(els.cartBlocked);
    return;
  }
  ui.showCheckoutForm(store.getProfile().name);
  refreshCheckoutSummary();
  switchViewFlow('checkout');
}
function handleConfirmOrder(e) {
  e.preventDefault();
  if (isSubmitting) return;
  ui.hideFormError(els.checkoutError);
  const fail = (m) => { ui.showFormError(els.checkoutError, m); els.checkoutError.scrollIntoView({ block: 'nearest', behavior: store.isFxOn() ? 'smooth' : 'auto' }); };
  const pay = els.checkoutForm.querySelector('input[name="payment"]:checked');
  isSubmitting = true; ui.setConfirmBusy(true);
  const res = orders.createOrder({ recipient: els.recipientName.value, address: els.deliveryAddress.value, payment: pay ? pay.value : '' });
  isSubmitting = false; ui.setConfirmBusy(false);
  if (!res.ok) { fail(res.error); if (res.writeFailed) ui.toast('Ошибка записи истории: заказ не создан', 'error'); return; }
  if (!res.cartWriteOk) ui.toast('Заказ создан, но корзину не удалось сохранить очищенной', 'warn');
  refreshCartUI(); refreshAccount(); refreshHistory(); refreshAdmin();
  ui.showCheckoutSuccess(res.order);
  ui.bumpBadge();
  ui.toast('Учебный заказ №' + res.order.id + ' создан. Оплата не выполнялась.', 'success');
}

// ===== банк: обработчики =====
function bankOpFlow(type, inputEl, formEl, errBox) {
  ui.hideFormError(errBox);
  const p = parseAmount(inputEl.value);
  if (p.error) { ui.showFormError(errBox, p.error); return; }
  const res = bank.commitBankOp(type, p.value, null);
  if (!res.ok) { ui.showFormError(errBox, res.error); return; }
  formEl.reset();
  refreshAfterBankChange();
  if (type === 'TOP_UP') ui.toast('Пополнение выполнено: +' + formatPrice(p.value) + ' на Debit', 'success');
  else if (type === 'CREDIT_TO_DEBIT') ui.toast('Перевод выполнен: +' + formatPrice(p.value) + ' на Debit · проценты ' + formatPrice(bank.creditInterest(p.value)), 'success');
  else ui.toast('Погашение выполнено: долг уменьшен на ' + formatPrice(p.value), 'success');
}
function payOrderFlow(orderId, errBox) {
  const res = bank.payOrder(orderId);
  if (!res.ok) { if (errBox) ui.showFormError(errBox, res.error); else ui.toast(res.error, 'error'); return; }
  refreshAfterBankChange();
  ui.toast('Учебная оплата выполнена: заказ №' + orderId + ' · ' + formatPrice(res.order.total), 'success');
}
function handleBankCreate() {
  const st = bank.bankStatus();
  if (st === 'foreign' && !S().foreignArm) { // двухшаговое подтверждение
    store.setSession({ foreignArm: true });
    ui.setBankCreateArmed(true);
    return;
  }
  const res = bank.createBankFresh();
  if (!res.ok) { ui.toast(res.error, 'error'); return; }
  refreshAfterBankChange();
  ui.toast('Учебные счета созданы: Debit ' + formatPrice(BANK_START.debit) + ' · лимит ' + formatPrice(BANK_START.limit), 'success');
}

// ===== админ: обработчики =====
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
function requireAdminCatalog(errBox) {
  const ra = admin.requireAdmin();
  if (!ra.ok) { if (errBox) ui.showFormError(errBox, ra.error); else ui.toast(ra.error, 'error'); return false; }
  const rc = catalog.requireCatalogOk();
  if (!rc.ok) { if (errBox) ui.showFormError(errBox, rc.error); else ui.toast(rc.error, 'error'); return false; }
  return true;
}
function loadProductIntoFormFlow(id) {
  if (!requireAdminCatalog(els.apfError)) return;
  const res = catalog.loadProductForEdit(id);
  if (!res.ok) { ui.showFormError(els.apfError, res.error); return; }
  ui.fillProductForm(res.product, store.getCatalog().categories);
  ui.setApfMode({ editId: id, nextProductId: store.getCatalog().nextProductId });
}
function handleApSave(e) {
  e.preventDefault();
  if (!requireAdminCatalog(els.apfError)) return;
  ui.hideFormError(els.apfError);
  const data = { name: els.apfName.value, category: els.apfCategory.value, priceRaw: els.apfPrice.value, emojiRaw: els.apfEmoji.value };
  const editId = S().apfEditId;
  if (editId === null) {
    const res = catalog.createProduct(data);
    if (!res.ok) { ui.showFormError(els.apfError, res.error); return; }
    refreshAfterCatalogChange();
    ui.resetProductForm(store.getCatalog().nextProductId);
    ui.flashRow(res.product.id);
    ui.toast('Товар «' + res.product.name + '» создан · ID ' + res.product.id + ' · ' + formatPrice(res.product.price), 'success');
  } else {
    const res = catalog.updateProduct(editId, data);
    if (!res.ok) { ui.showFormError(els.apfError, res.error); return; }
    refreshAfterCatalogChange();
    ui.setApfMode({ editId, nextProductId: store.getCatalog().nextProductId });
    ui.flashRow(editId);
    ui.toast('Товар #' + editId + ' сохранён: «' + res.product.name + '» · ' + formatPrice(res.product.price), 'success');
    if (res.inCart && res.oldPrice !== res.product.price) {
      ui.toast('Цена «' + res.product.name + '» в корзине пересчитана по каталогу: ' + formatPrice(res.oldPrice) + ' → ' + formatPrice(res.product.price) + '. Суммы старых заказов не изменились.', 'info');
    }
  }
}
function handleApToggle(id) {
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
function handleApDelete(id) {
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
function handleStageNextFlow(orderId, errBox) {
  const res = admin.advanceStage(orderId, bank.getPaidTxByOrder(), bank.paymentKnown());
  if (!res.ok) { if (errBox) ui.showFormError(errBox, res.error); else ui.toast(res.error, 'error'); return; }
  refreshAdmin();
  ui.toast('Заказ №' + orderId + ': ' + res.from + ' → ' + res.to, 'success');
}

// ===== корзина: обработчики =====
function addToCartFlow(id, qty, srcBtn) {
  const res = cart.addToCart(id, qty);
  if (!res.ok) { ui.toast(res.error, res.warn ? 'warn' : 'error'); return; }
  refreshCartUI(); ui.bumpBadge();
  ui.toast('«' + res.product.name + '» × ' + qty + ' — в корзине', 'success');
  if (srcBtn) ui.flashAdded(srcBtn);
}
function drawerQtyFlow(q) {
  const p = store.getProductById(S().drawerProductId);
  const nq = Math.min(DRAWER_MAX_QTY, Math.max(1, q));
  store.setSession({ drawerQty: nq });
  ui.setDrawerQty(nq, { canDec: nq > 1, canInc: nq < DRAWER_MAX_QTY && !(p && p.isArchived) });
}
function openDrawerFlow(id) {
  const p = store.getProductById(id);
  if (!p) { ui.toast('Товар с ID ' + id + ' не найден', 'error'); return; }
  store.setSession({ drawerProductId: id, drawerQty: 1 });
  ui.openDrawer({ ...p, hue: catalog.hueOf(p) });
  ui.setDrawerQty(1, { canDec: false, canInc: !p.isArchived });
}
function showProductDetailsFlow() {
  const t = els.productIdInput.value.trim();
  if (t === '') { ui.toast('Введите ID товара', 'warn'); return; }
  const id = parsePositiveId(t);
  if (id.error) { ui.toast(id.error, 'error'); return; }
  openDrawerFlow(id.value);
}
function applyFiltersFlow() {
  const res = catalog.applyFilters(els.searchInput.value, els.priceMin.value.trim(), els.priceMax.value.trim());
  if (!res.ok) { ui.toast(res.error, 'error'); return; }
  updateCatalogUI();
}
function resetFiltersFlow() {
  catalog.resetFilters();
  ui.resetFilterInputs();
  ui.setSortButtons('none');
  renderChips(); updateCatalogUI();
}

// ===== события (подключаются один раз при запуске) =====
function bindEvents() {
  document.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => switchViewFlow(b.dataset.nav)));
  els.brand.addEventListener('click', () => switchViewFlow('catalog'));
  els.userChip.addEventListener('click', () => switchViewFlow('account'));
  els.btnFx.addEventListener('click', () => {
    store.setFx(!store.isFxOn());
    ui.applyFx(store.isFxOn());
    ui.toast(store.isFxOn() ? 'Анимации включены' : 'Анимации отключены — режим экономии ресурсов', 'info');
  });
  // админ-режим
  els.btnAdmin.addEventListener('click', toggleAdminFlow);
  els.btnAdminToggle.addEventListener('click', toggleAdminFlow);
  els.btnAdminExit.addEventListener('click', toggleAdminFlow);
  els.adminSubnav.addEventListener('click', (e) => {
    const b = e.target.closest('[data-atab]'); if (!b) return;
    store.setSession({ adminTab: b.dataset.atab }); refreshAdmin();
  });
  els.btnAdminReread.addEventListener('click', handleAdminReread);
  els.btnAdminRecreate.addEventListener('click', handleAdminRecreate);
  // каталог
  els.categoryChips.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    catalog.setCategory(b.dataset.cat); renderChips(); updateCatalogUI();
  });
  els.btnSortAsc.addEventListener('click', () => { catalog.setSort('asc'); ui.setSortButtons('asc'); updateCatalogUI(); });
  els.btnSortDesc.addEventListener('click', () => { catalog.setSort('desc'); ui.setSortButtons('desc'); updateCatalogUI(); });
  els.btnApply.addEventListener('click', applyFiltersFlow);
  els.btnReset.addEventListener('click', resetFiltersFlow);
  [els.searchInput, els.priceMin, els.priceMax].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyFiltersFlow(); } }));
  els.btnShowDetails.addEventListener('click', showProductDetailsFlow);
  els.productIdInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); showProductDetailsFlow(); } });
  els.catalogGrid.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    if (b.dataset.action === 'reset-filters') { resetFiltersFlow(); return; }
    const id = Number(b.dataset.id);
    if (b.dataset.action === 'add') addToCartFlow(id, 1, b);
    else if (b.dataset.action === 'details') openDrawerFlow(id);
  });
  els.btnRetry.addEventListener('click', loadCatalogFlow);
  // корзина
  els.cartItems.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    if (b.dataset.action === 'go-catalog') { switchViewFlow('catalog'); return; }
    const id = Number(b.dataset.id);
    if (b.dataset.action === 'inc' || b.dataset.action === 'dec') {
      const res = cart.changeQuantity(id, b.dataset.action === 'inc' ? 1 : -1);
      if (!res.ok && res.error) ui.toast(res.error, res.warn ? 'warn' : 'error');
      refreshCartUI();
    } else if (b.dataset.action === 'remove') {
      const res = cart.removeItem(id);
      if (!res.ok) { if (res.error) ui.toast(res.error, 'error'); return; }
      refreshCartUI();
      ui.toast('«' + res.name + '» удалён', 'info', { label: 'Отменить', fn: () => { cart.restoreItems([res.removed]); refreshCartUI(); ui.bumpBadge(); } });
    }
  });
  els.btnClearCart.addEventListener('click', () => {
    const res = cart.clearCart();
    if (!res.ok) { if (res.error) ui.toast(res.error, 'error'); return; }
    refreshCartUI();
    ui.toast('Корзина очищена', 'info', { label: 'Отменить', fn: () => { cart.restoreItems(res.snapshot); refreshCartUI(); ui.bumpBadge(); } });
  });
  els.btnCheckout.addEventListener('click', openCheckoutFlow);
  els.checkoutForm.addEventListener('submit', handleConfirmOrder);
  els.btnBackCart.addEventListener('click', () => switchViewFlow('cart'));
  els.btnSuccessPay.addEventListener('click', () => { const id = S().lastCreatedOrderId; if (id !== null) gotoOrder(id); else switchViewFlow('history'); });
  els.btnSuccessHistory.addEventListener('click', () => switchViewFlow('history'));
  els.btnSuccessCatalog.addEventListener('click', () => switchViewFlow('catalog'));
  // кабинет
  els.loginForm.addEventListener('submit', (e) => {
    e.preventDefault(); ui.hideFormError(els.loginError);
    const res = account.login({ email: els.loginEmail.value, emailValid: els.loginEmail.checkValidity() });
    if (!res.ok) { ui.showFormError(els.loginError, res.error); return; }
    finishAuthFlow(); switchViewFlow('account');
    ui.toast('Вход выполнен: ' + res.profile.name, 'success');
  });
  els.registerForm.addEventListener('submit', (e) => {
    e.preventDefault(); ui.hideFormError(els.registerError);
    const res = account.register({ name: els.regName.value, email: els.regEmail.value, emailValid: els.regEmail.checkValidity() });
    if (!res.ok) { ui.showFormError(els.registerError, res.error); return; }
    finishAuthFlow(); switchViewFlow('account');
    ui.toast('Профиль создан. Добро пожаловать, ' + res.profile.name + '!', 'success');
  });
  els.btnLogout.addEventListener('click', () => {
    account.logout();
    ui.updateUserChip(null, false);
    ui.updateAdminUI({ loggedIn: false, isAdmin: false });
    refreshAccount(); refreshHistory(); refreshBank();
    if (S().currentView === 'admin' || S().currentView === 'checkout') switchViewFlow('catalog');
    ui.toast('Вы вышли. Каталог и корзина доступны.', 'info');
  });
  els.btnProfileHistory.addEventListener('click', () => switchViewFlow('history'));
  els.btnProfileCatalog.addEventListener('click', () => switchViewFlow('catalog'));
  els.btnProfileBank.addEventListener('click', () => switchViewFlow('bank'));
  els.btnHistoryLogin.addEventListener('click', () => switchViewFlow('account'));
  els.btnBankLogin.addEventListener('click', () => switchViewFlow('account'));
  els.historyList.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    if (b.dataset.action === 'go-catalog') { switchViewFlow('catalog'); return; }
    if (b.dataset.action === 'pay-order') {
      const card = b.closest('.order');
      const errBox = card ? card.querySelector('.order__error') : null;
      if (errBox) ui.hideFormError(errBox);
      payOrderFlow(Number(b.dataset.id), errBox);
      return;
    }
    if (b.dataset.action === 'goto-tx') gotoTx(Number(b.dataset.tx));
  });
  // банк
  els.topupForm.addEventListener('submit', (e) => { e.preventDefault(); bankOpFlow('TOP_UP', els.topupAmount, els.topupForm, els.topupError); });
  els.borrowForm.addEventListener('submit', (e) => { e.preventDefault(); bankOpFlow('CREDIT_TO_DEBIT', els.borrowAmount, els.borrowForm, els.borrowError); });
  els.repayForm.addEventListener('submit', (e) => { e.preventDefault(); bankOpFlow('DEBIT_TO_CREDIT', els.repayAmount, els.repayForm, els.repayError); });
  els.topupAmount.addEventListener('input', refreshPreviews);
  els.borrowAmount.addEventListener('input', refreshPreviews);
  els.repayAmount.addEventListener('input', refreshPreviews);
  els.topupQuick.addEventListener('click', (e) => {
    const b = e.target.closest('[data-amount]'); if (!b) return;
    els.topupAmount.value = b.dataset.amount; ui.hideFormError(els.topupError); refreshPreviews(); els.topupAmount.focus();
  });
  els.txFilters.addEventListener('click', (e) => {
    const b = e.target.closest('[data-txf]'); if (!b) return;
    store.setSession({ txFilter: b.dataset.txf });
    ui.renderTransactions(bank.getTransactionsView());
  });
  els.txList.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action="goto-order"]'); if (!b) return;
    gotoOrder(Number(b.dataset.id));
  });
  els.btnBankReread.addEventListener('click', () => {
    store.loadBank(); refreshBank(); refreshAccount(); refreshHistory(); refreshAdmin();
    const st = bank.bankStatus();
    if (st === 'ready') ui.toast('Счета восстановлены из os_bank', 'success');
    else if (st === 'corrupt') ui.toast('Запись os_bank по-прежнему повреждена — счета не перезаписаны', 'warn');
    else ui.toast('Запись os_bank перечитана', 'info');
  });
  els.btnBankCreate.addEventListener('click', handleBankCreate);
  // админ: товары
  els.apSearch.addEventListener('input', () => { store.setSession({ apSearchQ: els.apSearch.value }); refreshAdmin(); });
  els.apState.addEventListener('click', (e) => {
    const b = e.target.closest('[data-aps]'); if (!b) return;
    store.setSession({ apStateFilter: b.dataset.aps }); refreshAdmin();
  });
  els.apSort.addEventListener('change', () => { store.setSession({ apSort: els.apSort.value }); refreshAdmin(); });
  els.apTableBody.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (b) {
      const id = Number(b.dataset.id);
      if (b.dataset.action === 'ap-edit') loadProductIntoFormFlow(id);
      else if (b.dataset.action === 'ap-toggle') handleApToggle(id);
      else if (b.dataset.action === 'ap-del') handleApDelete(id);
      return;
    }
    const tr = e.target.closest('tr[data-id]');
    if (tr) loadProductIntoFormFlow(Number(tr.dataset.id));
  });
  els.btnApLookup.addEventListener('click', () => {
    if (!requireAdminCatalog(els.apfError)) return;
    const t = els.apLookupId.value.trim();
    if (t === '') { ui.showFormError(els.apfError, 'Введите ID товара для редактирования.'); return; }
    const id = parsePositiveId(t);
    if (id.error) { ui.showFormError(els.apfError, id.error + '.'); return; }
    loadProductIntoFormFlow(id.value);
  });
  els.apLookupId.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); els.btnApLookup.click(); } });
  els.adminProductForm.addEventListener('submit', handleApSave);
  els.btnApfCancel.addEventListener('click', () => { catalog.resetProductFormState(); ui.resetProductForm(store.getCatalog() ? store.getCatalog().nextProductId : 1); });
  // админ: категории
  els.acAddForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!requireAdminCatalog(els.acAddError)) return;
    ui.hideFormError(els.acAddError);
    const res = catalog.addCategory(els.acName.value);
    if (!res.ok) { ui.showFormError(els.acAddError, res.error); return; }
    els.acAddForm.reset();
    refreshAfterCatalogChange();
    ui.toast('Категория «' + res.name + '» добавлена · всего ' + res.count, 'success');
  });
  els.acList.addEventListener('click', (e) => {
    const r = e.target.closest('[data-acr]');
    if (r) {
      if (!requireAdminCatalog(null)) return;
      catalog.startRename(r.dataset.acr);
      ui.showRename(r.dataset.acr);
      return;
    }
    const d = e.target.closest('[data-acd]');
    if (d) {
      if (!requireAdminCatalog(null)) return;
      const res = catalog.deleteCategory(d.dataset.acd);
      if (!res.ok) { ui.toast(res.error, 'error'); return; }
      refreshAfterCatalogChange();
      ui.toast('Категория «' + d.dataset.acd + '» удалена · осталось ' + res.remaining, 'success');
    }
  });
  els.acRenameForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!requireAdminCatalog(els.acRenameError)) return;
    ui.hideFormError(els.acRenameError);
    const res = catalog.renameCategory(els.acRenameInput.value);
    if (!res.ok) { ui.showFormError(els.acRenameError, res.error); return; }
    ui.hideRename();
    refreshAfterCatalogChange();
    ui.toast('Категория «' + res.old + '» → «' + res.name + '» · обновлено товаров: ' + res.touched, 'success');
  });
  els.btnAcRenameCancel.addEventListener('click', () => { catalog.cancelRename(); ui.hideRename(); });
  // админ: заказы
  els.aoPayFilters.addEventListener('click', (e) => {
    const b = e.target.closest('[data-aop]'); if (!b || b.disabled) return;
    store.setSession({ adminPayFilter: b.dataset.aop }); refreshAdmin();
  });
  els.aoStageFilter.addEventListener('change', () => { store.setSession({ adminStageFilter: els.aoStageFilter.value }); refreshAdmin(); });
  els.aoList.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    if (b.dataset.action === 'ao-next') {
      const card = b.closest('.order');
      const errBox = card ? card.querySelector('.order__error') : null;
      if (errBox) ui.hideFormError(errBox);
      handleStageNextFlow(Number(b.dataset.id), errBox);
      return;
    }
    if (b.dataset.action === 'goto-tx') gotoTx(Number(b.dataset.tx));
  });
  // confirm-модал
  els.btnConfirmCancel.addEventListener('click', ui.closeConfirm);
  els.confirmScrim.addEventListener('click', ui.closeConfirm);
  els.btnConfirmOk.addEventListener('click', ui.runConfirmOk);
  // Google
  ui.onGoogleFailClick((e) => {
    const b = e.target.closest('[data-gaction]'); if (!b) return;
    if (b.dataset.gaction === 'retry') retryGoogle();
    else if (b.dataset.gaction === 'newtab') window.open(location.href, '_blank', 'noopener');
  });
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (S().gsiState === 'ready') updateGoogleSlotsFlow(); }, 220);
  });
  // drawer
  els.btnDrawerClose.addEventListener('click', ui.closeDrawer);
  els.drawerScrim.addEventListener('click', ui.closeDrawer);
  els.btnDrawerMinus.addEventListener('click', () => drawerQtyFlow(S().drawerQty - 1));
  els.btnDrawerPlus.addEventListener('click', () => drawerQtyFlow(S().drawerQty + 1));
  els.btnDrawerAdd.addEventListener('click', (e) => {
    const id = S().drawerProductId;
    if (id !== null) addToCartFlow(id, S().drawerQty, e.currentTarget);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (ui.isConfirmOpen()) ui.closeConfirm();
    else ui.closeDrawer();
  });
}

// ===== запуск: данные → обработчики один раз → отрисовка =====
if (!probeStorage()) ui.toast('localStorage недоступен: данные не будут сохраняться между перезагрузками', 'warn');
const warnings = store.loadInitialData();
warnings.forEach((w) => ui.toast(w, 'warn'));
ui.applyFx(store.isFxOn());
bindEvents();
ui.updateUserChip(store.getProfile(), false);
ui.updateAdminUI({ loggedIn: false, isAdmin: false });
refreshAccount(); refreshHistory(); refreshBank(); refreshCartUI();
loadCatalogFlow();
loadGoogleFlow();
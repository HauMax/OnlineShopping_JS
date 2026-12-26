// ===== AdminPage — товары, категории, заказы; контейнер для AnalyticsPage. =====
import { el } from '../components/dom.js';
import { icon } from '../components/icons.js';
import { createButton } from '../components/Button.js';
import { createChip } from '../components/Chip.js';
import { createEmptyState } from '../components/EmptyState.js';
import { createFormField } from '../components/FormField.js';
import { createFormError } from '../components/Notification.js';
import { createAdminProductRow } from '../components/AdminProductRow.js';
import { createOrderCard } from '../components/OrderCard.js';
const TABS = [
  { key: 'products', label: '📦 Товары' }, { key: 'categories', label: '🏷️ Категории' },
  { key: 'orders', label: '🧾 Заказы' }, { key: 'analytics', label: '📊 Аналитика' }
];
const AP_STATES = [{ key: 'all', label: 'Все' }, { key: 'active', label: 'Активные' }, { key: 'archived', label: 'Архив' }];
const AOP = [{ key: 'all', label: 'Все' }, { key: 'paid', label: 'Оплаченные' }, { key: 'unpaid', label: 'Неоплаченные' }];
const AP_SORTS = [['id-asc', 'ID ↑'], ['id-desc', 'ID ↓'], ['price-asc', 'Цена ↑'], ['price-desc', 'Цена ↓'], ['name', 'Название А–Я']];
const AO_STAGES = [['all', 'Все стадии'], ['NEW', 'NEW — новый'], ['PROCESSING', 'PROCESSING — в обработке'], ['SHIPPED', 'SHIPPED — отправлен'], ['COMPLETED', 'COMPLETED — завершён']];
// selectInput() — select с опциями из пар [value, label].
function selectInput(id, ariaLabel, pairs) {
  const s = el('select', 'input input--select'); s.id = id; s.setAttribute('aria-label', ariaLabel);
  for (const [v, t] of pairs) { const o = el('option', '', t); o.value = v; s.append(o); }
  return s;
}
// mount() — админ-экран: вкладки, issue-блок, формы, таблица, заказы.
export function mount(container, actions) {
  const head = el('div', 'view-head');
  const left = el('div');
  const h1 = el('h1', 'view-head__title', 'Админ-панель'); h1.append(el('span', 'view-head__bar view-head__bar--admin'));
  const sub = el('p', 'view-head__sub');
  sub.append(el('span', 'demo-chip demo-chip--admin', 'ADMIN MODE'), document.createTextNode(' Учебная имитация: '), el('code', '', 'isAdmin'), document.createTextNode(' сбрасывается при выходе или перезагрузке.'));
  left.append(h1, sub);
  head.append(left, createButton({ text: 'Выйти из режима', variant: 'admin', onClick: () => actions.toggleAdmin() }));
  const subnav = el('div', 'subnav');
  const tabBtns = new Map(); const tabCounts = new Map();
  for (const t of TABS) {
    const b = el('button', 'subnav__btn' + (t.key === 'products' ? ' is-active' : '')); b.type = 'button'; b.dataset.atab = t.key;
    const cnt = el('b', '', '0');
    b.append(document.createTextNode(t.label + ' '), cnt);
    b.addEventListener('click', () => actions.adminTab(t.key));
    tabBtns.set(t.key, b); tabCounts.set(t.key, cnt); subnav.append(b);
  }
  const issue = el('div', 'issuebox'); issue.hidden = true;
  const issueTitle = el('h2'); const issueText = el('p');
  const issueMain = el('div', 'issuebox__main'); issueMain.append(issueTitle, issueText);
  const rereadBtn = createButton({ text: '↻ Перечитать', onClick: () => actions.adminReread() });
  const recreateBtn = createButton({ text: 'Пересоздать каталог', variant: 'danger', onClick: () => actions.adminRecreate() }); recreateBtn.hidden = true;
  const issueActs = el('div', 'issuebox__actions'); issueActs.append(rereadBtn, recreateBtn);
  issue.append(el('div', 'issuebox__icon', '⚠️'), issueMain, issueActs);
  const panels = { products: el('div'), categories: el('div'), orders: el('div'), analytics: el('div') };
  panels.products.id = 'admin-tab-products'; panels.categories.id = 'admin-tab-categories';
  panels.orders.id = 'admin-tab-orders'; panels.analytics.id = 'admin-tab-analytics';
  panels.categories.hidden = panels.orders.hidden = panels.analytics.hidden = true;
  // --- Товары ---
  const productsBody = el('div'); productsBody.id = 'admin-products-body';
  const toolbar = el('div', 'card admin-toolbar');
  const searchWrap = el('div', 'search admin-search'); searchWrap.append(icon('search'));
  const apSearch = el('input', 'input search__input'); apSearch.type = 'search'; apSearch.id = 'ap-search';
  apSearch.placeholder = 'Поиск по названию или ID'; apSearch.autocomplete = 'off'; apSearch.setAttribute('aria-label', 'Поиск товаров');
  searchWrap.append(apSearch);
  const stateBox = el('div', 'controls__chips');
  const stateChips = AP_STATES.map((s) => createChip({ text: s.label, dataKey: s.key, count: 0, active: s.key === 'all', onClick: (key) => actions.apState(key) }));
  stateBox.append(...stateChips);
  const apSort = selectInput('ap-sort', 'Сортировка товаров', AP_SORTS);
  const apCount = el('span', 'muted admin-count');
  toolbar.append(searchWrap, stateBox, apSort, apCount);
  const tablewrap = el('div', 'tablewrap');
  const table = el('table', 'atable');
  const thead = el('thead'); const htr = el('tr');
  ['ID', 'Товар', 'Категория', 'Цена', 'Состояние'].forEach((t) => htr.append(el('th', '', t)));
  htr.append(el('th', 'u-ta-r', 'Действия'));
  thead.append(htr);
  const tbody = el('tbody'); tbody.id = 'ap-table-body';
  table.append(thead, tbody); tablewrap.append(table);
  const pform = el('form', 'card admin-form'); pform.id = 'admin-product-form'; pform.noValidate = true;
  const pfHead = el('div', 'apf-head');
  const pfTitle = el('h2', 'card__title', 'Новый товар');
  const pfIdchip = el('span', 'badge badge--admin', 'ID auto');
  pfHead.append(pfTitle, pfIdchip);
  const lookup = el('div', 'apf-lookup');
  const lookupInput = el('input', 'input input--small'); lookupInput.type = 'text'; lookupInput.id = 'ap-lookup-id';
  lookupInput.setAttribute('inputmode', 'numeric'); lookupInput.placeholder = 'ID'; lookupInput.autocomplete = 'off';
  lookupInput.setAttribute('aria-label', 'ID товара для открытия');
  lookup.append(el('span', 'muted', 'Открыть товар'), lookupInput,
    createButton({ text: 'Открыть', size: 'sm', onClick: () => actions.apLookup() }),
    el('span', 'muted', '…или кнопка ✎ в строке таблицы. ID нового товара выдаётся автоматически.'));
  const pfGrid = el('div', 'apf-grid');
  const fName = createFormField({ id: 'apf-name', label: 'Название', required: true, minlength: 2, maxlength: 80, hint: 'Минимум 2 символа после trim().' });
  const fCategory = createFormField({ id: 'apf-category', label: 'Категория', type: 'select', required: true, hint: 'Только существующие категории.' });
  const fPrice = createFormField({ id: 'apf-price', label: 'Цена, ₽', required: true, inputmode: 'numeric', hint: 'Положительное целое число рублей.' });
  const fEmoji = createFormField({ id: 'apf-emoji', label: 'Эмодзи', maxlength: 8, placeholder: '📦', hint: 'Необязательно.' });
  pfGrid.append(fName.el, fCategory.el, fPrice.el, fEmoji.el);
  const apfErr = createFormError();
  const pfActs = el('div', 'apf-actions');
  const cancelBtn = createButton({ text: 'Отменить правку', variant: 'ghost', onClick: () => actions.apCancel() }); cancelBtn.hidden = true;
  const submitBtn = createButton({ text: 'Создать товар', variant: 'admin-solid', type: 'submit' });
  pfActs.append(cancelBtn, submitBtn);
  pform.append(pfHead, lookup, pfGrid, apfErr.el, pfActs);
  pform.addEventListener('submit', (e) => { e.preventDefault(); actions.apSave({ name: fName.value, category: fCategory.value, priceRaw: fPrice.value, emojiRaw: fEmoji.value }); });
  lookupInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); actions.apLookup(); } });
  apSearch.addEventListener('input', () => actions.apSearch(apSearch.value));
  apSort.addEventListener('change', () => actions.apSort(apSort.value));
  productsBody.append(toolbar, tablewrap, pform);
  panels.products.append(productsBody);
  // --- Категории ---
  const catsBody = el('div'); catsBody.id = 'admin-cats-body';
  const catsGrid = el('div', 'admin-cats');
  const catCard = el('div', 'card admin-form');
  const catTitle = el('h2', 'card__title', 'Категории ');
  const acCount = el('span', 'muted'); catTitle.append(acCount);
  const acAddForm = el('form', 'ac-add'); acAddForm.id = 'ac-add-form'; acAddForm.noValidate = true;
  const acName = el('input', 'input'); acName.type = 'text'; acName.id = 'ac-name'; acName.required = true;
  acName.minLength = 2; acName.maxLength = 40; acName.placeholder = 'Новая категория'; acName.setAttribute('aria-label', 'Новая категория');
  acAddForm.append(acName, createButton({ text: 'Добавить', variant: 'admin-solid', type: 'submit' }));
  const acAddErr = createFormError();
  const acList = el('div', 'cat-list'); acList.id = 'ac-list';
  acAddForm.addEventListener('submit', (e) => { e.preventDefault(); actions.acAdd(acName.value); });
  catCard.append(catTitle, acAddForm, acAddErr.el, acList,
    el('p', 'admin-note u-mt-md', 'Дубли без учёта регистра и пробелов по краям отклоняются. Удаление — только для категорий без товаров, включая архивные.'));
  const renameCard = el('div', 'card admin-form'); renameCard.hidden = true;
  const renameLabel = el('p', 'muted admin-form__lead');
  const renameForm = el('form'); renameForm.noValidate = true;
  const fRename = createFormField({ id: 'ac-rename-input', label: 'Новое название', required: true, minlength: 2, maxlength: 40 });
  const acRenameErr = createFormError();
  const rnActs = el('div', 'apf-actions');
  rnActs.append(createButton({ text: 'Отмена', variant: 'ghost', onClick: () => actions.acRenameCancel() }),
    createButton({ text: 'Переименовать', variant: 'admin-solid', type: 'submit' }));
  renameForm.append(fRename.el, acRenameErr.el, rnActs);
  renameForm.addEventListener('submit', (e) => { e.preventDefault(); actions.acRenameSubmit(fRename.value); });
  renameCard.append(el('h2', 'card__title', 'Переименование'), renameLabel, renameForm,
    el('p', 'admin-note u-mt-md', 'Категория обновится у всех связанных товаров, включая архивные, одной записью os_catalog. Старые заказы не изменяются.'));
  catsGrid.append(catCard, renameCard);
  catsBody.append(catsGrid);
  panels.categories.append(catsBody);
  // --- Заказы ---
  const ordersBody = el('div'); ordersBody.id = 'admin-orders-body';
  const aoWarn = el('div', 'issuebox issuebox--soft', '⚠️ os_bank повреждён — статусы оплаты неизвестны, переводы стадий заблокированы. Ручной оплаты в админ-панели нет.'); aoWarn.hidden = true;
  const aoToolbar = el('div', 'card admin-toolbar');
  const aoPayBox = el('div', 'controls__chips');
  const aoPayChips = AOP.map((f) => createChip({ text: f.label, dataKey: f.key, active: f.key === 'all', onClick: (key) => actions.aoPayFilter(key) }));
  aoPayBox.append(...aoPayChips);
  const aoStage = selectInput('ao-stage-filter', 'Фильтр стадий', AO_STAGES);
  const aoCount = el('span', 'muted admin-count');
  aoToolbar.append(aoPayBox, aoStage, aoCount);
  const aoList = el('div', 'orders admin-orders'); aoList.id = 'ao-list';
  aoStage.addEventListener('change', () => actions.aoStageFilter(aoStage.value));
  ordersBody.append(aoWarn, aoToolbar, aoList);
  panels.orders.append(ordersBody);
  // --- Аналитика: страницу монтирует ui.js ---
  const analyticsMount = el('div');
  panels.analytics.append(analyticsMount);
  container.append(head, subnav, issue, panels.products, panels.categories, panels.orders, panels.analytics);
  // setApfMode() — режим формы товара: создание или редактирование.
  function setApfMode({ editId, nextProductId }) {
    if (editId === null) {
      pfTitle.textContent = 'Новый товар'; pfIdchip.textContent = 'ID auto → ' + nextProductId;
      submitBtn.textContent = 'Создать товар'; cancelBtn.hidden = true;
    } else {
      pfTitle.textContent = 'Редактирование товара'; pfIdchip.textContent = '#' + editId + ' · ID сохраняется';
      submitBtn.textContent = 'Сохранить изменения'; cancelBtn.hidden = false;
    }
  }
  // tableEmpty() — строка таблицы с EmptyState (colspan 6).
  function tableEmpty(iconStr, title, text) {
    const tr = el('tr'); const td = el('td'); td.colSpan = 6;
    td.append(createEmptyState({ icon: iconStr, title, text, variant: 'empty--table', textClass: 'u-m0' }));
    tr.append(td); return tr;
  }
  return {
    analyticsMount,
    errors: { apf: apfErr, acAdd: acAddErr, acRename: acRenameErr },
    // getLookupId() — значение поля «Открыть товар по ID».
    getLookupId() { return lookupInput.value; },
    setApfMode,
    // resetProductForm() — сброс формы товара в режим создания.
    resetProductForm(nextProductId) { pform.reset(); apfErr.hide(); setApfMode({ editId: null, nextProductId }); },
    // fillProductForm() — заполняет форму данными товара, фокус на названии.
    fillProductForm(p, categories) {
      fName.value = p.name; fPrice.value = String(p.price); fEmoji.value = p.emoji;
      fCategory.setOptions(categories, p.category);
      apfErr.hide(); fName.input.focus();
    },
    // resetAcAddForm() — сброс формы добавления категории.
    resetAcAddForm() { acAddForm.reset(); acAddErr.hide(); },
    // showRename()/hideRename() — показать/скрыть карточку переименования.
    showRename(name) { renameCard.hidden = false; renameLabel.textContent = 'Текущее название: «' + name + '»'; fRename.value = name; acRenameErr.hide(); fRename.input.focus(); },
    hideRename() { renameCard.hidden = true; },
    // updateChrome() — вкладки, счётчики, issue-блок, видимость панелей.
    updateChrome(vm) {
      tabBtns.forEach((b, k) => b.classList.toggle('is-active', k === vm.tab));
      tabCounts.get('products').textContent = String(vm.counts.products);
      tabCounts.get('categories').textContent = String(vm.counts.categories);
      tabCounts.get('orders').textContent = String(vm.counts.orders);
      tabCounts.get('analytics').textContent = String(vm.counts.paid);
      const mode = vm.mode;
      issue.hidden = !mode; recreateBtn.hidden = true; rereadBtn.hidden = false;
      if (mode === 'catalog') {
        issueTitle.textContent = 'Хранилище os_catalog повреждено';
        issueText.textContent = 'Запись не прошла проверку и НЕ была перезаписана начальными значениями. Исправьте JSON в DevTools и перечитайте — либо явно пересоздайте каталог из products.json (все правки будут потеряны).';
        rereadBtn.textContent = '↻ Перечитать os_catalog'; recreateBtn.hidden = !vm.canRecreate;
      } else if (mode === 'nocatalog') {
        issueTitle.textContent = 'Каталог не загружен';
        issueText.textContent = 'os_catalog отсутствует, а products.json получить не удалось. Запустите сайт по HTTP (Live Server) и повторите загрузку.';
        rereadBtn.textContent = '↻ Повторить загрузку';
      } else if (mode === 'orders') {
        issueTitle.textContent = 'Хранилище os_orders повреждено';
        issueText.textContent = 'Список заказов и аналитика заблокированы, чтобы не показывать вымышленные данные. Сохранённая запись не изменена.';
        rereadBtn.textContent = '↻ Перечитать os_orders';
      } else if (mode === 'orderadmin') {
        issueTitle.textContent = 'Хранилище os_order_admin повреждено';
        issueText.textContent = 'Стадии обработки недоступны и заблокированы. Запись НЕ перезаписана начальными значениями — исправьте её в DevTools и перечитайте.';
        rereadBtn.textContent = '↻ Перечитать os_order_admin';
      } else if (mode === 'analytics') {
        issueTitle.textContent = 'Аналитика не рассчитана';
        issueText.textContent = 'Проблемы: ' + vm.probs.join(' · ') + '. Нулевые значения не показываются как успешный расчёт. Исправьте записи и перечитайте хранилище.';
        rereadBtn.textContent = '↻ Перечитать хранилище';
      }
      for (const k of Object.keys(panels)) panels[k].hidden = k !== vm.tab;
      productsBody.hidden = vm.tab === 'products' && !!mode;
      catsBody.hidden = vm.tab === 'categories' && !!mode;
      ordersBody.hidden = vm.tab === 'orders' && !!mode;
      analyticsMount.hidden = vm.tab === 'analytics' && !!mode;
    },
    // updateProducts() — таблица AdminProductRow, чипы состояний, сортировка, счётчик.
    updateProducts(vm) {
      fCategory.setOptions(vm.categories);
      setApfMode(vm.apf);
      stateChips.forEach((c, i) => {
        const k = AP_STATES[i].key;
        c.classList.toggle('is-active', vm.stateFilter === k);
        c.querySelector('b').textContent = String(k === 'all' ? vm.total : k === 'active' ? vm.active : vm.archived);
      });
      apSort.value = vm.sort;
      apCount.textContent = 'Показано ' + vm.shown + ' из ' + vm.total + ' · активных ' + vm.active + ' · архив ' + vm.archived;
      if (vm.list.length === 0) { tbody.replaceChildren(tableEmpty('🔍', 'Товары не найдены', 'Измените поиск или фильтр состояния.')); return; }
      tbody.replaceChildren(...vm.list.map((p) => createAdminProductRow(p, { onEdit: (id) => actions.apEdit(id), onToggle: (id) => actions.apToggle(id), onDelete: (id) => actions.apDelete(id) })));
    },
    // updateCategories() — список категорий с кнопками; скрывает rename, если цель исчезла.
    updateCategories(vm) {
      acCount.textContent = '· ' + vm.rows.length;
      if (vm.rows.length === 0) {
        acList.replaceChildren(createEmptyState({ icon: '🏷️', title: 'Категорий нет', text: 'Добавьте первую категорию выше.', variant: 'empty--table', textClass: 'u-m0' }));
      } else {
        acList.replaceChildren(...vm.rows.map((r) => {
          const row = el('div', 'cat-row');
          const nm = el('span', 'cat-row__name');
          nm.append(el('span', 'dot dot--' + r.hue), document.createTextNode(r.name));
          const acts = el('span', 'cat-row__actions');
          acts.append(
            createButton({ text: 'Переименовать', size: 'sm', onClick: () => actions.acRenameStart(r.name) }),
            createButton({ text: 'Удалить', size: 'sm', variant: 'danger', onClick: () => actions.acDelete(r.name) })
          );
          row.append(nm, el('span', 'cat-row__count', r.count + ' товар(ов)' + (r.arch > 0 ? ' · ' + r.arch + ' в архиве' : '')), acts);
          return row;
        }));
      }
      if (!vm.renameTarget) renameCard.hidden = true;
    },
    // updateOrders() — OrderCard (admin), фильтры оплаты/стадии; блокировка при неизвестной оплате.
    updateOrders(vm) {
      aoWarn.hidden = vm.known;
      aoPayChips.forEach((c, i) => {
        const k = AOP[i].key;
        c.classList.toggle('is-active', vm.payFilter === k);
        c.disabled = !vm.known && k !== 'all';
      });
      aoStage.value = vm.stageFilter;
      aoCount.textContent = 'Показано ' + vm.shown + ' из ' + vm.total;
      if (vm.total === 0) { aoList.replaceChildren(createEmptyState({ icon: '📭', title: 'Заказов пока нет', text: 'Оформите заказ через обычный Checkout покупателя.', card: true })); return; }
      if (vm.shown === 0) { aoList.replaceChildren(createEmptyState({ icon: '🔍', title: 'Заказов не найдено', text: 'Измените фильтры оплаты или стадии.', card: true })); return; }
      aoList.replaceChildren(...vm.orders.map((o, i) => createOrderCard(o, { mode: 'admin', known: vm.known, index: i, idPrefix: 'ao-order', onNextStage: (id, err) => actions.stageNext(id, err), onGotoTx: (tx) => actions.gotoTx(tx) })));
    }
  };
}
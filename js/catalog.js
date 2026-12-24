// ===== catalog.js — товары, категории, поиск, сортировка, архив и проверка ссылок перед удалением. =====
import { HUES, CAT_HUE_MAP, CAT_HUES, ALL_CATEGORY, START_CATEGORIES } from './constants.js'; // палитра и стартовые категории
import { parseAmount, normCat } from './validators.js';                                      // проверка цены и нормализация имени
import * as store from './store.js';                                                         // общее состояние + запись

// тянет стартовые товары из products.json (посев только при отсутствии os_catalog)
export async function fetchSeedProducts() {
  try {
    const res = await fetch('products.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('ожидался массив');
    const valid = data // оставляем только корректные товары
      .filter((p) => p && Number.isInteger(p.id) && typeof p.name === 'string' && typeof p.category === 'string' && Number.isSafeInteger(p.price) && p.price > 0)
      .map((p) => ({
        id: p.id, name: p.name, category: p.category, price: p.price,
        emoji: typeof p.emoji === 'string' && p.emoji ? p.emoji : '📦', // значения по умолчанию
        hue: typeof p.hue === 'string' && p.hue ? p.hue : 'amber',
        desc: typeof p.desc === 'string' ? p.desc : ''
      }));
    return { ok: true, products: valid.length ? valid : null };
  } catch (err) { return { ok: false, error: err }; }
}

// цвет товара: из палитры или запасной amber
export function hueOf(p) { return p && HUES.includes(p.hue) ? p.hue : 'amber'; }

// цвет категории: карта → цвет её товара → палитра по индексу
export function catHue(cat, idx) {
  if (CAT_HUE_MAP[cat]) return CAT_HUE_MAP[cat];
  const p = store.getProducts().find((x) => x.category === cat);
  if (p) return hueOf(p);
  return CAT_HUES[idx % CAT_HUES.length];
}

// guard: каталог повреждён или не загружен — правки запрещены
export function requireCatalogOk() {
  if (store.getCatalogIssue() || !store.getCatalog()) {
    return { ok: false, error: 'Каталог недоступен: os_catalog повреждён или не загружен. Перечитайте хранилище — данные не изменены.' };
  }
  return { ok: true };
}

// ---- фильтры покупателя (только активные товары) ----

// модель чипов: «Все товары» + категории со счётчиком активных товаров
export function getCategoryChips() {
  const s = store.getSession();
  const c = store.getCatalog();
  const cats = c ? c.categories : [];
  if (s.selectedCategory !== ALL_CATEGORY && !cats.includes(s.selectedCategory)) store.setSession({ selectedCategory: ALL_CATEGORY }); // выбранная категория исчезла
  const active = store.getProducts().filter((p) => !p.isArchived);
  const chips = [{ name: ALL_CATEGORY, hue: 'all', count: active.length, active: store.getSession().selectedCategory === ALL_CATEGORY }];
  cats.forEach((cName, i) => {
    chips.push({ name: cName, hue: catHue(cName, i), count: active.filter((p) => p.category === cName).length, active: store.getSession().selectedCategory === cName });
  });
  return chips;
}

// активные товары категории (архив скрыт от покупателя)
function getProductsByCategory(cat) {
  const out = [];
  for (const p of store.getProducts()) {
    if (p.isArchived) continue;
    if (cat === ALL_CATEGORY || p.category === cat) out.push(p);
  }
  return out;
}

// цепочка фильтров: категория → поиск по названию → диапазон цен
export function getFilteredProducts() {
  const s = store.getSession();
  let list = getProductsByCategory(s.selectedCategory);
  const q = s.searchQuery.toLowerCase().trim();
  if (q) list = list.filter((p) => p.name.toLowerCase().includes(q));
  if (s.priceMin !== null) list = list.filter((p) => p.price >= s.priceMin);
  if (s.priceMax !== null) list = list.filter((p) => p.price <= s.priceMax);
  return list;
}

// сортировка по цене (asc/desc), меняет массив на месте
export function sortProducts(list, dir) {
  if (dir === 'asc') list.sort((a, b) => a.price - b.price);
  else if (dir === 'desc') list.sort((a, b) => b.price - a.price);
}

// запомнить выбранную категорию
export function setCategory(cat) { store.setSession({ selectedCategory: cat }); }

// запомнить направление сортировки
export function setSort(dir) { store.setSession({ sortDirection: dir }); }

// проверить и применить поиск + цены (min ≤ max, неотрицательные)
export function applyFilters(searchRaw, minRaw, maxRaw) {
  let min = null, max = null;
  if (minRaw !== '') { min = Number(minRaw); if (!Number.isFinite(min) || min < 0) return { ok: false, error: 'Минимальная цена должна быть неотрицательным числом' }; }
  if (maxRaw !== '') { max = Number(maxRaw); if (!Number.isFinite(max) || max < 0) return { ok: false, error: 'Максимальная цена должна быть неотрицательным числом' }; }
  if (min !== null && max !== null && min > max) return { ok: false, error: 'Минимальная цена не может быть больше максимальной' };
  store.setSession({ searchQuery: searchRaw, priceMin: min, priceMax: max });
  return { ok: true };
}

// сбросить поиск, цены, категорию и сортировку
export function resetFilters() {
  store.setSession({ searchQuery: '', priceMin: null, priceMax: null, selectedCategory: ALL_CATEGORY, sortDirection: 'none' });
}

// ---- админ: таблица товаров ----

// модель таблицы: счётчики, поиск по имени/ID, фильтр состояния, 5 сортировок
export function getAdminProductsView() {
  const s = store.getSession();
  const products = store.getProducts();
  const active = products.filter((p) => !p.isArchived).length;
  const archived = products.length - active;
  let list = products.slice(); // копия, чтобы не менять порядок в каталоге
  const q = s.apSearchQ.trim().toLowerCase();
  if (q) list = list.filter((p) => p.name.toLowerCase().includes(q) || String(p.id).includes(q));
  if (s.apStateFilter === 'active') list = list.filter((p) => !p.isArchived);
  else if (s.apStateFilter === 'archived') list = list.filter((p) => p.isArchived);
  if (s.apSort === 'id-asc') list.sort((a, b) => a.id - b.id);
  else if (s.apSort === 'id-desc') list.sort((a, b) => b.id - a.id);
  else if (s.apSort === 'price-asc') list.sort((a, b) => a.price - b.price);
  else if (s.apSort === 'price-desc') list.sort((a, b) => b.price - a.price);
  else if (s.apSort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  return { list, shown: list.length, total: products.length, active, archived, stateFilter: s.apStateFilter, sort: s.apSort };
}

// найти товар и перевести форму в режим правки
export function loadProductForEdit(id) {
  const p = store.getProductById(id);
  if (!p) return { ok: false, error: 'Товар с ID ' + id + ' не найден — изменения не выполнены.' };
  store.setSession({ apfEditId: id });
  return { ok: true, product: p };
}

// вернуть форму в режим создания
export function resetProductFormState() { store.setSession({ apfEditId: null }); }

// текст ошибки сохранения каталога
function catalogCommitError(res) {
  return res.reason === 'validation'
    ? 'Проверка целостности каталога не пройдена — изменения отменены'
    : 'Ошибка записи os_catalog: изменения не сохранены, прежние данные не тронуты';
}

// создать товар: ID выдаётся автоматически, nextProductId растёт
export function createProduct({ name, category, priceRaw, emojiRaw }) {
  const cat = store.getCatalog();
  const nm = name.trim();
  if (nm.length < 2) return { ok: false, error: 'Название: минимум 2 символа после trim().' };
  if (!cat.categories.includes(category)) return { ok: false, error: 'Категория должна существовать в списке категорий.' };
  const pp = parseAmount(priceRaw);
  if (pp.error) return { ok: false, error: 'Цена: ' + pp.error };
  const emoji = emojiRaw.trim() || '📦';
  const id = cat.nextProductId; // ID вручную не вводится
  const hue = catHue(category, cat.categories.indexOf(category));
  const p = { id, name: nm, category, price: pp.value, emoji, hue, desc: '', isArchived: false };
  const next = { ...cat, products: cat.products.concat([p]), nextProductId: id + 1 };
  const res = store.commitCatalog(next); // проверка → запись → память
  if (!res.ok) return { ok: false, error: catalogCommitError(res) };
  return { ok: true, product: p };
}

// правка товара: ID, hue, desc и признак архива сохраняются
export function updateProduct(id, { name, category, priceRaw, emojiRaw }) {
  const cat = store.getCatalog();
  const old = store.getProductById(id);
  if (!old) return { ok: false, error: 'Товар с ID ' + id + ' не найден — изменения не выполнены.' };
  const nm = name.trim();
  if (nm.length < 2) return { ok: false, error: 'Название: минимум 2 символа после trim().' };
  if (!cat.categories.includes(category)) return { ok: false, error: 'Категория должна существовать в списке категорий.' };
  const pp = parseAmount(priceRaw);
  if (pp.error) return { ok: false, error: 'Цена: ' + pp.error };
  const emoji = emojiRaw.trim() || '📦';
  const next = { ...cat, products: cat.products.map((p) => p.id === id ? { ...p, name: nm, category, price: pp.value, emoji } : p) };
  const res = store.commitCatalog(next);
  if (!res.ok) return { ok: false, error: catalogCommitError(res) };
  return { ok: true, product: store.getProductById(id), oldPrice: old.price, inCart: store.getCart().some((i) => i.productId === id) }; // для тоста о пересчёте корзины
}

// архивировать / восстановить товар
export function toggleArchive(id) {
  const cat = store.getCatalog();
  const p = store.getProductById(id);
  if (!p) return { ok: false, error: 'Товар с ID ' + id + ' не найден' };
  const toArch = !p.isArchived;
  const next = { ...cat, products: cat.products.map((x) => x.id === id ? { ...x, isArchived: toArch } : x) };
  const res = store.commitCatalog(next);
  if (!res.ok) return { ok: false, error: catalogCommitError(res) };
  return { ok: true, product: p, toArch, inCart: store.getCart().some((i) => i.productId === id) };
}

// есть ли ссылки на товар: проверяем общее состояние, без импорта cart/orders
export function getDeleteRefs(id) {
  return {
    inCart: store.getCart().some((i) => i.productId === id),
    inOrders: store.getOrders().some((o) => o.items.some((it) => it.productId === id))
  };
}

// удалить товар навсегда, если на него нет ссылок
export function deleteProduct(id) {
  const cat = store.getCatalog();
  const p = store.getProductById(id);
  if (!p) return { ok: false, error: 'Товар с ID ' + id + ' не найден' };
  const refs = getDeleteRefs(id);
  if (refs.inCart || refs.inOrders) return { ok: false, error: 'ref', refs }; // удаление запрещено — только архив
  const next = { ...cat, products: cat.products.filter((x) => x.id !== id) }; // nextProductId НЕ уменьшается
  const res = store.commitCatalog(next);
  if (!res.ok) return { ok: false, error: catalogCommitError(res) };
  if (store.getSession().apfEditId === id) resetProductFormState();
  return { ok: true, product: p, nextProductId: store.getCatalog().nextProductId };
}

// явное пересоздание каталога из products.json (заказы и банк не трогаем)
export function recreateCatalog() {
  const seed = store.getSeedProducts();
  if (!seed) return { ok: false, error: 'Нет исходных данных products.json — перечитайте каталог' };
  let maxUsed = 0; // максимальный ID, занятый заказами и корзиной
  for (const o of store.getOrders()) for (const it of o.items) if (Number.isSafeInteger(it.productId) && it.productId > maxUsed) maxUsed = it.productId;
  for (const it of store.getCart()) if (it.productId > maxUsed) maxUsed = it.productId;
  const seedMax = seed.reduce((m, p) => Math.max(m, p.id), 0);
  const fresh = {
    products: seed.map((p) => ({ ...p, isArchived: false })),
    categories: START_CATEGORIES.slice(),
    nextProductId: Math.max(10, seedMax + 1, maxUsed + 1) // занятые ID не переиспользуем
  };
  const res = store.commitCatalog(fresh);
  if (!res.ok) return { ok: false, error: catalogCommitError(res) };
  resetProductFormState();
  return { ok: true, nextProductId: fresh.nextProductId, count: fresh.products.length };
}

// ---- админ: категории ----

// строки списка категорий: цвет, количество товаров и сколько в архиве
export function getCategoryRows() {
  const c = store.getCatalog();
  return c.categories.map((name, i) => {
    const all = c.products.filter((p) => p.category === name);
    return { name, hue: catHue(name, i), count: all.length, arch: all.filter((p) => p.isArchived).length };
  });
}

// добавить категорию (дубли без учёта регистра отклоняются)
export function addCategory(nameRaw) {
  const cat = store.getCatalog();
  const name = nameRaw.trim();
  if (name.length < 2) return { ok: false, error: 'Название: минимум 2 символа после trim().' };
  if (cat.categories.some((c) => normCat(c) === normCat(name))) {
    return { ok: false, error: 'Дубль: категория «' + name + '» уже существует (без учёта регистра и пробелов по краям).' };
  }
  const res = store.commitCatalog({ ...cat, categories: cat.categories.concat([name]) });
  if (!res.ok) return { ok: false, error: catalogCommitError(res) };
  return { ok: true, name, count: store.getCatalog().categories.length };
}

// выбрать категорию для переименования
export function startRename(name) { store.setSession({ acRenameTarget: name }); }

// отменить переименование
export function cancelRename() { store.setSession({ acRenameTarget: null }); }

// переименовать категорию у всех товаров одной записью os_catalog
export function renameCategory(nameRaw) {
  const cat = store.getCatalog();
  const old = store.getSession().acRenameTarget;
  if (!old) return { ok: false, error: 'Выберите категорию для переименования.' };
  const name = nameRaw.trim();
  if (name.length < 2) return { ok: false, error: 'Название: минимум 2 символа после trim().' };
  if (cat.categories.some((c) => c !== old && normCat(c) === normCat(name))) {
    return { ok: false, error: 'Дубль: категория «' + name + '» уже существует (без учёта регистра).' };
  }
  let touched = 0;
  const nextProducts = cat.products.map((p) => {
    if (p.category !== old) return p;
    touched++;
    return { ...p, category: name }; // включая архивные; старые заказы не трогаем
  });
  const next = { ...cat, categories: cat.categories.map((c) => c === old ? name : c), products: nextProducts };
  const res = store.commitCatalog(next); // одна запись: products + categories
  if (!res.ok) return { ok: false, error: catalogCommitError(res) };
  const patch = { acRenameTarget: null };
  if (store.getSession().selectedCategory === old) patch.selectedCategory = name; // фильтр покупателя следует за именем
  store.setSession(patch);
  return { ok: true, old, name, touched };
}

// удалить категорию только если в ней нет товаров (включая архивные)
export function deleteCategory(name) {
  const cat = store.getCatalog();
  const count = cat.products.filter((p) => p.category === name).length;
  if (count > 0) return { ok: false, error: 'Отказ: категория «' + name + '» содержит ' + count + ' товар(ов), включая архивные. Удаление запрещено.', count };
  const res = store.commitCatalog({ ...cat, categories: cat.categories.filter((c) => c !== name) });
  if (!res.ok) return { ok: false, error: catalogCommitError(res) };
  if (store.getSession().acRenameTarget === name) cancelRename();
  return { ok: true, remaining: store.getCatalog().categories.length };
}
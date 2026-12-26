// ===== CatalogPage — постоянные фильтры + чипы и сетка из ProductCard. =====
import { el } from '../components/dom.js';
import { icon } from '../components/icons.js';
import { createButton } from '../components/Button.js';
import { createChip } from '../components/Chip.js';
import { createEmptyState } from '../components/EmptyState.js';
import { createProductCard } from '../components/ProductCard.js';
// mount() — собирает экран каталога (фильтры постоянные), возвращает API обновления.
export function mount(container, actions) {
  const head = el('div', 'view-head');
  const left = el('div');
  const h1 = el('h1', 'view-head__title', 'Каталог товаров'); h1.append(el('span', 'view-head__bar'));
  const sub = el('p', 'view-head__sub');
  sub.append(el('span', 'demo-chip', 'DEMO'), document.createTextNode(' Единый источник: '), el('code', '', 'os_catalog'), document.createTextNode(' · первый запуск — из '), el('code', '', 'products.json'), document.createTextNode(' '));
  const status = el('span', 'status status--loading'); status.append(el('i'), document.createTextNode('загрузка…'));
  sub.append(status);
  left.append(h1, sub);
  const counter = el('span', 'counter', 'Всего товаров: 0');
  head.append(left, counter);
  const errorBox = el('div', 'load-error'); errorBox.hidden = true;
  const errorText = el('p', '', 'Не удалось получить данные каталога.');
  errorBox.append(el('div', 'load-error__icon', '⚠️'), el('h2', '', 'Каталог недоступен'), errorText,
    createButton({ text: '↻ Повторить загрузку', variant: 'primary', onClick: () => actions.retryCatalog() }));
  const controls = el('div', 'controls card');
  const row1 = el('div', 'controls__row');
  const chipsBox = el('div', 'controls__chips');
  row1.append(el('span', 'controls__label', 'Категория'), chipsBox);
  const row2 = el('div', 'controls__row');
  const searchWrap = el('div', 'search'); searchWrap.append(icon('search'));
  const searchInput = el('input', 'input search__input'); searchInput.type = 'search'; searchInput.id = 'search-input';
  searchInput.placeholder = 'Название товара…'; searchInput.autocomplete = 'off'; searchInput.setAttribute('aria-label', 'Поиск по названию');
  searchWrap.append(searchInput);
  const priceMin = el('input', 'input input--small'); priceMin.type = 'text'; priceMin.id = 'price-min';
  priceMin.setAttribute('inputmode', 'numeric'); priceMin.placeholder = 'от'; priceMin.autocomplete = 'off'; priceMin.setAttribute('aria-label', 'Минимальная цена');
  const priceMax = el('input', 'input input--small'); priceMax.type = 'text'; priceMax.id = 'price-max';
  priceMax.setAttribute('inputmode', 'numeric'); priceMax.placeholder = 'до'; priceMax.autocomplete = 'off'; priceMax.setAttribute('aria-label', 'Максимальная цена');
  // apply() — читает поля поиска/цен и передаёт значения в actions.applyFilters.
  const apply = () => actions.applyFilters({ query: searchInput.value, min: priceMin.value.trim(), max: priceMax.value.trim() });
  row2.append(el('span', 'controls__label', 'Поиск'), searchWrap,
    el('span', 'controls__label controls__label--inline', 'Цена, ₽'), priceMin, el('span', 'controls__dash', '—'), priceMax,
    createButton({ text: 'Применить', variant: 'primary', size: 'sm', onClick: apply }),
    createButton({ text: 'Сбросить фильтры', variant: 'ghost', size: 'sm', onClick: () => actions.resetFilters() }));
  const row3 = el('div', 'controls__row');
  const sortAsc = createChip({ text: '↑ По возрастанию', onClick: () => actions.sort('asc') });
  const sortDesc = createChip({ text: '↓ По убыванию', onClick: () => actions.sort('desc') });
  const idInput = el('input', 'input input--small'); idInput.type = 'text'; idInput.id = 'product-id-input';
  idInput.setAttribute('inputmode', 'numeric'); idInput.placeholder = '№'; idInput.autocomplete = 'off'; idInput.setAttribute('aria-label', 'ID товара');
  row3.append(el('span', 'controls__label', 'Сортировка'), sortAsc, sortDesc, el('span', 'controls__spacer'),
    el('span', 'controls__label controls__label--inline', 'ID товара'), idInput,
    createButton({ text: 'Подробнее', size: 'sm', onClick: () => actions.showDetails(idInput.value) }));
  controls.append(row1, row2, row3);
  const grid = el('div', 'grid'); grid.id = 'catalog-grid';
  container.append(head, errorBox, controls, grid);
  // слушатели постоянных полей — один раз при сборке
  [searchInput, priceMin, priceMax].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } }));
  idInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); actions.showDetails(idInput.value); } });
  return {
    // setStatus() — статус загрузки: loading/ok/error.
    setStatus(mode, text) { status.className = 'status status--' + mode; status.replaceChildren(el('i'), document.createTextNode(text)); },
    // setCounter() — счётчик «Всего товаров: N».
    setCounter(n) { counter.textContent = 'Всего товаров: ' + n; },
    // showError()/hideError() — показать/скрыть блок ошибки каталога.
    showError(text) { errorText.textContent = text; errorBox.hidden = false; },
    hideError() { errorBox.hidden = true; },
    // clearGrid() — очищает сетку товаров.
    clearGrid() { grid.replaceChildren(); },
    // skeletons() — 6 скелетонов на время загрузки.
    skeletons() {
      const nodes = [];
      for (let i = 0; i < 6; i++) {
        const s = el('div', 'card skeleton');
        s.append(el('div', 'skeleton__art'), el('div', 'skeleton__line'), el('div', 'skeleton__line'));
        nodes.push(s);
      }
      grid.replaceChildren(...nodes);
    },
    // renderChips() — перерисовывает чипы категорий через replaceChildren.
    renderChips(chips) {
      chipsBox.replaceChildren(...chips.map((c) => createChip({ text: c.name, count: c.count, active: c.active, hue: c.hue, variant: 'cat', onClick: (name) => actions.selectCategory(name) })));
    },
    // setSort() — подсветка активной сортировки.
    setSort(dir) { sortAsc.classList.toggle('is-active', dir === 'asc'); sortDesc.classList.toggle('is-active', dir === 'desc'); },
    // resetInputs() — очищает поля поиска и цен.
    resetInputs() { searchInput.value = ''; priceMin.value = ''; priceMax.value = ''; },
    // renderProducts() — сетка ProductCard или EmptyState; замена детей без повторных копий (К9).
    renderProducts(list, { catalogEmpty }) {
      if (catalogEmpty) {
        grid.replaceChildren(createEmptyState({ icon: '📦', title: 'Каталог пуст', text: 'Товары появятся после добавления в админ-панели. Исходные товары автоматически не возвращаются.', card: true, variant: 'empty--grid', textClass: 'u-m0' }));
        return;
      }
      if (list.length === 0) {
        grid.replaceChildren(createEmptyState({ icon: '🔍', title: 'Товары не найдены', text: 'Измените запрос или сбросьте фильтры.', card: true, variant: 'empty--grid', action: { text: 'Сбросить фильтры', onClick: () => actions.resetFilters() } }));
        return;
      }
      grid.replaceChildren(...list.map((p, i) => createProductCard(p, { index: i, onAdd: (id, btn) => actions.addToCart(id, 1, btn), onDetails: (id) => actions.openDetails(id) })));
    }
  };
}
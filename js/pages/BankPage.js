// ===== BankPage — BankAccountCard ×2, формы операций, история TransactionRow. =====
import { el } from '../components/dom.js';
import { createButton } from '../components/Button.js';
import { createChip } from '../components/Chip.js';
import { createEmptyState } from '../components/EmptyState.js';
import { createBankAccountCard } from '../components/BankAccountCard.js';
import { createBankOpForm } from '../components/BankOpForm.js';
import { createTransactionRow } from '../components/TransactionRow.js';
import { formatPrice } from '../format.js';
const TX_FILTERS = [
  { key: 'all', label: 'Все' }, { key: 'topup', label: 'Пополнения' },
  { key: 'transfers', label: 'Переводы' }, { key: 'payments', label: 'Оплаты' }
];
// mount() — экран банка: locked/issue/body, два счёта, три формы, история.
export function mount(container, actions) {
  const head = el('div', 'view-head');
  const left = el('div');
  const h1 = el('h1', 'view-head__title', 'Банк'); h1.append(el('span', 'view-head__bar'));
  const sub = el('p', 'view-head__sub');
  sub.append(el('span', 'demo-chip', 'DEMO'), document.createTextNode(' Учебные счета в '), el('code', '', 'os_bank'), document.createTextNode(' · разовые проценты 10% при каждом использовании кредита.'));
  left.append(h1, sub); head.append(left);
  const locked = createEmptyState({ icon: '🔒', title: 'Банк доступен после входа', text: 'Войдите по email или через Google, чтобы открыть счета Debit и Credit.', card: true, variant: 'empty--locked', action: { text: 'Войти в кабинет', variant: 'primary', onClick: () => actions.navigate('account') } });
  const issue = el('div', 'issuebox'); issue.hidden = true;
  const issueTitle = el('h2'); const issueText = el('p');
  const issueMain = el('div', 'issuebox__main'); issueMain.append(issueTitle, issueText);
  const rereadBtn = createButton({ text: '↻ Перечитать os_bank', onClick: () => actions.bankReread() });
  const createBtn = createButton({ text: 'Создать учебные счета', variant: 'primary', onClick: () => actions.bankCreate() });
  const issueActs = el('div', 'issuebox__actions'); issueActs.append(rereadBtn, createBtn);
  issue.append(el('div', 'issuebox__icon', '⚠️'), issueMain, issueActs);
  const body = el('div'); body.hidden = true;
  const meta = el('p', 'bank-meta', 'Владелец счетов: ');
  const owner = el('b', '', '—');
  meta.append(owner, document.createTextNode(' · стартовые остатки выдаются один раз при отсутствии os_bank.'));
  const topup = createBankOpForm({ code: 'TOP_UP', label: 'Пополнение извне', placeholder: 'Сумма, ₽', submitText: 'Пополнить', quick: [500, 1000, 5000, 10000], onSubmit: (v) => actions.bankOp('TOP_UP', v), onInput: () => actions.bankInput() });
  const borrow = createBankOpForm({ code: 'CREDIT_TO_DEBIT', label: 'Credit → Debit · взять из кредита', placeholder: 'Сумма, ₽', submitText: 'Перевести', onSubmit: (v) => actions.bankOp('CREDIT_TO_DEBIT', v), onInput: () => actions.bankInput() });
  const repay = createBankOpForm({ code: 'DEBIT_TO_CREDIT', label: 'Debit → Credit · погасить долг', placeholder: 'Сумма, ₽', submitText: 'Погасить', onSubmit: (v) => actions.bankOp('DEBIT_TO_CREDIT', v), onInput: () => actions.bankInput() });
  const debitCard = createBankAccountCard({ kind: 'debit', title: 'Debit Account', subtitle: 'Собственные средства', valueLabel: 'Текущий баланс', children: [topup.el] });
  const creditCard = createBankAccountCard({ kind: 'credit', title: 'Credit Account', subtitle: 'Доступно = лимит − задолженность', valueLabel: 'Доступный кредит', children: [borrow.el, repay.el] });
  const grid = el('div', 'bank-grid'); grid.append(debitCard.el, creditCard.el);
  const txCard = el('div', 'card tx-card');
  const txHead = el('div', 'tx-card__head');
  const txStats = el('div', 'tx-stats');
  const txCount = el('b', '', '0'); const txInterest = el('b', '', '0 ₽');
  const st1 = el('span', 'tx-stat', 'Операций: '); st1.append(txCount);
  const st2 = el('span', 'tx-stat tx-stat--interest', 'Проценты всего: '); st2.append(txInterest);
  txStats.append(st1, st2);
  txHead.append(el('h2', 'card__title', 'История операций'), txStats);
  const filtersBox = el('div', 'controls__chips');
  const filterChips = TX_FILTERS.map((f) => createChip({ text: f.label, dataKey: f.key, active: f.key === 'all', onClick: (key) => actions.txFilter(key) }));
  filtersBox.append(...filterChips);
  const txList = el('div', 'tx-list'); txList.id = 'tx-list';
  txCard.append(txHead, filtersBox, txList);
  body.append(meta, grid, txCard);
  container.append(head, locked, issue, body);
  const ops = { TOP_UP: topup, CREDIT_TO_DEBIT: borrow, DEBIT_TO_CREDIT: repay };
  // setCreateArmed() — двухшаговое подтверждение пересоздания чужих счетов.
  function setCreateArmed(armed) {
    createBtn.textContent = armed ? 'Точно создать новые? Старые счета будут удалены' : 'Создать учебные счета';
    createBtn.classList.toggle('btn--danger', armed);
  }
  return {
    opErrors: { topup: topup.error, borrow: borrow.error, repay: repay.error },
    // getOpValues() — текущие значения трёх полей суммы (для предпросмотра в main).
    getOpValues() { return { topup: topup.input.value, borrow: borrow.input.value, repay: repay.input.value }; },
    // resetOpForm() — сброс формы операции по типу.
    resetOpForm(type) { ops[type].reset(); },
    // setPreviews() — тексты предпросмотра трёх операций.
    setPreviews(p) { topup.setPreview(p.topup); borrow.setPreview(p.borrow); repay.setPreview(p.repay); },
    // popValues() — узлы сумм счетов для анимации.
    popValues() { return [debitCard.valueEl, creditCard.valueEl]; },
    setCreateArmed,
    // renderShell() — состояние экрана: guest/corrupt/foreign/missing/ready.
    renderShell(vm) {
      locked.hidden = vm.status !== 'guest';
      issue.hidden = !(vm.status === 'corrupt' || vm.status === 'foreign' || vm.status === 'missing');
      body.hidden = vm.status !== 'ready';
      createBtn.classList.remove('btn--danger'); createBtn.textContent = 'Создать учебные счета';
      if (vm.status === 'corrupt') {
        issueTitle.textContent = 'Хранилище os_bank повреждено';
        issueText.textContent = 'Запись os_bank не прошла проверку. Сохранённые счета НЕ перезаписаны начальными значениями. Исправьте запись в DevTools и перечитайте её.';
        rereadBtn.hidden = false; createBtn.hidden = true;
      } else if (vm.status === 'foreign') {
        issueTitle.textContent = 'Счета принадлежат другому профилю';
        issueText.textContent = 'Сохранённые счета созданы для ' + vm.foreignOwner + ', а вход выполнен как ' + vm.profileEmail + '. Операции заблокированы. Можно перечитать хранилище или (с подтверждением) создать новые счета для текущего профиля — старые будут удалены.';
        rereadBtn.hidden = false; createBtn.hidden = false;
        if (vm.armed) setCreateArmed(true);
      } else if (vm.status === 'missing') {
        issueTitle.textContent = 'Счета не созданы';
        issueText.textContent = 'Не удалось сохранить начальное состояние при входе (ошибка localStorage). Попробуйте создать счета ещё раз.';
        rereadBtn.hidden = true; createBtn.hidden = false;
      }
    },
    // updateAccounts() — обновляет суммы обеих карточек счетов готовыми числами.
    updateAccounts(s) {
      owner.textContent = s.owner;
      debitCard.update({ valueText: formatPrice(s.debit), topSumText: formatPrice(s.topSum), paySumText: formatPrice(s.paySum) });
      creditCard.update({ valueText: formatPrice(s.avail), debtText: formatPrice(s.debt), limitText: formatPrice(s.limit), pctText: s.pct + '%', ratio: s.ratio });
    },
    // renderTransactions() — список TransactionRow или EmptyState; счётчики и активный фильтр.
    renderTransactions(vm) {
      txCount.textContent = String(vm.count);
      txInterest.textContent = formatPrice(vm.interest);
      filterChips.forEach((c, i) => c.classList.toggle('is-active', TX_FILTERS[i].key === vm.filter));
      if (vm.empty) { txList.replaceChildren(createEmptyState({ icon: '🧾', title: 'Операций пока нет', text: 'Пополните Debit или выполните перевод — запись появится здесь.' })); return; }
      if (vm.rows.length === 0) { txList.replaceChildren(createEmptyState({ icon: '🔍', title: 'Нет операций этого типа', text: 'Смените фильтр.' })); return; }
      txList.replaceChildren(...vm.rows.map((t, i) => createTransactionRow(t, { index: i, onGotoOrder: (id) => actions.gotoOrder(id) })));
    }
  };
}
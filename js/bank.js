// ===== bank.js — счета, переводы, проценты, погашение, оплата. Единственный источник факта оплаты. =====
import { BANK_START, CREDIT_RATE, PAY_TYPES } from './constants.js'; // стартовые суммы, 10%, типы оплат
import { parseAmount } from './validators.js';                       // общая проверка суммы
import { formatPrice } from './format.js';                           // деньги для текстов ошибок
import * as store from './store.js';                                 // состояние + подтверждённая запись

// состояние банка одним словом: guest / corrupt / foreign / missing / ready
export function bankStatus() {
  if (!store.isLoggedIn() || !store.getProfile()) return 'guest';
  if (store.getBankIssue() === 'corrupt') return 'corrupt';
  const b = store.getBank();
  if (b && b.userEmail !== store.getProfile().email) return 'foreign'; // счета чужого профиля
  if (!b) return 'missing';
  return 'ready';
}

// счета принадлежат другому email
export function isForeign() {
  const b = store.getBank();
  return !!(b && store.getProfile() && b.userEmail !== store.getProfile().email);
}

// можно ли доверять статусам оплаты (заказы и банк целы, счета свои)
export function paymentKnown() { return !store.getOrdersIssue() && store.getBankIssue() !== 'corrupt' && !isForeign(); }

// создать счета с нуля: 10 000 ₽ Debit и лимит 30 000 ₽
export function createBankFresh() {
  const fresh = { userEmail: store.getProfile().email, debitBalance: BANK_START.debit, creditLimit: BANK_START.limit, creditDebt: 0, transactions: [] };
  const res = store.commitBank(fresh); // проверка → запись → память
  if (!res.ok) return { ok: false, error: 'Не удалось сохранить os_bank — счета не созданы' };
  return { ok: true };
}

// создать счета только если их нет; повреждённые деньгами не «чиним»
export function ensureBank() { return bankStatus() === 'missing' ? createBankFresh() : null; }

// разовые проценты 10% — единственная формула в проекте
export function creditInterest(amount) { return Math.round(amount * CREDIT_RATE); }

// чистый расчёт новых остатков: банк не меняет, возвращает {debit, debt, interest} или {error}
export function computeOperation(b, type, amount) {
  let debit = b.debitBalance, debt = b.creditDebt, interest = 0;
  const avail = b.creditLimit - debt; // доступный кредит
  switch (type) {
    case 'TOP_UP': debit += amount; break; // пополнение извне
    case 'CREDIT_TO_DEBIT': // взять из кредита: проценты сразу в долг
      interest = creditInterest(amount);
      if (amount + interest > avail) return { error: 'Недостаточно доступного кредита: нужно ' + formatPrice(amount + interest) + ' (с процентами ' + formatPrice(interest) + '), доступно ' + formatPrice(avail) + '.' };
      debit += amount; debt += amount + interest;
      break;
    case 'DEBIT_TO_CREDIT': // погашение: не больше долга и не больше Debit
      if (debt === 0) return { error: 'Задолженности нет — погашать нечего.' };
      if (amount > debt) return { error: 'Сумма больше текущего долга (' + formatPrice(debt) + ').' };
      if (amount > debit) return { error: 'Недостаточно средств на Debit (' + formatPrice(debit) + ').' };
      debit -= amount; debt -= amount;
      break;
    case 'PAYMENT_DEBIT': // оплата заказа своими средствами
      if (amount > debit) return { error: 'Недостаточно средств на Debit: нужно ' + formatPrice(amount) + ', доступно ' + formatPrice(debit) + '.' };
      debit -= amount;
      break;
    case 'PAYMENT_CREDIT': // оплата заказа в кредит: сумма + 10% в долг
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

// следующий номер операции
function nextTxId(b) { let m = 0; for (const t of b.transactions) if (t.id > m) m = t.id; return m + 1; }

// карта оплат orderId → операция: единственный источник факта оплаты для истории/админа/аналитики
export function getPaidTxByOrder() {
  const map = new Map();
  const b = store.getBank();
  if (b && !isForeign()) for (const t of b.transactions) if (PAY_TYPES.includes(t.type) && t.orderId !== null) map.set(t.orderId, t);
  return map;
}

// выполнить операцию: проверки → расчёт → запись операции → обновление состояния
export function commitBankOp(type, amount, orderId) {
  const st = bankStatus();
  if (st === 'guest') return { ok: false, error: 'Сначала выполните учебный вход.' };
  if (st === 'corrupt') return { ok: false, error: 'os_bank повреждён — операции заблокированы, счета не перезаписаны.' };
  if (st === 'foreign') return { ok: false, error: 'Счета принадлежат другому профилю — операции заблокированы.' };
  if (st !== 'ready') return { ok: false, error: 'Учебные счета не созданы.' };
  if (orderId !== null && getPaidTxByOrder().has(orderId)) return { ok: false, error: 'Заказ №' + orderId + ' уже оплачен — повторное списание запрещено.' }; // один клик = одна оплата
  const b = store.getBank();
  const calc = computeOperation(b, type, amount);
  if (calc.error) return { ok: false, error: calc.error };
  const tx = { // запись в историю операций
    id: nextTxId(b), createdAt: new Date().toISOString(), type,
    amount, interest: calc.interest, orderId: orderId === null ? null : orderId,
    debitAfter: calc.debit, debtAfter: calc.debt
  };
  const next = { userEmail: b.userEmail, creditLimit: b.creditLimit, debitBalance: calc.debit, creditDebt: calc.debt, transactions: b.transactions.concat([tx]) };
  const res = store.commitBank(next);
  if (!res.ok) return { ok: false, error: res.reason === 'write' ? 'Не удалось сохранить os_bank. Счета не изменены — попробуйте ещё раз.' : 'Проверка целостности не пройдена — операция отменена.' };
  return { ok: true, tx };
}

// оплатить заказ: проверки владельца, суммы и способа → банковская операция
export function payOrder(orderId) {
  if (!store.isLoggedIn() || !store.getProfile()) return { ok: false, error: 'Сначала выполните учебный вход.' };
  if (store.getOrdersIssue()) return { ok: false, error: 'os_orders повреждён — оплата заблокирована.' };
  const o = store.getOrders().find((x) => x.id === orderId);
  if (!o || o.userEmail !== store.getProfile().email) return { ok: false, error: 'Заказ не найден или принадлежит другому профилю.' };
  if (getPaidTxByOrder().has(orderId)) return { ok: false, error: 'Заказ №' + orderId + ' уже оплачен — повторное списание запрещено.' };
  if (!Number.isSafeInteger(o.total) || o.total <= 0) return { ok: false, error: 'Некорректная сумма в сохранённом заказе.' };
  const type = o.paymentMethod === 'Debit' ? 'PAYMENT_DEBIT' : o.paymentMethod === 'Credit' ? 'PAYMENT_CREDIT' : null;
  if (!type) return { ok: false, error: 'Недопустимый способ оплаты в заказе.' };
  const res = commitBankOp(type, o.total, orderId);
  return res.ok ? { ok: true, order: o } : res;
}

// живой предпросмотр под полем: подсказка, ошибка или будущие остатки
export function previewFor(type, raw) {
  if (bankStatus() !== 'ready') return { text: '', cls: '' };
  const b = store.getBank();
  const t = String(raw).trim();
  if (t === '') { // поле пустое — показываем правило ввода
    if (type === 'TOP_UP') return { text: 'Целое число рублей, например 500 или 2500.', cls: '' };
    if (type === 'CREDIT_TO_DEBIT') {
      const avail = b.creditLimit - b.creditDebt;
      return avail <= 0 ? { text: 'Доступный кредит исчерпан — сначала погасите долг.', cls: 'is-bad' }
        : { text: 'Разовые проценты 10% сразу входят в долг. Доступно: ' + formatPrice(avail) + '.', cls: '' };
    }
    return b.creditDebt === 0
      ? { text: 'Задолженности нет — погашение недоступно.', cls: '' }
      : { text: 'Не больше долга (' + formatPrice(b.creditDebt) + ') и не больше баланса Debit.', cls: '' };
  }
  const p = parseAmount(t);
  if (p.error) return { text: p.error, cls: 'is-bad' };
  const c = computeOperation(b, type, p.value);
  if (c.error) return { text: c.error, cls: 'is-bad' };
  if (type === 'TOP_UP') return { text: 'Debit после пополнения: ' + formatPrice(c.debit), cls: 'is-ok' };
  if (type === 'CREDIT_TO_DEBIT') return { text: 'Проценты: ' + formatPrice(c.interest) + ' · долг после: ' + formatPrice(c.debt) + ' · доступно: ' + formatPrice(b.creditLimit - c.debt), cls: 'is-ok' };
  return { text: 'Долг после: ' + formatPrice(c.debt) + ' · Debit после: ' + formatPrice(c.debit), cls: 'is-ok' };
}

// числа для карточек банка: балансы, суммы пополнений/оплат, долг и доля шкалы
export function getBankStats() {
  const b = store.getBank();
  const topSum = b.transactions.filter((t) => t.type === 'TOP_UP').reduce((s, t) => s + t.amount, 0);
  const paySum = b.transactions.filter((t) => t.type === 'PAYMENT_DEBIT').reduce((s, t) => s + t.amount, 0);
  return {
    owner: b.userEmail, debit: b.debitBalance, topSum, paySum,
    avail: b.creditLimit - b.creditDebt, debt: b.creditDebt, limit: b.creditLimit,
    pct: Math.round((b.creditDebt / b.creditLimit) * 100), ratio: b.creditDebt / b.creditLimit
  };
}

// модель списка операций: итоги по всем, строки — по фильтру и сортировке ID ↓
export function getTransactionsView() {
  const b = store.getBank();
  const all = b.transactions;
  const f = store.getSession().txFilter;
  const match = (t) => f === 'all' // Все / Пополнения / Переводы / Оплаты
    || (f === 'topup' && t.type === 'TOP_UP')
    || (f === 'transfers' && (t.type === 'CREDIT_TO_DEBIT' || t.type === 'DEBIT_TO_CREDIT'))
    || (f === 'payments' && PAY_TYPES.includes(t.type));
  return {
    count: all.length, interest: all.reduce((s, t) => s + t.interest, 0), filter: f,
    empty: all.length === 0, rows: all.slice().sort((a, b2) => b2.id - a.id).filter(match)
  };
}
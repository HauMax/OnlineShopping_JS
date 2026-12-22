// ===== format.js — форматирование денег и дат для сообщений и экрана. Без зависимостей. =====
export function formatPrice(price) {
  if (!Number.isFinite(price)) return '— ₽';
  const digits = String(Math.trunc(Math.abs(price)));
  let result = '', count = 0;
  for (let i = digits.length - 1; i >= 0; i--) {
    result = digits[i] + result; count++;
    if (count % 3 === 0 && i > 0) result = ' ' + result;
  }
  return (price < 0 ? '−' : '') + result + ' ₽';
}
export function formatMoney2(n) { // средний чек: до 2 знаков после запятой
  if (!Number.isFinite(n)) return '— ₽';
  const r = Math.round(n * 100) / 100;
  const int = Math.trunc(r);
  const frac = Math.round((r - int) * 100);
  let s = formatPrice(int);
  if (frac > 0) {
    let f = String(frac).padStart(2, '0');
    if (f.endsWith('0')) f = f.slice(0, 1);
    s = s.slice(0, -2) + ',' + f + ' ₽';
  }
  return s;
}
export function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso || '');
  return d.toLocaleString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
// ===== storage.js — единственное место прямых обращений к localStorage. Без DOM и расчётов магазина. =====
export function probeStorage() { // доступность localStorage
  try { const k = 'os_probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; }
  catch (e) { return false; }
}
export function readRaw(key) { // сырая строка
  try { return { ok: true, raw: localStorage.getItem(key) }; }
  catch (e) { return { ok: false, raw: null }; }
}
export function readJSON(key) { // разбор JSON: отсутствие ключа ≠ повреждение
  const r = readRaw(key);
  if (!r.ok) return { ok: false, reason: 'access' };
  if (r.raw === null) return { ok: true, missing: true, value: null };
  try { return { ok: true, missing: false, value: JSON.parse(r.raw) }; }
  catch (e) { return { ok: false, reason: 'parse' }; }
}
export function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return { ok: true }; }
  catch (e) { return { ok: false }; }
}
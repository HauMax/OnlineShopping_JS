// ===== MetricCard — подпись, готовое значение, единица; аналитика + кабинет. =====
import { el } from './dom.js';
// createMetricCard() — плитка показателя: подпись + значение; варианты an-tile/stat-tile.
export function createMetricCard({ label, value = '0', unit = '', variant = 'an-tile', tone = '', valueClass = '', index = 0 }) {
  const tile = el('div', variant + (tone ? ' ' + variant + '--' + tone : ''));
  tile.style.setProperty('--i', String(index));
  const val = el('span', (variant === 'an-tile' ? 'an-tile__value' : 'stat-tile__value') + (valueClass ? ' ' + valueClass : ''));
  tile.append(el('span', 'stat__label', label), val);
  // set() — обновляет готовое значение (с единицей измерения, если передана).
  function set(v, u = unit) { val.textContent = u ? v + ' ' + u : String(v); }
  set(value);
  return { el: tile, set };
}
// ===== constants.js — ключи, статусы и учебные параметры. Не импортирует разделы магазина. =====
export const KEYS = {
  profile: 'os_profile', catalog: 'os_catalog', cart: 'os_cart', orders: 'os_orders',
  bank: 'os_bank', orderAdmin: 'os_order_admin', fx: 'os_fx'
};
export const BANK_START = { debit: 10000, limit: 30000 };
export const CREDIT_RATE = 0.10; // разовые 10% при каждом использовании кредита
export const TX_TYPES = ['TOP_UP', 'CREDIT_TO_DEBIT', 'DEBIT_TO_CREDIT', 'PAYMENT_DEBIT', 'PAYMENT_CREDIT'];
export const PAY_TYPES = ['PAYMENT_DEBIT', 'PAYMENT_CREDIT'];
export const STAGES = ['NEW', 'PROCESSING', 'SHIPPED', 'COMPLETED'];
export const NEXT_STAGE = { NEW: 'PROCESSING', PROCESSING: 'SHIPPED', SHIPPED: 'COMPLETED' };
export const NEXT_LABEL = { NEW: 'В обработку →', PROCESSING: 'Отправить →', SHIPPED: 'Завершить ✓' };
export const STAGE_META = {
  NEW: { label: 'Новый', cls: 'new' }, PROCESSING: { label: 'В обработке', cls: 'processing' },
  SHIPPED: { label: 'Отправлен', cls: 'shipped' }, COMPLETED: { label: 'Завершён', cls: 'completed' }
};
export const START_CATEGORIES = ['Электроника', 'Одежда', 'Дом'];
export const CAT_HUE_MAP = { 'Электроника': 'cyan', 'Одежда': 'magenta', 'Дом': 'lime' };
export const CAT_HUES = ['amber', 'violet', 'teal', 'cyan', 'magenta', 'lime'];
export const HUES = ['cyan', 'magenta', 'lime', 'amber', 'violet', 'teal'];
export const ALL_CATEGORY = 'Все товары';
export const MAX_QTY = 999;
export const DRAWER_MAX_QTY = 99;
// ===== Google OAuth =====
export const GOOGLE_CLIENT_ID = '609622089518-8fmifbqqllp4o6r8d5582msur79tklpa.apps.googleusercontent.com';
export const GSI_SRC = 'https://accounts.google.com/gsi/client';
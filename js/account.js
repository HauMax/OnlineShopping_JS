// ===== account.js — учебная регистрация, вход, выход, Google-токен и временное состояние доступа. =====
import { GOOGLE_CLIENT_ID } from './constants.js';
import { safePicture, isClientId } from './validators.js';
import * as store from './store.js';

export function register({ name, email, emailValid }) {
  if (store.getProfile()) return { ok: false, error: 'Профиль уже создан. Войдите по email.' };
  const nm = name.trim();
  if (nm.length < 2) return { ok: false, error: 'Имя: минимум 2 символа после trim().' };
  const em = email.trim();
  if (em === '' || !emailValid) return { ok: false, error: 'Введите корректный email.' };
  const p = { name: nm, email: em.toLowerCase(), provider: 'local', googleSub: '', picture: '', emailVerified: false };
  if (!store.commitProfile(p).ok) return { ok: false, error: 'Не удалось сохранить профиль (os_profile).' };
  store.setAuth(true);
  return { ok: true, profile: p };
}
export function login({ email, emailValid }) {
  const em = email.trim();
  if (em === '' || !emailValid) return { ok: false, error: 'Введите корректный email.' };
  const p = store.getProfile();
  if (!p || em.toLowerCase() !== p.email) return { ok: false, error: 'Профиль не найден.' };
  store.setAuth(true);
  return { ok: true, profile: p };
}
export function logout() {
  store.setAuth(false);
  store.setAdmin(false); // выход сбрасывает админ-режим
  try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) {}
}

// ===== Google OAuth =====
export function getGoogleClientId() { return isClientId(GOOGLE_CLIENT_ID) ? GOOGLE_CLIENT_ID.trim() : ''; }
export function inIframe() { try { return window.self !== window.top; } catch (e) { return true; } }
export function isBadOrigin() { return location.protocol === 'file:' || location.origin === 'null'; }
export function describeGsiError(err) {
  if (isBadOrigin()) return 'Google работает только по http(s). Откройте сайт через Live Server (http://localhost:…). Вход по email доступен.';
  if (!navigator.onLine) return 'Нет подключения к интернету. Вход по email доступен.';
  if (inIframe()) return 'Встроенное окно предпросмотра блокирует Google. Откройте приложение в отдельной вкладке. Вход по email доступен.';
  if (err && err.message === 'timeout') return 'Google не ответил вовремя. Проверьте сеть и блокировщики, затем повторите. Вход по email доступен.';
  return 'Не удалось загрузить Google Identity Services (сеть, блокировщик или CSP). Вход по email доступен.';
}
export function decodeJwtPayload(jwt) {
  const parts = String(jwt).split('.');
  if (parts.length !== 3) throw new Error('некорректный формат токена');
  const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder('utf-8').decode(bytes));
}
export function validateIdToken(p, clientId) {
  const iss = String(p.iss || '');
  if (iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') throw new Error('неверный издатель токена');
  if (p.aud !== clientId) throw new Error('токен выдан для другого Client ID');
  if (!Number.isFinite(p.exp) || p.exp * 1000 < Date.now() - 60000) throw new Error('токен истёк — повторите вход');
  if (!p.email) throw new Error('Google не вернул email');
  if (p.email_verified !== true && p.email_verified !== 'true') throw new Error('email Google не подтверждён');
}
export function processGoogleCredential(response) {
  try {
    if (!response || !response.credential) throw new Error('пустой ответ Google');
    const p = decodeJwtPayload(response.credential);
    validateIdToken(p, getGoogleClientId());
    return applyGoogleProfile({
      name: String(p.name || p.given_name || String(p.email).split('@')[0]).trim(),
      email: String(p.email).toLowerCase(),
      picture: typeof p.picture === 'string' ? p.picture : '',
      sub: String(p.sub || '')
    });
  } catch (e) { return { ok: false, error: 'Google-вход не выполнен: ' + e.message }; }
}
function applyGoogleProfile(g) {
  const picture = safePicture(g.picture);
  const profile = store.getProfile();
  if (profile && profile.email !== g.email) {
    return { ok: false, redirect: true, error: 'На устройстве уже есть профиль ' + profile.email + '. Один профиль: войдите по его email или используйте Google-аккаунт с тем же адресом.' };
  }
  if (!profile) {
    const p = { name: g.name.length >= 2 ? g.name : 'Пользователь Google', email: g.email, provider: 'google', googleSub: g.sub, picture, emailVerified: true };
    if (!store.commitProfile(p).ok) return { ok: false, error: 'Не удалось сохранить профиль (os_profile).' };
    store.setAuth(true);
    return { ok: true, created: true, profile: p };
  }
  const linked = { ...profile, provider: 'google', googleSub: g.sub, picture: picture || profile.picture || '', emailVerified: true };
  const res = store.linkProfile(linked);
  store.setAuth(true);
  return { ok: true, linked: true, saved: res.ok, profile: linked };
}
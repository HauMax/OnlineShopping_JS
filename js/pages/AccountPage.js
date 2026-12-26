// ===== AccountPage — вход/регистрация (FormField + Google-слоты) и профиль. =====
import { el } from '../components/dom.js';
import { icon } from '../components/icons.js';
import { createButton } from '../components/Button.js';
import { createFormField } from '../components/FormField.js';
import { createFormError } from '../components/Notification.js';
import { createMetricCard } from '../components/MetricCard.js';
import { formatPrice } from '../format.js';
// googleSlot() — слот кнопки Google: скелетон / кнопка / блок ошибки.
function googleSlot(kind, text) {
  const slot = el('div', 'gslot'); slot.id = 'gsi-' + kind + '-slot';
  const skel = el('div', 'gskeleton'); skel.id = 'gsi-' + kind + '-skel';
  const btn = el('div', 'gslot__btn'); btn.id = 'gsi-' + kind; btn.hidden = true;
  const fail = el('div', 'gfail'); fail.id = 'gsi-' + kind + '-fail'; fail.hidden = true;
  const facts = el('div', 'gfail__actions');
  const retry = createButton({ text: '↻ Повторить', size: 'sm' }); retry.dataset.gaction = 'retry';
  const newtab = createButton({ text: 'Открыть в новой вкладке ↗', size: 'sm', variant: 'ghost' }); newtab.dataset.gaction = 'newtab'; newtab.hidden = true;
  facts.append(retry, newtab);
  fail.append(el('p', 'gfail__text'), facts);
  slot.append(skel, btn, fail);
  return { slot, btn, skel, fail, text };
}
// mount() — экран входа/регистрации и профиля; submit форм — по одному разу.
export function mount(container, actions) {
  const head = el('div', 'view-head');
  const left = el('div');
  const h1 = el('h1', 'view-head__title', 'Личный кабинет'); h1.append(el('span', 'view-head__bar'));
  const sub = el('p', 'view-head__sub');
  sub.append(el('span', 'demo-chip', 'DEMO'), document.createTextNode(' Один локальный профиль: email — учебный вход, Google — OAuth 2.0.'));
  left.append(h1, sub); head.append(left);
  const auth = el('div', 'auth'); auth.id = 'account-auth';
  const loginCard = el('div', 'card auth__card');
  const lhead = el('div', 'auth__head');
  lhead.append(el('span', 'auth__icon auth__icon--teal', '→'), el('h2', 'card__title', 'Вход'));
  const loginHint = el('p', 'auth__notice'); loginHint.hidden = true;
  const loginForm = el('form'); loginForm.id = 'login-form'; loginForm.noValidate = true;
  const emailF = createFormField({ id: 'login-email', label: 'Email профиля', type: 'email', required: true, maxlength: 80, autocomplete: 'email', placeholder: 'student@example.com', hint: 'Регистр не важен: STUDENT@example.com тоже подойдёт.' });
  const loginErr = createFormError();
  loginForm.append(emailF.el, loginErr.el, createButton({ text: 'Войти', variant: 'primary', block: true, type: 'submit' }));
  loginForm.addEventListener('submit', (e) => { e.preventDefault(); actions.login({ email: emailF.value, emailValid: emailF.input.checkValidity() }); });
  const lSlot = googleSlot('login', 'continue_with');
  loginCard.append(lhead, loginHint, loginForm, el('div', 'divider', 'или'), lSlot.slot,
    el('p', 'auth__oauthhint', 'Google-вход работает по http(s) и при доступной сети. Вход по email доступен всегда.'));
  const regCard = el('div', 'card auth__card');
  const rhead = el('div', 'auth__head');
  rhead.append(el('span', 'auth__icon auth__icon--orange', '+'), el('h2', 'card__title', 'Регистрация'));
  const regNotice = el('p', 'auth__notice', 'Профиль уже создан — повторная регистрация недоступна. Используйте вход.'); regNotice.hidden = true;
  const regForm = el('form'); regForm.id = 'register-form'; regForm.noValidate = true;
  const nameF = createFormField({ id: 'reg-name', label: 'Имя', required: true, minlength: 2, maxlength: 60, autocomplete: 'name', placeholder: 'Алексей' });
  const remailF = createFormField({ id: 'reg-email', label: 'Email', type: 'email', required: true, maxlength: 80, autocomplete: 'email', placeholder: 'student@example.com', hint: 'Только вымышленные данные, без паролей.' });
  const regErr = createFormError();
  regForm.append(nameF.el, remailF.el, regErr.el, createButton({ text: 'Создать профиль', variant: 'primary', block: true, type: 'submit' }));
  regForm.addEventListener('submit', (e) => { e.preventDefault(); actions.register({ name: nameF.value, email: remailF.value, emailValid: remailF.input.checkValidity() }); });
  const rSlot = googleSlot('register', 'signup_with');
  regCard.append(rhead, regNotice, regForm, el('div', 'divider', 'или'), rSlot.slot,
    el('p', 'auth__oauthhint', 'Выберите аккаунт Google — профиль создастся сам: имя, email, аватар.'));
  auth.append(loginCard, regCard);
  const profile = el('div', 'card profile'); profile.id = 'account-profile'; profile.hidden = true;
  const phead = el('div', 'profile__head');
  const avatar = el('div', 'profile__avatar');
  const initial = el('span', '', 'А'); const img = el('img'); img.alt = ''; img.hidden = true;
  const gmark = el('span', 'profile__g'); gmark.hidden = true;
  avatar.append(initial, img, gmark);
  const pid = el('div', 'profile__id');
  const pName = el('h2', 'profile__name'); const pEmail = el('p', 'profile__email');
  const pProvider = el('span', 'badge badge--profile', 'DEMO PROFILE');
  const pNote = el('p', 'profile__authnote');
  pid.append(pName, pEmail, pProvider, pNote);
  phead.append(avatar, pid);
  const stats = el('div', 'profile__stats');
  const mOrders = createMetricCard({ label: 'Оформлено заказов', variant: 'stat-tile' });
  const mPaid = createMetricCard({ label: 'Оплачено заказов', variant: 'stat-tile' });
  const mSpent = createMetricCard({ label: 'Потрачено (демо)', variant: 'stat-tile', valueClass: 'stat-tile__value--money' });
  stats.append(mOrders.el, mPaid.el, mSpent.el);
  const strip = el('div', 'bank-strip');
  const stripInfo = el('div', 'bank-strip__info');
  const sDebit = el('b', '', '0 ₽'); const sCredit = el('b', '', '0 ₽'); const sDebt = el('b', '', '0 ₽');
  const i1 = el('span', 'bank-strip__item bank-strip__item--debit', 'Debit '); i1.append(sDebit);
  const i2 = el('span', 'bank-strip__item bank-strip__item--credit', 'Credit доступно '); i2.append(sCredit);
  const i3 = el('span', 'bank-strip__item bank-strip__item--debt', 'Долг '); i3.append(sDebt);
  stripInfo.append(i1, i2, i3);
  strip.append(stripInfo, createButton({ text: 'Открыть банк →', size: 'sm', onClick: () => actions.navigate('bank') }));
  const stripWarn = el('div', 'bank-strip bank-strip--warn'); stripWarn.hidden = true;
  const adminCta = el('div', 'admin-cta');
  const ctaText = el('div');
  ctaText.append(el('b', '', 'Режим администратора'), el('p', 'muted', 'Учебная имитация: флаг isAdmin живёт до выхода или перезагрузки.'));
  const adminToggleLabel = el('span', '', 'Режим администратора');
  const adminToggleBtn = createButton({ variant: 'admin', onClick: () => actions.toggleAdmin() });
  adminToggleBtn.append(adminToggleLabel);
  adminCta.append(ctaText, adminToggleBtn);
  const noOrders = el('p', 'profile__empty', 'У вас пока нет заказов — соберите корзину и оформите первый учебный заказ.'); noOrders.hidden = true;
  const pActs = el('div', 'profile__actions');
  pActs.append(
    createButton({ text: 'В каталог', variant: 'primary', onClick: () => actions.navigate('catalog') }),
    createButton({ text: 'История заказов', onClick: () => actions.navigate('history') }),
    createButton({ text: 'Выйти', variant: 'danger', onClick: () => actions.logout() })
  );
  profile.append(phead, stats, strip, stripWarn, adminCta, noOrders, pActs);
  container.append(head, auth, profile);
  return {
    googleSlots: [lSlot, rSlot],
    errors: { login: loginErr, register: regErr },
    // isAuthVisible() — виден ли блок входа.
    isAuthVisible() { return !auth.hidden; },
    // resetAuthForms() — сброс обеих форм и ошибок после входа.
    resetAuthForms() { loginForm.reset(); regForm.reset(); loginErr.hide(); regErr.hide(); },
    // focusLoginEmail() — фокус на поле email.
    focusLoginEmail() { emailF.input.focus(); },
    // setAdminState() — вид/подпись кнопки админ-режима в кабинете.
    setAdminState({ isAdmin }) {
      adminToggleBtn.classList.toggle('is-on', isAdmin);
      adminToggleLabel.textContent = isAdmin ? 'Админ-режим включён — открыть панель' : 'Режим администратора';
    },
    // setBankStrip() — полоска банка в профиле: ok/warn/hidden.
    setBankStrip(vm) {
      if (vm.mode === 'hidden') { strip.hidden = true; stripWarn.hidden = true; return; }
      const ok = vm.mode === 'ok';
      strip.hidden = !ok; stripWarn.hidden = ok;
      if (ok) { sDebit.textContent = formatPrice(vm.debit); sCredit.textContent = formatPrice(vm.credit); sDebt.textContent = formatPrice(vm.debt); }
      else stripWarn.textContent = vm.warn;
    },
    // update() — гость или профиль: аватар, бейдж провайдера, статистика, подсказки.
    update(vm) {
      auth.hidden = vm.on; profile.hidden = !vm.on;
      if (!vm.on) {
        regNotice.hidden = !vm.hasProfile; loginHint.hidden = !vm.hasProfile;
        if (vm.hasProfile) loginHint.replaceChildren(document.createTextNode('На этом устройстве есть профиль: '), el('b', '', vm.profile.email));
        return;
      }
      const p = vm.profile;
      if (p.picture) { img.onerror = () => { img.hidden = true; initial.hidden = false; }; img.src = p.picture; img.hidden = false; initial.hidden = true; }
      else { img.hidden = true; img.removeAttribute('src'); initial.hidden = false; }
      initial.textContent = (p.name.trim()[0] || '?').toUpperCase();
      pName.textContent = p.name; pEmail.textContent = p.email;
      const isGoogle = p.provider === 'google';
      gmark.hidden = !isGoogle;
      if (isGoogle) {
        gmark.replaceChildren(icon('google'));
        pProvider.className = 'badge badge--google';
        pProvider.replaceChildren(icon('google'), document.createTextNode(' GOOGLE OAUTH'));
      } else { pProvider.className = 'badge badge--profile'; pProvider.textContent = 'DEMO PROFILE'; }
      pNote.textContent = isGoogle ? 'Вход: Google OAuth 2.0 · email подтверждён Google' : 'Вход: учебный email (демо) · можно привязать Google с тем же адресом';
      mOrders.set(vm.stats.orders); mPaid.set(vm.stats.paid); mSpent.set(vm.stats.spent);
      noOrders.hidden = !vm.noOrders;
    }
  };
}
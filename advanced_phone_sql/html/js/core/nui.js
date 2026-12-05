'use strict';
/* ==========================================================================
   NUI bridge + event bus
   ========================================================================== */

const NUI = {
  inGame: typeof window.GetParentResourceName === 'function',
  resource: typeof window.GetParentResourceName === 'function' ? window.GetParentResourceName() : 'advanced_phone',
  handlers: {},

  async post(name, data) {
    if (!this.inGame) return window.Dev ? Dev.post(name, data || {}) : null;
    try {
      const res = await fetch(`https://${this.resource}/${name}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify(data || {}),
      });
      const text = await res.text();
      return text ? JSON.parse(text) : null;
    } catch (e) {
      return null;
    }
  },

  /** calls a server callback through the client */
  async server(name, data) {
    const res = await this.post('server', { name, data: data || {} });
    // expected answers (busy, unavailable, no money…) are shown in the UI; only log real problems
    if (res && res.error && res.error !== 'empty' && !NUI.expected.has(res.error)) console.warn('[xphone]', name, res.error);
    return res;
  },

  on(action, fn) { this.handlers[action] = fn; },

  expected: new Set([
    'busy', 'unavailable', 'invalid', 'invalid_number', 'airplane', 'no_signal', 'no_money', 'limit', 'taken',
    'wrong_login', 'invalid_username', 'short_password', 'not_found', 'rate_limited', 'self', 'too_far',
    'media_required', 'photo_required', 'wrong_password', 'not_enough', 'invalid_amount', 'too_large',
    'no_account', 'company', 'anonymous_disabled', 'company_closed', 'already_employee', 'offline',
    'ace_managed', 'cooldown', 'no_employees', 'already_taken', 'busy_self',
  ]),
};

window.addEventListener('message', e => {
  const msg = e.data;
  if (!msg || !msg.action) return;
  const fn = NUI.handlers[msg.action];
  if (fn) {
    try { fn(msg.data || {}); } catch (err) { console.error('[xphone]', msg.action, err); }
  }
});

/** tiny pub/sub used for server pushes and app-to-app events */
const Bus = {
  map: {},
  on(ev, fn) { (this.map[ev] = this.map[ev] || []).push(fn); return () => this.off(ev, fn); },
  off(ev, fn) { this.map[ev] = (this.map[ev] || []).filter(f => f !== fn); },
  emit(ev, data) { (this.map[ev] || []).slice().forEach(fn => { try { fn(data); } catch (e) { console.error('[xphone]', ev, e); } }); },
};

/** human readable error messages for server error codes */
function errorText(code) {
  const map = {
    invalid: t('Please check the entered data.'),
    invalid_number: t('This number does not exist.'),
    unavailable: t('The person you are calling is unavailable.'),
    busy: t('The line is busy.'),
    airplane: t('Airplane mode is on.'),
    no_signal: t('No signal.'),
    no_money: t('Not enough money.'),
    limit: t('Limit reached.'),
    taken: t('This name is already taken.'),
    wrong_login: t('Wrong username or password.'),
    invalid_username: t('Username can contain only letters, numbers, dots and underscores (3–20).'),
    short_password: t('Password must have at least 4 characters.'),
    not_found: t('Not found.'),
    rate_limited: t('Slow down a little.'),
    self: t('You cannot do that with your own number.'),
    too_far: t('The person is too far away.'),
    timeout: t('Server is not responding.'),
    media_required: t('Add a photo or video first.'),
    photo_required: t('Add at least one photo.'),
    wrong_password: t('Wrong password.'),
    not_enough: t('Not enough coins.'),
    invalid_amount: t('Invalid amount.'),
    disabled: t('This feature is disabled.'),
    too_large: t('The file is too large.'),
    upload_failed: t('The photo could not be uploaded.'),
    no_account: t('You are not logged in.'),
    server_error: t('Something went wrong.'),
    company: t('Use the Services app to contact companies.'),
    anonymous_disabled: t('This line does not accept anonymous calls.'),
    company_closed: t('Nobody is on duty right now. Try again later.'),
    already_employee: t('This person already works here.'),
    offline: t('The person must be on the server.'),
    ace_managed: t('This employee is managed by server permissions.'),
    forbidden: t('You do not have permission to do that.'),
    cooldown: t('Wait a moment before sending another request.'),
    no_employees: t('Nobody is on duty right now. Try again later.'),
    already_taken: t('Someone else already took this request.'),
    camera_unavailable: t('Camera unavailable'),
  };
  return map[code] || t('Something went wrong.');
}

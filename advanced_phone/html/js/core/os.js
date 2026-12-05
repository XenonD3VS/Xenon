'use strict';
/* ==========================================================================
   OS – state, app lifecycle, theme, status bar, battery, notifications
   ========================================================================== */

const OS = {
  booted: false,
  isOpen: false,
  locked: true,
  phone: {},
  settings: {},
  contacts: [],
  notifications: [],
  badges: {},
  apps: [],
  companies: [],
  config: {},
  battery: 100,
  charging: false,
  signal: 4,
  dead: false,
  flashlight: false,
  timeOffset: 0,
  gameTime: null,
  closedAt: 0,
  registry: {},
  running: {},
  active: null,
  backHandlers: [],

  /* --------------------------------------------------------------- time */
  now() {
    if (this.config.realTime === false && this.gameTime) {
      const d = new Date();
      d.setHours(this.gameTime.hour, this.gameTime.minute, Math.floor((Date.now() - this.gameTime.at) / 1000) % 60);
      return d;
    }
    return new Date();
  },
  unix() { return Math.floor(Date.now() / 1000) + this.timeOffset; },

  /* ---------------------------------------------------------- registry */
  registerApp(def) {
    def.statusBar = def.statusBar || 'auto';
    this.registry[def.id] = def;
  },
  appName(id) { const d = this.registry[id]; return d ? t(d.name) : id; },
  isAvailable(id) { return this.apps.some(a => a.id === id) && !!this.registry[id]; },
  isDefault(id) { const a = this.apps.find(x => x.id === id); return !!(a && a.default); },
  isInstalled(id) { return this.isAvailable(id) && (this.isDefault(id) || (this.settings.installed || []).includes(id)); },
  installedApps() { return this.apps.filter(a => this.isInstalled(a.id)).map(a => a.id); },

  /* ------------------------------------------------------------- boot */
  boot({ phone, config }) {
    this.config = config || {};
    this.phone = phone;
    this.settings = phone.settings || {};
    this.contacts = phone.contacts || [];
    this.notifications = phone.notifications || [];
    this.badges = phone.badges || {};
    this.apps = phone.apps || [];
    this.companies = phone.companies || [];
    this.battery = this.config.battery === false ? 100 : (phone.battery != null ? phone.battery : 100);
    this.timeOffset = (phone.serverTime || Math.floor(Date.now() / 1000)) - Math.floor(Date.now() / 1000);

    Fmt.cfg.numberFormat = this.config.numberFormat || Fmt.cfg.numberFormat;
    Fmt.cfg.dateLocale = this.config.dateLocale || 'cs-CZ';
    Fmt.cfg.currency = this.config.currency || 'USD';
    Fmt.cfg.use24 = this.config.use24 !== false;
    I18N.lang = this.config.locale || 'cs';
    I18N.dict = window['I18N_' + I18N.lang.toUpperCase()] || {};
    document.documentElement.lang = I18N.lang;

    Sound.volume = this.settings.volume != null ? this.settings.volume : 0.6;
    resize();
    this.applyTheme();
    Shell.build();
    this.locked = true;
    $('#screen').classList.add('is-locked');
    Shell.renderLock();
    Shell.renderHome();
    StatusBar.update();
    if (!this.isOpen) $('#phone').classList.add('parked');
    this.booted = true;
    Bus.emit('boot');
  },

  /* --------------------------------------------------------- open/close */
  open() {
    if (!this.booted) return;
    Sound.init();
    if (Sound.ctx && Sound.ctx.state === 'suspended') Sound.ctx.resume();
    const wasClosedLong = Date.now() - this.closedAt > 30000;
    if (wasClosedLong && !this.locked && !Calls.active) this.lock(true);
    this.isOpen = true;
    clearTimeout(this.parkTimer);
    $('#phone').classList.remove('parked');
    $('#phone').classList.add('open');
    StatusBar.update();
    $('#phone').classList.remove('peek');
    Peek.clear();
    Shell.updateDead();
    if (this.locked) Shell.prepareUnlock();
    if (!this.settings.setupDone && !this.dead) Shell.setup();
    Bus.emit('open');
  },

  close() {
    this.isOpen = false;
    this.closedAt = Date.now();
    $('#phone').classList.remove('open');
    // once it has slid away the closed phone stops painting (lock screen animations, clock…)
    clearTimeout(this.parkTimer);
    this.parkTimer = setTimeout(() => { if (!this.isOpen) $('#phone').classList.add('parked'); }, 700);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    Shell.closePanels();
    Bus.emit('close');
  },

  requestClose() { NUI.post('close'); },

  lock(silent) {
    this.locked = true;
    $('#screen').classList.add('is-locked');
    Shell.renderLock();
    $('#lock').classList.remove('hidden', 'unlocking');
    if (!silent) Sound.ui('lock');
    StatusBar.update();
  },

  unlock() {
    if (!this.locked) return;
    this.locked = false;
    $('#screen').classList.remove('is-locked');
    Sound.ui('unlock');
    const lock = $('#lock');
    lock.classList.add('unlocking');
    $('#wallpaper').classList.remove('zoomed');
    setTimeout(() => { if (!this.locked) lock.classList.add('hidden'); }, 450);
    const home = $('#home');
    if (!this.active) {
      home.classList.add('behind');
      requestAnimationFrame(() => requestAnimationFrame(() => home.classList.remove('behind')));
    }
    StatusBar.update();
    Bus.emit('unlock');
    const pending = this._afterUnlock;
    this._afterUnlock = null;
    if (pending) setTimeout(pending, 200);
  },

  /** runs fn now, or after the user unlocks */
  whenUnlocked(fn) {
    if (!this.locked) return fn();
    this._afterUnlock = fn;
    Shell.prepareUnlock(true);
  },

  /* ------------------------------------------------------- apps runtime */
  activeAppEl() { return this.active && this.running[this.active] ? this.running[this.active].el : null; },

  openApp(id, params, origin) {
    if (this.dead) return;
    const def = this.registry[id];
    if (!def || !this.isInstalled(id)) return;
    if (this.locked) return this.whenUnlocked(() => this.openApp(id, params, origin));
    Shell.closePanels();
    Shell.exitEdit();

    if (this.active === id) {
      const run = this.running[id];
      if (params && run.instance && run.instance.resume) run.instance.resume(params);
      return;
    }
    if (this.active) this.hideApp(this.active, true);

    let run = this.running[id];
    let fresh = false;
    if (!run) {
      const el = h('div.app#app-' + id);
      $('#apps').appendChild(el);
      run = this.running[id] = { el, def };
      fresh = true;
      try {
        run.instance = def.create(el, params || {}) || {};
      } catch (e) {
        console.error('[xphone] app crash', id, e);
        run.instance = {};
      }
    }
    const el = run.el;
    el.classList.remove('background', 'closing');
    this.active = id;

    // zoom out of the icon
    const rect = origin ? origin.getBoundingClientRect() : Shell.iconRect(id);
    const scr = $('#screen').getBoundingClientRect();
    if (rect && rect.width) {
      const s = rect.width / scr.width;
      const dx = rect.left + rect.width / 2 - (scr.left + scr.width / 2);
      const dy = rect.top + rect.height / 2 - (scr.top + scr.height / 2);
      el.style.transition = 'none';
      el.style.transform = `translate(${dx / OSScale()}px, ${dy / OSScale()}px) scale(${s})`;
      el.style.opacity = '0';
      el.style.borderRadius = '120px';
      el.getBoundingClientRect();
      el.style.transition = '';
      el.classList.add('opening');
      el.style.transform = '';
      el.style.opacity = '';
      el.style.borderRadius = '';
      setTimeout(() => el.classList.remove('opening'), 500);
    }
    $('#home').classList.add('behind');
    if (!fresh && params && run.instance.resume) run.instance.resume(params);
    else if (!fresh && run.instance.onShow) run.instance.onShow();
    if (this.badges[id] && def.clearBadgeOnOpen) this.setBadge(id, 0);
    StatusBar.update();
    Bus.emit('app:open', id);
  },

  hideApp(id, instant) {
    const run = this.running[id];
    if (!run) return;
    run.el.classList.add('background');
    run.el.classList.remove('opening', 'closing', 'sheet-behind');
    run.instance.onHide && run.instance.onHide();
    if (instant) return;
  },

  goHome() {
    $$('#overlay-layer > *').forEach(o => o.remove());
    if (!this.active) { Shell.scrollHome(0); return; }
    const id = this.active;
    const run = this.running[id];
    this.active = null;
    const el = run.el;
    el.classList.remove('sheet-behind');
    const rect = Shell.iconRect(id);
    const scr = $('#screen').getBoundingClientRect();
    el.classList.add('closing');
    if (rect && rect.width) {
      const s = rect.width / scr.width;
      const dx = rect.left + rect.width / 2 - (scr.left + scr.width / 2);
      const dy = rect.top + rect.height / 2 - (scr.top + scr.height / 2);
      el.style.transform = `translate(${dx / OSScale()}px, ${dy / OSScale()}px) scale(${s})`;
      el.style.borderRadius = '120px';
    } else {
      el.style.transform = 'scale(.6)';
    }
    el.style.opacity = '0';
    $('#home').classList.remove('behind');
    setTimeout(() => {
      if (this.active === id) return;
      el.classList.remove('closing');
      el.classList.add('background');
      el.style.transform = el.style.opacity = el.style.borderRadius = '';
      run.instance.onHide && run.instance.onHide();
    }, 460);
    StatusBar.update();
    Bus.emit('app:close', id);
  },

  /** force-quit (e.g. after logout) */
  killApp(id) {
    const run = this.running[id];
    if (!run) return;
    if (this.active === id) this.active = null;
    run.instance.destroy && run.instance.destroy();
    run.el.remove();
    delete this.running[id];
    $('#home').classList.remove('behind');
    StatusBar.update();
  },

  pushBack(fn, el) { this.backHandlers.push({ fn, el }); },

  /* ------------------------------------------------------------ settings */
  saveSettings(patch) {
    Object.assign(this.settings, patch);
    NUI.server('settings:save', patch);
    NUI.post('settings', patch);
    if ('darkMode' in patch || 'wallpaper' in patch || 'frameColor' in patch || 'brightness' in patch) this.applyTheme();
    if ('volume' in patch) Sound.volume = patch.volume;
    if ('phoneSize' in patch) resize();
    StatusBar.update();
    Bus.emit('settings', patch);
  },

  async applyTheme() {
    const phone = $('#phone');
    phone.classList.toggle('dark', !!this.settings.darkMode);
    const frame = $('#frame');
    frame.className = 'frame frame-' + (this.settings.frameColor || 'titanium');
    const wp = $('#wallpaper');
    const w = this.settings.wallpaper || 'aurora';
    if (/^(https?|xmedia):\/\//.test(w)) {
      wp.className = 'wallpaper' + (wp.classList.contains('zoomed') ? ' zoomed' : '');
      wp.style.backgroundImage = `url("${await Media.resolve(w)}")`;
    } else {
      wp.style.backgroundImage = '';
      wp.className = 'wallpaper wp-' + w + (wp.classList.contains('zoomed') ? ' zoomed' : '');
    }
    $('#dim').style.opacity = String((1 - (this.settings.brightness != null ? this.settings.brightness : 1)) * 0.75);
  },

  /* ------------------------------------------------------------ contacts */
  findContact(number) {
    if (!number) return null;
    const n = String(number).replace(/\D/g, '');
    return this.contacts.find(c => c.number === n) || null;
  },
  contactName(number) {
    if (!number) return t('Unknown');
    const c = this.findContact(number);
    if (c) return c.name;
    const dial = String(number).replace(/\D/g, '');
    const comp = this.companies.find(x => String(x.number || '').replace(/\D/g, '') === dial);
    if (comp) return comp.name;
    return Fmt.number(number);
  },
  async reloadContacts() {
    const list = await NUI.server('contacts:get');
    if (Array.isArray(list)) this.contacts = list;
    Bus.emit('contacts');
  },

  /* ------------------------------------------------------------- badges */
  setBadge(app, n) {
    this.badges[app] = Math.max(0, n || 0);
    Shell.updateBadges();
  },
  addBadge(app, delta) { this.setBadge(app, (this.badges[app] || 0) + delta); },

  /* ------------------------------------------------------- notifications */
  notify(n) {
    if (!n) return;
    n.created_at = n.created_at || this.unix();
    n.app = n.app || 'system';
    const disabled = (this.settings.disabledNotifications || {})[n.app];
    if (n.id != null || n.persistLocal) {
      this.notifications.unshift(n);
      if (this.notifications.length > 80) this.notifications.length = 80;
    }
    Shell.renderNotifications();
    if (disabled) return;

    const def = this.registry[n.app];
    const suppressed = this.isOpen && !this.locked && this.active === n.app && def && def.suppress && def.suppress(n);
    if (suppressed) return;

    if (!n.silent) Sound.notify(this.settings.notificationTone);
    if (!this.isOpen) { Peek.show(n); return; }
    if (this.settings.dnd) return;
    if (!this.locked) Shell.banner(n);
    else Shell.pulseLock();
  },

  openNotification(n) {
    Shell.closePanels();
    const map = {
      messages: () => this.openApp('messages', n.data && n.data.conversationId ? { conversationId: n.data.conversationId } : {}),
      phone: () => this.openApp('phone', { tab: 'recents' }),
      mail: () => this.openApp('mail', n.data && n.data.id ? { mailId: n.data.id } : {}),
      services: () => this.openApp('services', n.data || {}),
    };
    if (map[n.app]) map[n.app]();
    else if (this.registry[n.app]) this.openApp(n.app, n.data || {});
    if (n.id) this.dismissNotification(n);
  },

  dismissNotification(n) {
    this.notifications = this.notifications.filter(x => x !== n);
    if (n.id) NUI.server('notifications:clear', { id: n.id });
    Shell.renderNotifications();
  },

  clearNotifications(app) {
    this.notifications = app ? this.notifications.filter(x => x.app !== app) : [];
    NUI.server('notifications:clear', app ? { app } : {});
    Shell.renderNotifications();
  },

  setFlashlight(v) {
    this.flashlight = !!v;
    NUI.post('flashlight', { value: this.flashlight });
    Bus.emit('flashlight', this.flashlight);
  },
};

function OSScale() {
  const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scale'));
  return v || 1;
}

/* ==========================================================================
   Status bar
   ========================================================================== */
const StatusBar = {
  override: null,

  /** which text color the current screen needs */
  mode() {
    if (this.override) return this.override;
    if (Calls.screenVisible) return 'light';
    if (OS.locked || !OS.active) return 'light';
    const def = OS.registry[OS.active];
    if (def.statusBar === 'light' || def.statusBar === 'dark') return def.statusBar;
    return OS.settings.darkMode ? 'light' : 'dark';
  },

  update() {
    const sb = $('#statusbar');
    if (!sb) return;
    const mode = this.mode();
    sb.classList.toggle('dark-content', mode === 'dark');
    $('#home-indicator').classList.toggle('dark-content', mode === 'dark');
    $('#home-indicator').classList.toggle('hidden', OS.locked || !OS.active || Calls.screenVisible);
    const left = $('.sb-left', sb);
    left.textContent = OS.locked && !Calls.active ? (OS.settings.carrierName || 'Xenon') : Fmt.clock(OS.now());
    left.classList.toggle('sb-carrier', OS.locked && !Calls.active);

    const right = $('.sb-right', sb);
    const bars = OS.settings.airplane ? 0 : OS.signal;
    const bat = Math.round(OS.battery);
    const lvlCls = OS.charging ? 'charging' : bat <= 20 ? 'low' : OS.settings.lowPower ? 'lowpower' : '';
    right.innerHTML = '';
    if (OS.settings.airplane) right.appendChild(h('span.sb-plane', { html: iconHTML('airplane', 16) }));
    else right.appendChild(h('div.sb-signal', [1, 2, 3, 4].map(i => h('i' + (i <= bars ? '.on' : '')))));
    if (OS.settings.wifi && !OS.settings.airplane) right.appendChild(h('span', { html: iconHTML('wifi', 17), style: { marginTop: '-1px' } }));
    if (OS.config.battery === false) return;   // battery off: no battery in the status bar
    right.appendChild(h('div.sb-battery' + (lvlCls ? '.' + lvlCls : ''),
      OS.settings.batteryPercent !== false ? h('span', bat) : null,
      h('div.shell', h('div.level', { style: { width: Math.max(4, bat) + '%' } }), OS.charging ? h('div.bolt', { html: iconHTML('bolt', 10) }) : null)));
  },
};

/* ==========================================================================
   Peek – notifications shown on screen while the phone is closed
   ========================================================================== */
const Peek = {
  show(n, opts = {}) {
    const wrap = $('#peek');
    const el = h('div.peek' + (opts.call ? '.call' : ''),
      appIcon(n.app in APP_ICONS ? n.app : 'messages'),
      h('div.p-body',
        h('div.p-top', h('span', OS.appName(n.app)), h('span', opts.call ? '' : t('now'))),
        h('div.p-title', n.title || ''),
        n.content ? h('div.p-text', n.content) : null,
        opts.hint ? h('div.p-hint', opts.hint) : null));
    wrap.appendChild(el);
    while (wrap.children.length > 3) wrap.firstChild.remove();
    if (!opts.sticky) setTimeout(() => this.remove(el), 5200);
    return el;
  },
  remove(el) {
    if (!el || !el.parentNode) return;
    el.classList.add('out');
    setTimeout(() => el.remove(), 350);
  },
  clear() { $$('#peek .peek').forEach(e => this.remove(e)); },
};

/* ==========================================================================
   NUI message handlers
   ========================================================================== */
NUI.on('boot', data => OS.boot(data));
NUI.on('open', () => OS.open());
NUI.on('close', () => OS.close());
NUI.on('battery', d => {
  if (OS.config.battery === false) { OS.battery = 100; OS.charging = false; OS.dead = false; return; }
  const prev = OS.battery;
  const wasCharging = OS.charging;
  OS.battery = d.level;
  OS.charging = !!d.charging;
  OS.dead = OS.config.battery !== false && d.level <= 0;
  StatusBar.update();
  Shell.updateDead();
  if (OS.charging && !wasCharging && OS.booted) Island.flash('charging');
  if (!OS.charging && prev > 20 && d.level <= 20 && OS.booted) {
    OS.notify({ app: 'settings', title: t('Low battery'), content: t('{n} % of battery remaining', { n: d.level }), persistLocal: true });
  }
  Bus.emit('battery', d);
});
NUI.on('signal', d => { OS.signal = d.bars; StatusBar.update(); });
NUI.on('gameTime', d => { OS.gameTime = { hour: d.hour, minute: d.minute, at: Date.now() }; });
NUI.on('flashlight', d => { OS.flashlight = !!d.value; Bus.emit('flashlight', OS.flashlight); });
NUI.on('nearbyRing', d => Sound.nearbyRing(d));
NUI.on('camera', d => Bus.emit('camera', d));
NUI.on('focus', d => $('#phone').classList.toggle('no-focus', !d.value));
NUI.on('toast', d => {
  if (d.text === 'nophone') Peek.show({ app: 'settings', title: t('No phone'), content: t('You do not have a phone with you.') });
});
NUI.on('push', ({ event, payload }) => {
  switch (event) {
    case 'notification': OS.notify(payload); break;
    case 'badge': OS.addBadge(payload.app, payload.delta || 1); break;
    case 'services:companies': if (Array.isArray(payload)) OS.companies = payload; break;
    case 'services:status': (OS.companies || []).forEach(c => { if (payload && payload[c.id] != null) c.online = payload[c.id]; }); break;
  }
  Bus.emit(event, payload);
});

/* ==========================================================================
   Global input handling
   ========================================================================== */
document.addEventListener('focusin', e => {
  if (e.target.matches('input, textarea, [contenteditable]')) NUI.post('typing', { value: true });
});
document.addEventListener('focusout', e => {
  if (e.target.matches('input, textarea, [contenteditable]')) NUI.post('typing', { value: false });
});
document.addEventListener('keydown', e => {
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && OS.isOpen && !OS.locked && !OS.active && !e.target.matches('input, textarea, [contenteditable]')) {
    Shell.pageBy(e.key === 'ArrowRight' ? 1 : -1);
    return;
  }
  if (e.key === 'Escape') {
    e.preventDefault();
    if (OS.isOpen) OS.requestClose();
  }
});

/** phone size: Config.UI.Size (share of the screen height) × the player's own size from Settings */
function resize() {
  const ui = (OS.config && OS.config.ui) || {};
  const num = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Number(v) : d);
  const base = clamp(num(ui.size, 0.55), 0.25, 0.95);
  const own = ui.playerResize === false ? 1 : clamp(num(OS.settings && OS.settings.phoneSize, 1), 0.7, 1.3);
  const s = clamp((window.innerHeight * base * own) / 870, 0.2, 1.6);
  const root = document.documentElement.style;
  root.setProperty('--scale', s.toFixed(4));
  root.setProperty('--phone-right', clamp(num(ui.right, 2.5), 0, 40) + 'vw');
  root.setProperty('--phone-bottom', clamp(num(ui.bottom, 2.5), 0, 40) + 'vh');
  const peek = $('#peek');
  if (peek) peek.style.transform = `scale(${Math.min(1.2, s * 1.05).toFixed(3)})`;
}
window.addEventListener('resize', resize);
resize();

setInterval(() => {
  if (!OS.booted) return;
  if (OS.isOpen) StatusBar.update();
  Shell.tick();
  Bus.emit('tick');
}, 1000);

'use strict';
/* ==========================================================================
   Shell – lock screen, home screen, banners, notification & control center
   ========================================================================== */

const Shell = {
  editing: false,
  weather: null,

  build() {
    if ($('#lock').dataset.built) return;
    $('#lock').dataset.built = '1';
    $('#statusbar').append(h('div.sb-left'), h('div.sb-right'));
    $('#statusbar .sb-left').addEventListener('click', () => this.toggleNC());
    $('#statusbar .sb-right').addEventListener('click', () => this.toggleCC());
    $('#home-indicator').addEventListener('click', () => this.homeGesture());
    UI.onSwipe($('#home-indicator'), { up: () => this.homeGesture() });
    $('#island').addEventListener('click', () => Island.click());
    this.buildHome();
    this.buildCC();
    this.buildNC();
    this.fetchWeather();
    setInterval(() => this.fetchWeather(), 60000);
  },

  homeGesture() {
    if (Calls.screenVisible) { Calls.minimize(); return; }
    if (OS.locked) return;
    if (this.editing) return this.exitEdit();
    OS.goHome();
  },

  tick() {
    const now = OS.now();
    const time = Fmt.clock(now);
    $$('.lock-time').forEach(e => { if (e.textContent !== time) e.textContent = time; });
    const date = Fmt.longDate(now);
    $$('.lock-date').forEach(e => { if (e.textContent !== date) e.textContent = date; });
    if (OS.isOpen && !OS.active) $$('.live-clock').forEach(el => updateClockIcon(el, now));
    if (now.getSeconds() === 0) this.renderWidgets();
  },

  async fetchWeather() {
    const w = await NUI.post('world');
    if (w) { this.weather = w; this.renderWidgets(); Bus.emit('weather', w); }
  },

  closePanels() {
    $('#cc').classList.remove('open');
    $('#nc').classList.remove('open');
    const sp = $('.spotlight');
    if (sp) sp.remove();
  },

  updateDead() {
    $('#dead').classList.toggle('show', OS.dead);
  },

  /* ================================================================= LOCK */
  renderLock() {
    const lock = $('#lock');
    clear(lock);
    const pad = h('div.lock-padlock', { html: iconHTML(OS.locked ? 'lock-fill' : 'lock-open', 22) });
    lock.append(
      h('div.lock-top',
        pad,
        h('div.lock-date', Fmt.longDate(OS.now())),
        h('div.lock-time', Fmt.clock(OS.now())),
        h('div.lock-widgets#lock-widgets')),
      h('div.lock-notifs#lock-notifs'),
      h('div.lock-bottom',
        h('button.lock-btn#lock-flash' + (OS.flashlight ? '.on' : ''), { html: iconHTML('flashlight-fill', 22), onclick: e => { e.stopPropagation(); OS.setFlashlight(!OS.flashlight); } }),
        h('div.lock-hint', t('Swipe up to open')),
        h('button.lock-btn', { html: iconHTML('camera-fill', 22), onclick: e => { e.stopPropagation(); OS.unlockAnd(() => OS.openApp('camera')); } })));
    this.renderNotifications();
    this.renderWidgets();
    UI.onSwipe(lock, { up: () => this.tryUnlock() });
    lock.addEventListener('click', e => { if (e.target === lock || e.target.closest('.lock-top') || e.target.closest('.lock-hint')) this.tryUnlock(); });
    $('#wallpaper').classList.toggle('zoomed', false);
  },

  pulseLock() {
    const pad = $('#lock .lock-padlock');
    if (pad) { pad.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 400 }); }
  },

  /** shows Face ID when the phone is opened on the lock screen */
  prepareUnlock(force) {
    if (!OS.locked) return;
    const pad = $('#lock .lock-padlock');
    if (OS.settings.faceId !== false) {
      const face = h('div.faceid', { html: `<svg viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M4 16V10a6 6 0 0 1 6-6h6M40 4h6a6 6 0 0 1 6 6v6M52 40v6a6 6 0 0 1-6 6h-6M16 52h-6a6 6 0 0 1-6-6v-6"/><path d="M19 21v4M37 21v4M28 21v10h-3M21 38c4 3.5 10 3.5 14 0"/></svg>` });
      $('#screen').appendChild(face);
      setTimeout(() => {
        face.classList.add('ok');
        if (pad) pad.innerHTML = iconHTML('lock-open', 22);
        this.faceOk = true;
        setTimeout(() => face.remove(), 450);
        if (force) setTimeout(() => this.tryUnlock(), 300);
      }, 650);
    } else if (force) {
      this.tryUnlock();
    }
  },

  tryUnlock() {
    if (!OS.locked) return;
    if (OS.settings.passcode && !(OS.settings.faceId !== false && this.faceOk)) return this.passcode();
    this.faceOk = false;
    OS.unlock();
  },

  passcode() {
    if ($('.passcode')) return;
    let code = '';
    const len = String(OS.settings.passcode).length;
    const dots = h('div.dots', Array.from({ length: len }, () => h('i')));
    const el = h('div.passcode',
      h('h3', t('Enter Passcode')),
      dots,
      h('div.keypad', ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', ''].map((k, i) => {
        const letters = ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ', '', '+', ''][i];
        if (!k) return h('button.empty');
        return h('button', { onclick: () => press(k) }, h('span.n', k), letters ? h('span.l', letters) : null);
      })),
      h('div.pc-actions', h('button', { onclick: () => { el.remove(); $('#wallpaper').classList.remove('blurred'); } }, t('Cancel')), h('button', { onclick: () => { code = code.slice(0, -1); paint(); } }, t('Delete'))));
    const paint = () => $$('i', dots).forEach((d, i) => d.classList.toggle('on', i < code.length));
    const press = k => {
      Sound.ui('tap');
      code += k;
      paint();
      if (code.length >= len) {
        if (code === String(OS.settings.passcode)) {
          setTimeout(() => { el.remove(); $('#wallpaper').classList.remove('blurred'); OS.unlock(); }, 120);
        } else {
          dots.classList.add('shake');
          Sound.ui('error');
          setTimeout(() => { dots.classList.remove('shake'); code = ''; paint(); }, 450);
        }
      }
    };
    $('#wallpaper').classList.add('blurred');
    $('#screen').appendChild(el);
  },

  renderWidgets() {
    const wrap = $('#lock-widgets');
    if (wrap) {
      const w = this.weather;
      swap(wrap,
        w ? h('div.lock-widget', { html: iconHTML(Weather.icon(w.weather, w.hour), 16) }, `${Weather.temp(w)}°`) : null,
        OS.config.battery !== false ? h('div.lock-widget', { html: iconHTML(OS.charging ? 'bolt' : 'battery', 16) }, `${Math.round(OS.battery)} %`) : null,
        Clock && Clock.nextAlarmLabel() ? h('div.lock-widget', { html: iconHTML('alarm', 16) }, Clock.nextAlarmLabel()) : null);
    }
    const ww = $('#widget-weather');
    if (ww && this.weather) {
      const w = this.weather;
      const night = w.hour < 6 || w.hour >= 21;
      ww.className = 'widget widget-weather' + (night ? ' night' : '') + (['RAIN', 'THUNDER', 'CLOUDS', 'OVERCAST', 'FOGGY'].includes(w.weather) ? ' rain' : '');
      const tmp = Weather.temp(w);
      swap(ww,
        h('div.w-city', w.city || OS.config.city, icon('location', '', 11)),
        h('div.w-temp', `${tmp}°`),
        h('div.w-cond', h('span', { html: iconHTML(Weather.icon(w.weather, w.hour), 20) }), h('div', Weather.label(w.weather)), h('div.w-range', `${t('H')}:${tmp + 3}°  ${t('L')}:${tmp - 5}°`)),
        h('div.w-label', t('Weather')));
    }
    const wc = $('#widget-cal');
    if (wc) {
      const now = OS.now();
      const alarm = Clock && Clock.nextAlarmLabel();
      swap(wc,
        h('div.wc-day', now.toLocaleDateString(Fmt.cfg.dateLocale, { weekday: 'long' })),
        h('div.wc-num', now.getDate()),
        h('div.wc-events',
          alarm ? h('div.wc-event', h('i', { style: { background: '#ff9500' } }), h('div', h('b', t('Alarm')), h('span', alarm)))
            : h('div.wc-event', h('i'), h('div', h('b', t('No events')), h('span', now.toLocaleDateString(Fmt.cfg.dateLocale, { month: 'long', year: 'numeric' }))))),
        h('div.w-label', t('Calendar')));
    }
  },

  /* ======================================================= NOTIFICATIONS */
  notifEl(n, inList) {
    const el = h('div.notif', { onclick: () => OS.openNotification(n) },
      appIcon(APP_ICONS[n.app] ? n.app : 'settings'),
      h('div.n-body',
        h('div.n-top', h('div.n-title', n.title || OS.appName(n.app)), h('div.n-time', Fmt.ago(n.created_at))),
        n.content ? h('div.n-text', n.content) : null),
      inList ? h('button.n-close', { html: iconHTML('x', 12), onclick: e => { e.stopPropagation(); OS.dismissNotification(n); } }) : null);
    return el;
  },

  renderNotifications() {
    const lockList = $('#lock-notifs');
    if (lockList) {
      const items = OS.notifications.slice(0, 12);
      swap(lockList, items.map(n => this.notifEl(n, true)));
    }
    const nc = $('#nc-list');
    if (nc) {
      if (!OS.notifications.length) { swap(nc, h('div.nc-empty', t('No Older Notifications'))); return; }
      const groups = {};
      OS.notifications.forEach(n => { (groups[n.app] = groups[n.app] || []).push(n); });
      swap(nc, Object.keys(groups).map(app => [
        h('div.notif-group-head', h('span', OS.appName(app)), h('button', { onclick: () => OS.clearNotifications(app) }, t('Clear'))),
        groups[app].slice(0, 8).map(n => this.notifEl(n, true)),
      ]));
    }
  },

  banner(n) {
    const wrap = $('#banners');
    const el = this.notifEl(n, false);
    const remove = () => { if (!el.parentNode) return; el.classList.add('out'); setTimeout(() => el.remove(), 350); };
    UI.onSwipe(el, { up: remove });
    wrap.prepend(el);
    while (wrap.children.length > 2) wrap.lastChild.remove();
    setTimeout(remove, 4800);
  },

  buildNC() {
    const nc = $('#nc');
    nc.append(
      h('div.lock-top', h('div.lock-date', ''), h('div.lock-time', '')),
      h('div.nc-list#nc-list'));
    UI.onSwipe(nc, { up: () => nc.classList.remove('open') });
    nc.addEventListener('click', e => { if (e.target === nc || e.target.closest('.lock-top')) nc.classList.remove('open'); });
    this.renderNotifications();
  },

  toggleNC() {
    if (OS.locked && !OS.isOpen) return;
    $('#cc').classList.remove('open');
    $('#nc').classList.toggle('open');
    this.tick();
  },

  /* ====================================================== CONTROL CENTER */
  buildCC() {
    const cc = $('#cc');
    cc.addEventListener('click', e => { if (e.target === cc) cc.classList.remove('open'); });
    UI.onSwipe(cc, { up: () => cc.classList.remove('open') });
  },

  renderCC() {
    const cc = $('#cc');
    const s = OS.settings;
    const toggle = (key, extra) => () => { OS.saveSettings({ [key]: !OS.settings[key], ...(extra || {}) }); this.renderCC(); };
    const round = (glyph, on, color, onClick) => h('button.cc-round.' + color + (on ? '.on' : ''), { html: iconHTML(glyph, 22), onclick: e => { e.stopPropagation(); onClick(); } });
    const slider = (glyph, value, onChange) => {
      const fill = h('div.fill', { style: { height: value * 100 + '%' } });
      const el = h('div.cc-tile.h2.cc-slider', fill, h('span', { html: iconHTML(glyph, 24) }));
      const setFrom = e => {
        const r = el.getBoundingClientRect();
        const v = clamp(1 - (e.clientY - r.top) / r.height, 0, 1);
        fill.style.height = v * 100 + '%';
        onChange(v, false);
      };
      el.addEventListener('pointerdown', e => {
        el.setPointerCapture(e.pointerId);
        setFrom(e);
        const move = ev => setFrom(ev);
        const up = ev => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); setFrom(ev); onChange(parseFloat(fill.style.height) / 100, true); };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
      });
      return el;
    };
    const m = typeof Music !== 'undefined' ? Music.state() : null;
    swap(cc, h('div.cc-grid',
      h('div.cc-tile.w2.h2.cc-conn',
        round('airplane', s.airplane, 'orange', toggle('airplane')),
        round('antenna', !s.airplane, 'green', toggle('airplane')),
        round('wifi', s.wifi && !s.airplane, 'blue', toggle('wifi')),
        round('bluetooth', s.bluetooth, 'blue', toggle('bluetooth'))),
      h('div.cc-tile.w2.h2.cc-music',
        h('div', h('div.m-title', m && m.station ? m.station.name : t('Not Playing')), h('div.m-sub', m && m.station ? m.station.genre : t('Music'))),
        h('div.m-ctrl',
          h('button', { html: iconHTML('backward', 26), onclick: e => { e.stopPropagation(); typeof Music !== 'undefined' && Music.prev(); this.renderCC(); } }),
          h('button', { html: iconHTML(m && m.playing ? 'pause' : 'play', 30), onclick: e => { e.stopPropagation(); typeof Music !== 'undefined' && Music.toggle(); this.renderCC(); } }),
          h('button', { html: iconHTML('forward', 26), onclick: e => { e.stopPropagation(); typeof Music !== 'undefined' && Music.next(); this.renderCC(); } }))),
      h('div.cc-tile' + (s.silent ? '.on' : ''), { html: iconHTML(s.silent ? 'bell-off' : 'bell-fill', 26), onclick: toggle('silent') }),
      h('div.cc-tile' + (OS.flashlight ? '.on' : ''), { html: iconHTML('flashlight-fill', 26), onclick: () => { OS.setFlashlight(!OS.flashlight); this.renderCC(); } }),
      slider('sun-fill', s.brightness != null ? s.brightness : 1, (v, done) => {
        OS.settings.brightness = Math.max(0.15, v);
        $('#dim').style.opacity = String((1 - OS.settings.brightness) * 0.75);
        if (done) OS.saveSettings({ brightness: OS.settings.brightness });
      }),
      slider('volume', s.volume != null ? s.volume : 0.6, (v, done) => {
        Sound.volume = v;
        if (done) { OS.saveSettings({ volume: v }); Sound.ui('tap'); }
      }),
      h('div.cc-tile.w2.cc-focus' + (s.dnd ? '.on' : ''), { onclick: toggle('dnd') },
        h('div.cc-round', { html: iconHTML('moon', 20), style: { background: s.dnd ? '#5e5ce6' : '' } }), h('span', s.dnd ? t('Do Not Disturb') : t('Focus'))),
      h('div.cc-tile', { html: iconHTML('timer', 26), onclick: () => OS.openApp('clock', { tab: 'timer' }) }),
      h('div.cc-tile', { html: iconHTML('calculator', 26), onclick: () => OS.openApp('calculator') }),
      OS.config.battery !== false ? h('div.cc-tile' + (s.lowPower ? '.on' : ''), { html: iconHTML('battery', 26), onclick: () => { toggle('lowPower')(); NUI.post('battery', { lowPower: OS.settings.lowPower }); } }) : null,
      h('div.cc-tile', { html: iconHTML('camera-fill', 26), onclick: () => OS.openApp('camera') })));
  },

  toggleCC() {
    const cc = $('#cc');
    $('#nc').classList.remove('open');
    if (!cc.classList.contains('open')) this.renderCC();
    cc.classList.toggle('open');
  },

  /* ================================================================ HOME */
  buildHome() {
    const home = $('#home');
    home.append(
      h('button.edit-done', { onclick: () => this.exitEdit() }, t('Done')),
      h('div.home-pages#home-pages'),
      h('div.page-dots#page-dots'),
      h('div.home-search', { onclick: () => this.spotlight() }, icon('search', '', 13), t('Search')),
      h('div.dock#dock'));
    const wrap = $('#home-pages');
    wrap.addEventListener('scroll', debounce(() => this.updateDots(), 60), { passive: true });

    // a mouse cannot swipe: wheel, drag, page dots and arrow keys switch pages too
    let wheelLock = 0;
    wrap.addEventListener('wheel', e => {
      if (this.editing) return;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(d) < 3) return;
      e.preventDefault();
      if (Date.now() < wheelLock) return;
      wheelLock = Date.now() + 420;
      this.pageBy(d > 0 ? 1 : -1);
    }, { passive: false });

    let drag = null;
    wrap.addEventListener('pointerdown', e => {
      if (this.editing || e.button !== 0 || e.pointerType === 'touch') return;
      drag = { x: e.clientX, y: e.clientY, left: wrap.scrollLeft, moved: false };
    });
    window.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
        drag.moved = true;
        wrap.classList.add('dragging');
      }
      wrap.scrollLeft = drag.left - dx / OSScale();
    });
    window.addEventListener('pointerup', e => {
      if (!drag) return;
      const d = drag;
      drag = null;
      if (!d.moved) return;
      wrap.classList.remove('dragging');
      const w = wrap.clientWidth || 1;
      const dx = (e.clientX - d.x) / OSScale();
      let page = Math.round(d.left / w);
      if (dx < -w * 0.12) page++; else if (dx > w * 0.12) page--;
      this.scrollHome(clamp(page, 0, wrap.children.length - 1));
      // the click that ends a drag must not open a widget
      const stop = ev => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', stop, true), 60);
    });
  },

  homePage() { const wrap = $('#home-pages'); return Math.round(wrap.scrollLeft / (wrap.clientWidth || 1)); },
  pageBy(d) {
    const wrap = $('#home-pages');
    this.scrollHome(clamp(this.homePage() + d, 0, wrap.children.length - 1));
  },

  normalizeLayout() {
    const installed = OS.installedApps();
    let dock = (OS.settings.dock || OS.config.dock || []).filter(id => installed.includes(id)).slice(0, 4);
    let pages = (OS.settings.layout || [[]]).map(p => p.filter(id => installed.includes(id) && !dock.includes(id)));
    const seen = new Set(dock);
    pages = pages.map(p => p.filter(id => (seen.has(id) ? false : (seen.add(id), true))));
    installed.forEach(id => {
      if (seen.has(id)) return;
      let target = pages.find((p, i) => p.length < this.capacity(i));
      if (!target) { target = []; pages.push(target); }
      target.push(id);
      seen.add(id);
    });
    pages = pages.filter((p, i) => p.length || i === 0);
    return { pages, dock };
  },

  capacity(page) { return page === 0 ? 16 : 24; },

  cell(id, inDock) {
    const ic = appIcon(id);
    const cell = h('div.home-cell', { dataset: { app: id } }, ic, h('span.label', OS.appName(id)));
    const n = OS.badges[id];
    if (n) cell.appendChild(h('span.badge', n > 99 ? '99+' : n));
    if (!OS.isDefault(id)) cell.appendChild(h('button.remove-btn', { onclick: e => { e.stopPropagation(); this.uninstall(id); } }));
    let timer, moved = false, sx = 0, sy = 0;
    ic.addEventListener('pointerdown', e => {
      moved = false; sx = e.clientX; sy = e.clientY;
      if (this.editing) { this.startDrag(e, cell, id); return; }
      timer = setTimeout(() => { timer = null; this.enterEdit(); Sound.ui('tap'); }, 520);
    });
    ic.addEventListener('pointermove', e => { if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 8) { moved = true; clearTimeout(timer); } });
    ic.addEventListener('pointerup', () => {
      if (timer) { clearTimeout(timer); timer = null; if (!moved && !this.editing) OS.openApp(id, null, ic); }
    });
    ic.addEventListener('pointerleave', () => { clearTimeout(timer); });
    return cell;
  },

  renderHome() {
    const { pages, dock } = this.normalizeLayout();
    this.layout = { pages, dock };
    const wrap = $('#home-pages');
    const scrollLeft = wrap.scrollLeft;
    clear(wrap);
    pages.forEach((p, i) => {
      const page = h('div.home-page', { dataset: { page: i } });
      if (i === 0 && OS.settings.widgets !== false) {
        page.append(
          h('div.widget.widget-weather#widget-weather', { onclick: () => OS.openApp('weather') }),
          h('div.widget.widget-cal#widget-cal', { onclick: () => OS.openApp('clock', { tab: 'alarm' }) }));
      }
      p.forEach(id => page.appendChild(this.cell(id)));
      wrap.appendChild(page);
    });
    swap($('#dock'), dock.map(id => this.cell(id, true)));
    wrap.scrollLeft = scrollLeft;
    this.renderWidgets();
    this.updateDots();
  },

  updateDots() {
    const wrap = $('#home-pages');
    const n = wrap.children.length;
    const cur = Math.round(wrap.scrollLeft / (wrap.clientWidth || 1));
    swap($('#page-dots'), n > 1 ? Array.from({ length: n }, (_, i) => h('i' + (i === cur ? '.on' : ''), { onclick: () => this.scrollHome(i) })) : null);
  },

  scrollHome(page) { $('#home-pages').scrollTo({ left: page * $('#home-pages').clientWidth }); },

  iconRect(id) {
    if (OS.locked) return null;
    const el = $(`#home .home-cell[data-app="${id}"] .app-icon`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const pages = $('#home-pages').getBoundingClientRect();
    if (!el.closest('.dock') && (r.left < pages.left - 2 || r.right > pages.right + 2)) return null;
    return r;
  },

  updateBadges() {
    $$('#home .home-cell').forEach(cell => {
      const id = cell.dataset.app;
      const n = OS.badges[id];
      let b = $('.badge', cell);
      if (!n) { b && b.remove(); return; }
      if (!b) { b = h('span.badge'); cell.appendChild(b); }
      b.textContent = n > 99 ? '99+' : n;
    });
    Bus.emit('badges');
  },

  enterEdit() {
    if (this.editing) return;
    this.editing = true;
    $('#home').classList.add('editing');
  },

  exitEdit() {
    if (!this.editing) return;
    this.editing = false;
    $('#home').classList.remove('editing');
  },

  async uninstall(id) {
    const ok = await UI.confirm(t('Remove “{app}”?', { app: OS.appName(id) }), t('Removing the app will keep its data on the server.'), t('Remove'), true);
    if (!ok) return;
    OS.killApp(id);
    const installed = (OS.settings.installed || []).filter(x => x !== id);
    const layout = this.layout.pages.map(p => p.filter(x => x !== id));
    const dock = this.layout.dock.filter(x => x !== id);
    OS.saveSettings({ installed, layout, dock });
    this.renderHome();
    Bus.emit('installed');
  },

  install(id) {
    const installed = [...new Set([...(OS.settings.installed || []), id])];
    OS.settings.installed = installed;
    const { pages, dock } = this.normalizeLayout();
    OS.saveSettings({ installed, layout: pages, dock });
    this.renderHome();
    Bus.emit('installed');
  },

  /* drag & drop in edit mode */
  startDrag(e, cell, id) {
    e.preventDefault();
    const ic = $('.app-icon', cell);
    const scr = $('#screen').getBoundingClientRect();
    const scale = OSScale();
    const r = ic.getBoundingClientRect();
    const ghost = ic.cloneNode(true);
    ghost.classList.add('drag-ghost');
    $('#screen').appendChild(ghost);
    const offX = e.clientX - r.left, offY = e.clientY - r.top;
    const place = ev => {
      ghost.style.left = (ev.clientX - offX - scr.left) / scale + 'px';
      ghost.style.top = (ev.clientY - offY - scr.top) / scale + 'px';
    };
    place(e);
    cell.classList.add('dragging');
    let target = null, edgeTimer = null;
    const move = ev => {
      place(ev);
      ghost.style.display = 'none';
      const under = document.elementFromPoint(ev.clientX, ev.clientY);
      ghost.style.display = '';
      $$('.drop-before').forEach(x => x.classList.remove('drop-before'));
      target = under ? under.closest('.home-cell') : null;
      const pageEl = under ? under.closest('.home-page, .dock') : null;
      if (target && target !== cell) target.classList.add('drop-before');
      else if (pageEl) target = pageEl;
      // flip pages near the edges
      const rel = (ev.clientX - scr.left) / scr.width;
      if ((rel < 0.06 || rel > 0.94) && !edgeTimer) {
        edgeTimer = setTimeout(() => {
          edgeTimer = null;
          const wrap = $('#home-pages');
          const cur = Math.round(wrap.scrollLeft / wrap.clientWidth);
          let next = cur + (rel > 0.5 ? 1 : -1);
          if (next >= wrap.children.length && rel > 0.5) {
            this.layout.pages.push([]);
            wrap.appendChild(h('div.home-page', { dataset: { page: wrap.children.length } }));
          }
          next = clamp(next, 0, wrap.children.length - 1);
          this.scrollHome(next);
        }, 650);
      } else if (rel >= 0.06 && rel <= 0.94 && edgeTimer) { clearTimeout(edgeTimer); edgeTimer = null; }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      clearTimeout(edgeTimer);
      ghost.remove();
      cell.classList.remove('dragging');
      $$('.drop-before').forEach(x => x.classList.remove('drop-before'));
      if (!target || target === cell) return;
      const L = this.layout;
      const removeFrom = arr => { const i = arr.indexOf(id); if (i >= 0) arr.splice(i, 1); };
      L.pages.forEach(removeFrom);
      removeFrom(L.dock);
      if (target.classList.contains('home-cell')) {
        const tid = target.dataset.app;
        const inDock = !!target.closest('.dock');
        const arr = inDock ? L.dock : L.pages[+target.closest('.home-page').dataset.page];
        arr.splice(arr.indexOf(tid), 0, id);
        if (inDock && L.dock.length > 4) L.pages[0].push(L.dock.pop());
      } else if (target.classList.contains('dock')) {
        if (L.dock.length < 4) L.dock.push(id); else L.pages[0].push(id);
      } else {
        L.pages[+target.dataset.page].push(id);
      }
      // overflowing pages push their last apps forward
      for (let i = 0; i < L.pages.length; i++) {
        while (L.pages[i].length > this.capacity(i)) {
          if (!L.pages[i + 1]) L.pages.push([]);
          L.pages[i + 1].unshift(L.pages[i].pop());
        }
      }
      OS.saveSettings({ layout: L.pages.filter((p, i) => p.length || i === 0), dock: L.dock });
      this.renderHome();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  },

  /* ============================================================ SPOTLIGHT */
  spotlight() {
    const results = h('div');
    const input = h('input', { placeholder: t('Search'), oninput: () => render(input.value.trim().toLowerCase()) });
    const el = h('div.spotlight',
      h('div.flex.gap8', h('div.sp-input.flex1', icon('search', '', 18), input), h('button.sp-cancel', { onclick: () => el.remove() }, t('Cancel'))),
      results);
    const render = q => {
      const apps = OS.installedApps().filter(id => !q || OS.appName(id).toLowerCase().includes(q)).slice(0, 8);
      const contacts = q ? OS.contacts.filter(c => c.name.toLowerCase().includes(q) || c.number.includes(q)).slice(0, 6) : [];
      swap(results,
        apps.length ? [h('h5', q ? t('Apps') : t('Siri Suggestions')), h('div.sp-apps', apps.map(id => h('div.home-cell', { onclick: () => { el.remove(); OS.openApp(id); } }, appIcon(id), h('span.label', OS.appName(id)))))] : null,
        contacts.length ? [h('h5', t('Contacts')), contacts.map(c => h('div.sp-row', { onclick: () => { el.remove(); OS.openApp('phone', { contact: c.id }); } }, UI.avatar(c.name, c.avatar, 38), h('div', h('div', { style: { fontWeight: 600 } }, c.name), h('div', { style: { opacity: 0.6, fontSize: '14px' } }, Fmt.number(c.number)))))] : null);
    };
    render('');
    $('#home').appendChild(el);
    setTimeout(() => input.focus(), 50);
  },

  /* ================================================================ SETUP */
  setup() {
    if ($('.setup')) return;
    const state = { name: OS.phone.name || '', dark: OS.settings.darkMode !== false, passcode: '' };
    const el = h('div.setup');
    $('#screen').appendChild(el);
    const hellos = ['Ahoj', 'Hello', 'Hola', 'Bonjour', 'Hallo', 'Ciao', 'Cześć', 'こんにちは'];
    let hi = 0, helloTimer;
    const step0 = () => {
      const word = h('div.hello', hellos[0]);
      swap(el, word, h('div.s-hint', t('Tap to set up')));
      helloTimer = setInterval(() => {
        hi = (hi + 1) % hellos.length;
        word.style.animation = 'none'; word.getBoundingClientRect(); word.style.animation = '';
        word.textContent = hellos[hi];
      }, 1800);
      el.onclick = () => { clearInterval(helloTimer); el.onclick = null; step1(); };
    };
    const step1 = () => {
      const input = h('input.s-input', { placeholder: t('First and last name'), value: state.name, maxLength: 40 });
      swap(el, h('div.s-step',
        h('div', { html: iconHTML('person-circle', 64), style: { color: '#0a84ff' } }),
        h('h2', t('What’s your name?')),
        h('p', t('Your name will be shown to people you call and message.')),
        input,
        h('div.s-btns', h('button.btn', { onclick: () => { if (!input.value.trim()) return input.focus(); state.name = input.value.trim(); step2(); } }, t('Continue')))));
      setTimeout(() => input.focus(), 300);
    };
    const step2 = () => {
      const mode = (dark) => h('div.s-mode' + (state.dark === dark ? '.on' : ''), { onclick: () => { state.dark = dark; step2(); } },
        h('div.prev', { style: { background: dark ? 'linear-gradient(180deg,#1c1c1e,#000)' : 'linear-gradient(180deg,#fff,#e5e5ea)' } }),
        h('span', dark ? t('Dark') : t('Light')), h('div.check', state.dark === dark ? icon('check', '', 14) : null));
      swap(el, h('div.s-step',
        h('div', { html: iconHTML('sun-fill', 58), style: { color: '#ffd60a' } }),
        h('h2', t('Appearance')),
        h('p', t('Choose how your phone looks. You can change it later in Settings.')),
        h('div.s-modes', mode(false), mode(true)),
        h('div.s-btns', h('button.btn', { onclick: step3 }, t('Continue')))));
    };
    const step3 = () => {
      let code = '';
      const dots = h('div.dots', { style: { display: 'flex', gap: '20px', margin: '30px 0' } }, Array.from({ length: 4 }, () => h('i', { style: { width: '13px', height: '13px', borderRadius: '50%', border: '1.5px solid #fff' } })));
      const paint = () => $$('i', dots).forEach((d, i) => { d.style.background = i < code.length ? '#fff' : 'none'; });
      swap(el, h('div.s-step',
        h('div', { html: iconHTML('lock-fill', 52) }),
        h('h2', t('Create a Passcode')),
        h('p', t('Optional. Face ID will unlock the phone for you.')),
        dots,
        h('div.keypad', ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k => k ? h('button', { style: { width: '70px', height: '70px' }, onclick: () => {
          if (k === '⌫') code = code.slice(0, -1); else if (code.length < 4) code += k;
          paint();
          if (code.length === 4) { state.passcode = code; setTimeout(finish, 250); }
        } }, h('span.n', { style: { fontSize: '30px' } }, k)) : h('button.empty'))),
        h('div.s-btns', { style: { marginBottom: '40px' } }, h('button.btn.plain', { onclick: finish }, t('Skip')))));
    };
    const finish = async () => {
      swap(el, h('div.s-step', { style: { justifyContent: 'center', paddingTop: 0 } },
        h('div', { html: iconHTML('check-circle', 76), style: { color: '#30d158' } }),
        h('h2', t('Welcome, {name}!', { name: state.name.split(' ')[0] })),
        h('p', t('Your number is {n}', { n: Fmt.number(OS.phone.number) }))));
      const res = await NUI.server('phone:setName', { name: state.name, updateEmail: true });
      if (res && res.name) { OS.phone.name = res.name; OS.phone.email = res.email; }
      OS.saveSettings({ setupDone: true, darkMode: state.dark, passcode: state.passcode || false });
      setTimeout(() => { el.style.transition = 'opacity .5s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 500); }, 1600);
    };
    step0();
  },
};

OS.unlockAnd = fn => OS.whenUnlocked(fn);

/* ==========================================================================
   Dynamic Island
   ========================================================================== */
const Island = {
  mode: 'idle',
  flashTimer: null,

  render() {
    const el = $('#island');
    if (!el) return;
    if (this.flashing) return;
    let content = null, cls = '';
    if (Calls.active && !Calls.screenVisible) {
      if (Calls.active.state === 'ringing' && !Calls.active.outgoing) {
        cls = 'expanded';
        const c = Calls.active;
        content = h('div.ix-card',
          Calls.avatarEl(c, 50),
          h('div.ix-text', h('div.ix-sub', c.companyCall && c.company ? c.company.name : t('Incoming call')), h('div.ix-title', Calls.displayName(c))),
          h('button.ix-btn.red', { html: iconHTML('phone-down', 22), onclick: e => { e.stopPropagation(); Calls.decline(); } }),
          h('button.ix-btn.green', { html: iconHTML('phone-fill', 22), onclick: e => { e.stopPropagation(); Calls.accept(); } }));
      } else {
        cls = 'compact';
        const active = Calls.active.state === 'active';
        content = [
          h('div.ic-left', { style: { color: '#30d158' } }, icon('phone-fill', '', 15), h('span#island-timer', active ? Fmt.duration(Calls.elapsed()) : '')),
          h('div.ic-right', { style: { color: '#30d158' } }, h('div.wave', [1, 2, 3, 4, 5].map(() => h('i')))),
        ];
      }
    } else if (typeof Clock !== 'undefined' && Clock.timerRunning() && OS.active !== 'clock') {
      cls = 'compact';
      content = [
        h('div.ic-left', { style: { color: '#ff9f0a' } }, icon('timer', '', 16)),
        h('div.ic-right', { style: { color: '#ff9f0a' } }, h('span#island-timer', Fmt.duration(Clock.timerLeft()))),
      ];
    } else if (typeof Music !== 'undefined' && Music.state().playing && OS.active !== 'music') {
      const st = Music.state().station;
      cls = 'compact';
      content = [
        h('div.ic-left', h('div', { style: { width: '22px', height: '22px', borderRadius: '6px', background: st ? st.color : '#fa233b', display: 'grid', placeItems: 'center' }, html: iconHTML('note-fill', 13) })),
        h('div.ic-right', { style: { color: st ? st.color : '#fa233b' } }, h('div.wave', [1, 2, 3, 4].map(() => h('i')))),
      ];
    }
    el.className = 'island' + (cls ? ' ' + cls : '');
    swap(el, content ? h('div.island-content', content) : null);
    this.mode = cls || 'idle';
  },

  /** short expanded status (silent mode, charging...) */
  flash(kind) {
    const el = $('#island');
    if (!el || !OS.isOpen) return;
    clearTimeout(this.flashTimer);
    this.flashing = true;
    let content;
    if (kind === 'charging') content = h('div.ix-status', h('span', t('Charging')), h('span', { style: { color: '#30d158' } }, `${Math.round(OS.battery)} %`), h('span', { style: { color: '#30d158' }, html: iconHTML('bolt', 16) }));
    else if (kind === 'silent') content = h('div.ix-status', h('span', { style: { color: OS.settings.silent ? '#ff453a' : '#fff' }, html: iconHTML(OS.settings.silent ? 'bell-off' : 'bell-fill', 18) }), OS.settings.silent ? t('Silent Mode') : t('Ring'));
    else if (kind === 'shared') content = h('div.ix-status', h('span', { style: { color: '#0a84ff' }, html: iconHTML('airshare', 18) }), t('Sent'));
    else content = h('div.ix-status', kind);
    el.className = 'island expanded';
    el.style.height = '44px';
    el.style.borderRadius = '24px';
    swap(el, h('div.island-content', content));
    this.flashTimer = setTimeout(() => { this.flashing = false; el.style.height = ''; el.style.borderRadius = ''; this.render(); }, 2200);
  },

  click() {
    if (Calls.active) return Calls.showScreen();
    if (typeof Clock !== 'undefined' && Clock.timerRunning()) return OS.openApp('clock', { tab: 'timer' });
    if (typeof Music !== 'undefined' && Music.state().playing) return OS.openApp('music');
  },

  tick() {
    const tEl = $('#island-timer');
    if (!tEl) return;
    if (Calls.active && Calls.active.state === 'active') tEl.textContent = Fmt.duration(Calls.elapsed());
    else if (typeof Clock !== 'undefined' && Clock.timerRunning()) tEl.textContent = Fmt.duration(Clock.timerLeft());
  },
};

Bus.on('tick', () => Island.tick());
Bus.on('app:open', () => Island.render());
Bus.on('app:close', () => Island.render());
Bus.on('flashlight', v => { const b = $('#lock-flash'); if (b) b.classList.toggle('on', v); });
Bus.on('settings', p => { if ('silent' in p) Island.flash('silent'); });

/* ==========================================================================
   Weather helpers (shared by widget + app)
   ========================================================================== */
const Weather = {
  temps: { EXTRASUNNY: 29, CLEAR: 25, NEUTRAL: 21, SMOG: 22, FOGGY: 14, OVERCAST: 17, CLOUDS: 19, CLEARING: 18, RAIN: 13, THUNDER: 12, SNOW: -2, BLIZZARD: -6, SNOWLIGHT: 0, XMAS: -3, HALLOWEEN: 9 },
  temp(w) {
    const base = this.temps[w.weather] != null ? this.temps[w.weather] : 20;
    const h = w.hour != null ? w.hour : 12;
    return Math.round(base - 5 + 6 * Math.sin(((h - 8) / 24) * Math.PI * 2 * 0.9 + 0.3));
  },
  icon(weather, hour) {
    const night = hour != null && (hour < 6 || hour >= 21);
    switch (weather) {
      case 'EXTRASUNNY': case 'CLEAR': return night ? 'moon' : 'sun-fill';
      case 'CLOUDS': case 'CLEARING': case 'NEUTRAL': case 'SMOG': return night ? 'cloud-moon' : 'cloud-sun';
      case 'OVERCAST': return 'cloud';
      case 'FOGGY': return 'fog';
      case 'RAIN': return 'cloud-rain';
      case 'THUNDER': return 'cloud-bolt';
      case 'SNOW': case 'BLIZZARD': case 'SNOWLIGHT': case 'XMAS': return 'snow';
      default: return 'cloud-sun';
    }
  },
  label(weather) {
    return t({
      EXTRASUNNY: 'Sunny', CLEAR: 'Clear', NEUTRAL: 'Partly Cloudy', SMOG: 'Hazy', FOGGY: 'Foggy', OVERCAST: 'Overcast', CLOUDS: 'Cloudy',
      CLEARING: 'Clearing', RAIN: 'Rain', THUNDER: 'Thunderstorms', SNOW: 'Snow', BLIZZARD: 'Blizzard', SNOWLIGHT: 'Light Snow', XMAS: 'Snow', HALLOWEEN: 'Spooky',
    }[weather] || 'Clear');
  },
};

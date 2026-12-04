'use strict';
/* ==========================================================================
   Clock – world clock, alarms, stopwatch, timer (+ global controller)
   ========================================================================== */

const WORLD_CITIES = [
  { id: 'prague', name: 'Praha', tz: 'Europe/Prague' },
  { id: 'london', name: 'Londýn', tz: 'Europe/London' },
  { id: 'newyork', name: 'New York', tz: 'America/New_York' },
  { id: 'losangeles', name: 'Los Angeles', tz: 'America/Los_Angeles' },
  { id: 'tokyo', name: 'Tokio', tz: 'Asia/Tokyo' },
  { id: 'sydney', name: 'Sydney', tz: 'Australia/Sydney' },
  { id: 'dubai', name: 'Dubaj', tz: 'Asia/Dubai' },
  { id: 'moscow', name: 'Moskva', tz: 'Europe/Moscow' },
  { id: 'paris', name: 'Paříž', tz: 'Europe/Paris' },
  { id: 'berlin', name: 'Berlín', tz: 'Europe/Berlin' },
  { id: 'miami', name: 'Miami', tz: 'America/New_York' },
  { id: 'honolulu', name: 'Honolulu', tz: 'Pacific/Honolulu' },
  { id: 'singapore', name: 'Singapur', tz: 'Asia/Singapore' },
  { id: 'rio', name: 'Rio de Janeiro', tz: 'America/Sao_Paulo' },
];

/** global controller – alarms and the timer keep running when the app is closed */
const Clock = {
  timer: { total: 0, endsAt: 0, pausedLeft: 0, running: false, label: '' },
  stopwatch: { start: 0, elapsed: 0, running: false, laps: [] },
  lastAlarmCheck: '',
  ringing: null,

  alarms() { return OS.settings.alarms || []; },

  nextAlarm() {
    const now = OS.now();
    let best = null;
    this.alarms().filter(a => a.on).forEach(a => {
      const d = new Date(now);
      d.setHours(a.h, a.m, 0, 0);
      if (d <= now) d.setDate(d.getDate() + 1);
      if (a.days && a.days.length) {
        let guard = 0;
        while (!a.days.includes(d.getDay()) && guard++ < 8) d.setDate(d.getDate() + 1);
      }
      if (!best || d < best.at) best = { alarm: a, at: d };
    });
    return best;
  },

  nextAlarmLabel() {
    if (typeof OS === 'undefined' || !OS.booted) return '';
    const n = this.nextAlarm();
    if (!n) return '';
    const sameDay = Fmt.sameDay(n.at, OS.now());
    return (sameDay ? '' : n.at.toLocaleDateString(Fmt.cfg.dateLocale, { weekday: 'short' }) + ' ') + Fmt.clock(n.at);
  },

  timerRunning() { return this.timer.running; },
  timerLeft() {
    if (!this.timer.running) return this.timer.pausedLeft;
    return Math.max(0, Math.ceil((this.timer.endsAt - Date.now()) / 1000));
  },
  startTimer(seconds) {
    this.timer = { total: seconds, endsAt: Date.now() + seconds * 1000, pausedLeft: 0, running: true };
    Island.render();
  },
  pauseTimer() {
    if (!this.timer.running) return;
    this.timer.pausedLeft = this.timerLeft();
    this.timer.running = false;
    Island.render();
  },
  resumeTimer() {
    if (this.timer.running || !this.timer.pausedLeft) return;
    this.timer.endsAt = Date.now() + this.timer.pausedLeft * 1000;
    this.timer.running = true;
    Island.render();
  },
  cancelTimer() { this.timer = { total: 0, endsAt: 0, pausedLeft: 0, running: false }; Island.render(); },

  tick() {
    if (!OS.booted) return;
    // timer finished
    if (this.timer.running && Date.now() >= this.timer.endsAt) {
      this.cancelTimer();
      this.ring(t('Timer'), t('Timer done'));
    }
    // alarms
    const now = OS.now();
    const key = `${now.getHours()}:${now.getMinutes()}`;
    if (key === this.lastAlarmCheck) return;
    this.lastAlarmCheck = key;
    this.alarms().forEach(a => {
      if (!a.on || a.h !== now.getHours() || a.m !== now.getMinutes()) return;
      if (a.days && a.days.length && !a.days.includes(now.getDay())) return;
      if (!a.days || !a.days.length) { // one shot alarm turns itself off
        const list = this.alarms().map(x => (x.id === a.id ? Object.assign({}, x, { on: false }) : x));
        OS.saveSettings({ alarms: list });
      }
      this.ring(a.label || t('Alarm'), Fmt.clock(now), a);
    });
  },

  /** full screen alarm / timer alert */
  ring(title, sub, alarm) {
    if (this.ringing) return;
    let alive = true;
    const loop = () => { if (!alive) return; Sound.ui('alarm'); setTimeout(loop, 900); };
    loop();
    if (!OS.isOpen) Peek.show({ app: 'clock', title, content: sub }, { sticky: false });
    OS.notify({ app: 'clock', title, content: sub, persistLocal: true, silent: true });
    const el = h('div.alarm-alert',
      h('div.aa-time', Fmt.clock(OS.now())),
      h('div.aa-title', title),
      alarm ? h('button.aa-snooze', { onclick: () => { stop(); const d = new Date(OS.now().getTime() + 9 * 60000); const list = this.alarms().concat([{ id: uid(), h: d.getHours(), m: d.getMinutes(), on: true, label: (alarm.label || t('Alarm')) + ' · ' + t('Snooze'), days: [], snooze: true }]); OS.saveSettings({ alarms: list }); } }, t('Snooze')) : null,
      h('button.aa-stop', { onclick: () => stop() }, t('Stop')));
    const stop = () => {
      alive = false;
      this.ringing = null;
      el.classList.add('out');
      setTimeout(() => el.remove(), 300);
      // snoozes are removed after they rang
      const list = this.alarms().filter(x => !(x.snooze && !x.on));
      if (list.length !== this.alarms().length) OS.saveSettings({ alarms: list });
    };
    this.ringing = { stop };
    $('#screen').appendChild(el);
  },
};
Bus.on('tick', () => Clock.tick());

OS.registerApp({
  id: 'clock',
  name: 'Clock',
  statusBar: 'light',
  create(el, params) {
    el.classList.add('clock-app', 'dark');
    const root = h('div.app-root');
    el.appendChild(root);
    let tab = params.tab || 'alarm';
    const views = {};
    const stacks = {};

    const tabbar = UI.tabbar([
      { id: 'world', label: t('World Clock'), icon: 'globe' },
      { id: 'alarm', label: t('Alarms'), icon: 'alarm' },
      { id: 'stopwatch', label: t('Stopwatch'), icon: 'stopwatch' },
      { id: 'timer', label: t('Timers'), icon: 'timer' },
    ], tab, id => show(id));
    tabbar.style.setProperty('--accent', '#ff9f0a');
    el.appendChild(tabbar);

    /* ------------------------------------------------------- world clock */
    const worldPage = () => {
      let editing = false;
      const p = UI.page({ title: t('World Clock'), large: true, tabbar: true, right: [{ icon: 'plus', onClick: () => addCity() }] });
      const toggle = () => { editing = !editing; p.setLeft([{ label: editing ? t('Done') : t('Edit'), bold: editing, onClick: toggle }]); render(); };
      p.setLeft([{ label: t('Edit'), onClick: toggle }]);
      const cities = () => OS.settings.worldClocks || ['prague', 'newyork', 'tokyo'];
      const timeIn = tz => { try { return new Date(OS.now().toLocaleString('en-US', { timeZone: tz })); } catch (e) { return OS.now(); } };
      const render = () => {
        const list = cities().map(id => WORLD_CITIES.find(c => c.id === id)).filter(Boolean);
        if (!list.length) { swap(p.body, UI.empty('globe', t('No World Clocks'), '')); return; }
        const here = OS.now();
        swap(p.body, h('div.wc-list', list.map(c => {
          const d = timeIn(c.tz);
          const diff = Math.round((d - here) / 3600000);
          const dayDiff = d.getDate() !== here.getDate() ? (d > here ? t('Tomorrow') : t('Yesterday')) : t('Today');
          return h('div.wc-row',
            editing ? h('button.del-dot', { onclick: () => { OS.saveSettings({ worldClocks: cities().filter(x => x !== c.id) }); render(); } }) : null,
            h('div.flex1', h('small', `${dayDiff}, ${diff >= 0 ? '+' : ''}${diff} h`), h('b', c.name)),
            h('div.wc-time', Fmt.clock(d)));
        })));
      };
      const addCity = () => UI.sheet({ title: t('Choose a City'), content: (body, api) => {
        body.appendChild(UI.list(WORLD_CITIES.filter(c => !cities().includes(c.id)).map(c => UI.row({ title: c.name, noChevron: true, onClick: () => { OS.saveSettings({ worldClocks: cities().concat([c.id]) }); api.close(); render(); } }))));
      } });
      p.render = render;
      render();
      return p;
    };

    /* ------------------------------------------------------------ alarms */
    const alarmPage = () => {
      let editing = false;
      const p = UI.page({ title: t('Alarms'), large: true, tabbar: true, right: [{ icon: 'plus', onClick: () => editAlarm() }] });
      const toggle = () => { editing = !editing; p.setLeft([{ label: editing ? t('Done') : t('Edit'), bold: editing, onClick: toggle }]); render(); };
      p.setLeft([{ label: t('Edit'), onClick: toggle }]);
      const dayNames = () => [0, 1, 2, 3, 4, 5, 6].map(i => new Date(2024, 0, 7 + i).toLocaleDateString(Fmt.cfg.dateLocale, { weekday: 'short' }));
      const daysLabel = days => {
        if (!days || !days.length) return '';
        if (days.length === 7) return t('every day');
        if ([1, 2, 3, 4, 5].every(d => days.includes(d)) && days.length === 5) return t('weekdays');
        if ([0, 6].every(d => days.includes(d)) && days.length === 2) return t('weekends');
        return [1, 2, 3, 4, 5, 6, 0].filter(d => days.includes(d)).map(d => dayNames()[d]).join(' ');
      };
      const render = () => {
        const list = Clock.alarms().filter(a => !a.snooze).slice().sort((a, b) => a.h * 60 + a.m - (b.h * 60 + b.m));
        swap(p.body,
          h('div.alarm-section', h('span', { html: iconHTML('moon', 18) }), t('Sleep | Wake Up')),
          list.length ? h('div.alarm-list', list.map(a => h('div.alarm-row' + (a.on ? '' : '.off'), { onclick: () => editing && editAlarm(a) },
            editing ? h('button.del-dot', { onclick: e => { e.stopPropagation(); OS.saveSettings({ alarms: Clock.alarms().filter(x => x.id !== a.id) }); render(); Shell.renderWidgets(); } }) : null,
            h('div.flex1', h('div.ar-time', Fmt.clock(new Date(2024, 0, 1, a.h, a.m))), h('div.ar-label', [a.label || t('Alarm'), daysLabel(a.days)].filter(Boolean).join(', '))),
            editing ? icon('chevron-right', 'chev', 12) : UI.switch(a.on, v => { OS.saveSettings({ alarms: Clock.alarms().map(x => (x.id === a.id ? Object.assign({}, x, { on: v }) : x)) }); render(); Shell.renderWidgets(); })))) : UI.empty('alarm', t('No Alarms'), t('Tap + to add an alarm.')));
      };
      const editAlarm = (a) => {
        const draft = a ? Object.assign({}, a, { days: (a.days || []).slice() }) : { id: uid(), h: OS.now().getHours(), m: OS.now().getMinutes(), on: true, label: '', days: [] };
        let sheet;
        UI.sheet({
          title: a ? t('Edit Alarm') : t('Add Alarm'), grouped: true,
          right: { label: t('Save'), bold: true, onClick: () => {
            const list = Clock.alarms().filter(x => x.id !== draft.id).concat([draft]);
            OS.saveSettings({ alarms: list });
            sheet.close(); render(); Shell.renderWidgets();
          } },
          content: (body, api) => {
            sheet = api;
            const wheel = (max, value, onChange, pad) => {
              const w = h('div.wheel');
              const items = [];
              for (let i = 0; i < max; i++) items.push(h('div.wheel-item', String(i).padStart(pad, '0')));
              w.append(h('div.wheel-pad'), ...items, h('div.wheel-pad'));
              const itemH = 34;
              requestAnimationFrame(() => { w.scrollTop = value * itemH; });
              w.addEventListener('scroll', debounce(() => {
                const v = clamp(Math.round(w.scrollTop / itemH), 0, max - 1);
                w.scrollTo({ top: v * itemH, behavior: 'smooth' });
                onChange(v);
              }, 90), { passive: true });
              return w;
            };
            body.append(
              h('div.wheels', wheel(24, draft.h, v => { draft.h = v; }, 2), h('span.wheel-sep', ':'), wheel(60, draft.m, v => { draft.m = v; }, 2), h('div.wheel-band')),
              UI.list([
                UI.row({ title: t('Repeat'), content: h('div.day-picker', [1, 2, 3, 4, 5, 6, 0].map(d => h('button' + (draft.days.includes(d) ? '.on' : ''), { onclick: e => {
                  const i = draft.days.indexOf(d);
                  if (i >= 0) draft.days.splice(i, 1); else draft.days.push(d);
                  e.currentTarget.classList.toggle('on');
                } }, dayNames()[d].slice(0, 2)))) }),
                UI.row({ title: t('Label'), content: h('div.flex1.flex', h('span.row-title', { style: { flex: 'none', marginRight: '10px' } }, t('Label')), h('input.row-input', { value: draft.label, placeholder: t('Alarm'), maxLength: 30, oninput: e => { draft.label = e.target.value; } })) }),
              ]),
              a ? UI.list([UI.row({ title: t('Delete Alarm'), danger: true, center: true, onClick: () => { OS.saveSettings({ alarms: Clock.alarms().filter(x => x.id !== a.id) }); api.close(); render(); } })]) : null);
          },
        });
      };
      p.render = render;
      render();
      return p;
    };

    /* --------------------------------------------------------- stopwatch */
    const stopwatchView = v => {
      const sw = Clock.stopwatch;
      const display = h('div.sw-display');
      const laps = h('div.sw-laps');
      const left = h('button.round-btn.gray');
      const right = h('button.round-btn');
      const elapsed = () => sw.elapsed + (sw.running ? Date.now() - sw.start : 0);
      const fmt = ms => { const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, c = Math.floor(ms / 10) % 100; return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(c).padStart(2, '0')}`; };
      const paintButtons = () => {
        left.textContent = sw.running || !sw.elapsed ? t('Lap') : t('Reset');
        left.disabled = !sw.running && !sw.elapsed;
        right.textContent = sw.running ? t('Stop') : t('Start');
        right.className = 'round-btn ' + (sw.running ? 'red' : 'green');
        const total = elapsed();
        const lapTimes = sw.laps.map((l, i) => l - (sw.laps[i - 1] || 0));
        const cur = total - (sw.laps[sw.laps.length - 1] || 0);
        const min = lapTimes.length > 1 ? Math.min(...lapTimes) : null, max = lapTimes.length > 1 ? Math.max(...lapTimes) : null;
        swap(laps, (sw.running || sw.elapsed) ? h('div.sw-lap', h('span', t('Lap {n}', { n: sw.laps.length + 1 })), h('span.lap-cur', fmt(cur))) : null,
          lapTimes.map((lt, i) => h('div.sw-lap' + (lt === min ? '.best' : lt === max ? '.worst' : ''), h('span', t('Lap {n}', { n: i + 1 })), h('span', fmt(lt)))).reverse());
      };
      left.onclick = () => { if (sw.running) sw.laps.push(elapsed()); else { sw.elapsed = 0; sw.laps = []; } paintButtons(); };
      right.onclick = () => {
        if (sw.running) { sw.elapsed = elapsed(); sw.running = false; } else { sw.start = Date.now(); sw.running = true; }
        paintButtons();
      };
      v.append(h('div.sw-wrap', display, h('div.sw-buttons', left, h('div.sw-dots', h('i.on'), h('i')), right), laps));
      let raf;
      const loop = () => {
        display.textContent = fmt(elapsed());
        if (sw.running) { const cur = $('.lap-cur', laps); if (cur) cur.textContent = fmt(elapsed() - (sw.laps[sw.laps.length - 1] || 0)); }
        raf = requestAnimationFrame(loop);
      };
      v.start = () => { cancelAnimationFrame(raf); loop(); };
      v.stop = () => cancelAnimationFrame(raf);
      paintButtons();
    };

    /* ------------------------------------------------------------- timer */
    const timerView = v => {
      let pick = { h: 0, m: 5, s: 0 };
      const wrap = h('div.timer-wrap');
      v.appendChild(wrap);
      const render = () => {
        const T = Clock.timer;
        const active = T.running || T.pausedLeft;
        if (!active) {
          const col = (key, max, label) => {
            const w = h('div.wheel');
            for (let i = -1; i <= max; i++) w.appendChild(i < 0 ? h('div.wheel-pad') : h('div.wheel-item', String(i)));
            w.appendChild(h('div.wheel-pad'));
            requestAnimationFrame(() => { w.scrollTop = pick[key] * 34; });
            w.addEventListener('scroll', debounce(() => { pick[key] = clamp(Math.round(w.scrollTop / 34), 0, max); w.scrollTo({ top: pick[key] * 34, behavior: 'smooth' }); }, 90), { passive: true });
            return h('div.wheel-col', w, h('span', label));
          };
          swap(wrap,
            h('div.wheels.timer-wheels', col('h', 23, t('hours')), col('m', 59, t('min')), col('s', 59, t('sec')), h('div.wheel-band')),
            h('div.timer-presets', [1, 3, 5, 10, 15, 30].map(m => h('button.chip', { onclick: () => { Clock.startTimer(m * 60); render(); } }, `${m} min`))),
            h('div.sw-buttons', h('button.round-btn.gray', { disabled: true }, t('Cancel')), h('button.round-btn.green', { onclick: () => { const s = pick.h * 3600 + pick.m * 60 + pick.s; if (s > 0) { Clock.startTimer(s); render(); } } }, t('Start'))));
        } else {
          const ring = h('div.timer-ring', h('div.timer-svg', { html: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" class="tr-bg"/><circle cx="50" cy="50" r="46" class="tr-fg" pathLength="100"/></svg>' }),
            h('div.timer-left'), h('div.timer-end', icon('bell-fill', '', 13), h('span.timer-end-t')));
          swap(wrap, ring,
            h('div.sw-buttons',
              h('button.round-btn.gray', { onclick: () => { Clock.cancelTimer(); render(); } }, t('Cancel')),
              h('button.round-btn.' + (T.running ? 'orange' : 'green'), { onclick: () => { T.running ? Clock.pauseTimer() : Clock.resumeTimer(); render(); } }, T.running ? t('Pause') : t('Resume'))));
          paintTimer();
        }
      };
      const paintTimer = () => {
        const left = Clock.timerLeft();
        const l = $('.timer-left', wrap);
        if (!l) return;
        l.textContent = Fmt.duration(left);
        const fg = $('.tr-fg', wrap);
        if (fg) fg.style.strokeDashoffset = String(100 - (left / (Clock.timer.total || 1)) * 100);
        const end = $('.timer-end-t', wrap);
        if (end) end.textContent = Fmt.clock(new Date(OS.now().getTime() + left * 1000));
        if (!Clock.timer.running && !Clock.timer.pausedLeft) render();
      };
      v.render = render;
      v.tick = paintTimer;
      render();
    };

    const show = id => {
      tab = id;
      tabbar.set(id);
      Object.keys(views).forEach(k => { views[k].classList.toggle('hidden', k !== id); if (k !== id && views[k].stop) views[k].stop(); });
      if (!views[id]) {
        const v = views[id] = h('div.tab-view');
        root.appendChild(v);
        if (id === 'world' || id === 'alarm') {
          stacks[id] = new UI.Stack(v);
          stacks[id].push(id === 'world' ? worldPage() : alarmPage(), false);
        } else {
          v.appendChild(h('div.tab-title', id === 'stopwatch' ? t('Stopwatch') : t('Timers')));
          if (id === 'stopwatch') stopwatchView(v); else timerView(v);
        }
      }
      if (views[id].start) views[id].start();
      if (views[id].render) views[id].render();
      if (stacks[id]) stacks[id].top.render && stacks[id].top.render();
    };
    show(tab);
    const offs = [
      Bus.on('tick', () => {
        if (OS.active !== 'clock') return;
        if (tab === 'timer' && views.timer) views.timer.tick();
        if (tab === 'world' && stacks.world) stacks.world.top.render();
      }),
      Bus.on('settings', p => { if ('alarms' in p && stacks.alarm) stacks.alarm.top.render(); }),
    ];
    return {
      resume: p => { if (p && p.tab) show(p.tab); },
      onShow: () => show(tab),
      onHide: () => { Object.values(views).forEach(v => v.stop && v.stop()); },
      destroy: () => offs.forEach(f => f()),
    };
  },
});

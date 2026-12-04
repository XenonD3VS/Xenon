'use strict';
/* ==========================================================================
   Calls – global call controller + full screen call UI
   ========================================================================== */

const POSTERS = [
  ['#2b5876', '#4e4376'], ['#614385', '#516395'], ['#1d4350', '#a43931'], ['#16222a', '#3a6073'],
  ['#4b134f', '#c94b4b'], ['#0f2027', '#2c5364'], ['#3a1c71', '#d76d77'], ['#134e5e', '#71b280'],
];

const Calls = {
  active: null,
  screenVisible: false,
  muted: false,
  speaker: false,
  keypad: false,
  dialed: '',
  ringHandle: null,
  ringbackHandle: null,
  endTimer: null,
  remoteMuted: false,

  layer() { return $('#call-layer'); },

  displayName(c) {
    if (!c) return '';
    if (c.company && c.outgoing) return c.company.name;
    if (c.companyCall && c.company) return c.hidden ? t('Anonymous caller') : (c.name || (c.number ? OS.contactName(c.number) : t('Unknown')));
    if (c.hidden && !c.outgoing) return t('No Caller ID');
    if (c.number) return OS.contactName(c.number);
    return c.company ? c.company.name : t('Unknown');
  },
  avatar(c) {
    const contact = c && c.number ? OS.findContact(c.number) : null;
    return contact ? contact.avatar : null;
  },
  /** avatar for the call screen / island: company logo, anonymous mask or the contact */
  avatarEl(c, size) {
    const s = size + 'px';
    if (c && c.company && c.outgoing) {
      const col = c.company.color || '#5856d6';
      return h('div.avatar.call-co', { style: { width: s, height: s, background: `linear-gradient(160deg, ${col}, color-mix(in srgb, ${col} 55%, #000))` }, html: iconHTML(c.company.icon || 'briefcase', Math.round(size * 0.48)) });
    }
    if (c && c.hidden && !c.outgoing) return h('div.avatar.call-anon', { style: { width: s, height: s }, html: iconHTML('mask', Math.round(size * 0.5)) });
    return UI.avatar(this.displayName(c), this.avatar(c), size, c && c.number);
  },
  elapsed() {
    if (!this.active || !this.active.startedAt) return 0;
    return Math.max(0, OS.unix() - this.active.startedAt);
  },

  /* ------------------------------------------------------------ actions */
  async start(number, opts = {}) {
    if (this.active) { this.showScreen(); return; }
    if (OS.settings.airplane) { UI.alert({ title: t('Airplane Mode'), message: t('Turn off Airplane Mode to make a call.') }); return; }
    const clean = String(number || '').replace(/[^\d#*]/g, '');
    if (!clean) return;
    const hidePrefix = OS.config.hidePrefix || '#31#';
    let hidden = !!opts.hidden;
    let target = clean;
    if (target.startsWith(hidePrefix)) { hidden = true; target = target.slice(hidePrefix.length); }
    this.active = { id: null, state: 'dialing', outgoing: true, number: target, hidden, company: opts.company || null };
    this.reset();
    this.showScreen();
    NUI.post('callState', { inCall: true, active: false });
    const res = await NUI.server('call:start', { number: target, hidden });
    if (!this.active || this.active.state !== 'dialing') return;
    if (!res || res.error) {
      const msg = {
        busy: t('Busy'), unavailable: t('Unavailable'), anonymous_disabled: t('No anonymous calls'), invalid_number: t('Number not in service'), self: t('Call failed'),
        airplane: t('Airplane Mode'), no_signal: t('No Service'), busy_self: t('Call failed'),
      }[res && res.error] || t('Call failed');
      if (res && (res.error === 'busy' || res.error === 'unavailable')) Sound.busy(); else Sound.ui('error');
      const co = res && res.error === 'unavailable' && res.companyId && (OS.companies || []).find(x => x.id === res.companyId);
      this.finish(co ? t('Nobody on duty') : msg, 2400);
      if (co && (co.requests || co.canMessage)) setTimeout(() => this.offerCompany(co), 2600);
      return;
    }
    Object.assign(this.active, res, { state: 'ringing' });
    this.ringbackHandle = Sound.ringback();
    this.render();
    Bus.emit('calls:changed');
  },

  /** nobody from the company can take the call: offer a service request or a message instead */
  async offerCompany(co) {
    if (this.active || !OS.isOpen) return;
    const buttons = [];
    if (co.requests) buttons.push({ label: t('Service Request'), style: 'bold', value: 'request' });
    if (co.canMessage) buttons.push({ label: t('Send Message'), value: 'message' });
    buttons[buttons.length > 1 ? 'push' : 'unshift']({ label: t('Cancel'), value: 'cancel' });
    const { button: r } = await UI.alert({ title: t('Nobody on duty'), message: t('Nobody from {company} can take your call right now.', { company: co.name }), buttons });
    if (r === 'request') OS.openApp('services', { company: co.id, ask: 'request' });
    else if (r === 'message') OS.openApp('services', { company: co.id, ask: 'message' });
  },

  incoming(info) {
    if (this.active && this.active.id && this.active.id !== info.id) return;
    clearTimeout(this.endTimer);
    this.active = Object.assign({}, info, { state: 'ringing', outgoing: false });
    this.reset();
    if (!OS.settings.silent && !OS.settings.dnd) this.ringHandle = Sound.ring(OS.settings.ringtone || 'ripple');
    if (!OS.isOpen) {
      this.peek = Peek.show({ app: 'phone', title: this.displayName(this.active), content: t('Incoming call') }, { call: true, sticky: true, hint: t('Open your phone to answer') });
    }
    if (OS.isOpen && !OS.locked && OS.active) {
      this.screenVisible = false;
      this.hideLayer();
    } else {
      this.showScreen();
    }
    Island.render();
    StatusBar.update();
    Bus.emit('calls:changed');
  },

  async accept() {
    const c = this.active;
    if (!c || c.outgoing || c.state !== 'ringing') return;
    this.stopSounds();
    c.state = 'connecting';
    this.render();
    const res = await NUI.server('call:accept', { id: c.id });
    if (!res || res.error) { this.finish(t('Call ended'), 1200); return; }
    Object.assign(c, res, { state: 'active', outgoing: false });
    NUI.post('callAccepted', { id: c.id });
    if (!OS.isOpen) NUI.post('open');
    this.showScreen();
    Bus.emit('calls:changed');
  },

  decline() {
    if (!this.active) return;
    NUI.server('call:decline');
    this.finish(null, 0);
  },

  hangup() {
    if (!this.active) return;
    if (this.active.state === 'dialing') { this.finish(t('Call ended'), 900); return; }
    NUI.server('call:end');
    this.finish(t('Call ended'), 1100);
  },

  /** server says the other side picked up */
  connected(info) {
    if (!this.active) return;
    if (this.active.id && info.id !== this.active.id) return;
    this.stopSounds();
    Object.assign(this.active, info, { state: 'active' });
    this.render();
    Island.render();
    Bus.emit('calls:changed');
  },

  ended(d) {
    if (!this.active || (this.active.id && d.id !== this.active.id)) return;
    const labels = {
      declined: this.active.outgoing ? t('Declined') : null,
      missed: this.active.outgoing ? t('No Answer') : null,
      answered_elsewhere: null,
    };
    const label = d.reason in labels ? labels[d.reason] : t('Call ended');
    if (label && this.active.outgoing && d.reason !== 'answered') Sound.busy();
    this.finish(label, label ? 1600 : 0);
  },

  remote(d) {
    if (d.action === 'mute') { this.remoteMuted = !!d.value; this.render(); }
  },

  toggleMute() {
    this.muted = !this.muted;
    NUI.server('call:action', { action: 'mute', value: this.muted });
    this.render();
  },
  toggleSpeaker() { this.speaker = !this.speaker; this.render(); },
  toggleKeypad() { this.keypad = !this.keypad; this.render(); },
  press(k) { this.dialed += k; Sound.dtmf(k); const d = $('#call-layer .cs-dialed'); if (d) d.textContent = this.dialed; },

  async quickReply() {
    const c = this.active;
    if (!c || !c.number) return;
    const number = c.number;
    const pick = text => { this.decline(); if (text) NUI.server('messages:send', { number, content: text }); UI.hud(t('Sent'), 'check'); };
    UI.actions({
      options: [
        { label: t('Sorry, I can’t talk right now.'), onClick: () => pick(t('Sorry, I can’t talk right now.')) },
        { label: t('I’m on my way.'), onClick: () => pick(t('I’m on my way.')) },
        { label: t('Can I call you later?'), onClick: () => pick(t('Can I call you later?')) },
        { label: t('Custom…'), onClick: () => { this.decline(); OS.openApp('messages', { number }); } },
      ],
    });
  },

  /* ---------------------------------------------------------- lifecycle */
  reset() {
    clearTimeout(this.endTimer);
    this.muted = false; this.speaker = false; this.keypad = false; this.dialed = ''; this.remoteMuted = false;
  },

  stopSounds() {
    if (this.ringHandle) { this.ringHandle.stop(); this.ringHandle = null; }
    if (this.ringbackHandle) { this.ringbackHandle.stop(); this.ringbackHandle = null; }
    if (this.peek) { Peek.remove(this.peek); this.peek = null; }
  },

  /** shows a final status for a moment then removes the call */
  finish(label, delay) {
    this.stopSounds();
    const c = this.active;
    if (!c) return;
    c.state = 'ended';
    c.endLabel = label;
    NUI.post('callState', { inCall: false, active: false });
    if (label && this.screenVisible) { Sound.ui('end'); this.render(); }
    clearTimeout(this.endTimer);
    const done = () => {
      if (this.active !== c) return;
      this.active = null;
      this.screenVisible = false;
      this.hideLayer();
      Island.render();
      StatusBar.update();
      Bus.emit('calls:changed');
      Bus.emit('calls:refresh');
    };
    if (delay && this.screenVisible) this.endTimer = setTimeout(done, delay); else done();
  },

  showScreen() {
    if (!this.active) return;
    if (OS.locked && this.active.state === 'active') { /* active call can be shown over the lock screen */ }
    this.screenVisible = true;
    const layer = this.layer();
    layer.classList.add('show');
    this.render();
    Island.render();
    StatusBar.update();
  },

  minimize() {
    if (!this.active) return;
    if (this.active.state === 'ringing' && !this.active.outgoing && OS.locked) return;
    this.screenVisible = false;
    this.hideLayer();
    Island.render();
    StatusBar.update();
  },

  hideLayer() {
    const layer = this.layer();
    if (!layer.classList.contains('show')) return;
    layer.classList.add('leaving');
    setTimeout(() => { layer.classList.remove('show', 'leaving'); if (!this.screenVisible) clear(layer); }, 320);
  },

  /* ------------------------------------------------------------- render */
  poster(c) {
    const pal = POSTERS[hashStr(c.number || (c.company && c.company.id) || 'x') % POSTERS.length];
    if (c.company && c.company.color) return `radial-gradient(120% 80% at 50% 0%, ${c.company.color} 0%, #0b0b0f 75%)`;
    return `linear-gradient(165deg, ${pal[0]} 0%, ${pal[1]} 55%, #08080b 100%)`;
  },

  status(c) {
    switch (c.state) {
      case 'dialing': return t('calling…');
      case 'ringing': return c.outgoing ? t('ringing…') : (c.companyCall ? t('{company} · business line', { company: c.company ? c.company.name : '' }) : (c.number ? (OS.findContact(c.number) ? t('mobile') : Fmt.number(c.number)) : t('Incoming call')));
      case 'connecting': return t('connecting…');
      case 'active': return Fmt.duration(this.elapsed());
      case 'ended': return c.endLabel || t('Call ended');
      default: return '';
    }
  },

  render() {
    const c = this.active;
    const layer = this.layer();
    if (!c || !this.screenVisible) return;
    const incoming = !c.outgoing && c.state === 'ringing';
    const name = this.displayName(c);
    const avatarUrl = this.avatar(c);

    const bg = h('div.cs-bg', { style: { background: this.poster(c) } });
    if (avatarUrl) bg.appendChild(Media.img(avatarUrl, 'cs-bg-img'));

    const top = h('div.cs-top',
      h('div.cs-status#cs-status', this.status(c)),
      h('div.cs-name' + (name.length > 16 ? '.long' : ''), name),
      c.state === 'active' && this.remoteMuted ? h('div.cs-chip', icon('mic-off', '', 13), t('{name} muted', { name: name.split(' ')[0] })) : null,
      c.company && c.outgoing ? h('div.cs-chip', icon(c.company.icon || 'briefcase', '', 13), t('Business line')) : null,
      c.hidden && c.outgoing ? h('div.cs-chip', icon('mask', '', 13), t('Caller ID hidden')) : null);

    const avatar = h('div.cs-avatar', this.avatarEl(c, 132));

    let bottom;
    if (incoming) {
      bottom = h('div.cs-incoming',
        h('div.cs-mini',
          h('button', { onclick: () => { this.decline(); UI.toast(t('You will be reminded in 1 hour')); } }, h('span', { html: iconHTML('alarm', 22) }), t('Remind Me')),
          c.number ? h('button', { onclick: () => this.quickReply() }, h('span', { html: iconHTML('chat', 22) }), t('Message')) : h('span')),
        OS.locked
          ? this.slider()
          : h('div.cs-answer',
            h('div.cs-btn-wrap', h('button.cs-btn.red', { html: iconHTML('phone-down', 34), onclick: () => this.decline() }), h('span', t('Decline'))),
            h('div.cs-btn-wrap', h('button.cs-btn.green.pulse', { html: iconHTML('phone-fill', 32), onclick: () => this.accept() }), h('span', t('Accept')))));
    } else if (this.keypad && c.state === 'active') {
      bottom = h('div.cs-keypad',
        h('div.cs-dialed', this.dialed),
        h('div.cs-keys', ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k, i) => h('button', { onclick: () => this.press(k) },
          h('span.n', k), h('span.l', ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ', '', '+', ''][i])))),
        h('div.cs-keypad-foot',
          h('span'),
          h('button.cs-btn.red', { html: iconHTML('phone-down', 34), onclick: () => this.hangup() }),
          h('button.cs-hide', { onclick: () => this.toggleKeypad() }, t('Hide'))));
    } else {
      const ended = c.state === 'ended';
      const live = c.state === 'active';
      const tile = (glyph, label, on, onClick, disabled) => h('div.cs-btn-wrap' + (disabled ? '.disabled' : ''),
        h('button.cs-tile' + (on ? '.on' : ''), { html: iconHTML(glyph, 30), onclick: disabled ? null : onClick }), h('span', label));
      bottom = h('div.cs-controls' + (ended ? '.ended' : ''),
        h('div.cs-grid',
          tile('speaker', t('speaker'), this.speaker, () => this.toggleSpeaker()),
          tile('video-fill', 'FaceTime', false, null, true),
          tile('mic-off', t('mute'), this.muted, () => this.toggleMute(), !live),
          tile('person-add', t('add'), false, null, true),
          h('div.cs-btn-wrap', h('button.cs-btn.red', { html: iconHTML('phone-down', 34), onclick: () => this.hangup() }), h('span', t('end'))),
          tile('keypad', t('keypad'), false, () => this.toggleKeypad(), !live)));
    }

    swap(layer, bg, h('div.cs-shade'),
      h('div.cs-content',
        top,
        incoming || this.keypad ? null : avatar,
        bottom));
  },

  /** "slide to answer" used on the lock screen */
  slider() {
    const knob = h('div.cs-knob', { html: iconHTML('phone-fill', 28) });
    const label = h('div.cs-slide-label', t('slide to answer'));
    const track = h('div.cs-slider', label, knob);
    let start = null, max = 0, x = 0;
    knob.addEventListener('pointerdown', e => {
      knob.setPointerCapture(e.pointerId);
      start = e.clientX;
      max = (track.getBoundingClientRect().width - knob.getBoundingClientRect().width - 12);
      knob.style.transition = 'none';
    });
    knob.addEventListener('pointermove', e => {
      if (start == null) return;
      x = clamp((e.clientX - start) / OSScale(), 0, max / OSScale());
      knob.style.transform = `translateX(${x}px)`;
      label.style.opacity = String(1 - x / (max / OSScale()) * 1.6);
    });
    const end = () => {
      if (start == null) return;
      start = null;
      knob.style.transition = '';
      if (x >= max / OSScale() * 0.85) this.accept();
      else { knob.style.transform = ''; label.style.opacity = ''; }
      x = 0;
    };
    knob.addEventListener('pointerup', end);
    knob.addEventListener('pointercancel', end);
    return h('div.cs-slider-wrap', track);
  },

  tick() {
    if (!this.active || !this.screenVisible) return;
    const s = $('#cs-status');
    if (s && this.active.state === 'active') s.textContent = Fmt.duration(this.elapsed());
  },
};

Bus.on('call:incoming', info => Calls.incoming(info));
Bus.on('call:connected', info => Calls.connected(info));
Bus.on('call:ended', d => Calls.ended(d));
Bus.on('call:remote', d => Calls.remote(d));
Bus.on('tick', () => Calls.tick());
Bus.on('open', () => {
  if (Calls.peek) { Peek.remove(Calls.peek); Calls.peek = null; }
  if (Calls.active && Calls.active.state === 'ringing' && !Calls.active.outgoing && (OS.locked || !OS.active)) Calls.showScreen();
});

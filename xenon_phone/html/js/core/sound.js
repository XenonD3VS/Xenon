'use strict';
/* ==========================================================================
   Sound – everything is synthesized with WebAudio, no audio files needed
   ========================================================================== */

const Sound = {
  ctx: null,
  master: null,
  volume: 0.6,

  init() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 1;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    this.master.connect(comp);
    comp.connect(this.ctx.destination);
    return this.ctx;
  },

  get now() { return this.init() ? this.ctx.currentTime : 0; },

  /** a mallet-like note (sine + bright transient) */
  mallet(freq, t, dur, out, vel = 1, bright = 1) {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.42 * vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    g.connect(out);
    const o1 = c.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq; o1.connect(g);
    const g2 = c.createGain(); g2.gain.setValueAtTime(0.25 * bright * vel, t); g2.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.25); g2.connect(out);
    const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 4.01; o2.connect(g2);
    const g3 = c.createGain(); g3.gain.setValueAtTime(0.1 * bright * vel, t); g3.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.12); g3.connect(out);
    const o3 = c.createOscillator(); o3.type = 'triangle'; o3.frequency.value = freq * 9.8; o3.connect(g3);
    [o1, o2, o3].forEach(o => { o.start(t); o.stop(t + dur + 0.05); });
  },

  /** soft bell (inharmonic partials) */
  bell(freq, t, dur, out, vel = 1) {
    const c = this.ctx;
    [[1, 0.5], [2.76, 0.18], [5.4, 0.08], [8.93, 0.04]].forEach(([ratio, amp]) => {
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(amp * vel, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur / Math.sqrt(ratio));
      g.connect(out);
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * ratio;
      o.connect(g);
      o.start(t);
      o.stop(t + dur + 0.05);
    });
  },

  beep(freq, t, dur, out, type = 'sine', vel = 0.35) {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.01);
    g.gain.setValueAtTime(vel, t + dur - 0.02);
    g.gain.linearRampToValueAtTime(0, t + dur);
    g.connect(out);
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.02);
  },

  noise(t, dur, out, { freq = 2000, q = 1, vel = 0.3, type = 'bandpass', sweep } = {}) {
    const c = this.ctx;
    const len = Math.ceil(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t);
    src.stop(t + dur);
  },

  out(vol) {
    const g = this.ctx.createGain();
    g.gain.value = vol;
    g.connect(this.master);
    return g;
  },

  /* ----------------------------------------------------------- ringtones */
  ringtones: {
    ripple: { name: 'Ripple', len: 2.6, play(S, t, out) {
      const n = [659.25, 783.99, 987.77, 1174.66, 987.77, 783.99];
      n.forEach((f, i) => S.mallet(f, t + i * 0.13, 0.9, out, 0.9));
      [1318.5, 1174.66].forEach((f, i) => S.mallet(f, t + 0.95 + i * 0.26, 1.1, out, 0.8));
    } },
    aurora: { name: 'Aurora', len: 3.2, play(S, t, out) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => S.bell(f, t + i * 0.22, 2.4, out, 0.7));
      [987.77, 783.99].forEach((f, i) => S.bell(f, t + 1.4 + i * 0.3, 2, out, 0.55));
    } },
    breeze: { name: 'Breeze', len: 2.8, play(S, t, out) {
      const seq = [[587.33, 0], [739.99, 0.18], [880, 0.36], [739.99, 0.72], [987.77, 0.9], [880, 1.26], [739.99, 1.44]];
      seq.forEach(([f, d]) => S.mallet(f, t + d, 1, out, 0.75, 0.6));
    } },
    classic: { name: 'Classic', len: 3.0, play(S, t, out) {
      for (let i = 0; i < 2; i++) {
        for (let k = 0; k < 14; k++) {
          const tt = t + i * 0.55 + k * 0.032;
          S.beep(k % 2 ? 1250 : 980, tt, 0.03, out, 'square', 0.07);
        }
      }
    } },
    pulse: { name: 'Pulse', len: 1.6, play(S, t, out) {
      [0, 0.16, 0.32].forEach(d => S.beep(1046.5, t + d, 0.09, out, 'triangle', 0.32));
      [0.64, 0.8].forEach(d => S.beep(1396.9, t + d, 0.09, out, 'triangle', 0.3));
    } },
    retro: { name: 'Retro', len: 2.4, play(S, t, out) {
      const n = [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 523.25];
      n.forEach((f, i) => S.beep(f, t + i * 0.12, 0.1, out, 'square', 0.09));
    } },
  },

  notifications: {
    chime: { name: 'Chime', play(S, t, out) { S.mallet(1046.5, t, 0.7, out, 0.9); S.mallet(1567.98, t + 0.11, 0.9, out, 0.8); } },
    glass: { name: 'Glass', play(S, t, out) { S.bell(1760, t, 1.2, out, 0.7); } },
    pop: { name: 'Pop', play(S, t, out) { S.beep(880, t, 0.05, out, 'sine', 0.4); S.beep(1320, t + 0.05, 0.06, out, 'sine', 0.3); } },
    bloom: { name: 'Bloom', play(S, t, out) { [783.99, 987.77, 1318.5].forEach((f, i) => S.mallet(f, t + i * 0.07, 0.8, out, 0.7, 0.5)); } },
    note: { name: 'Note', play(S, t, out) { S.mallet(1318.5, t, 1.1, out, 0.9); } },
  },

  /** plays a looping ringtone, returns a handle */
  ring(id, volume = this.volume) {
    if (!this.init()) return { stop() {}, setVolume() {} };
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const tone = this.ringtones[id] || this.ringtones.ripple;
    const out = this.out(volume);
    let alive = true, timer;
    const loop = () => {
      if (!alive) return;
      tone.play(this, this.ctx.currentTime + 0.03, out);
      timer = setTimeout(loop, (tone.len + 0.6) * 1000);
    };
    loop();
    return {
      stop: () => { alive = false; clearTimeout(timer); out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); setTimeout(() => out.disconnect(), 400); },
      setVolume: v => out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1),
    };
  },

  preview(kind, id) {
    if (!this.init()) return;
    if (this._preview) this._preview.stop();
    if (kind === 'ring') {
      const h = this.ring(id);
      this._preview = h;
      setTimeout(() => { if (this._preview === h) { h.stop(); this._preview = null; } }, 3200);
    } else {
      this.notify(id, true);
    }
  },

  notify(id, force) {
    if (!this.init()) return;
    if (!force && (OS.settings.silent || OS.settings.dnd)) return;
    const n = this.notifications[id] || this.notifications.chime;
    n.play(this, this.ctx.currentTime + 0.02, this.out(this.volume));
  },

  /* small UI sounds */
  ui(kind) {
    if (!this.init() || OS.settings.silent) return;
    const t = this.ctx.currentTime + 0.01;
    const out = this.out(this.volume * 0.8);
    switch (kind) {
      case 'lock': this.noise(t, 0.04, out, { freq: 3500, q: 2, vel: 0.5 }); this.noise(t + 0.03, 0.05, out, { freq: 900, q: 1.5, vel: 0.35 }); break;
      case 'unlock': this.noise(t, 0.03, out, { freq: 2600, q: 3, vel: 0.25 }); break;
      case 'shutter': this.noise(t, 0.05, out, { freq: 2400, q: 0.8, vel: 0.7 }); this.noise(t + 0.09, 0.07, out, { freq: 1400, q: 0.8, vel: 0.6 }); break;
      case 'send': this.noise(t, 0.28, out, { freq: 600, sweep: 5000, q: 0.7, vel: 0.35 }); break;
      case 'receive': this.mallet(1174.66, t, 0.35, out, 0.6, 0.3); break;
      case 'tap': this.noise(t, 0.015, out, { freq: 4000, q: 2, vel: 0.12 }); break;
      case 'pay': this.bell(1318.5, t, 0.8, out, 0.5); this.bell(1975.5, t + 0.12, 1, out, 0.45); break;
      case 'match': [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.mallet(f, t + i * 0.08, 0.9, out, 0.8)); break;
      case 'error': this.beep(220, t, 0.12, out, 'triangle', 0.3); this.beep(180, t + 0.14, 0.18, out, 'triangle', 0.3); break;
      case 'end': [480, 380].forEach((f, i) => this.beep(f, t + i * 0.18, 0.16, out, 'sine', 0.25)); break;
      case 'alarm': for (let i = 0; i < 4; i++) this.beep(1760, t + i * 0.14, 0.08, out, 'square', 0.1); break;
    }
  },

  /** DTMF keypad tones */
  dtmf(key) {
    if (!this.init() || OS.settings.silent) return;
    const map = { 1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477], 7: [852, 1209], 8: [852, 1336], 9: [852, 1477], '*': [941, 1209], 0: [941, 1336], '#': [941, 1477] };
    const f = map[key];
    if (!f) return;
    const t = this.ctx.currentTime + 0.005;
    const out = this.out(this.volume * 0.5);
    f.forEach(fr => this.beep(fr, t, 0.14, out, 'sine', 0.3));
  },

  /** European ring-back tone: 425 Hz, 1s on / 4s off */
  ringback() {
    if (!this.init()) return { stop() {} };
    const out = this.out(this.volume * 0.45);
    let alive = true, timer;
    const loop = () => { if (!alive) return; this.beep(425, this.ctx.currentTime + 0.02, 1, out, 'sine', 0.35); timer = setTimeout(loop, 5000); };
    loop();
    return { stop: () => { alive = false; clearTimeout(timer); out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03); } };
  },

  busy() {
    if (!this.init()) return;
    const out = this.out(this.volume * 0.45);
    for (let i = 0; i < 4; i++) this.beep(425, this.ctx.currentTime + 0.02 + i * 0.66, 0.33, out, 'sine', 0.35);
  },

  /* ringtones of nearby players (volume follows distance) */
  nearby: {},
  nearbyRing(data) {
    const cur = this.nearby[data.id];
    if (data.stop) {
      if (cur) { cur.stop(); delete this.nearby[data.id]; }
      return;
    }
    if (!cur) {
      if (data.volume <= 0.01) return;
      this.nearby[data.id] = this.ring(data.ringtone, data.volume);
    } else {
      cur.setVolume(data.volume);
    }
  },
};

'use strict';
/* ==========================================================================
   Music – internet radio player (+ global controller for island / CC)
   ========================================================================== */

const Music = {
  audio: null,
  index: -1,
  custom: null,
  playing: false,
  loading: false,
  volume: 0.7,

  stations() {
    const list = (OS.config.stations || []).slice();
    if (this.custom) list.push(this.custom);
    return list;
  },
  state() { return { station: this.stations()[this.index] || null, playing: this.playing, loading: this.loading, volume: this.volume }; },

  play(i) {
    const st = this.stations()[i];
    if (!st) return;
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = 'none';
      this.audio.addEventListener('playing', () => { this.loading = false; this.emit(); });
      this.audio.addEventListener('waiting', () => { this.loading = true; this.emit(); });
      this.audio.addEventListener('error', () => { if (this.playing) { this.playing = false; this.loading = false; this.emit(); UI.toast(t('Station unavailable')); } });
    }
    this.index = i;
    this.audio.src = st.url;
    this.audio.volume = this.volume;
    this.playing = true;
    this.loading = true;
    this.audio.play().catch(() => { this.playing = false; this.loading = false; this.emit(); });
    this.emit();
  },
  toggle() {
    if (this.index < 0) return this.play(0);
    if (this.playing) { this.audio.pause(); this.audio.removeAttribute('src'); this.audio.load(); this.playing = false; this.loading = false; this.emit(); }
    else this.play(this.index);
  },
  next() { const n = this.stations().length; if (n) this.play((this.index + 1 + n) % n); },
  prev() { const n = this.stations().length; if (n) this.play((this.index - 1 + n) % n); },
  setVolume(v) { this.volume = clamp(v, 0, 1); if (this.audio) this.audio.volume = this.volume; },
  emit() { Bus.emit('music'); Island.render(); },
};

OS.registerApp({
  id: 'music',
  name: 'Music',
  create(el) {
    el.classList.add('music-app');
    const stack = new UI.Stack(el);

    const art = (st, size) => h('div.m-art', { style: { width: size + 'px', height: size + 'px', background: `linear-gradient(145deg, ${st.color || '#fa233b'}, ${st.color || '#fa233b'}55 60%, #111)` } },
      h('span', { html: iconHTML('radio', size * 0.36) }),
      h('b', st.name));

    const page = UI.page({ title: t('Radio'), large: true });
    const mini = h('div.mini-player');
    page.el.appendChild(mini);

    const renderList = () => {
      const list = Music.stations();
      const cur = Music.state();
      swap(page.body,
        list[0] ? h('div.m-feature', { onclick: () => { Music.play(0); openPlayer(); } },
          h('div.m-feature-k', t('FEATURED STATION')), h('div.m-feature-t', list[0].name), h('div.m-feature-s', list[0].genre),
          art(list[0], 340)) : null,
        h('div.list-head.big', t('Stations')),
        h('div.m-grid', list.map((st, i) => h('div.m-tile' + (cur.station === st ? '.on' : ''), { onclick: () => { Music.play(i); } },
          art(st, 166),
          h('b', st.name), h('span', st.genre || t('Live radio')),
          cur.station === st && cur.playing ? h('div.m-eq', [1, 2, 3].map(() => h('i'))) : null))),
        OS.config.allowExternal ? h('div.p16', { style: { marginTop: '18px' } }, h('button.btn.gray', { onclick: async () => {
          const url = await UI.prompt(t('Play from Link'), t('Paste a direct link to an MP3 stream'), { placeholder: 'https://' });
          if (!url || !/^https?:\/\//.test(url)) return;
          Music.custom = { name: t('Custom Stream'), genre: url.replace(/^https?:\/\//, '').slice(0, 30), url, color: '#8e8e93' };
          Music.play(Music.stations().length - 1);
        } }, icon('globe', '', 18), t('Play from Link'))) : null);
    };

    const renderMini = () => {
      const s = Music.state();
      mini.classList.toggle('show', !!s.station);
      if (!s.station) return;
      swap(mini,
        h('div.mp-art', { style: { background: s.station.color } }, icon('radio', '', 18)),
        h('div.mp-title', { onclick: openPlayer }, s.station.name, h('small', s.loading ? t('Connecting…') : s.playing ? t('Live') : t('Paused'))),
        h('button', { html: iconHTML(s.playing ? 'pause' : 'play', 24), onclick: () => Music.toggle() }),
        h('button', { html: iconHTML('forward', 24), onclick: () => Music.next() }));
    };

    let playerSheet = null;
    const openPlayer = () => {
      if (playerSheet) return;
      UI.sheet({
        title: '', left: { icon: 'chevron-down', onClick: () => playerSheet && playerSheet.close() },
        onClose: () => { playerSheet = null; },
        content: (body, api) => {
          playerSheet = api;
          api.el.classList.add('player-sheet');
          const vol = h('input.slider', { type: 'range', min: 0, max: 100, value: Math.round(Music.volume * 100), oninput: e => Music.setVolume(e.target.value / 100) });
          const render = () => {
            const s = Music.state();
            if (!s.station) return;
            api.el.style.setProperty('--pc', s.station.color || '#fa233b');
            swap(body,
              h('div.np-art' + (s.playing ? '.playing' : ''), art(s.station, 300)),
              h('div.np-meta', h('div', h('b', s.station.name), h('span', s.station.genre || '')), h('span.np-live', h('i'), t('LIVE'))),
              h('div.np-progress', h('i')),
              h('div.np-ctrl',
                h('button', { html: iconHTML('backward', 40), onclick: () => Music.prev() }),
                h('button.np-play', { html: iconHTML(s.playing ? 'pause' : 'play', 54), onclick: () => Music.toggle() }),
                h('button', { html: iconHTML('forward', 40), onclick: () => Music.next() })),
              h('div.np-vol', icon('volume', '', 14), vol, icon('volume', '', 20)),
              h('div.np-foot', h('button', { html: iconHTML('chat', 22), onclick: () => OS.openApp('messages', { share: true, draft: `🎧 ${s.station.name} – ${s.station.url}` }) }), h('button', { html: iconHTML('airshare', 22) }), h('button', { html: iconHTML('list', 22), onclick: () => api.close() })));
          };
          api.render = render;
          render();
        },
      });
    };

    stack.push(page, false);
    renderList(); renderMini();
    const off = Bus.on('music', () => { renderList(); renderMini(); if (playerSheet && playerSheet.render) playerSheet.render(); });
    return { onShow: () => { renderList(); renderMini(); }, destroy: off };
  },
});

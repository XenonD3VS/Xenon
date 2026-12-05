'use strict';
/* ==========================================================================
   Camera – live game view through the native cell phone camera
   ========================================================================== */

const Camera = {
  pickCb: null,
  /** opens the camera for one picture, `cb(url)` receives the uploaded photo (or null) */
  pickOnce(cb) {
    if (this.pickCb) this.pickCb(null);
    this.pickCb = cb;
    OS.openApp('camera', { pick: true });
  },
  lastThumb: null,
};

OS.registerApp({
  id: 'camera',
  name: 'Camera',
  statusBar: 'light',
  create(el, params) {
    el.classList.add('camera-app');
    let pick = !!params.pick;
    let selfie = false;
    let mode = 'photo';
    let zoom = 1;
    let timer = 0;
    let flash = false;
    let live = false;
    let busy = false;

    const canvas = h('canvas.cam-canvas', { width: 390, height: 520 });
    const view = new GameView(canvas);
    const flashEl = h('div.cam-flash');
    const grid = h('div.cam-grid', [1, 2, 3, 4].map(() => h('i')));
    const countdown = h('div.cam-count');
    const zoomChips = h('div.cam-zoom');
    const viewport = h('div.cam-view', canvas, grid, countdown, flashEl, zoomChips);
    const thumb = h('button.cam-thumb', { onclick: () => { if (!pick) OS.openApp('photos'); } });
    const shutter = h('button.cam-shutter', { onclick: () => shoot() }, h('i'));
    const flip = h('button.cam-flip', { html: iconHTML('rotate', 26), onclick: () => NUI.post('camera', { action: 'flip' }) });
    const flashBtn = h('button.cam-top-btn', { onclick: () => { flash = !flash; paintTop(); } });
    const timerBtn = h('button.cam-top-btn', { onclick: () => { timer = timer === 0 ? 3 : timer === 3 ? 10 : 0; paintTop(); } });
    const modes = h('div.cam-modes');
    const top = h('div.cam-top', flashBtn, h('div.cam-top-mid', h('span.cam-pill', t('Live'))), timerBtn);
    const review = h('div.cam-review');
    const focusHint = h('div.cam-focus-hint');
    const blocked = h('div.cam-blocked');
    viewport.appendChild(blocked);
    // no way to capture the game: explain instead of showing a black / blue picture
    const paintMode = m => {
      const none = m === 'none';
      swap(blocked, none ? [h('span', { html: iconHTML('camera', 34) }), h('b', t('Camera unavailable')), h('p', t('This client cannot show the game view and screenshot-basic is not running on the server.'))] : null);
      blocked.classList.toggle('show', none);
      shutter.disabled = none;
    };
    view.onMode = paintMode;

    el.append(top, viewport, h('div.cam-bottom', modes, h('div.cam-controls', thumb, shutter, flip)), review, focusHint);

    const paintTop = () => {
      flashBtn.innerHTML = iconHTML(flash ? 'bolt' : 'bolt-off', 22);
      flashBtn.classList.toggle('on', flash);
      timerBtn.innerHTML = iconHTML('timer', 22) + (timer ? `<span>${timer}s</span>` : '');
      timerBtn.classList.toggle('on', !!timer);
    };

    const MODES = [
      { id: 'square', label: t('SQUARE') },
      { id: 'photo', label: t('PHOTO') },
      { id: 'pano', label: t('WIDE') },
    ];
    const paintModes = () => {
      swap(modes, MODES.map(m => h('button' + (m.id === mode ? '.on' : ''), { onclick: () => { mode = m.id; paintModes(); layout(); } }, m.label)));
      const i = MODES.findIndex(m => m.id === mode);
      modes.style.transform = `translateX(${(1 - i) * 74}px)`;
    };

    const layout = () => {
      viewport.dataset.mode = mode;
      const sizes = { photo: [390, 520], square: [390, 390], pano: [390, 220] };
      const [w, hh] = sizes[mode];
      view.setSize(w, hh);
      grid.classList.toggle('show', !!OS.settings.cameraGrid);
    };

    const paintZoom = () => {
      swap(zoomChips, [1, 2, 3].map(z => h('button' + (Math.abs(zoom - z) < 0.01 ? '.on' : (zoom > z && zoom < z + 1 ? '.near' : '')), {
        onclick: () => setZoom(z),
      }, Math.abs(zoom - z) < 0.01 || (zoom > z && zoom < z + 1) ? `${+zoom.toFixed(1)}×` : `${z}`)));
    };
    const setZoom = z => { zoom = clamp(z, 1, 4); view.zoom = zoom; paintZoom(); };

    const paintThumb = () => {
      clear(thumb);
      if (Camera.lastThumb) thumb.appendChild(Media.img(Camera.lastThumb));
    };

    /* ---------------------------------------------------------- lifecycle */
    const start = () => {
      if (live) return;
      live = true;
      layout();
      view.start();
      NUI.post('camera', { action: 'open', selfie });
      el.classList.remove('stopped');
    };
    const stop = () => {
      if (!live) return;
      live = false;
      view.stop();
      NUI.post('camera', { action: 'close' });
      $('#camera-hint').classList.remove('show');
      el.classList.add('stopped');
    };

    const showHint = show => {
      const hint = $('#camera-hint');
      if (!show) { hint.classList.remove('show'); return; }
      hint.innerHTML = `<h4>${esc(t('Camera'))}</h4>
        <div><b>LMB</b>${esc(t('Take a photo'))}</div>
        <div><b>E</b>${esc(t('Switch camera'))}</div>
        <div><b>${esc(t('Wheel'))}</b>${esc(t('Zoom'))}</div>
        <div><b>L-ALT</b>${esc(t('Show cursor'))}</div>
        <div><b>RMB</b>${esc(t('Close camera'))}</div>`;
      hint.classList.add('show');
    };

    /* ------------------------------------------------------------ capture */
    const shoot = async () => {
      if (busy || !live) return;
      busy = true;
      if (timer) {
        for (let i = timer; i > 0; i--) {
          countdown.textContent = i;
          countdown.classList.remove('pop'); void countdown.offsetWidth; countdown.classList.add('pop');
          Sound.ui('tap');
          await sleep(1000);
          if (!live) { busy = false; countdown.textContent = ''; return; }
        }
        countdown.textContent = '';
      }
      if (flash) { OS.setFlashlight(true); await sleep(250); }
      const cfg = await Media.config();
      let data;
      try {
        data = await view.capture({ aspect: mode === 'pano' ? 'landscape' : mode === 'square' ? 'square' : 'portrait', quality: cfg.quality || 0.82, maxWidth: cfg.maxWidth || 1080 });
      } catch (e) {
        console.warn('[xphone] camera:', e && e.message);
        if (e && e.message === 'camera_unavailable') { if (flash) OS.setFlashlight(false); busy = false; UI.error('camera_unavailable'); return; }
      }
      if (flash) OS.setFlashlight(false);
      Sound.ui('shutter');
      flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go');
      if (!data) { busy = false; UI.error('server_error'); return; }

      if (pick) { busy = false; showReview(data); return; }

      // optimistic thumbnail
      Camera.lastThumb = data;
      paintThumb();
      thumb.classList.remove('bump'); void thumb.offsetWidth; thumb.classList.add('bump');
      busy = false;
      try {
        const url = await Media.upload(data);
        await NUI.server('photos:save', { url, kind: selfie ? 'selfie' : 'photo' });
        Bus.emit('photos:changed');
      } catch (e) {
        UI.error(e.message);
      }
    };

    const showReview = data => {
      swap(review,
        h('img.cam-review-img', { src: data }),
        h('div.cam-review-bar',
          h('button', { onclick: () => { review.classList.remove('show'); } }, t('Retake')),
          h('button.bold', { onclick: async () => {
            const btn = review.querySelector('.bold');
            btn.textContent = t('Uploading…');
            btn.disabled = true;
            try {
              const url = await Media.upload(data);
              NUI.server('photos:save', { url, kind: selfie ? 'selfie' : 'photo' });
              Camera.lastThumb = data;
              const cb = Camera.pickCb;
              Camera.pickCb = null;
              review.classList.remove('show');
              pick = false;
              cb && cb(url);
            } catch (e) {
              btn.textContent = t('Use Photo');
              btn.disabled = false;
              UI.error(e.message);
            }
          } }, t('Use Photo'))));
      review.classList.add('show');
    };

    /* ----------------------------------------------------- client events */
    const offs = [
      Bus.on('camera', d => {
        if (OS.active !== 'camera') return;
        switch (d.state) {
          case 'opened': selfie = !!d.selfie; showHint(d.hint !== false); paintFocus(); break;
          case 'flipped': selfie = !!d.selfie; el.classList.toggle('selfie', selfie); break;
          case 'capture': shoot(); break;
          case 'zoom': setZoom(zoom + (d.delta > 0 ? 0.25 : -0.25)); break;
          case 'exit':
            stop();
            if (Camera.pickCb) { const cb = Camera.pickCb; Camera.pickCb = null; cb(null); } else OS.goHome();
            break;
          case 'closed': live = false; view.stop(); $('#camera-hint').classList.remove('show'); el.classList.add('stopped'); break;
        }
      }),
      Bus.on('open', () => { if (OS.active === 'camera' && !OS.locked) start(); }),
      Bus.on('unlock', () => { if (OS.active === 'camera') start(); }),
      Bus.on('close', () => { live = false; view.stop(); }),
    ];
    const paintFocus = () => swap(focusHint, h('span', h('b', 'L-ALT'), ' ' + t('cursor · mouse moves the camera')));

    paintTop(); paintModes(); paintZoom(); paintThumb(); paintMode(view.mode);
    if (!Camera.lastThumb) NUI.server('photos:list', {}).then(list => { if (Array.isArray(list) && list[0]) { Camera.lastThumb = list[0].url; paintThumb(); } });
    start();

    return {
      resume(p) { if (p && p.pick) pick = true; start(); },
      onShow() { start(); },
      onHide() {
        stop();
        review.classList.remove('show');
        if (Camera.pickCb) { const cb = Camera.pickCb; Camera.pickCb = null; pick = false; cb(null); }
      },
      destroy() { stop(); offs.forEach(f => f()); },
    };
  },
});

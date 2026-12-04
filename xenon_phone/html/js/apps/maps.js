'use strict';
/* ==========================================================================
   Maps – stylised map of the island, places, waypoints, sharing location
   ========================================================================== */

const MapArt = {
  // rough outline of the island in world coordinates (hand traced)
  coast: [[-1900, -3550], [-700, -3650], [300, -3350], [1250, -3450], [1650, -2600], [2600, -1800], [2950, -700], [3100, 300], [3500, 1500], [3750, 3000], [3950, 4400], [3400, 5600], [2400, 6500], [1500, 6600], [600, 7300], [-100, 7100], [-600, 6400], [-1400, 5600], [-2300, 4700], [-2750, 3500], [-3150, 2300], [-3450, 1100], [-3000, 300], [-2300, -200], [-1950, -900], [-1750, -1450], [-2100, -2000], [-2200, -2700]],
  roads: [
    [[-1650, -2650], [-1100, -1500], [-600, -800], [-200, 200], [-1200, 1300], [-2600, 2200], [-2700, 3500], [-2100, 4700], [-900, 5900], [-200, 6500], [800, 6700], [1700, 6400]], // Great Ocean Hwy
    [[700, -2600], [900, -1200], [1100, -300], [1300, 800], [1900, 2300], [2500, 3300], [2700, 4500], [2400, 5400], [1700, 6400]], // Senora Fwy
    [[-400, -1800], [400, -1400], [1200, -900], [2100, -300], [2700, 900], [3000, 2400], [2900, 3600]], // Palomino
    [[-2300, 600], [-900, 900], [400, 1200], [1300, 800]], // Vinewood hills
    [[200, 3400], [1100, 3650], [1900, 3700], [2700, 3600]], // Sandy road
  ],
  bounds() { return OS.config.mapBounds || { minX: -4140, maxX: 4560, minY: -4300, maxY: 8400 }; },
  sx(x) { return x - this.bounds().minX; },
  sy(y) { return this.bounds().maxY - y; },
  path(points) { return points.map((p, i) => (i ? 'L' : 'M') + this.sx(p[0]).toFixed(0) + ' ' + this.sy(p[1]).toFixed(0)).join(' '); },

  /** full svg (string) of the island */
  svg(extra = '', viewBox) {
    const b = this.bounds();
    const w = b.maxX - b.minX, hh = b.maxY - b.minY;
    const coast = this.path(this.coast) + 'Z';
    const city = `<rect x="${this.sx(-1600)}" y="${this.sy(400)}" width="3200" height="2900" rx="380" class="m-city"/>`;
    const grid = [];
    for (let x = -1500; x <= 1500; x += 250) grid.push(`M${this.sx(x)} ${this.sy(350)} V${this.sy(-2400)}`);
    for (let y = -2400; y <= 350; y += 250) grid.push(`M${this.sx(-1550)} ${this.sy(y)} H${this.sx(1550)}`);
    const img = OS.config.mapImage ? `<image href="${esc(OS.config.mapImage)}" x="0" y="0" width="${w}" height="${hh}" preserveAspectRatio="none"/>` : `
      <path d="${coast}" class="m-land"/>
      <ellipse cx="${this.sx(1450)}" cy="${this.sy(4200)}" rx="950" ry="430" class="m-water"/>
      <ellipse cx="${this.sx(-400)}" cy="${this.sy(1900)}" rx="900" ry="650" class="m-park"/>
      <ellipse cx="${this.sx(2600)}" cy="${this.sy(5300)}" rx="700" ry="500" class="m-park"/>
      ${city}
      <path d="${grid.join('')}" class="m-grid"/>
      ${this.roads.map(r => `<path d="${this.path(r)}" class="m-road-out"/><path d="${this.path(r)}" class="m-road"/>`).join('')}`;
    return `<svg class="map-svg" viewBox="${viewBox || `0 0 ${w} ${hh}`}" preserveAspectRatio="xMidYMid slice"><rect x="-5000" y="-5000" width="${w + 10000}" height="${hh + 10000}" class="m-sea"/>${img}${extra}</svg>`;
  },

  /** small preview with a pin, used in message bubbles */
  mini(x, y) {
    const r = 650;
    const vb = `${this.sx(x) - r} ${this.sy(y) - r * 0.55} ${r * 2} ${r * 1.1}`;
    const pin = `<circle cx="${this.sx(x)}" cy="${this.sy(y)}" r="60" fill="#ff3b30" stroke="#fff" stroke-width="22"/>`;
    return h('div.map-mini', { html: this.svg(pin, vb) });
  },
};

OS.registerApp({
  id: 'maps',
  name: 'Maps',
  create(el) {
    el.classList.add('maps-app');
    let loc = null;
    let view = { cx: 200, cy: -900, scale: 0.09 }; // world centre, px per world unit
    let selected = null;
    let sheetState = 'mid';

    const canvas = h('div.map-canvas');
    const layer = h('div.map-layer');
    const pins = h('div.map-pins');
    canvas.append(layer, pins);
    layer.innerHTML = MapArt.svg();
    const svgEl = layer.firstChild;
    const b = MapArt.bounds();
    const W = b.maxX - b.minX, H = b.maxY - b.minY;
    svgEl.setAttribute('width', W);
    svgEl.setAttribute('height', H);
    svgEl.setAttribute('preserveAspectRatio', 'none');

    const places = () => (OS.config.places || []).concat((OS.settings.places || []).map(p => Object.assign({ saved: true, icon: 'star', color: '#ff9500' }, p)));
    const distance = p => loc ? Math.hypot(p.x - loc.x, p.y - loc.y) : null;
    const fmtDist = d => d == null ? '' : d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`;

    const apply = () => {
      const r = canvas.getBoundingClientRect();
      const s = OSScale();
      const w = r.width / s || 390, hh = r.height / s || 844;
      const tx = w / 2 - MapArt.sx(view.cx) * view.scale;
      const ty = hh / 2 - MapArt.sy(view.cy) * view.scale;
      layer.style.transform = `translate(${tx}px, ${ty}px) scale(${view.scale})`;
      $$('.map-pin', pins).forEach(pin => {
        const x = +pin.dataset.x, y = +pin.dataset.y;
        pin.style.transform = `translate(${tx + MapArt.sx(x) * view.scale}px, ${ty + MapArt.sy(y) * view.scale}px)`;
      });
    };

    const paintPins = () => {
      swap(pins,
        places().map(p => h('button.map-pin' + (selected === p ? '.sel' : ''), { dataset: { x: p.x, y: p.y }, onclick: e => { e.stopPropagation(); select(p); } },
          h('span', { style: { background: p.color || '#ff3b30' }, html: iconHTML(p.icon || 'pin-fill', 14) }), selected === p ? h('b', p.name) : null)),
        loc ? h('div.map-pin.me', { dataset: { x: loc.x, y: loc.y } }, h('i'), h('em', { style: { transform: `rotate(${-(loc.heading || 0)}deg)` } })) : null);
      apply();
    };

    /* pan + zoom */
    let drag = null;
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, cx: view.cx, cy: view.cy }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      const s = OSScale();
      view.cx = drag.cx - (e.clientX - drag.x) / s / view.scale;
      view.cy = drag.cy + (e.clientY - drag.y) / s / view.scale;
      apply();
    });
    canvas.addEventListener('pointerup', () => { drag = null; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.25 : 0.8); }, { passive: false });
    canvas.addEventListener('dblclick', () => zoomBy(1.6));
    const zoomBy = f => { view.scale = clamp(view.scale * f, 0.03, 0.8); apply(); };
    const centerOn = (x, y, scale) => { view.cx = x; view.cy = y; if (scale) view.scale = scale; layer.classList.add('anim'); pins.classList.add('anim'); apply(); setTimeout(() => { layer.classList.remove('anim'); pins.classList.remove('anim'); }, 500); };

    /* bottom card */
    const card = h('div.map-card.' + sheetState);
    const setSheet = st => { sheetState = st; card.className = 'map-card ' + st; };
    UI.onSwipe(card, { up: () => setSheet(sheetState === 'min' ? 'mid' : 'full'), down: () => setSheet(sheetState === 'full' ? 'mid' : 'min') });

    const renderCard = (q = '') => {
      if (selected) {
        const p = selected;
        swap(card, h('div.mc-grab'),
          h('div.mc-place',
            h('div.mc-head', h('div', h('h2', p.name), h('span', [p.saved ? t('Saved place') : t('Place'), fmtDist(distance(p))].filter(Boolean).join(' · '))), h('button.mc-close', { html: iconHTML('x', 14), onclick: () => { selected = null; paintPins(); renderCard(); } })),
            h('div.mc-actions',
              h('button.btn', { onclick: () => { NUI.post('setWaypoint', { x: p.x, y: p.y }); UI.hud(t('Waypoint set'), 'navigate'); } }, icon('navigate', '', 18), t('Directions')),
              h('button.btn.gray', { onclick: () => OS.openApp('messages', { share: true, draft: `📍 ${p.name}` }) }, icon('share', '', 18))),
            p.saved ? h('button.mc-remove', { onclick: () => { OS.saveSettings({ places: (OS.settings.places || []).filter(x => !(x.x === p.x && x.y === p.y)) }); selected = null; paintPins(); renderCard(); } }, t('Remove from Saved')) : null));
        return;
      }
      const input = h('input', { placeholder: t('Search Maps'), value: q, oninput: e => renderList(e.target.value.trim().toLowerCase()) });
      const list = h('div.mc-list');
      const renderList = query => {
        const items = places().filter(p => !query || p.name.toLowerCase().includes(query)).sort((a, c) => (distance(a) || 0) - (distance(c) || 0));
        swap(list,
          h('div.mc-section', t('Places')),
          items.map(p => h('div.mc-row', { onclick: () => select(p) }, h('span.mc-ic', { style: { background: p.color || '#ff3b30' }, html: iconHTML(p.icon || 'pin-fill', 16) }), h('div.flex1', h('b', p.name), h('span', fmtDist(distance(p)) || t('Unknown distance'))), icon('chevron-right', 'chev', 11))));
      };
      swap(card, h('div.mc-grab'),
        h('div.mc-search', icon('search', '', 17), input, h('div.mc-me', UI.avatar(OS.phone.name, OS.settings.avatar, 32, OS.phone.number))),
        loc ? h('div.mc-here', h('div.mc-here-ic', { html: iconHTML('location', 18) }), h('div.flex1', h('b', loc.street || t('Current Location')), h('span', [loc.cross, loc.zone].filter(Boolean).join(', '))),
          h('button.btn.small.tinted', { onclick: () => saveHere() }, icon('star', '', 14), t('Save')),
          h('button.btn.small.tinted', { onclick: () => shareHere() }, icon('share', '', 14))) : null,
        list);
      input.addEventListener('focus', () => setSheet('full'));
      renderList(q);
    };

    const select = p => { selected = p; paintPins(); renderCard(); setSheet('mid'); centerOn(p.x, p.y - 400 / view.scale * 0.6, Math.max(view.scale, 0.14)); };

    const saveHere = async () => {
      if (!loc) return;
      const name = await UI.prompt(t('Save Location'), t('Name this place'), { value: loc.street || '', max: 40 });
      if (!name) return;
      OS.saveSettings({ places: (OS.settings.places || []).concat([{ name, x: Math.round(loc.x), y: Math.round(loc.y), z: Math.round(loc.z || 0) }]) });
      paintPins(); renderCard();
      UI.hud(t('Saved'), 'star-fill');
    };
    const shareHere = async () => {
      const c = await UI.pickContact({ title: t('Share Location') });
      if (!c) return;
      const res = await NUI.server('messages:send', { number: c.number, attachments: [{ type: 'location', x: loc.x, y: loc.y, z: loc.z, label: [loc.street, loc.zone].filter(Boolean).join(', ') }] });
      if (!res || res.error) UI.error(res); else UI.hud(t('Sent'), 'check');
    };

    const locate = async (center) => {
      const l = await NUI.post('location');
      if (l) loc = l; else if (!NUI.inGame) loc = { x: 215, y: -810, z: 30, heading: 40, street: 'Strawberry Ave', cross: 'Vespucci Blvd', zone: 'Pillbox Hill' };
      paintPins();
      if (!selected) renderCard();
      if (center && loc) centerOn(loc.x, loc.y, Math.max(view.scale, 0.12));
    };

    el.append(canvas,
      h('div.map-ctrls', h('button', { html: iconHTML('location', 20), onclick: () => locate(true) }), h('button', { html: iconHTML('plus', 20), onclick: () => zoomBy(1.4) }), h('button', { html: iconHTML('minus', 20), onclick: () => zoomBy(0.7) })),
      card);
    paintPins();
    renderCard();
    setTimeout(() => locate(true), 60);
    const timer = setInterval(() => { if (OS.active === 'maps' && OS.isOpen) locate(false); }, 4000);
    return { onShow: () => { apply(); locate(false); }, destroy: () => clearInterval(timer) };
  },
});

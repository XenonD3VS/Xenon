'use strict';
/* ==========================================================================
   UI kit
   ========================================================================== */

const UI = {};

/* ------------------------------------------------------------------ page */
UI.navButton = b => {
  if (!b) return null;
  if (b instanceof Node) return b;
  const btn = h('button.nav-btn' + (b.bold ? '.bold' : ''), {
    onclick: e => { e.stopPropagation(); b.onClick && b.onClick(e); },
    disabled: b.disabled,
    style: b.color ? { color: b.color } : null,
  });
  if (b.icon) btn.appendChild(icon(b.icon));
  if (b.label) btn.appendChild(document.createTextNode(b.label));
  return btn;
};

/**
 * page({ title, large, back, backLabel, onBack, right, left, search, plain, solid, noScroll })
 */
UI.page = (o = {}) => {
  const el = h('div.page' + (o.plain ? '.plain' : '') + (o.className ? '.' + o.className : ''));
  const page = { el, opts: o };
  const nav = h('div.nav' + (o.large ? '.has-large' : '') + (o.solid ? '.solid' : '') + (o.transparent ? '.transparent' : ''));
  const left = h('div.nav-side.left');
  const right = h('div.nav-side.right');
  const title = h('div.nav-title', o.title || '');
  if (o.back) {
    left.appendChild(h('button.nav-btn.back', {
      onclick: () => (o.onBack ? o.onBack() : page.stack && page.stack.pop()),
    }, icon('chevron-left'), o.backLabel != null ? o.backLabel : t('Back')));
  }
  (o.left || []).forEach(b => left.appendChild(UI.navButton(b)));
  (o.right || []).forEach(b => right.appendChild(UI.navButton(b)));
  nav.append(left, title, right);

  const scroll = h('div.scroll' + (o.tabbar ? '.with-tabbar' : '') + (o.noNav ? '.no-nav' : ''));
  if (o.large) scroll.appendChild(page.largeTitle = h('div.large-title', o.title || ''));
  if (o.search) {
    page.searchInput = h('input', { placeholder: o.search.placeholder || t('Search'), oninput: e => o.search.onInput(e.target.value.trim()) });
    scroll.appendChild(h('div.search', icon('search'), page.searchInput));
  }
  const body = h('div.body');
  scroll.appendChild(body);
  const threshold = o.large ? 38 : 2;
  scroll.addEventListener('scroll', () => nav.classList.toggle('scrolled', scroll.scrollTop > threshold), { passive: true });

  if (!o.noNav) el.appendChild(nav);
  el.appendChild(scroll);
  Object.assign(page, {
    nav, scroll, body, titleEl: title, rightEl: right, leftEl: left,
    setTitle(text) { title.textContent = text; if (page.largeTitle) page.largeTitle.textContent = text; },
    setRight(btns) { swap(right, (btns || []).map(UI.navButton)); },
    setLeft(btns) { swap(left, (btns || []).map(UI.navButton)); },
  });
  return page;
};

/* ----------------------------------------------------------------- stack */
class Stack {
  constructor(root) { this.root = root; this.pages = []; }
  get top() { return this.pages[this.pages.length - 1]; }
  get depth() { return this.pages.length; }

  push(page, animate = true) {
    const prev = this.top;
    page.stack = this;
    this.root.appendChild(page.el);
    this.pages.push(page);
    if (animate && prev) {
      page.el.classList.add('push-in');
      prev.el.classList.add('under');
      setTimeout(() => {
        page.el.classList.remove('push-in');
        prev.el.classList.remove('under');
        if (this.pages.includes(prev) && this.top !== prev) prev.el.classList.add('covered');
      }, 470);
    } else if (prev) {
      prev.el.classList.add('covered');
    }
    page.onShow && page.onShow();
    return page;
  }

  pop() {
    if (this.pages.length <= 1) return false;
    const page = this.pages.pop();
    const prev = this.top;
    prev.el.classList.remove('covered', 'under');
    prev.el.classList.add('under-back');
    page.el.classList.add('push-out');
    setTimeout(() => {
      page.el.remove();
      prev.el.classList.remove('under-back');
      page.onDestroy && page.onDestroy();
    }, 400);
    prev.onShow && prev.onShow();
    return true;
  }

  popToRoot() { while (this.pages.length > 1) { const p = this.pages.pop(); p.el.remove(); p.onDestroy && p.onDestroy(); } this.top && this.top.el.classList.remove('covered'); this.top && this.top.onShow && this.top.onShow(); }

  reset(page) {
    this.pages.forEach(p => { p.el.remove(); p.onDestroy && p.onDestroy(); });
    this.pages = [];
    return this.push(page, false);
  }
}
UI.Stack = Stack;

/* ----------------------------------------------------------------- lists */
UI.list = (rows, o = {}) => {
  const frag = document.createDocumentFragment();
  if (o.head) frag.appendChild(h('div.list-head' + (o.big ? '.big' : ''), o.head));
  frag.appendChild(h('div.list' + (o.plain ? '.plain' : ''), { style: o.style }, rows.filter(Boolean)));
  if (o.foot) frag.appendChild(h('div.list-foot', o.foot));
  return frag;
};

UI.row = (o = {}) => {
  const right = [];
  if (o.value != null) right.push(h('span.row-value', o.value));
  if (o.right) right.push(o.right);
  if (o.check) right.push(icon('check', 'check'));
  if (o.chevron || (o.onClick && o.chevron !== false && !o.check && !o.right && !o.noChevron)) right.push(icon('chevron-right', 'chev'));
  const cls = ['row'];
  if (o.onClick) cls.push('tap');
  if (o.danger) cls.push('danger');
  if (o.accent) cls.push('accent');
  if (o.center) cls.push('center');
  if (o.tall) cls.push('tall');
  if (o.cls) cls.push(o.cls);
  return h('div.' + cls.join('.'), { onclick: o.onClick },
    o.icon || null,
    h('div.row-main',
      o.content || h('div.row-text',
        h('div.row-title' + (o.wrap ? '.wrap' : ''), o.title),
        o.sub != null && o.sub !== '' ? h('div.row-sub' + (o.subWrap ? '.wrap' : ''), o.sub) : null),
      right));
};

UI.switch = (value, onChange) => {
  const el = h('div.switch' + (value ? '.on' : ''), {
    onclick: e => {
      e.stopPropagation();
      el.classList.toggle('on');
      Sound.ui('tap');
      onChange && onChange(el.classList.contains('on'));
    },
  });
  el.set = v => el.classList.toggle('on', !!v);
  return el;
};

UI.seg = (options, active, onChange) => {
  const el = h('div.seg');
  const thumb = h('div.seg-thumb');
  el.appendChild(thumb);
  const buttons = options.map((o, i) => h('button' + (o.id === active ? '.on' : ''), {
    onclick: () => { set(o.id); onChange && onChange(o.id); },
  }, o.label));
  buttons.forEach(b => el.appendChild(b));
  const set = id => {
    const idx = Math.max(0, options.findIndex(o => o.id === id));
    buttons.forEach((b, i) => b.classList.toggle('on', i === idx));
    thumb.style.width = `calc((100% - 4px) / ${options.length})`;
    thumb.style.left = `calc(2px + (100% - 4px) / ${options.length} * ${idx})`;
  };
  set(active);
  el.set = set;
  return el;
};

UI.tabbar = (tabs, active, onChange) => {
  const el = h('div.tabbar');
  const btns = {};
  tabs.forEach(tb => {
    const b = h('button', { onclick: () => { set(tb.id); onChange(tb.id); } });
    b.innerHTML = iconHTML(tb.icon);
    b.appendChild(h('span', tb.label));
    btns[tb.id] = b;
    el.appendChild(b);
  });
  const set = id => {
    tabs.forEach(tb => {
      const b = btns[tb.id];
      const on = tb.id === id;
      b.classList.toggle('on', on);
      const svg = b.querySelector('svg');
      if (svg && tb.iconActive) svg.innerHTML = GLYPHS[on ? tb.iconActive : tb.icon];
    });
  };
  set(active);
  el.set = set;
  el.badge = (id, n) => {
    const b = btns[id];
    if (!b) return;
    let badge = b.querySelector('.badge');
    if (!n) { badge && badge.remove(); return; }
    if (!badge) { badge = h('span.badge'); b.appendChild(badge); }
    badge.textContent = n > 99 ? '99+' : n;
  };
  return el;
};

UI.avatar = (name, url, size = 40, seed) => {
  const s = typeof size === 'number' ? size : 40;
  const c = 'c' + ((hashStr(seed || name) % 7) + 1);
  const el = h('div.avatar' + (url ? '' : (initials(name) ? '.' + c : '')), { style: { width: s + 'px', height: s + 'px', fontSize: Math.round(s * 0.4) + 'px' } });
  if (url) el.appendChild(Media.img(url));
  else if (initials(name)) el.textContent = initials(name);
  else el.innerHTML = iconHTML('person-fill');
  return el;
};

UI.empty = (glyph, title, text, button) => h('div.empty',
  glyph ? icon(glyph) : null,
  title ? h('h3', title) : null,
  text ? h('p', text) : null,
  button ? h('button.btn.small.pill', { onclick: button.onClick }, button.label) : null);

UI.spinner = () => h('div.spinner', Array.from({ length: 8 }, (_, i) => h('i', { style: { transform: `rotate(${i * 45}deg)`, animationDelay: `${-(8 - i) * 0.125}s` } })));

UI.search = (placeholder, onInput) => {
  const input = h('input', { placeholder: placeholder || t('Search'), oninput: e => onInput(e.target.value.trim()) });
  const el = h('div.search', icon('search'), input);
  el.input = input;
  return el;
};

/** row with swipe-left actions */
UI.swipeRow = (content, actions) => {
  const acts = h('div.swipe-actions', actions.map(a => h('button.' + (a.color || 'red'), {
    onclick: e => { e.stopPropagation(); close(); a.onClick(); },
  }, a.icon ? icon(a.icon, '', 20) : null, a.label)));
  const wrap = h('div.swipe-content', content);
  const el = h('div.swipe-row', acts, wrap);
  const max = actions.length * 76;
  let startX = 0, startY = 0, dx = 0, open = false, decided = false, horizontal = false;
  const close = () => { open = false; wrap.style.transform = ''; setTimeout(() => { if (!open) el.classList.remove('active'); }, 360); };
  const move = e => {
    const mx = e.clientX - startX, my = e.clientY - startY;
    if (!decided && (Math.abs(mx) > 6 || Math.abs(my) > 6)) { decided = true; horizontal = Math.abs(mx) > Math.abs(my); }
    if (!horizontal) return;
    dx = clamp((open ? -max : 0) + mx, -max - 30, 0);
    el.classList.add('active');
    wrap.classList.add('dragging');
    wrap.style.transform = `translateX(${dx}px)`;
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    wrap.classList.remove('dragging');
    if (!horizontal) return;
    if (dx < -max / 2) { open = true; wrap.style.transform = `translateX(${-max}px)`; } else close();
  };
  wrap.addEventListener('pointerdown', e => {
    startX = e.clientX; startY = e.clientY; decided = false; horizontal = false;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
  wrap.addEventListener('click', e => { if (horizontal) { e.stopPropagation(); e.preventDefault(); horizontal = false; } }, true);
  el.close = close;
  return el;
};

/* -------------------------------------------------------------- overlays */
UI.layer = () => $('#overlay-layer');

UI.sheet = (o = {}) => {
  const layer = UI.layer();
  const ov = h('div.overlay');
  const back = h('div.backdrop', { onclick: () => o.dismissable !== false && close() });
  const sheet = h('div.sheet' + (o.grouped ? '.grouped' : '') + (o.half ? '.half' : ''));
  const navEl = h('div.sheet-nav');
  const leftBtn = o.left === false ? null : UI.navButton(typeof o.left === 'object' ? o.left : { label: o.left || t('Cancel'), onClick: () => close() });
  const rightWrap = h('div.nav-side.right');
  const setRight = b => swap(rightWrap, b ? UI.navButton(b) : null);
  setRight(o.right);
  navEl.append(h('div.nav-side.left', leftBtn), h('div.nav-title', o.title || ''), rightWrap);
  const body = h('div.sheet-body');
  sheet.append(h('div.sheet-grabber'), navEl, body);
  ov.append(back, sheet);
  layer.appendChild(ov);
  const app = OS.activeAppEl();
  if (app && !o.half) app.classList.add('sheet-behind');
  let closed = false;
  const close = (result) => {
    if (closed) return;
    closed = true;
    sheet.classList.add('out');
    back.classList.add('out');
    if (app && !$$('.overlay .sheet:not(.out):not(.half)').length) app.classList.remove('sheet-behind');
    setTimeout(() => ov.remove(), 380);
    o.onClose && o.onClose(result);
  };
  const api = { el: sheet, body, close, setRight, setTitle: tt => { navEl.querySelector('.nav-title').textContent = tt; } };
  if (typeof o.content === 'function') o.content(body, api);
  else if (o.content) body.appendChild(o.content);
  OS.pushBack(() => { close(); return true; }, ov);
  return api;
};

UI.alert = (o = {}) => new Promise(resolve => {
  const layer = UI.layer();
  const inputs = (o.inputs || []).map(i => h('input.a-input', { placeholder: i.placeholder || '', value: i.value || '', type: i.type || 'text', maxLength: i.max || 200 }));
  const buttons = o.buttons || [{ label: 'OK', style: 'bold' }];
  const wrap = h('div.alert-wrap');
  const done = (btn) => {
    wrap.remove();
    resolve({ button: btn, values: inputs.map(i => i.value), value: inputs[0] ? inputs[0].value : null });
  };
  const box = h('div.alert',
    h('div.a-body',
      o.title ? h('div.a-title', o.title) : null,
      o.message ? h('div.a-msg', o.message) : null,
      inputs),
    h('div.a-btns' + (buttons.length > 2 ? '.stack' : ''), buttons.map(b => h('button.a-btn' + (b.style ? '.' + b.style : ''), { onclick: () => done(b.value != null ? b.value : b.label) }, b.label))));
  wrap.appendChild(box);
  layer.appendChild(wrap);
  OS.pushBack(() => { done(null); return true; }, wrap);
  if (inputs[0]) setTimeout(() => inputs[0].focus(), 250);
  inputs.forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') done(buttons[buttons.length - 1].value != null ? buttons[buttons.length - 1].value : buttons[buttons.length - 1].label); }));
});

UI.confirm = async (title, message, okLabel, destructive) => {
  const r = await UI.alert({ title, message, buttons: [{ label: t('Cancel'), value: false }, { label: okLabel || 'OK', style: destructive ? 'destructive' : 'bold', value: true }] });
  return r.button === true;
};

UI.prompt = async (title, message, input = {}) => {
  const r = await UI.alert({ title, message, inputs: [input], buttons: [{ label: t('Cancel'), value: false }, { label: input.ok || 'OK', style: 'bold', value: true }] });
  return r.button === true ? r.value : null;
};

UI.actions = (o = {}) => {
  const layer = UI.layer();
  const ov = h('div.overlay');
  const back = h('div.backdrop', { onclick: () => close() });
  const close = () => { sheet.classList.add('out'); back.classList.add('out'); setTimeout(() => ov.remove(), 300); };
  const sheet = h('div.action-sheet',
    h('div.as-group',
      o.title ? h('div.as-title', o.title) : null,
      (o.options || []).filter(Boolean).map(op => h('button.as-btn' + (op.destructive ? '.destructive' : ''), {
        onclick: () => { close(); op.onClick && op.onClick(); },
      }, op.label))),
    h('div.as-cancel', h('button.as-btn', { onclick: close }, t('Cancel'))));
  ov.append(back, sheet);
  layer.appendChild(ov);
  OS.pushBack(() => { close(); return true; }, ov);
};

UI.hud = (text, glyph = 'check') => {
  const el = h('div.hud', glyph ? icon(glyph) : null, h('div.h-text', text));
  $('#screen').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, 1300);
};

UI.toast = (text) => {
  $$('#screen > .toast').forEach(t => t.remove());
  const el = h('div.toast', text);
  $('#screen').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, 2200);
};

UI.error = (res) => {
  Sound.ui('error');
  UI.toast(errorText(res && res.error ? res.error : res));
};

/* --------------------------------------------------------------- pickers */
UI.pickPhoto = (o = {}) => new Promise(async resolve => {
  let selected = [];
  let resolved = false;
  let viaCamera = false;
  const finish = v => { if (!resolved) { resolved = true; resolve(v); } };
  const sheet = UI.sheet({
    title: o.title || t('Photos'),
    right: o.multiple ? { label: t('Add'), bold: true, onClick: () => { finish(selected.slice()); sheet.close(); } } : null,
    onClose: () => { if (!viaCamera) finish(o.multiple ? [] : null); },
    content: async body => {
      const actions = h('div.btn-row', { style: { margin: '6px 0 14px' } },
        h('button.btn.gray.small', { style: { flex: 1 }, onclick: () => {
          viaCamera = true;
          const back = OS.active;
          sheet.close();
          Camera.pickOnce(url => { finish(o.multiple ? (url ? [url] : []) : url); if (back && back !== 'camera') OS.openApp(back); });
        } }, icon('camera', '', 18), t('Camera')),
        OS.config.allowExternal ? h('button.btn.gray.small', { style: { flex: 1 }, onclick: async () => {
          const url = await UI.prompt(t('Image link'), t('Paste a direct link to an image (https://...)'), { placeholder: 'https://' });
          if (url && /^https?:\/\//.test(url)) { finish(o.multiple ? [url] : url); sheet.close(); }
        } }, icon('globe', '', 18), t('From URL')) : null);
      body.appendChild(actions);
      const spinner = UI.spinner();
      body.appendChild(spinner);
      const photos = await NUI.server('photos:list', {}) || [];
      spinner.remove();
      if (!photos.length) { body.appendChild(UI.empty('photo', t('No photos'), t('Take a photo with the Camera app.'))); return; }
      body.appendChild(h('div.grid3', photos.map(p => {
        const tile = h('div.tile', {
          onclick: () => {
            if (!o.multiple) { finish(p.url); sheet.close(); return; }
            const i = selected.indexOf(p.url);
            if (i >= 0) selected.splice(i, 1); else if (selected.length < (o.max || 4)) selected.push(p.url);
            tile.classList.toggle('sel', selected.includes(p.url));
          },
        }, Media.img(p.url));
        return tile;
      })));
    },
  });
});

UI.pickContact = (o = {}) => new Promise(resolve => {
  let resolved = false;
  const finish = v => { if (!resolved) { resolved = true; resolve(v); } };
  const sheet = UI.sheet({
    title: o.title || t('Contacts'),
    onClose: () => finish(null),
    content: body => {
      const list = h('div');
      const render = q => {
        const items = OS.contacts.filter(c => !q || c.name.toLowerCase().includes(q.toLowerCase()) || c.number.includes(q.replace(/\s/g, '')));
        swap(list, items.length
          ? UI.list(items.map(c => UI.row({
            icon: UI.avatar(c.name, c.avatar, 36), title: c.name, sub: Fmt.number(c.number), noChevron: true,
            onClick: () => { finish(c); sheet.close(); },
          })))
          : UI.empty('person', t('No contacts')));
      };
      body.append(UI.search(t('Search'), render), list);
      if (o.allowNumber) {
        body.prepend(h('div.p16', { style: { marginBottom: '12px' } }, h('button.btn.tinted.small', {
          onclick: async () => {
            const n = await UI.prompt(t('Phone number'), '', { placeholder: Fmt.number('601234567'), type: 'tel' });
            if (n) { finish({ name: Fmt.number(n), number: n.replace(/\D/g, '') }); sheet.close(); }
          },
        }, icon('keypad', '', 16), t('Enter number'))));
      }
      render('');
    },
  });
});

/* ------------------------------------------------- swipe-to-close helper */
UI.onSwipe = (el, { up, down, left, right, threshold = 40 }) => {
  let sx = 0, sy = 0, active = false;
  el.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; active = true; });
  el.addEventListener('pointerup', e => {
    if (!active) return;
    active = false;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dy) > Math.abs(dx)) {
      if (dy < -threshold && up) up(e);
      else if (dy > threshold && down) down(e);
    } else {
      if (dx < -threshold && left) left(e);
      else if (dx > threshold && right) right(e);
    }
  });
};

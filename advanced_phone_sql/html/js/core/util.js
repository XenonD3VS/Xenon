'use strict';
/* ==========================================================================
   Helpers: DOM, formatting, i18n
   ========================================================================== */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const PROP_KEYS = new Set(['value', 'checked', 'disabled', 'placeholder', 'type', 'maxLength', 'min', 'max', 'step', 'autofocus', 'selected', 'readOnly', 'rows', 'src', 'href', 'title', 'inputMode', 'spellcheck', 'tabIndex']);

/** hyperscript: h('div.card#main', { onclick }, 'text', child) */
function h(tag, props, ...children) {
  const parts = tag.split(/(?=[.#])/);
  const el = document.createElement(parts[0] && parts[0][0] !== '.' && parts[0][0] !== '#' ? parts.shift() : 'div');
  for (const p of parts) {
    if (p[0] === '.') el.classList.add(p.slice(1));
    else if (p[0] === '#') el.id = p.slice(1);
  }
  if (props != null && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) {
    children.unshift(props);
    props = null;
  }
  if (props) {
    for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'class') { if (v) el.className = (el.className + ' ' + v).trim(); }
      else if (k === 'style') { if (typeof v === 'string') el.style.cssText = v; else if (v) for (const sk in v) { if (sk.startsWith('--')) el.style.setProperty(sk, v[sk]); else el.style[sk] = v[sk]; } }
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'ref') v(el);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (PROP_KEYS.has(k)) el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of [children].flat(Infinity)) {
    if (c == null || c === false || c === true) continue;
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
function swap(el, ...children) { clear(el); return append(el, children); }

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const uid = () => Math.random().toString(36).slice(2, 9);

function hashStr(s) {
  let h = 0;
  s = String(s || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function initials(name) {
  const p = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!p.length) return '';
  if (/^[+\d\s]+$/.test(name)) return '';
  return ((p[0][0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
}

/** turns urls / #tags / @mentions in plain text into nodes */
function richText(text, { onTag, onMention } = {}) {
  const frag = document.createDocumentFragment();
  const re = /(#[\wÀ-ž]+|@[\w.]+)/g;
  let last = 0, m;
  text = String(text || '');
  while ((m = re.exec(text))) {
    if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
    const token = m[0];
    const isTag = token[0] === '#';
    frag.appendChild(h('span.link', {
      onclick: e => { e.stopPropagation(); isTag ? onTag && onTag(token.slice(1)) : onMention && onMention(token.slice(1)); },
    }, token));
    last = m.index + token.length;
  }
  if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
  return frag;
}

/* ---------------------------------------------------------------- i18n */
const I18N = { lang: 'cs', dict: {} };

/** t('Hello {name}', { name }) – English text is the key, other languages translate it */
function t(key, vars) {
  let s = (I18N.dict && I18N.dict[key]) || key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : ''));
  return s;
}

/* ----------------------------------------------------------- formatting */
const Fmt = {
  cfg: { numberFormat: '{3} {3} {3}', dateLocale: 'cs-CZ', currency: 'USD', use24: true },

  number(n) {
    if (n == null) return '';
    const raw = String(n);
    const digits = raw.replace(/\D/g, '');
    if (!digits) return raw;
    if (digits.length < 6 || !/\{\d+\}/.test(this.cfg.numberFormat)) return /^[\d\s/\-]+$/.test(raw) ? raw.trim() : digits;
    let pos = 0;
    let out = this.cfg.numberFormat.replace(/\{(\d+)\}/g, (_, len) => {
      const part = digits.substr(pos, +len);
      pos += +len;
      return part;
    });
    if (pos < digits.length) out += digits.slice(pos);
    return out.trim();
  },

  money(v, decimals = 0) {
    try {
      return new Intl.NumberFormat(this.cfg.dateLocale, { style: 'currency', currency: this.cfg.currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(v || 0);
    } catch (e) {
      return (v || 0).toFixed(decimals) + ' $';
    }
  },

  num(v, decimals = 0) {
    return new Intl.NumberFormat(this.cfg.dateLocale, { maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(v || 0);
  },

  compact(v) {
    if (v < 1000) return String(v || 0);
    try { return new Intl.NumberFormat(this.cfg.dateLocale, { notation: 'compact', maximumFractionDigits: 1 }).format(v); }
    catch (e) { return Math.round(v / 100) / 10 + 'k'; }
  },

  date(d) { return d instanceof Date ? d : new Date((d || 0) * 1000); },

  time(ts) {
    const d = this.date(ts);
    return d.toLocaleTimeString(this.cfg.dateLocale, { hour: '2-digit', minute: '2-digit', hour12: !this.cfg.use24 });
  },

  clock(d) {
    let hh = d.getHours();
    const mm = String(d.getMinutes()).padStart(2, '0');
    if (!this.cfg.use24) { hh = hh % 12 || 12; return `${hh}:${mm}`; }
    return `${hh}:${mm}`;
  },

  longDate(d) {
    return d.toLocaleDateString(this.cfg.dateLocale, { weekday: 'long', day: 'numeric', month: 'long' });
  },

  sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); },

  /** list style: 14:32 / Včera / pondělí / 12. 3. 24 */
  day(ts) {
    const d = this.date(ts);
    const now = OS.now();
    if (this.sameDay(d, now)) return this.time(ts);
    const y = new Date(now); y.setDate(y.getDate() - 1);
    if (this.sameDay(d, y)) return t('Yesterday');
    if (now - d < 6 * 86400000) return d.toLocaleDateString(this.cfg.dateLocale, { weekday: 'long' });
    return d.toLocaleDateString(this.cfg.dateLocale, { day: 'numeric', month: 'numeric', year: '2-digit' });
  },

  /** chat separators: Dnes 14:32 / Včera 9:10 / út 3. 12. 18:00 */
  stamp(ts) {
    const d = this.date(ts);
    const now = OS.now();
    if (this.sameDay(d, now)) return t('Today') + ' ' + this.time(ts);
    const y = new Date(now); y.setDate(y.getDate() - 1);
    if (this.sameDay(d, y)) return t('Yesterday') + ' ' + this.time(ts);
    return d.toLocaleDateString(this.cfg.dateLocale, { weekday: 'short', day: 'numeric', month: 'numeric' }) + ' ' + this.time(ts);
  },

  ago(ts) {
    const diff = Math.max(0, OS.unix() - ts);
    if (diff < 45) return t('now');
    if (diff < 3600) return t('{n}m', { n: Math.max(1, Math.round(diff / 60)) });
    if (diff < 86400) return t('{n}h', { n: Math.round(diff / 3600) });
    if (diff < 7 * 86400) return t('{n}d', { n: Math.round(diff / 86400) });
    return this.date(ts).toLocaleDateString(this.cfg.dateLocale, { day: 'numeric', month: 'short' });
  },

  duration(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
  },
};

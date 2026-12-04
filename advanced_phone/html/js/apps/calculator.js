'use strict';
/* ==========================================================================
   Calculator – iOS style with operator precedence
   ========================================================================== */

OS.registerApp({
  id: 'calculator',
  name: 'Calculator',
  statusBar: 'light',
  create(el) {
    el.classList.add('calc-app', 'dark');
    let cur = '0';          // number being typed
    let tokens = [];        // [num, op, num, op ...]
    let fresh = true;       // next digit replaces cur
    let lastOp = null;      // for repeated "="
    let activeOp = null;
    const display = h('div.calc-display', '0');
    const sep = (Fmt.cfg.dateLocale || 'cs-CZ').startsWith('en') ? '.' : ',';

    const fmt = v => {
      if (v === 'Error') return t('Error');
      if (typeof v === 'string' && /[.]$/.test(v)) return fmt(v.slice(0, -1)) + sep;
      if (typeof v === 'string' && v.includes('.')) {
        const [i, d] = v.split('.');
        return new Intl.NumberFormat(Fmt.cfg.dateLocale).format(+i || 0).replace(/^0$/, i.startsWith('-') ? '-0' : '0') + sep + d;
      }
      const n = +v;
      if (!isFinite(n)) return t('Error');
      if (Math.abs(n) >= 1e9 || (Math.abs(n) < 1e-7 && n !== 0)) return n.toExponential(4).replace('.', sep);
      return new Intl.NumberFormat(Fmt.cfg.dateLocale, { maximumFractionDigits: 8 }).format(+n.toPrecision(10));
    };
    const paint = () => {
      const text = fmt(cur);
      display.textContent = text;
      const len = text.replace(/\s/g, '').length;
      display.style.fontSize = (len > 9 ? Math.max(40, 86 - (len - 9) * 7) : 86) + 'px';
      $$('.calc-key.op', el).forEach(b => b.classList.toggle('active', b.dataset.op === activeOp && fresh));
      clearKey.textContent = cur !== '0' && !fresh ? 'C' : (tokens.length ? 'C' : 'AC');
    };
    const evaluate = list => {
      const t2 = list.slice();
      for (const ops of [['×', '÷'], ['+', '−']]) {
        for (let i = 1; i < t2.length; i += 2) {
          if (ops.includes(t2[i])) {
            const a = +t2[i - 1], b = +t2[i + 1];
            const r = t2[i] === '×' ? a * b : t2[i] === '÷' ? (b === 0 ? NaN : a / b) : t2[i] === '+' ? a + b : a - b;
            t2.splice(i - 1, 3, String(r));
            i -= 2;
          }
        }
      }
      return t2[0];
    };
    const digit = d => {
      if (fresh) { cur = d === '.' ? '0.' : d; fresh = false; }
      else {
        if (d === '.' && cur.includes('.')) return;
        if (cur.replace(/[-.]/g, '').length >= 9) return;
        cur = cur === '0' && d !== '.' ? d : cur + d;
      }
      activeOp = null;
      paint();
    };
    const op = o => {
      if (cur === 'Error') { cur = '0'; tokens = []; }
      if (fresh && tokens.length) {
        tokens[tokens.length - 1] = o; // just switching the operator
      } else {
        tokens.push(cur);
        // show the intermediate result like iOS (respecting × ÷ before + −)
        let seg = tokens;
        if (o === '×' || o === '÷') {
          let i = tokens.length - 1;
          while (i > 0 && (tokens[i - 1] === '×' || tokens[i - 1] === '÷')) i -= 2;
          seg = tokens.slice(i);
        }
        cur = String(evaluate(seg));
        if (cur === 'NaN') cur = 'Error';
        tokens.push(o);
      }
      fresh = true;
      activeOp = o;
      lastOp = null;
      paint();
    };
    const equals = () => {
      if (tokens.length) {
        tokens.push(cur);
        lastOp = [tokens[tokens.length - 2], tokens[tokens.length - 1]];
        cur = String(evaluate(tokens));
        tokens = [];
      } else if (lastOp && cur !== 'Error') {
        cur = String(evaluate([cur, lastOp[0], lastOp[1]]));
      }
      if (cur === 'NaN') cur = 'Error';
      fresh = true; activeOp = null;
      paint();
    };
    const clearAll = () => {
      if (clearKey.textContent === 'C') { cur = '0'; fresh = true; if (!tokens.length) activeOp = null; }
      else { cur = '0'; tokens = []; fresh = true; activeOp = null; lastOp = null; }
      paint();
    };
    const sign = () => { if (cur === 'Error') return; cur = cur.startsWith('-') ? cur.slice(1) : (cur === '0' ? '-0' : '-' + cur); fresh = false; paint(); };
    const percent = () => {
      const base = tokens.length >= 2 && ['+', '−'].includes(tokens[tokens.length - 1]) ? +tokens[tokens.length - 2] : 1;
      cur = String((+cur / 100) * base); fresh = false; paint();
    };

    const key = (label, cls, fn, data) => h('button.calc-key' + (cls ? '.' + cls : ''), { onclick: () => { Sound.ui('tap'); fn(); }, dataset: data || {} }, label);
    const clearKey = key('AC', 'fn', clearAll);
    const rows = [
      [clearKey, key('±', 'fn', sign), key('%', 'fn', percent), key('÷', 'op', () => op('÷'), { op: '÷' })],
      [key('7', '', () => digit('7')), key('8', '', () => digit('8')), key('9', '', () => digit('9')), key('×', 'op', () => op('×'), { op: '×' })],
      [key('4', '', () => digit('4')), key('5', '', () => digit('5')), key('6', '', () => digit('6')), key('−', 'op', () => op('−'), { op: '−' })],
      [key('1', '', () => digit('1')), key('2', '', () => digit('2')), key('3', '', () => digit('3')), key('+', 'op', () => op('+'), { op: '+' })],
      [key('0', 'zero', () => digit('0')), key(sep, '', () => digit('.')), key('=', 'op', equals)],
    ];
    el.append(h('div.calc', display, h('div.calc-keys', rows.flat())));
    UI.onSwipe(display, { left: () => { if (!fresh && cur.length > 1) { cur = cur.slice(0, -1); paint(); } else if (!fresh) { cur = '0'; paint(); } }, right: () => { if (!fresh && cur.length > 1) { cur = cur.slice(0, -1); paint(); } } });
    const onKey = e => {
      if (OS.active !== 'calculator' || !OS.isOpen) return;
      const k = e.key;
      if (/^\d$/.test(k)) digit(k);
      else if (k === '.' || k === ',') digit('.');
      else if (k === '+') op('+');
      else if (k === '-') op('−');
      else if (k === '*') op('×');
      else if (k === '/') op('÷');
      else if (k === 'Enter' || k === '=') equals();
      else if (k === 'Backspace') { if (!fresh) { cur = cur.length > 1 ? cur.slice(0, -1) : '0'; paint(); } }
      else if (k === 'Delete' || k.toLowerCase() === 'c') clearAll();
      else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    paint();
    return { destroy: () => document.removeEventListener('keydown', onKey) };
  },
});

'use strict';
/* ==========================================================================
   Crypto – portfolio, live prices, charts, buy / sell
   ========================================================================== */

OS.registerApp({
  id: 'crypto',
  name: 'Crypto',
  statusBar: 'light',
  create(el) {
    el.classList.add('crypto-app', 'dark');
    const stack = new UI.Stack(el);
    let data = null;

    const usd = (v, d) => Fmt.money(v, d != null ? d : v < 1 ? 4 : v < 100 ? 2 : 0);
    const qtyFmt = v => (v >= 100 ? Fmt.num(v, 2) : v >= 1 ? Fmt.num(v, 4) : Fmt.num(v, 6));
    const pct = v => `${v >= 0 ? '+' : ''}${Fmt.num(v, 2)} %`;
    const coinIcon = (c, size = 40) => h('div.cr-coin', { style: { width: size + 'px', height: size + 'px', background: c.color, fontSize: Math.round(size * 0.34) + 'px' } }, c.symbol.slice(0, c.symbol.length > 3 ? 4 : 3));

    /** svg line chart; returns element */
    const chart = (values, color, { w = 360, hgt = 120, fill = true, dots = false } = {}) => {
      if (!values || values.length < 2) return h('div.cr-chart');
      const min = Math.min(...values), max = Math.max(...values);
      const span = max - min || 1;
      const pts = values.map((v, i) => [i / (values.length - 1) * w, hgt - 6 - ((v - min) / span) * (hgt - 12)]);
      const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      const id = 'g' + uid();
      const last = pts[pts.length - 1];
      const svg = `<svg viewBox="0 0 ${w} ${hgt}" preserveAspectRatio="none">
        <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
        ${fill ? `<path d="${d} L${w} ${hgt} L0 ${hgt} Z" fill="url(#${id})"/>` : ''}
        <path d="${d}" fill="none" stroke="${color}" stroke-width="${fill ? 2.2 : 1.6}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        ${dots ? `<circle cx="${last[0]}" cy="${last[1]}" r="4" fill="${color}"/>` : ''}
      </svg>`;
      return h('div.cr-chart', { html: svg });
    };

    const holdingValue = c => { const hd = data.holdings[c.id]; return hd ? hd.amount * c.price : 0; };
    const totals = () => {
      let value = 0, invested = 0;
      data.coins.forEach(c => { const hd = data.holdings[c.id]; if (hd) { value += hd.amount * c.price; invested += hd.invested; } });
      return { value, invested, pnl: value - invested, pnlPct: invested ? (value - invested) / invested * 100 : 0 };
    };

    /* ----------------------------------------------------------- home */
    const home = UI.page({ title: t('Portfolio'), large: true });
    const render = () => {
      if (!data) return swap(home.body, UI.spinner());
      if (data.error) return swap(home.body, UI.empty('coin', t('Crypto is unavailable'), t('The exchange is closed on this server.')));
      const tot = totals();
      // portfolio history = sum of holdings * coin history
      const len = Math.max(0, ...data.coins.map(c => c.history.length));
      const series = Array.from({ length: len }, (_, i) => data.coins.reduce((s, c) => { const hd = data.holdings[c.id]; const v = c.history[i - (len - c.history.length)]; return s + (hd && v ? hd.amount * v : 0); }, 0));
      const owned = data.coins.filter(c => data.holdings[c.id]);
      swap(home.body,
        h('div.cr-total',
          h('span', t('Total balance')),
          h('b', usd(tot.value, 2)),
          tot.invested ? h('div.cr-pnl' + (tot.pnl >= 0 ? '.up' : '.down'), icon(tot.pnl >= 0 ? 'trend' : 'trend-down', '', 14), `${tot.pnl >= 0 ? '+' : '−'}${usd(Math.abs(tot.pnl), 2)} (${pct(tot.pnlPct)})`) : h('div.cr-pnl', t('Buy your first coin below')),
          owned.length && series.some(v => v > 0) ? chart(series, tot.pnl >= 0 ? '#30d158' : '#ff453a', { hgt: 110 }) : null,
          h('div.cr-cash', icon('card', '', 14), t('Bank balance'), h('b', Fmt.money(data.balance)))),
        owned.length ? [h('div.list-head', t('Your assets')), h('div.cr-list', owned.map(c => coinRow(c, true)))] : null,
        h('div.list-head', t('All Coins')),
        h('div.cr-list', data.coins.map(c => coinRow(c, false))),
        h('div.list-foot', t('Prices update every few minutes. Crypto is volatile – only invest what you can afford to lose.')));
    };

    const coinRow = (c, owned) => {
      const hd = data.holdings[c.id];
      return h('div.cr-row', { onclick: () => stack.push(coinPage(c.id)) },
        coinIcon(c, 40),
        h('div.cr-row-main', h('b', c.name), h('span', owned && hd ? `${qtyFmt(hd.amount)} ${c.symbol}` : c.symbol)),
        chart(c.history.slice(-24), c.change >= 0 ? '#30d158' : '#ff453a', { w: 70, hgt: 30, fill: false }),
        h('div.cr-row-right', h('b', owned ? usd(holdingValue(c), 2) : usd(c.price)), h('span.cr-chip' + (c.change >= 0 ? '.up' : '.down'), pct(c.change))));
    };

    /* ----------------------------------------------------------- coin */
    const coinPage = id => {
      const p = UI.page({ back: true, backLabel: t('Portfolio'), title: '' });
      const paint = () => {
        const c = data.coins.find(x => x.id === id);
        if (!c) return;
        const hd = data.holdings[c.id];
        p.setTitle(c.symbol);
        const pnl = hd ? hd.amount * c.price - hd.invested : 0;
        swap(p.body,
          h('div.cr-head', coinIcon(c, 52), h('div', h('span', c.name), h('b', usd(c.price)), h('div.cr-pnl' + (c.change >= 0 ? '.up' : '.down'), icon(c.change >= 0 ? 'trend' : 'trend-down', '', 14), pct(c.change), h('small', t('last 48 updates'))))),
          h('div.cr-big', chart(c.history, c.change >= 0 ? '#30d158' : '#ff453a', { hgt: 190, dots: true })),
          h('div.cr-range', h('span', t('Low {v}', { v: usd(Math.min(...c.history)) })), h('span', t('High {v}', { v: usd(Math.max(...c.history)) }))),
          h('div.cr-actions',
            h('button.btn.green', { onclick: () => trade(c, 'buy') }, t('Buy')),
            h('button.btn.gray', { disabled: !hd, onclick: () => trade(c, 'sell') }, t('Sell'))),
          hd ? UI.list([
            UI.row({ title: t('Amount'), value: `${qtyFmt(hd.amount)} ${c.symbol}` }),
            UI.row({ title: t('Value'), value: usd(hd.amount * c.price, 2) }),
            UI.row({ title: t('Invested'), value: usd(hd.invested, 2) }),
            UI.row({ title: t('Profit / loss'), right: h('span.cr-chip' + (pnl >= 0 ? '.up' : '.down'), `${pnl >= 0 ? '+' : '−'}${usd(Math.abs(pnl), 2)}`) }),
          ], { head: t('Your position') }) : null);
      };
      p.paint = paint;
      paint();
      return p;
    };

    /* ---------------------------------------------------------- trade */
    const trade = (c, mode) => {
      const hd = data.holdings[c.id];
      let value = '';
      let sheet;
      sheet = UI.sheet({
        title: mode === 'buy' ? t('Buy {coin}', { coin: c.symbol }) : t('Sell {coin}', { coin: c.symbol }),
        content: body => {
          const amount = h('div.pay-amount');
          const conv = h('div.cr-conv');
          const btn = h('button.btn' + (mode === 'buy' ? '.green' : ''), { onclick: () => submit() }, mode === 'buy' ? t('Buy') : t('Sell'));
          // buy: input in money, sell: input in coin quantity
          const paint = () => {
            const n = parseFloat(value.replace(',', '.')) || 0;
            amount.textContent = mode === 'buy' ? Fmt.money(n) : `${value || '0'} ${c.symbol}`;
            conv.textContent = mode === 'buy' ? `≈ ${qtyFmt(n / c.price)} ${c.symbol}` : `≈ ${usd(n * c.price, 2)}`;
            btn.disabled = n <= 0 || (mode === 'buy' ? n > data.balance : n > (hd ? hd.amount + 1e-9 : 0));
          };
          const key = k => {
            if (k === 'del') value = value.slice(0, -1);
            else if (k === ',') { if (mode === 'sell' && !value.includes('.')) value = (value || '0') + '.'; }
            else if (value.length < 12) value = value === '0' ? k : value + k;
            Sound.ui('tap');
            paint();
          };
          const presets = mode === 'buy'
            ? [100, 500, 1000].map(v => h('button', { onclick: () => { value = String(v); paint(); } }, Fmt.money(v)))
            : [0.25, 0.5, 1].map(f => h('button', { onclick: () => { value = String(+(hd.amount * f).toFixed(8)); paint(); } }, f === 1 ? t('Max') : `${f * 100} %`));
          body.append(
            h('div.cr-trade-head', coinIcon(c, 44), h('div', h('b', c.name), h('span', `1 ${c.symbol} = ${usd(c.price)}`))),
            amount, conv,
            h('div.cr-presets', presets),
            h('div.pay-pad', ['1', '2', '3', '4', '5', '6', '7', '8', '9', mode === 'sell' ? ',' : '', '0', 'del'].map(k => k ? h('button', { onclick: () => key(k), html: k === 'del' ? iconHTML('chevron-left', 22) : k }) : h('span'))),
            h('div.cr-avail', mode === 'buy' ? t('Available: {v}', { v: Fmt.money(data.balance) }) : t('Available: {v}', { v: `${qtyFmt(hd ? hd.amount : 0)} ${c.symbol}` })),
            h('div.p16', btn));
          paint();
        },
      });
      const submit = async () => {
        const n = parseFloat(value.replace(',', '.')) || 0;
        if (n <= 0) return;
        const res = await NUI.server(mode === 'buy' ? 'crypto:buy' : 'crypto:sell', { coin: c.id, amount: n });
        if (!res || res.error) return UI.error(res);
        data.holdings = res.holdings || {};
        data.balance = res.balance;
        Sound.ui('pay');
        sheet.close();
        UI.hud(mode === 'buy' ? t('Purchased') : t('Sold'));
        render();
        if (stack.top.paint) stack.top.paint();
      };
    };

    const load = async () => {
      const res = await NUI.server('crypto:get');
      data = res && !res.error ? Object.assign({ holdings: {} }, res) : { error: true };
      if (Array.isArray(data.holdings)) data.holdings = {};
      render();
      if (stack.top && stack.top.paint) stack.top.paint();
    };

    stack.push(home, false);
    render();
    load();
    const off = Bus.on('crypto:prices', prices => {
      if (!data || !data.coins) return;
      data.coins.forEach(c => {
        if (prices[c.id] == null) return;
        c.price = prices[c.id];
        c.history.push(c.price);
        if (c.history.length > 48) c.history.shift();
        c.change = c.history[0] ? (c.price - c.history[0]) / c.history[0] * 100 : 0;
      });
      render();
      if (stack.top.paint) stack.top.paint();
    });
    return { onShow: load, destroy: off };
  },
});

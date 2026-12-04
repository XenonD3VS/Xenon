'use strict';
/* ==========================================================================
   Wallet – bank card, balance, transfers, history
   ========================================================================== */

OS.registerApp({
  id: 'wallet',
  name: 'Wallet',
  statusBar: 'auto',
  create(el, params) {
    el.classList.add('wallet-app');
    const stack = new UI.Stack(el);
    let data = null;

    const cardEl = (big) => {
      const c = data ? data.card : { name: OS.phone.name, bank: OS.config.cardName || 'Xenon Bank', last4: '0000' };
      return h('div.bank-card' + (big ? '.big' : ''),
        h('div.bc-top', h('span.bc-bank', c.bank), h('span.bc-nfc', { html: iconHTML('wifi', 22) })),
        h('div.bc-chip'),
        h('div.bc-balance', data ? Fmt.money(data.balance) : '—'),
        h('div.bc-bottom', h('span', c.name), h('span', '•••• ' + c.last4)));
    };

    const txIcon = tx => {
      const l = (tx.label || '').toLowerCase();
      if (tx.counterparty) return UI.avatar(tx.counterparty, (OS.contacts.find(x => x.name === tx.counterparty) || {}).avatar, 40);
      const glyph = /crypto|coin|krypto/.test(l) ? 'coin' : /inzer|ad|market/.test(l) ? 'tag' : /výplat|salary|paycheck/.test(l) ? 'briefcase' : 'card';
      return h('div.tx-ic', { html: iconHTML(glyph, 20) });
    };

    const txList = (list) => list.length
      ? h('div.list', list.map(tx => UI.row({
        icon: txIcon(tx),
        title: tx.counterparty || tx.label,
        sub: (tx.counterparty ? tx.label + ' · ' : '') + Fmt.day(tx.created_at),
        right: h('span.tx-amount' + (tx.amount > 0 ? '.plus' : ''), (tx.amount > 0 ? '+' : '') + Fmt.money(tx.amount)),
      })))
      : h('div.list', h('div.tx-empty', t('No transactions yet')));

    /* --------------------------------------------------------------- home */
    const homePage = () => {
      const p = UI.page({ title: t('Wallet'), large: true, className: 'wallet-home', right: [{ icon: 'plus-circle', onClick: () => send() }] });
      const render = () => swap(p.body,
        h('div.card-stack', h('div', { onclick: () => stack.push(cardPage()) }, cardEl()),
          h('div.cash-card', { onclick: () => stack.push(cardPage()) }, h('div.cc-brand', icon('dollar', '', 18), 'Cash'), h('div.cc-bal', data ? Fmt.money(data.balance) : '—'))),
        h('div.wallet-actions',
          h('button', { onclick: () => send() }, h('span', { html: iconHTML('arrow-up', 22) }), t('Send')),
          h('button', { onclick: () => request() }, h('span', { html: iconHTML('arrow-down', 22) }), t('Request')),
          h('button', { onclick: () => OS.isInstalled('crypto') ? OS.openApp('crypto') : OS.openApp('appstore') }, h('span', { html: iconHTML('coin', 22) }), t('Crypto'))),
        h('div.list-head.big', t('Latest Transactions')),
        data ? txList(data.transactions.slice(0, 8)) : UI.spinner());
      p.render = render;
      render();
      return p;
    };

    /* --------------------------------------------------------- card detail */
    const cardPage = () => {
      const p = UI.page({ back: true, backLabel: t('Wallet'), title: '' });
      const render = () => swap(p.body,
        h('div.card-detail', cardEl(true)),
        h('div.balance-box', h('span', t('Balance')), h('b', data ? Fmt.money(data.balance) : '—')),
        h('div.btn-row', { style: { marginBottom: '26px' } },
          h('button.btn', { onclick: () => send() }, icon('arrow-up', '', 18), t('Send')),
          h('button.btn.gray', { onclick: () => request() }, icon('arrow-down', '', 18), t('Request'))),
        h('div.list-head.big', t('Transactions')),
        data ? txList(data.transactions) : UI.spinner(),
        h('div.list-foot', { style: { marginTop: '-20px' } }, t('Card number •••• {n} · {bank}', { n: data ? data.card.last4 : '', bank: data ? data.card.bank : '' })));
      p.render = render;
      render();
      return p;
    };

    /* --------------------------------------------------------------- send */
    const send = async (prefill = {}) => {
      let recipient = prefill.number ? { name: OS.contactName(prefill.number), number: prefill.number } : null;
      if (!recipient) {
        recipient = await UI.pickContact({ title: t('Send Money'), allowNumber: true });
        if (!recipient) return;
      }
      let amount = '';
      let note = '';
      UI.sheet({
        title: t('Send Money'),
        content: (body, api) => {
          const display = h('div.pay-amount');
          const paint = () => { display.textContent = Fmt.money(+amount || 0); display.classList.toggle('dim', !amount); };
          body.classList.add('send-sheet');
          body.append(
            h('div.send-to', UI.avatar(recipient.name, recipient.avatar, 56, recipient.number), h('b', recipient.name), h('span', Fmt.number(recipient.number))),
            display,
            h('div.send-bal', t('Available: {b}', { b: data ? Fmt.money(data.balance) : '—' })),
            h('input.input.send-note', { placeholder: t('Add a note'), maxLength: 80, oninput: e => { note = e.target.value; } }),
            h('div.pay-pad', ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k => k ? h('button', { onclick: () => {
              if (k === '⌫') amount = amount.slice(0, -1); else if (amount.length < 8) amount = (amount + k).replace(/^0+/, '');
              paint();
            } }, k) : h('span'))),
            h('div.p16', h('button.btn', { onclick: async e => {
              const v = +amount;
              if (!v) return;
              if (OS.config.maxTransfer && v > OS.config.maxTransfer) { UI.error('limit'); return; }
              e.currentTarget.disabled = true;
              const res = await NUI.server('wallet:transfer', { number: recipient.number, amount: v, note });
              if (!res || res.error) { e.currentTarget.disabled = false; UI.error(res); return; }
              Sound.ui('pay');
              api.close();
              UI.hud(t('Sent {a}', { a: Fmt.money(v) }), 'check-circle');
              load();
            } }, t('Send'))));
          paint();
        },
      });
    };

    const request = async () => {
      const c = await UI.pickContact({ title: t('Request Money'), allowNumber: true });
      if (!c) return;
      const amount = await UI.prompt(t('Request Money'), t('How much do you want to request from {name}?', { name: c.name }), { type: 'number', placeholder: '0' });
      if (!amount || !(+amount > 0)) return;
      const res = await NUI.server('messages:send', { number: c.number, content: t('💸 Can you send me {a}, please?', { a: Fmt.money(+amount) }) });
      if (!res || res.error) { UI.error(res); return; }
      UI.hud(t('Request sent'), 'check');
    };

    const load = async () => {
      const res = await NUI.server('wallet:get');
      if (res && !res.error) data = res;
      stack.pages.forEach(pg => pg.render && pg.render());
    };

    stack.push(homePage(), false);
    load();
    const off = Bus.on('wallet:update', () => load());
    const resume = prm => { if (prm && prm.send) send({ number: prm.send }); };
    resume(params);
    return { resume, onShow: load, destroy: off };
  },
});

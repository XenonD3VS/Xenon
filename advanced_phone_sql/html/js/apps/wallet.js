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
    let vel = null;           // vel_banking: { accounts, settings, cash }
    let selected = null;      // vel account id
    let velHist = null;       // history of the selected account

    /* ------------------------------------------------- vel_banking */
    const TYPES = {
      checking: ['Checking Account', '#0a84ff', '#0047a8'],
      savings: ['Savings Account', '#30b65a', '#127034'],
      business: ['Business Account', '#8e5cf0', '#4f24b0'],
    };
    const NOTES = {
      cash_deposit: 'Cash deposit', cash_withdraw: 'Cash withdrawal', bank_credit: 'Credited by the bank', bank_debit: 'Debited by the bank',
      admin_credit: 'Credited by an admin', invoice_paid: 'Invoice: {a}', invoice_forced: 'Enforced invoice: {a}', invoice_income: 'Invoice income: {a}',
      paycheck: 'Paycheck', welfare: 'Welfare', esx_sync: 'Account adjustment ({a})', move_to: 'To account {a}', move_from: 'From account {a}',
      transfer_to: 'To {a}', transfer_from: 'From {a}',
    };
    const INCOME = { deposit: true, transfer_in: true, move_in: true, in: true, credit: true };
    const velNote = note => {
      if (!note) return '';
      if (note[0] !== '@') return note;
      const body = note.slice(1);
      const i = body.indexOf('|');
      const key = i < 0 ? body : body.slice(0, i);
      const arg = i < 0 ? '' : body.slice(i + 1);
      return NOTES[key] ? t(NOTES[key], { a: arg }) : (arg || key);
    };
    const defaultId = () => vel && ((vel.settings && vel.settings.defaultAccount) || (vel.accounts.find(a => a.primary) || vel.accounts[0] || {}).id);
    const pickSelected = () => { if (!vel.accounts.some(a => a.id === selected)) selected = defaultId(); };
    const loadVel = async () => {
      const r = await NUI.post('velbank', { action: 'data' });
      if (!r || !r.ok || !r.data || !Array.isArray(r.data.accounts) || !r.data.accounts.length) { vel = null; return false; }
      vel = r.data;
      pickSelected();
      return true;
    };
    const loadHistory = async () => {
      const id = selected;
      velHist = null;
      rerender();
      const r = await NUI.post('velbank', { action: 'history', id });
      if (id !== selected) return;
      velHist = (r && r.ok && Array.isArray(r.data)) ? r.data : [];
      rerender();
    };
    const rerender = () => stack.pages.forEach(pg => pg.render && pg.render());

    const velCard = a => {
      const [label, c1, c2] = TYPES[a.type] || TYPES.checking;
      const def = defaultId();
      return h('div.vb-card' + (a.id === selected ? '.on' : ''), {
        style: { background: `radial-gradient(140% 130% at 0% 0%, ${c1} 0%, ${c2} 70%, #0b1226 130%)` },
        onclick: () => { if (selected === a.id) return; selected = a.id; loadHistory(); },
      },
      h('div.vb-top', h('span', t(label)), a.id === def ? h('span.vb-badge', t('Default')) : (a.primary ? h('span.vb-badge', t('Main')) : null)),
      h('div.vb-name', a.name || ''),
      h('div.vb-balance', Fmt.money(Number(a.balance) || 0)),
      h('div.vb-iban', a.iban || ''));
    };

    const velHistory = () => {
      if (velHist === null) return h('div.svc-loading', UI.spinner());
      if (!velHist.length) return h('div.list', h('div.tx-empty', t('No transactions yet')));
      return h('div.list', velHist.slice(0, 60).map(tx => {
        const inc = INCOME[tx.type] || (tx.amount > 0 && !tx.type);
        const amt = Math.abs(Number(tx.amount) || 0);
        return UI.row({
          icon: h('div.tx-ic' + (inc ? '.in' : ''), { html: iconHTML(inc ? 'arrow-down' : 'arrow-up', 18) }),
          title: velNote(tx.note) || (inc ? t('Incoming payment') : t('Outgoing payment')),
          sub: tx.time ? Fmt.day(tx.time) : '',
          right: h('span.tx-amount' + (inc ? '.plus' : ''), (inc ? '+' : '−') + Fmt.money(amt)),
        });
      }));
    };

    const setDefault = async () => {
      const r = await NUI.post('velbank', { action: 'setDefault', id: selected });
      if (r && r.ok && r.data) { vel = r.data; pickSelected(); rerender(); UI.hud(t('Default account set')); } else UI.error('server_error');
    };

    const moveMoney = () => {
      const from = vel.accounts.find(a => a.id === selected);
      const others = vel.accounts.filter(a => a.id !== selected);
      if (!from || !others.length) return;
      let target = others[0].id;
      let amount = '';
      UI.sheet({
        title: t('Move Money'),
        content: (body, api) => {
          const display = h('div.pay-amount');
          const paint = () => { display.textContent = Fmt.money(+amount || 0); display.classList.toggle('zero', !amount); };
          const chips = h('div.svc-presets.vb-targets', others.map(a => {
            const b = h('button.svc-preset' + (a.id === target ? '.on' : ''), { onclick: () => { target = a.id; chips.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); } }, a.name);
            return b;
          }));
          body.classList.add('send-sheet');
          body.append(
            h('div.send-to', h('div.vb-mini', { style: { background: (TYPES[from.type] || TYPES.checking)[1] }, html: iconHTML('card', 24) }), h('b', from.name), h('span', t('Available: {b}', { b: Fmt.money(Number(from.balance) || 0) }))),
            display,
            h('div.list-head', t('To account')),
            chips,
            h('div.pay-pad', ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k => k ? h('button', { onclick: () => {
              if (k === '⌫') amount = amount.slice(0, -1); else if (amount.length < 9) amount = (amount + k).replace(/^0+/, '');
              paint();
            } }, k) : h('span'))),
            h('div.p16', h('button.btn', { onclick: async e => {
              const v = +amount;
              if (!v) return;
              const btn = e.currentTarget;
              btn.disabled = true;
              const r = await NUI.post('velbank', { action: 'move', from: from.id, to: target, amount: v });
              btn.disabled = false;
              if (!r || !r.ok) { Sound.ui('error'); UI.toast((r && r.message) || t('The transfer failed.')); return; }
              vel = r.data || vel;
              api.close();
              Sound.ui('pay');
              UI.hud(t('Moved {a}', { a: Fmt.money(v) }), 'check-circle');
              loadHistory();
            } }, t('Move'))));
          paint();
        },
      });
    };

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
      const render = () => vel ? renderVel() : swap(p.body,
        h('div.card-stack', h('div', { onclick: () => stack.push(cardPage()) }, cardEl()),
          data && data.cash != null ? h('div.cash-card', h('div.cc-brand', icon('dollar', '', 18), t('Cash')), h('div.cc-bal', Fmt.money(data.cash))) : null),
        h('div.wallet-actions',
          h('button', { onclick: () => send() }, h('span', { html: iconHTML('arrow-up', 22) }), t('Send')),
          h('button', { onclick: () => request() }, h('span', { html: iconHTML('arrow-down', 22) }), t('Request')),
          h('button', { onclick: () => OS.isInstalled('crypto') ? OS.openApp('crypto') : OS.openApp('appstore') }, h('span', { html: iconHTML('coin', 22) }), t('Crypto'))),
        h('div.list-head.big', t('Latest Transactions')),
        data ? txList(data.transactions.slice(0, 8)) : UI.spinner());
      const renderVel = () => {
        const def = defaultId();
        const sel = vel.accounts.find(a => a.id === selected);
        const total = vel.accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0);
        const cards = h('div.vb-cards', vel.accounts.map(velCard));
        swap(p.body,
          cards,
          h('div.vb-summary',
            h('div', h('span', t('Total in accounts')), h('b', Fmt.money(total))),
            h('div', h('span', t('Cash')), h('b', Fmt.money(Number(vel.cash) || 0)))),
          h('div.wallet-actions',
            h('button', { onclick: () => { if (selected !== def) { UI.toast(t('Payments from the phone use your default account. Make this account the default first.')); return; } send(); } }, h('span', { html: iconHTML('arrow-up', 22) }), t('Send')),
            h('button' + (vel.accounts.length < 2 ? '.off' : ''), { onclick: () => vel.accounts.length > 1 ? moveMoney() : UI.toast(t('You only have one account. Open another one at a bank branch.')) }, h('span', { html: iconHTML('repeat', 22) }), t('Move')),
            h('button' + (selected === def ? '.off' : ''), { onclick: () => selected !== def ? setDefault() : UI.toast(t('This is already your default account.')) }, h('span', { html: iconHTML('star', 22) }), t('Default'))),
          h('div.list-head.big', sel ? t('History – {name}', { name: sel.name }) : t('Transactions')),
          velHistory(),
          h('div.list-foot', t('Payments from the phone use your default account. You can open more accounts at a bank branch.')));
        const on = cards.querySelector('.vb-card.on');
        if (on && cards.scrollWidth > cards.clientWidth) cards.scrollLeft = on.offsetLeft - 16;
      };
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
          const paint = () => { display.textContent = Fmt.money(+amount || 0); display.classList.toggle('zero', !amount); };
          body.classList.add('send-sheet');
          body.append(
            h('div.send-to', UI.avatar(recipient.name, recipient.avatar, 56, recipient.number), h('b', recipient.name), h('span', Fmt.number(recipient.number))),
            display,
            h('div.send-bal', t('Available: {b}', { b: vel ? Fmt.money(Number((vel.accounts.find(a => a.id === defaultId()) || {}).balance) || 0) : (data ? Fmt.money(data.balance) : '—') })),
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
      if (data && data.provider === 'vel_banking' && await loadVel()) { loadHistory(); return; }
      vel = null;
      rerender();
    };

    stack.push(homePage(), false);
    load();
    const offs = [
      Bus.on('wallet:update', () => load()),
      Bus.on('velbank:update', d => {
        if (!d || !Array.isArray(d.accounts) || !d.accounts.length || !(data && data.provider === 'vel_banking')) return;
        const first = !vel;
        vel = d;
        pickSelected();
        if (first) loadHistory(); else rerender();
      }),
    ];
    const off = () => offs.forEach(f => f());
    const resume = prm => { if (prm && prm.send) send({ number: prm.send }); };
    resume(params);
    return { resume, onShow: load, destroy: off };
  },
});

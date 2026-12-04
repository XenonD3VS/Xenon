'use strict';
/* ==========================================================================
   Mail – mailboxes, reading, composing
   ========================================================================== */

OS.registerApp({
  id: 'mail',
  name: 'Mail',
  create(el, params) {
    const stack = new UI.Stack(el);
    let counts = {};

    const compose = (prefill = {}) => {
      const data = { to: prefill.to || '', subject: prefill.subject || '', body: prefill.body || '', attachments: [] };
      UI.sheet({
        title: t('New Message'),
        right: { icon: 'arrow-up', bold: true, onClick: () => send() },
        content: (body, api) => {
          const to = h('input.mail-field-input', { value: data.to, placeholder: '', oninput: e => { data.to = e.target.value.trim(); } });
          const subject = h('input.mail-field-input', { value: data.subject, oninput: e => { data.subject = e.target.value; api.setTitle(e.target.value || t('New Message')); } });
          const text = h('textarea.mail-body-input', { placeholder: '', value: data.body, oninput: e => { data.body = e.target.value; } });
          const atts = h('div.mail-atts');
          const paintAtts = () => swap(atts, data.attachments.map((a, i) => h('div.mail-att', Media.img(a.url), h('button', { html: iconHTML('x', 12), onclick: () => { data.attachments.splice(i, 1); paintAtts(); } }))));
          body.classList.add('mail-compose');
          body.append(
            h('div.mail-field', h('span', t('To:')), to, h('button', { html: iconHTML('plus-circle', 22), onclick: async () => {
              const c = await UI.pickContact();
              if (c && c.email) { data.to = c.email; to.value = c.email; } else if (c) UI.toast(t('This contact has no email address'));
            } })),
            h('div.mail-field', h('span', t('From:')), h('span.mail-from', OS.phone.email || '')),
            h('div.mail-field', h('span', t('Subject:')), subject),
            text, atts,
            h('button.mail-attach', { onclick: async () => {
              const urls = await UI.pickPhoto({ multiple: true, max: 5 });
              (urls || []).forEach(u => data.attachments.push({ type: 'image', url: u }));
              paintAtts();
            } }, icon('photo', '', 18), t('Insert Photo')));
          setTimeout(() => (data.to ? text : to).focus(), 400);
          const send = async () => {
            if (!data.to.includes('@')) { UI.toast(t('Enter a valid email address')); return; }
            const res = await NUI.server('mail:send', data);
            if (res !== true) { UI.error(res); return; }
            Sound.ui('send');
            api.close();
            load();
          };
        },
      });
    };

    /* ------------------------------------------------------------ account */
    const accountPage = () => {
      const p = UI.page({ title: t('Mail'), plain: true, noNav: true });
      const input = h('input.input', { placeholder: t('username'), maxLength: 24 });
      p.body.append(h('div.mail-welcome',
        appIcon('mail', 'xl'),
        h('h1', t('Welcome to Mail')),
        h('p', t('Create your email address to receive messages from banks, shops and people in the city.')),
        h('div.mail-user', input, h('span', '@' + (OS.config.mailDomain || 'xenon.mail'))),
        h('button.btn', { onclick: async () => {
          const res = await NUI.server('mail:create', { username: input.value.trim() });
          if (!res || res.error) { UI.error(res); return; }
          OS.phone.email = res.email;
          stack.reset(boxesPage());
        } }, t('Create Address'))));
      return p;
    };

    /* ---------------------------------------------------------- mailboxes */
    const BOXES = [
      { id: 'inbox', label: 'Inbox', icon: 'inbox' },
      { id: 'sent', label: 'Sent', icon: 'paperplane' },
      { id: 'trash', label: 'Trash', icon: 'trash' },
    ];
    const boxesPage = () => {
      const p = UI.page({ title: t('Mailboxes'), large: true, right: [{ icon: 'compose', onClick: () => compose() }] });
      const render = () => swap(p.body,
        UI.list(BOXES.map(b => UI.row({
          icon: h('span.mail-box-ic', { html: iconHTML(b.icon, 24) }), title: t(b.label),
          value: b.id === 'inbox' ? (counts.unread || '') : (counts[b.id] || ''),
          onClick: () => stack.push(listPage(b)),
        })), { head: OS.phone.email }));
      p.render = render;
      p.onShow = () => { load(); };
      render();
      return p;
    };

    const load = async () => {
      const c = await NUI.server('mail:counts');
      if (c && !c.error) { counts = c; OS.setBadge('mail', c.unread || 0); }
      stack.pages.forEach(pg => pg.render && pg.render());
    };

    /* --------------------------------------------------------------- list */
    const listPage = box => {
      let mails = null;
      let query = '';
      const p = UI.page({ title: t(box.label), large: true, back: true, backLabel: t('Mailboxes'),
        search: { placeholder: t('Search'), onInput: q => { query = q.toLowerCase(); render(); } } });
      p.el.classList.add('has-toolbar');
      p.el.appendChild(h('div.mail-toolbar', h('span', counts.unread && box.id === 'inbox' ? t('{n} unread', { n: counts.unread }) : t('Updated just now')), h('button', { html: iconHTML('compose', 22), onclick: () => compose() })));
      const render = () => {
        if (!mails) { swap(p.body, UI.spinner()); return; }
        const list = mails.filter(m => !query || (m.subject + m.body + m.sender_name).toLowerCase().includes(query));
        if (!list.length) { swap(p.body, UI.empty(box.icon, t('No Mail'), '')); return; }
        swap(p.body, h('div.mail-list', list.map(m => UI.swipeRow(
          h('div.mail-item' + (!m.is_read && box.id === 'inbox' ? '.unread' : ''), { onclick: () => stack.push(readPage(m, box)) },
            h('i.dot'),
            h('div.mi-main',
              h('div.mi-top', h('b', box.id === 'sent' ? m.recipient : m.sender_name || m.sender), h('span', Fmt.day(m.created_at)), icon('chevron-right', 'chev', 11)),
              h('div.mi-subject', m.subject || t('No Subject')),
              h('div.mi-preview', (m.body || '').slice(0, 160)))),
          [{ icon: 'trash', color: 'red', onClick: () => del(m) }]))));
      };
      const del = async m => {
        await NUI.server('mail:delete', { id: m.id });
        mails = mails.filter(x => x !== m);
        render(); load();
      };
      p.render = render;
      p.reload = async () => { const list = await NUI.server('mail:list', { box: box.id }); mails = Array.isArray(list) ? list : []; render(); };
      p.onShow = () => p.reload();
      p.reload();
      render();
      return p;
    };

    /* --------------------------------------------------------------- read */
    const readPage = (m, box) => {
      const p = UI.page({ back: true, backLabel: t(box.label), plain: true,
        right: [{ icon: 'trash', onClick: async () => { await NUI.server('mail:delete', { id: m.id }); stack.pop(); load(); } }] });
      if (!m.is_read && box.id === 'inbox') {
        m.is_read = true;
        NUI.server('mail:read', { id: m.id }).then(load);
      }
      p.body.append(
        h('div.mail-read',
          h('div.mr-head',
            UI.avatar(m.sender_name || m.sender, null, 42, m.sender),
            h('div.flex1', h('div.mr-from', m.sender_name || m.sender), h('div.mr-to', t('To: {to}', { to: m.recipient === OS.phone.email ? t('Me') : m.recipient }))),
            h('span.mr-date', Fmt.day(m.created_at))),
          h('h2.mr-subject', m.subject || t('No Subject')),
          h('div.mr-body', richText(m.body || '')),
          (m.attachments || []).length ? h('div.mr-atts', m.attachments.map((a, i) => h('div', { onclick: () => Viewer.open(m.attachments.map(x => x.url), i) }, Media.img(a.url)))) : null),
        h('div.mail-actions',
          h('button', { html: iconHTML('reply2', 22), onclick: () => compose({ to: box.id === 'sent' ? m.recipient : m.sender, subject: /^re:/i.test(m.subject) ? m.subject : 'Re: ' + (m.subject || ''), body: `\n\n— ${m.sender_name || m.sender}:\n${(m.body || '').split('\n').map(l => '> ' + l).join('\n')}` }) }),
          h('button', { html: iconHTML('compose', 22), onclick: () => compose() })));
      return p;
    };

    if (!OS.phone.email) stack.push(accountPage(), false);
    else stack.push(boxesPage(), false);
    if (OS.phone.email) load();

    const off = Bus.on('mail:new', () => { load(); stack.pages.forEach(pg => pg.reload && pg.reload()); });
    const resume = prm => {
      if (!prm || !OS.phone.email) return;
      if (prm.compose != null) compose({ to: prm.compose });
      else if (prm.mailId) {
        stack.popToRoot();
        const lp = listPage(BOXES[0]);
        stack.push(lp, false);
        NUI.server('mail:list', { box: 'inbox' }).then(list => {
          const m = Array.isArray(list) && list.find(x => x.id === prm.mailId);
          if (m) stack.push(readPage(m, BOXES[0]));
        });
      }
    };
    resume(params);
    return { resume, onShow: () => { if (OS.phone.email) load(); if (stack.top.reload) stack.top.reload(); }, destroy: off };
  },
});

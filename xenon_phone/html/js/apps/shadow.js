'use strict';
/* ==========================================================================
   Shadow – anonymous, password protected group channels
   ========================================================================== */

OS.registerApp({
  id: 'shadow',
  name: 'Shadow',
  statusBar: 'light',
  suppress: n => n.data && Shadow.open === n.data.channel,
  create(el, params) {
    el.classList.add('shadow-app', 'dark');
    const stack = new UI.Stack(el);
    let me = null;

    const tint = key => `hsl(${hashStr(key || '') % 360}, 75%, 64%)`;
    const glyphAvatar = (name, key, size = 40) => h('div.sh-av', { style: { width: size + 'px', height: size + 'px', color: tint(key), borderColor: tint(key) } }, (name || '?').slice(0, 2).toUpperCase());

    /* -------------------------------------------------------- name setup */
    const namePage = first => {
      const p = UI.page({ noNav: first, back: !first, backLabel: t('Channels'), title: t('Alias'), plain: true, className: 'sh-setup' });
      const input = h('input.sh-input', { placeholder: 'ghost_42', maxLength: 20, value: me && me.name ? me.name : '', autocomplete: 'off', spellcheck: false });
      const err = h('div.sh-err');
      const save = async () => {
        const res = await NUI.server('shadow:setName', { name: input.value.trim() });
        if (!res || res.error) { err.textContent = t('3–20 characters: letters, numbers, _ - .'); Sound.ui('error'); return; }
        me.name = res.name;
        if (first) stack.reset(listPage()); else { p.stack.pop(); }
      };
      input.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
      p.body.append(h('div.sh-hello',
        h('div.sh-logo', { html: APP_ICONS.shadow.svg }),
        h('h1', first ? t('Stay in the shadows') : t('Change alias')),
        h('p', t('Pick an alias. Nobody in a channel can see your name or number – only your alias and a unique fingerprint colour.')),
        h('div.sh-field', h('span', '@'), input), err,
        h('button.btn.sh-btn', { onclick: save }, first ? t('Enter') : t('Save'))));
      setTimeout(() => input.focus(), 400);
      return p;
    };

    /* ------------------------------------------------------- channels */
    const listPage = () => {
      const p = UI.page({ title: t('Channels'), large: true, right: [{ icon: 'plus-circle', onClick: () => join() }], className: 'sh-list-page' });
      p.setLeft([{ icon: 'mask', onClick: () => p.stack.push(namePage(false)) }]);
      let list = null;
      const render = () => {
        if (!list) return swap(p.body, UI.spinner());
        swap(p.body,
          h('div.sh-me', glyphAvatar(me.name, me.key, 44), h('div.flex1', h('b', '@' + me.name), h('span', t('Fingerprint {key}', { key: me.key.toUpperCase() }))), h('i.sh-dot')),
          !list.length ? UI.empty('mask', t('No channels'), t('Join an existing channel by its name, or create a new one. Add a password to keep it private.'), { label: t('Join or Create'), onClick: () => join() }) :
            h('div.sh-channels', list.map(c => UI.swipeRow(
              h('div.sh-ch', { onclick: () => p.stack.push(chatPage(c)) },
                h('div.sh-hash', c.locked ? icon('lock-fill', '', 18) : '#'),
                h('div.flex1.sh-ch-main', h('div.sh-ch-top', h('b', c.name), h('span', c.lastAt ? Fmt.day(c.lastAt) : '')), h('div.sh-ch-sub', c.lastMessage || t('{n} members', { n: c.members })))),
              [{ icon: 'logout', color: 'red', onClick: () => leave(c, load) }]))));
      };
      const load = async () => { const res = await NUI.server('shadow:channels'); list = Array.isArray(res) ? res : []; render(); };
      p.onShow = load;
      p.reload = load;
      render();
      load();
      return p;
    };

    const leave = async (c, after) => {
      if (!(await UI.confirm(t('Leave #{name}?', { name: c.name }), t('When the last member leaves, the channel and all messages are destroyed.'), t('Leave'), true))) return;
      await NUI.server('shadow:leave', { id: c.id });
      after && after();
    };

    const join = async () => {
      const r = await UI.alert({
        title: t('Join or Create'),
        message: t('If the channel does not exist yet, it will be created with this password.'),
        inputs: [{ placeholder: t('channel-name'), max: 24 }, { placeholder: t('Password (optional)'), type: 'password', max: 64 }],
        buttons: [{ label: t('Cancel'), value: false }, { label: t('Join'), style: 'bold', value: true }],
      });
      if (r.button !== true || !r.values[0].trim()) return;
      const res = await NUI.server('shadow:join', { name: r.values[0].trim(), password: r.values[1] });
      if (!res || res.error) return UI.error(res);
      stack.popToRoot();
      stack.push(chatPage({ id: res.id, name: res.name }));
    };

    /* ----------------------------------------------------------- chat */
    const chatPage = c => {
      let messages = [];
      const p = UI.page({ back: true, backLabel: '', title: '#' + c.name, solid: true, className: 'chat sh-chat',
        right: [{ icon: 'more-circle', onClick: () => UI.actions({ title: '#' + c.name, options: [
          { label: t('Copy channel name'), onClick: () => copyText(c.name) },
          { label: t('Leave channel'), destructive: true, onClick: () => leave(c, () => p.stack.pop()) },
        ] }) }] });
      const list = h('div.sh-msgs');
      p.body.appendChild(list);
      const render = () => {
        swap(list, h('div.sh-banner', icon('lock-fill', '', 12), t('Messages are anonymous. Be careful what you share.')),
          messages.map((m, i) => {
            const mine = m.key === me.key;
            const prev = messages[i - 1];
            const head = !prev || prev.key !== m.key || m.createdAt - prev.createdAt > 300;
            const img = (m.attachments || []).find(a => a.type === 'image');
            return h('div.sh-msg' + (mine ? '.mine' : '') + (head ? '.head' : ''),
              head ? glyphAvatar(m.name, m.key, 30) : h('div.sh-gap'),
              h('div.sh-msg-body',
                head ? h('div.sh-msg-name', h('b', { style: { color: tint(m.key) } }, '@' + m.name), h('span', Fmt.time(m.createdAt))) : null,
                img ? h('div.sh-img', { onclick: () => Viewer.open([img.url], 0) }, Media.img(img.url)) : null,
                m.content ? h('div.sh-text', m.content) : null));
          }));
        requestAnimationFrame(() => { p.scroll.scrollTop = p.scroll.scrollHeight; });
      };
      const input = h('textarea.cmp-input', { rows: 1, placeholder: t('Message #{name}', { name: c.name }), maxLength: 1000 });
      const send = async (image) => {
        const content = input.value.trim();
        if (!content && !image) return;
        input.value = '';
        const res = await NUI.server('shadow:send', { id: c.id, content, image });
        if (!res || res.error) { UI.error(res); input.value = content; return; }
        messages.push(res); render(); Sound.ui('send');
      };
      input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
      p.el.appendChild(h('div.composer.sh-composer', h('div.cmp-row',
        h('button.cmp-plus', { html: iconHTML('photo', 20), onclick: async () => { const u = await UI.pickPhoto({}); if (u) send(u); } }),
        h('div.cmp-field', input, h('button.cmp-send.show', { html: iconHTML('arrow-up', 20), onclick: () => send() })))));
      p.el.classList.add('has-composer');
      const off = Bus.on('shadow:message', d => { if (d.channelId === c.id && !messages.some(m => m.id === d.message.id)) { messages.push(d.message); render(); if (OS.active === 'shadow') Sound.ui('receive'); } });
      p.onShow = () => { Shadow.open = c.id; };
      p.onDestroy = () => { off(); if (Shadow.open === c.id) Shadow.open = null; };
      Shadow.open = c.id;
      NUI.server('shadow:messages', { id: c.id }).then(res => { if (res && res.error) { UI.error(res); return; } messages = Array.isArray(res) ? res : []; render(); });
      render();
      return p;
    };

    const start = async () => {
      const res = await NUI.server('shadow:me');
      me = { name: res && res.name ? res.name : null, key: res && res.key ? res.key : '0000000000' };
      stack.reset(me.name ? listPage() : namePage(true));
      if (me.name && params && params.channel) resume(params);
    };
    const resume = prm => {
      if (!prm || !prm.channel || !me || !me.name) return;
      stack.popToRoot();
      stack.push(chatPage({ id: prm.channel, name: prm.name || '…' }), false);
      NUI.server('shadow:channels').then(list => { const c = Array.isArray(list) && list.find(x => x.id === prm.channel); if (c && stack.top.setTitle) stack.top.setTitle('#' + c.name); });
    };
    start();
    return { resume, onHide: () => { Shadow.open = null; } };
  },
});

const Shadow = { open: null };

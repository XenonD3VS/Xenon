'use strict';
/* ==========================================================================
   Messages – iMessage style conversations, groups, attachments, payments
   ========================================================================== */

const Messages = {
  current: null, // conversation id that is open on screen
};

/** renders one attachment inside a bubble */
function attachmentEl(a, mine, msg) {
  switch (a.type) {
    case 'image':
      return h('div.msg-img', { onclick: e => { e.stopPropagation(); Viewer.open([a.url], 0); } }, Media.img(a.url));
    case 'location':
      return h('div.msg-loc', { onclick: e => { e.stopPropagation(); NUI.post('setWaypoint', { x: a.x, y: a.y }); UI.hud(t('Waypoint set'), 'pin-fill'); } },
        h('div.ml-map', MapArt.mini(a.x, a.y)),
        h('div.ml-foot', h('div', h('b', a.label || t('Location')), h('span', t('Tap to set a waypoint'))), icon('chevron-right', '', 12)));
    case 'contact':
      return h('div.msg-contact', { onclick: e => { e.stopPropagation(); OS.openApp('phone', OS.findContact(a.number) ? { contact: OS.findContact(a.number).id } : { number: a.number }); } },
        UI.avatar(a.name, null, 40, a.number),
        h('div.flex1', h('b', a.name || Fmt.number(a.number)), h('span', Fmt.number(a.number))),
        icon('chevron-right', '', 12));
    case 'payment':
      return h('div.msg-pay' + (mine ? '.mine' : ''),
        h('div.mp-brand', icon('dollar', '', 16), OS.config.cardName || 'Cash'),
        h('div.mp-amount', Fmt.money(a.amount)),
        h('div.mp-note', mine ? t('Sent') : t('Received')));
    default:
      return null;
  }
}

OS.registerApp({
  id: 'messages',
  name: 'Messages',
  suppress: n => n.data && n.data.conversationId === Messages.current,
  create(el, params) {
    const stack = new UI.Stack(el);
    let convs = [];
    let loaded = false;

    /* =============================================================== list */
    const listPage = (() => {
      let editing = false;
      let query = '';
      const page = UI.page({ title: t('Messages'), large: true,
        search: { placeholder: t('Search'), onInput: q => { query = q.toLowerCase(); render(); } },
        right: [{ icon: 'compose', onClick: () => stack.push(composePage()) }] });
      const toggleEdit = () => { editing = !editing; page.setLeft([{ label: editing ? t('Done') : t('Edit'), bold: editing, onClick: toggleEdit }]); render(); };
      page.setLeft([{ label: t('Edit'), onClick: toggleEdit }]);

      const title = c => {
        if (c.isGroup) return c.name || c.members.filter(n => n !== OS.phone.number).map(n => OS.contactName(n).split(' ')[0]).join(', ');
        const other = c.members.find(n => n !== OS.phone.number);
        return OS.contactName(other);
      };
      const avatarOf = (c, size) => {
        if (c.isGroup) {
          const others = c.members.filter(n => n !== OS.phone.number).slice(0, 2);
          if (c.avatar) return UI.avatar(c.name, c.avatar, size);
          return h('div.group-av', { style: { width: size + 'px', height: size + 'px' } }, others.map(n => { const ct = OS.findContact(n); return UI.avatar(ct ? ct.name : '', ct && ct.avatar, size * 0.62, n); }));
        }
        const other = c.members.find(n => n !== OS.phone.number);
        const ct = OS.findContact(other);
        return UI.avatar(ct ? ct.name : '', ct && ct.avatar, size, other);
      };
      Messages.title = title;
      Messages.avatarOf = avatarOf;

      const render = () => {
        if (!loaded) { swap(page.body, UI.spinner()); return; }
        const list = convs.filter(c => !query || title(c).toLowerCase().includes(query) || (c.lastMessage || '').toLowerCase().includes(query));
        if (!list.length) {
          swap(page.body, UI.empty('bubble', query ? t('No Results') : t('No Messages'), query ? '' : t('Start a conversation with the compose button.')));
          return;
        }
        swap(page.body, h('div.conv-list', list.map(c => {
          const row = h('div.conv' + (c.unread ? '.unread' : ''), { onclick: () => { if (!editing) stack.push(chatPage({ conversationId: c.id })); } },
            editing ? h('button.del-dot', { onclick: e => { e.stopPropagation(); remove(c); } }) : h('i.dot'),
            avatarOf(c, 46),
            h('div.conv-main',
              h('div.conv-top', h('b', title(c)), h('span', c.lastAt ? Fmt.day(c.lastAt) : ''), icon('chevron-right', 'chev', 12)),
              h('div.conv-text', c.muted ? icon('bell-off', 'muted-ic', 12) : null, c.lastMessage || '')));
          return UI.swipeRow(row, [
            { icon: c.muted ? 'bell-fill' : 'bell-off', color: 'indigo', onClick: async () => { await NUI.server('messages:mute', { conversationId: c.id, value: !c.muted }); c.muted = !c.muted; render(); } },
            { icon: 'trash', color: 'red', onClick: () => remove(c) },
          ]);
        })));
      };
      const remove = async c => {
        if (!(await UI.confirm(t('Delete Conversation'), t('This conversation will be deleted from this phone.'), t('Delete'), true))) return;
        await NUI.server('messages:delete', { conversationId: c.id });
        convs = convs.filter(x => x !== c);
        render();
        refreshBadges();
      };
      page.render = render;
      page.onShow = () => { Messages.current = null; load(); };
      return page;
    })();

    const load = async () => {
      const list = await NUI.server('messages:list');
      if (Array.isArray(list)) { convs = list; loaded = true; }
      listPage.render();
    };

    /* ============================================================ compose */
    const composePage = () => {
      const recipients = [];
      const page = UI.page({ title: t('New Message'), back: true, backLabel: t('Messages'), solid: true });
      const chips = h('div.to-chips');
      const input = h('input.to-input', { placeholder: '', oninput: () => suggest() });
      const sugg = h('div.to-sugg');
      const paint = () => {
        swap(chips, recipients.map(r => h('span.to-chip', { onclick: () => { recipients.splice(recipients.indexOf(r), 1); paint(); } }, r.name)), input);
        page.setTitle(recipients.length > 1 ? t('New Group') : t('New Message'));
      };
      const add = r => {
        if (!r.number || recipients.some(x => x.number === r.number) || r.number === OS.phone.number) return;
        recipients.push(r); input.value = ''; paint(); suggest(); input.focus();
      };
      const suggest = () => {
        const q = input.value.trim().toLowerCase();
        if (!q) { swap(sugg, OS.contacts.slice(0, 30).map(c => sRow(c))); return; }
        const digits = q.replace(/\D/g, '');
        const list = OS.contacts.filter(c => c.name.toLowerCase().includes(q) || (digits && c.number.includes(digits)));
        swap(sugg, list.map(c => sRow(c)), digits.length >= 4 && !list.some(c => c.number === digits) ? h('div.sugg-row', { onclick: () => add({ name: Fmt.number(digits), number: digits }) }, UI.avatar('', null, 38), h('div', h('b', Fmt.number(digits)), h('span', t('Send to this number')))) : null);
      };
      const sRow = c => h('div.sugg-row', { onclick: () => add({ name: c.name, number: c.number }) }, UI.avatar(c.name, c.avatar, 38, c.number), h('div', h('b', c.name), h('span', Fmt.number(c.number))));
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') { const d = input.value.replace(/\D/g, ''); if (d.length >= 4) add({ name: OS.contactName(d), number: d }); }
        if (e.key === 'Backspace' && !input.value && recipients.length) { recipients.pop(); paint(); }
      });
      page.body.append(
        h('div.to-bar', h('span.to-label', t('To:')), chips, h('button.to-add', { html: iconHTML('plus-circle', 24), onclick: async () => { const c = await UI.pickContact({ allowNumber: true }); if (c) add(c); } })),
        sugg);
      const composer = Composer({
        group: () => recipients.length > 1,
        onSend: async ({ content, attachments, payment }) => {
          if (!recipients.length) { input.focus(); return false; }
          let res;
          if (recipients.length === 1) {
            res = await NUI.server('messages:send', { number: recipients[0].number, content, attachments, payment });
            if (!res || res.error) { UI.error(res); return false; }
            stack.pop();
            setTimeout(() => stack.push(chatPage({ conversationId: res.conversationId })), 50);
          } else {
            const conv = await NUI.server('messages:createGroup', { members: recipients.map(r => r.number) });
            if (!conv || conv.error) { UI.error(conv); return false; }
            res = await NUI.server('messages:send', { conversationId: conv.id, content, attachments });
            stack.pop();
            setTimeout(() => stack.push(chatPage({ conversationId: conv.id })), 50);
          }
          return true;
        },
      });
      page.el.appendChild(composer.el);
      page.el.classList.add('has-composer');
      paint(); suggest();
      setTimeout(() => input.focus(), 450);
      return page;
    };

    /* =============================================================== chat */
    const chatPage = (target) => {
      let conv = null;
      let messages = [];
      let reads = {};
      let more = false;
      let loadingMore = false;
      const headAvatar = h('div.chat-head-av');
      const headName = h('div.chat-head-name');
      const head = h('button.chat-head', { onclick: () => details() }, headAvatar, h('div.flex', { style: { gap: '2px' } }, headName, icon('chevron-right', '', 9)));
      const page = UI.page({ back: true, backLabel: '', onBack: () => stack.pop(), solid: true, className: 'chat' });
      page.nav.classList.add('chat-nav');
      page.titleEl.replaceWith(head);
      page.setRight([{ icon: 'video', onClick: () => {}, disabled: true }]);
      const list = h('div.bubbles');
      page.body.appendChild(list);

      const otherNumber = () => conv && !conv.isGroup ? conv.members.find(n => n !== OS.phone.number) : target.number;

      const paintHead = () => {
        if (!conv) return;
        swap(headAvatar, Messages.avatarOf(conv, 30));
        headName.textContent = Messages.title(conv);
      };

      /* ---- bubbles */
      const bubble = (m, prev, next) => {
        const mine = m.sender === OS.phone.number;
        const atts = m.attachments || [];
        if (atts[0] && atts[0].type === 'system') return h('div.msg-system', m.content);
        const groupStart = !prev || prev.sender !== m.sender || m.created_at - prev.created_at > 300 || (prev.attachments && prev.attachments[0] && prev.attachments[0].type === 'system');
        const groupEnd = !next || next.sender !== m.sender || next.created_at - m.created_at > 300;
        const onlyMedia = !m.content && atts.length;
        const b = h('div.bubble' + (mine ? '.out' : '.in') + (groupEnd ? '.tail' : '') + (onlyMedia ? '.media' : '') + (/^\p{Extended_Pictographic}{1,3}$/u.test(m.content || '') ? '.emoji' : ''),
          atts.map(a => attachmentEl(a, mine, m)),
          m.content ? h('div.b-text', richText(m.content)) : null);
        b.addEventListener('contextmenu', e => { e.preventDefault(); menu(m, b); });
        let lp;
        b.addEventListener('pointerdown', () => { lp = setTimeout(() => menu(m, b), 520); });
        b.addEventListener('pointerup', () => clearTimeout(lp));
        b.addEventListener('pointerleave', () => clearTimeout(lp));
        const row = h('div.b-row' + (mine ? '.out' : '.in') + (groupStart ? '.start' : ''), { dataset: { id: m.id } });
        if (conv && conv.isGroup && !mine) {
          if (groupStart) row.appendChild(h('div.b-sender', OS.contactName(m.sender).split(' ')[0]));
          row.appendChild(h('div.b-line', groupEnd ? UI.avatar(OS.contactName(m.sender), (OS.findContact(m.sender) || {}).avatar, 28, m.sender) : h('div.b-av-space'), b));
        } else row.appendChild(b);
        return row;
      };

      const menu = (m, b) => {
        const mine = m.sender === OS.phone.number;
        b.classList.add('pressed');
        setTimeout(() => b.classList.remove('pressed'), 300);
        UI.actions({
          options: [
            m.content ? { label: t('Copy'), onClick: () => { copyText(m.content); UI.toast(t('Copied')); } } : null,
            (m.attachments || []).some(a => a.type === 'image') ? { label: t('Save to Photos'), onClick: async () => { for (const a of m.attachments.filter(x => x.type === 'image')) await NUI.server('photos:save', { url: a.url }); UI.hud(t('Saved'), 'check'); } } : null,
            mine && m.id > 0 ? { label: t('Unsend'), destructive: true, onClick: async () => { if (await NUI.server('messages:deleteMessage', { id: m.id })) { messages = messages.filter(x => x !== m); renderMessages(); } } } : null,
          ],
        });
      };

      const renderMessages = (keepScroll) => {
        const sc = page.scroll;
        const fromBottom = sc.scrollHeight - sc.scrollTop;
        const frag = [];
        if (more) frag.push(h('div.load-more', UI.spinner()));
        messages.forEach((m, i) => {
          const prev = messages[i - 1], next = messages[i + 1];
          if (!prev || m.created_at - prev.created_at > 900) frag.push(h('div.b-stamp', Fmt.stamp(m.created_at)));
          frag.push(bubble(m, prev, next));
        });
        // delivery / read receipt under my last message
        const lastMine = [...messages].reverse().find(m => m.sender === OS.phone.number && !(m.attachments && m.attachments[0] && m.attachments[0].type === 'system'));
        if (lastMine && messages[messages.length - 1] === lastMine) {
          const readAt = Math.max(0, ...Object.values(reads || {}).map(Number).filter(Boolean));
          const read = !conv.isGroup && readAt >= lastMine.created_at && OS.settings.readReceipts !== false;
          frag.push(h('div.b-receipt', lastMine.pending ? t('Sending…') : read ? h('span', h('b', t('Read')), ' ' + Fmt.time(readAt)) : t('Delivered')));
        }
        if (!messages.length) frag.push(h('div.chat-empty', Messages.avatarOf(conv || { isGroup: false, members: [OS.phone.number, otherNumber()] }, 76), h('b', conv ? Messages.title(conv) : OS.contactName(otherNumber())), h('span', conv && conv.isGroup ? t('{n} people', { n: conv.members.length }) : Fmt.number(otherNumber()))));
        swap(list, frag);
        if (keepScroll) sc.scrollTop = sc.scrollHeight - fromBottom;
        else requestAnimationFrame(() => { sc.scrollTop = sc.scrollHeight; });
      };

      const open = async () => {
        const res = await NUI.server('messages:open', target.conversationId ? { conversationId: target.conversationId } : { number: target.number });
        if (!res || res.error) { UI.error(res); stack.pop(); return; }
        const unreadBefore = conv ? 0 : (convs.find(c => c.id === res.conversation.id) || {}).unread || 0;
        conv = res.conversation;
        messages = res.messages || [];
        reads = res.reads || {};
        more = !!res.more;
        Messages.current = conv.id || null;
        if (unreadBefore) { OS.addBadge('messages', -unreadBefore); refreshBadges(); }
        const c = convs.find(x => x.id === conv.id); if (c) c.unread = 0;
        paintHead();
        renderMessages();
        composer.setGroup(conv.isGroup);
      };

      page.scroll.addEventListener('scroll', async () => {
        if (page.scroll.scrollTop > 60 || !more || loadingMore || !conv || !conv.id) return;
        loadingMore = true;
        const res = await NUI.server('messages:open', { conversationId: conv.id, before: messages[0] && messages[0].id });
        loadingMore = false;
        if (res && Array.isArray(res.messages)) { messages = res.messages.concat(messages); more = !!res.more; renderMessages(true); }
      }, { passive: true });

      const composer = Composer({
        group: () => conv && conv.isGroup,
        onSend: async ({ content, attachments, payment }) => {
          const temp = { id: 'tmp' + uid(), sender: OS.phone.number, content, attachments: payment ? [{ type: 'payment', amount: payment }] : attachments, created_at: OS.unix(), pending: true };
          messages.push(temp);
          renderMessages();
          Sound.ui('send');
          const res = await NUI.server('messages:send', conv && conv.id ? { conversationId: conv.id, content, attachments, payment, number: otherNumber() } : { number: otherNumber(), content, attachments, payment });
          if (!res || res.error) {
            messages = messages.filter(m => m !== temp);
            renderMessages();
            UI.error(res);
            return false;
          }
          const idx = messages.indexOf(temp);
          if (idx >= 0 && !messages.some(m => m.id === res.message.id)) messages[idx] = res.message; else messages = messages.filter(m => m !== temp);
          if (!conv.id && res.conversationId) { conv.id = res.conversationId; Messages.current = conv.id; }
          renderMessages();
          return true;
        },
      });
      page.el.appendChild(composer.el);
      page.el.classList.add('has-composer');

      /* ---- details */
      const details = () => {
        if (!conv) return;
        if (!conv.isGroup) { stack.push(Contacts.page(otherNumber(), { backLabel: '' })); return; }
        let sheet;
        UI.sheet({
          title: t('Details'), grouped: true, left: { label: t('Done'), onClick: () => sheet.close() },
          content: (body, sheetApi) => {
            sheet = sheetApi;
            const render = () => swap(body,
              h('div.grp-head', Messages.avatarOf(conv, 84), h('div.grp-name', Messages.title(conv)),
                h('button.btn.small.gray', { onclick: async () => {
                  const name = await UI.prompt(t('Group Name'), '', { value: conv.name || '', max: 48 });
                  if (name == null) return;
                  if (await NUI.server('messages:renameGroup', { conversationId: conv.id, name })) { conv.name = name; paintHead(); render(); }
                } }, t('Change Name'))),
              UI.list([
                ...conv.members.map(n => UI.row({
                  icon: UI.avatar(OS.contactName(n), (OS.findContact(n) || {}).avatar, 36, n),
                  title: n === OS.phone.number ? t('Me') : OS.contactName(n),
                  sub: n === conv.owner ? t('Group admin') : Fmt.number(n),
                  right: conv.owner === OS.phone.number && n !== OS.phone.number ? h('button.mini-danger', { onclick: async e => {
                    e.stopPropagation();
                    if (!(await UI.confirm(t('Remove from group?'), OS.contactName(n), t('Remove'), true))) return;
                    if (await NUI.server('messages:removeMember', { conversationId: conv.id, number: n })) { conv.members = conv.members.filter(x => x !== n); render(); }
                  } }, t('Remove')) : null,
                })),
                UI.row({ icon: h('div.add-ic', icon('plus', '', 16)), title: t('Add Member'), accent: true, noChevron: true, onClick: async () => {
                  const c = await UI.pickContact({ allowNumber: true });
                  if (!c) return;
                  if (await NUI.server('messages:addMember', { conversationId: conv.id, number: c.number })) { conv.members.push(c.number); render(); } else UI.error('invalid_number');
                } }),
              ], { head: t('{n} members', { n: conv.members.length }) }),
              UI.list([UI.row({ title: t('Hide Alerts'), right: UI.switch(conv.muted, async v => { await NUI.server('messages:mute', { conversationId: conv.id, value: v }); conv.muted = v; }) })]),
              UI.list([UI.row({ title: t('Leave this Conversation'), danger: true, center: true, onClick: async () => {
                if (!(await UI.confirm(t('Leave this Conversation'), t('You will no longer receive messages from this group.'), t('Leave'), true))) return;
                await NUI.server('messages:leave', { conversationId: conv.id });
                sheet.close();
                stack.pop();
              } })]));
            render();
          },
        });
      };

      /* ---- live updates */
      const offs = [
        Bus.on('messages:new', ({ message, conversation }) => {
          if (!conv) return;
          const same = conversation.id === conv.id || (!conv.id && !conversation.isGroup && conversation.members.includes(otherNumber()));
          if (!same) return;
          if (!conv.id) { conv.id = conversation.id; Messages.current = conv.id; }
          if (messages.some(m => m.id === message.id)) return;
          if (message.sender === OS.phone.number && messages.some(m => m.pending && m.content === message.content)) return;
          messages.push(message);
          conv.members = conversation.members;
          renderMessages();
          if (message.sender !== OS.phone.number && OS.isOpen && OS.active === 'messages' && stack.top === page) {
            Sound.ui('receive');
            NUI.server('messages:read', { conversationId: conv.id });
          }
        }),
        Bus.on('messages:read', d => { if (conv && d.conversationId === conv.id) { reads[d.number] = d.at; renderMessages(true); } }),
        Bus.on('messages:deleted', d => { if (conv && d.conversationId === conv.id) { messages = messages.filter(m => m.id !== d.id); renderMessages(true); } }),
        Bus.on('messages:removed', d => { if (conv && d.conversationId === conv.id) { UI.toast(t('You were removed from the group')); stack.pop(); } }),
      ];
      page.onShow = () => { if (conv) Messages.current = conv.id; };
      page.onDestroy = () => { offs.forEach(f => f()); Messages.current = null; };
      if (target.conversationId) conv = convs.find(c => c.id === target.conversationId) || null;
      if (conv) paintHead();
      else if (target.number) { headName.textContent = OS.contactName(target.number); swap(headAvatar, UI.avatar(OS.contactName(target.number), (OS.findContact(target.number) || {}).avatar, 30, target.number)); }
      renderMessages();
      open();
      if (target.draft) composer.setText(target.draft);
      return page;
    };

    stack.push(listPage, false);
    listPage.onShow();

    const offList = [
      Bus.on('messages:new', ({ conversation }) => {
        const i = convs.findIndex(c => c.id === conversation.id);
        if (i >= 0) convs.splice(i, 1);
        if (conversation.id === Messages.current && OS.active === 'messages') conversation.unread = 0;
        convs.unshift(conversation);
        if (stack.top === listPage) listPage.render();
      }),
      Bus.on('messages:removed', d => { convs = convs.filter(c => c.id !== d.conversationId); listPage.render(); }),
      Bus.on('contacts', () => listPage.render()),
    ];

    const resume = p => {
      if (!p) return;
      if (p.conversationId || p.number) {
        stack.popToRoot();
        const existing = p.number ? convs.find(c => !c.isGroup && c.members.includes(String(p.number).replace(/\D/g, ''))) : null;
        stack.push(chatPage(existing ? { conversationId: existing.id, draft: p.draft } : p), false);
      } else if (p.share) {
        stack.popToRoot();
        const pg = composePage();
        stack.push(pg, false);
      }
    };
    resume(params);
    return {
      resume,
      onShow() { if (stack.top === listPage) load(); else if (stack.top.onShow) stack.top.onShow(); },
      onHide() { Messages.current = null; },
      destroy() { offList.forEach(f => f()); },
    };
  },
});

/* ==========================================================================
   Composer – text field + attachment tray (shared by chat & compose page)
   ========================================================================== */
function Composer({ onSend, group }) {
  let attachments = [];
  let isGroup = false;
  const input = h('textarea.cmp-input', { rows: 1, placeholder: t('iMessage'), maxLength: 2000 });
  const sendBtn = h('button.cmp-send', { html: iconHTML('arrow-up', 20), onclick: () => send() });
  const plus = h('button.cmp-plus', { html: iconHTML('plus', 22), onclick: () => toggleTray() });
  const preview = h('div.cmp-preview');
  const tray = h('div.cmp-tray');
  const el = h('div.composer', preview, h('div.cmp-row', plus, h('div.cmp-field', input, sendBtn)), tray);

  const autosize = () => { input.style.height = 'auto'; input.style.height = Math.min(110, input.scrollHeight) + 'px'; paint(); };
  const paint = () => {
    sendBtn.classList.toggle('show', !!(input.value.trim() || attachments.length));
    swap(preview, attachments.map((a, i) => h('div.cmp-att',
      a.type === 'image' ? Media.img(a.url) : a.type === 'location' ? h('div.cmp-att-ic', icon('pin-fill', '', 22)) : h('div.cmp-att-ic', icon('person-fill', '', 22)),
      h('button', { html: iconHTML('x', 12), onclick: () => { attachments.splice(i, 1); paint(); } }))));
  };
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });

  const send = async () => {
    const content = input.value.trim();
    if (!content && !attachments.length) return;
    const atts = attachments.slice();
    input.value = ''; attachments = []; autosize(); closeTray();
    const ok = await onSend({ content, attachments: atts.length ? atts : null });
    if (ok === false) { input.value = content; attachments = atts; autosize(); }
  };

  const item = (glyph, color, label, fn) => h('button.tray-item', { onclick: () => { closeTray(); fn(); } }, h('span', { style: { background: color }, html: iconHTML(glyph, 22) }), label);
  const toggleTray = () => {
    if (tray.classList.contains('open')) return closeTray();
    const g = group ? group() : isGroup;
    swap(tray,
      item('photos', 'linear-gradient(135deg,#ff9f0a,#ff375f,#bf5af2)', t('Photos'), async () => {
        const urls = await UI.pickPhoto({ multiple: true, max: 4 });
        (urls || []).forEach(u => attachments.push({ type: 'image', url: u }));
        paint();
      }),
      item('camera-fill', '#8e8e93', t('Camera'), () => {
        Camera.pickOnce(url => { attachments.push({ type: 'image', url }); paint(); OS.openApp('messages'); });
      }),
      item('pin-fill', '#34c759', t('Location'), async () => {
        const loc = await NUI.post('location');
        if (!loc) { UI.error('server_error'); return; }
        attachments.push({ type: 'location', x: loc.x, y: loc.y, z: loc.z, label: [loc.street, loc.zone].filter(Boolean).join(', ') });
        paint();
      }),
      item('person-fill', '#0a84ff', t('Contact'), async () => {
        const c = await UI.pickContact();
        if (c) { attachments.push({ type: 'contact', name: c.name, number: c.number }); paint(); }
      }),
      !g ? item('dollar', '#1c1c1e', OS.config.cardName ? t('Cash') : t('Cash'), () => payment()) : null);
    tray.classList.add('open');
    plus.classList.add('open');
  };
  const closeTray = () => { tray.classList.remove('open'); plus.classList.remove('open'); };

  const payment = () => {
    let amount = '';
    UI.sheet({
      title: t('Send Money'), half: true,
      content: (body, api) => {
        const display = h('div.pay-amount', Fmt.money(0));
        const paintAmt = () => { display.textContent = Fmt.money(+amount || 0); display.classList.toggle('zero', !amount); };
        body.append(
          display,
          h('div.pay-pad', ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k => k ? h('button', { onclick: () => {
            if (k === '⌫') amount = amount.slice(0, -1); else if (amount.length < 7) amount = (amount + k).replace(/^0+/, '');
            paintAmt();
          } }, k) : h('span'))),
          h('div.p16', h('button.btn', { onclick: async () => {
            const v = +amount;
            if (!v) return;
            api.close();
            const ok = await onSend({ content: input.value.trim(), attachments: null, payment: v });
            if (ok) { input.value = ''; autosize(); Sound.ui('pay'); }
          } }, t('Send'))));
        paintAmt();
      },
    });
  };

  paint();
  return {
    el,
    setGroup(v) { isGroup = v; },
    setText(v) { input.value = v; autosize(); },
    focus() { input.focus(); },
  };
}

function copyText(text) {
  const ta = h('textarea', { style: { position: 'fixed', opacity: 0 } });
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) { /* ignore */ }
  ta.remove();
}

const refreshBadges = debounce(async () => {
  const b = await NUI.server('phone:badges');
  if (b && typeof b === 'object' && !b.error) Object.keys(b).forEach(k => { OS.badges[k] = b[k]; });
  Shell.updateBadges();
}, 500);

Bus.on('messages:new', ({ message, conversation }) => {
  if (message.sender === OS.phone.number) return;
  if (conversation.id === Messages.current && OS.isOpen && OS.active === 'messages') return;
  refreshBadges();
});

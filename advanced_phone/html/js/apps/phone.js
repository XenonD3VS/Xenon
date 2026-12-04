'use strict';
/* ==========================================================================
   Phone – favourites, recents, contacts, keypad
   ========================================================================== */

/** shared contact helpers (also used by Messages, Mail, Spotlight) */
const Contacts = {
  /** create / edit sheet. `c` can be an existing contact or a prefill { number } */
  edit(c = {}, onSaved) {
    const data = { name: c.name || '', number: c.number || '', email: c.email || '', avatar: c.avatar || '' };
    const isNew = !c.id;
    UI.sheet({
      title: isNew ? t('New Contact') : '',
      grouped: true,
      right: { label: t('Done'), bold: true, onClick: () => save() },
      content: (body, api) => {
        const av = h('div.ct-edit-avatar');
        const paintAvatar = () => swap(av, UI.avatar(data.name || '?', data.avatar, 120));
        paintAvatar();
        const name = h('input.row-input.left', { placeholder: t('First and last name'), value: data.name, maxLength: 64, oninput: e => { data.name = e.target.value; } });
        const number = h('input.row-input.left', { placeholder: t('Phone number'), value: Fmt.number(data.number), type: 'tel', inputMode: 'tel', maxLength: 20, oninput: e => { data.number = e.target.value.replace(/\D/g, ''); } });
        const email = h('input.row-input.left', { placeholder: t('Email'), value: data.email, maxLength: 100, oninput: e => { data.email = e.target.value.trim(); } });
        body.append(
          h('div.ct-edit-head', av, h('button.btn.small.gray', {
            onclick: async () => {
              const url = await UI.pickPhoto({ title: t('Contact photo') });
              if (url) { data.avatar = url; paintAvatar(); }
            },
          }, data.avatar ? t('Edit') : t('Add Photo'))),
          UI.list([UI.row({ content: name })]),
          UI.list([UI.row({ icon: h('span.ct-field-label', t('mobile')), content: number })]),
          UI.list([UI.row({ icon: h('span.ct-field-label', t('email')), content: email })]),
          !isNew ? UI.list([UI.row({ title: t('Delete Contact'), danger: true, center: true, onClick: async () => {
            if (!(await UI.confirm(t('Delete Contact'), t('This contact will be removed from your phone.'), t('Delete'), true))) return;
            await NUI.server('contacts:delete', { id: c.id });
            await OS.reloadContacts();
            api.close();
            onSaved && onSaved(null);
          } })]) : null);
        if (isNew) setTimeout(() => name.focus(), 350);
        const save = async () => {
          if (!data.name.trim() || !data.number) { UI.error('invalid'); return; }
          const res = await NUI.server('contacts:save', Object.assign({ id: c.id, favourite: !!c.favourite }, data));
          if (!res || res.error) { UI.error(res); return; }
          await OS.reloadContacts();
          api.close();
          onSaved && onSaved(res);
        };
      },
    });
  },

  /** detail page of a contact / unknown number */
  page(target, opts = {}) {
    let contact = typeof target === 'object' ? target : OS.findContact(target);
    const number = contact ? contact.number : String(target || '').replace(/\D/g, '');
    const page = UI.page({ back: true, backLabel: opts.backLabel, transparent: true, right: [contact ? { label: t('Edit'), onClick: () => Contacts.edit(contact, c => { if (!c) page.stack.pop(); else { contact = c; render(); } }) } : null].filter(Boolean) });
    page.el.classList.add('ct-page');
    const render = () => {
      contact = contact ? (OS.contacts.find(x => x.id === contact.id) || contact) : OS.findContact(number);
      const name = contact ? contact.name : Fmt.number(number);
      const blocked = (OS.settings.blocked || []).includes(number);
      const act = (glyph, label, onClick, disabled) => h('button.ct-action' + (disabled ? '.disabled' : ''), { onclick: disabled ? null : onClick }, h('span', { html: iconHTML(glyph, 22) }), label);
      swap(page.body,
        h('div.ct-hero',
          UI.avatar(name, contact && contact.avatar, 112, number),
          h('div.ct-name', name),
          h('div.ct-actions',
            act('bubble', t('message'), () => OS.openApp('messages', { number })),
            act('phone-fill', t('call'), () => Calls.start(number)),
            act('video-fill', t('video'), null, true),
            act('envelope-fill', t('mail'), () => OS.openApp('mail', { compose: contact && contact.email ? contact.email : '' }), !(contact && contact.email)))),
        UI.list([
          UI.row({ content: h('div.ct-field', h('span', t('mobile')), h('b.accent', Fmt.number(number))), onClick: () => Calls.start(number), noChevron: true }),
          contact && contact.email ? UI.row({ content: h('div.ct-field', h('span', t('email')), h('b.accent', contact.email)), onClick: () => OS.openApp('mail', { compose: contact.email }), noChevron: true }) : null,
        ]),
        opts.calls && opts.calls.length ? UI.list([UI.row({ content: h('div.ct-field',
          h('span', Fmt.stamp(opts.calls[0].created_at).split(' ')[0]),
          opts.calls.slice(0, 6).map(cl => h('div.ct-callrow', h('span', Fmt.time(cl.created_at)), h('span', cl.outgoing ? t('Outgoing Call') : cl.status === 'missed' ? t('Missed Call') : t('Incoming Call')), h('span.muted', cl.status === 'answered' ? Fmt.duration(cl.duration) : '')))) })]) : null,
        UI.list([
          UI.row({ title: t('Send Message'), accent: true, onClick: () => OS.openApp('messages', { number }), noChevron: true }),
          contact ? UI.row({ title: t('Share Contact'), accent: true, onClick: () => AirShare.pick('contact', { name: contact.name, number: contact.number, avatar: contact.avatar }), noChevron: true }) : null,
          contact ? UI.row({ title: contact.favourite ? t('Remove from Favourites') : t('Add to Favourites'), accent: true, noChevron: true, onClick: async () => {
            await NUI.server('contacts:favourite', { id: contact.id, value: !contact.favourite });
            await OS.reloadContacts(); render();
          } }) : UI.row({ title: t('Create New Contact'), accent: true, noChevron: true, onClick: () => Contacts.edit({ number }, c => { if (c) { contact = c; render(); } }) }),
          !contact ? UI.row({ title: t('Add to Existing Contact'), accent: true, noChevron: true, onClick: async () => {
            const c = await UI.pickContact();
            if (!c) return;
            await NUI.server('contacts:save', Object.assign({}, c, { number }));
            await OS.reloadContacts(); render();
          } }) : null,
        ]),
        UI.list([UI.row({ title: blocked ? t('Unblock this Caller') : t('Block this Caller'), danger: !blocked, accent: blocked, noChevron: true, onClick: async () => {
          if (!blocked && !(await UI.confirm(t('Block this Caller'), t('You will not receive phone calls or messages from people on the block list.'), t('Block Contact'), true))) return;
          const list = await NUI.server('contacts:block', { number, value: !blocked });
          if (Array.isArray(list)) OS.settings.blocked = list;
          render();
        } })]));
    };
    page.onShow = render;
    render();
    return page;
  },
};

OS.registerApp({
  id: 'phone',
  name: 'Phone',
  clearBadgeOnOpen: true,
  suppress: n => true,
  create(el, params) {
    const root = h('div.app-root');
    el.appendChild(root);
    let tab = params.tab || 'keypad';
    let recents = [];
    let recentsFilter = 'all';
    const stacks = {};
    const views = {};

    const tabbar = UI.tabbar([
      { id: 'favourites', label: t('Favourites'), icon: 'star', iconActive: 'star-fill' },
      { id: 'recents', label: t('Recents'), icon: 'recents' },
      { id: 'contacts', label: t('Contacts'), icon: 'person-circle' },
      { id: 'keypad', label: t('Keypad'), icon: 'keypad' },
    ], tab, id => show(id));
    el.appendChild(tabbar);

    const show = id => {
      tab = id;
      tabbar.set(id);
      Object.keys(views).forEach(k => views[k].classList.toggle('hidden', k !== id));
      if (!views[id]) build(id);
      if (id === 'recents') loadRecents();
      if (id === 'favourites' || id === 'contacts') stacks[id].top && stacks[id].top.onShow && stacks[id].top.onShow();
    };

    const build = id => {
      const v = h('div.tab-view');
      views[id] = v;
      root.appendChild(v);
      if (id === 'keypad') return buildKeypad(v);
      const stack = stacks[id] = new UI.Stack(v);
      stack.push(id === 'favourites' ? favouritesPage() : id === 'recents' ? recentsPage() : contactsPage(), false);
    };

    /* ------------------------------------------------------- favourites */
    const favouritesPage = () => {
      let editing = false;
      const page = UI.page({ title: t('Favourites'), large: true, tabbar: true,
        right: [{ icon: 'plus', onClick: async () => {
          const c = await UI.pickContact({ title: t('Add Favourite') });
          if (!c || !c.id) return;
          await NUI.server('contacts:favourite', { id: c.id, value: true });
          await OS.reloadContacts(); render();
        } }] });
      const toggleEdit = () => { editing = !editing; page.setLeft([{ label: editing ? t('Done') : t('Edit'), bold: editing, onClick: toggleEdit }]); render(); };
      page.setLeft([{ label: t('Edit'), onClick: toggleEdit }]);
      const render = () => {
        const favs = OS.contacts.filter(c => c.favourite);
        if (!favs.length) { swap(page.body, UI.empty('star', t('No Favourites'), t('Add your most important contacts here for quick calling.'))); return; }
        swap(page.body, h('div.list.plain.inset-list', favs.map(c => UI.row({
          icon: editing ? h('button.del-dot', { onclick: async e => { e.stopPropagation(); await NUI.server('contacts:favourite', { id: c.id, value: false }); await OS.reloadContacts(); render(); } }) : UI.avatar(c.name, c.avatar, 42, c.number),
          title: c.name, sub: h('span.flex.gap8', { style: { gap: '4px' } }, icon('phone-fill', '', 12), t('mobile')),
          right: h('button.info-btn', { html: iconHTML('info', 22), onclick: e => { e.stopPropagation(); page.stack.push(Contacts.page(c, { backLabel: t('Favourites') })); } }),
          onClick: editing ? null : () => Calls.start(c.number),
        }))));
      };
      page.onShow = render;
      render();
      return page;
    };

    /* ---------------------------------------------------------- recents */
    const recentsPage = () => {
      const seg = UI.seg([{ id: 'all', label: t('All') }, { id: 'missed', label: t('Missed') }], recentsFilter, v => { recentsFilter = v; render(); });
      seg.classList.add('nav-seg');
      const page = UI.page({ title: t('Recents'), large: true, tabbar: true,
        right: [{ label: t('Clear'), onClick: async () => {
          if (!recents.length) return;
          if (!(await UI.confirm(t('Clear All Recents'), t('This cannot be undone.'), t('Clear'), true))) return;
          await NUI.server('calls:clear');
          recents = []; render();
        } }] });
      page.nav.insertBefore(h('div.nav-center', seg), page.rightEl);
      const render = () => {
        const list = recents.filter(c => recentsFilter === 'all' || (c.status === 'missed' && !c.outgoing));
        if (!list.length) { swap(page.body, UI.empty('recents', recentsFilter === 'missed' ? t('No Missed Calls') : t('No Recents'), t('Your call history will appear here.'))); return; }
        // group consecutive calls with the same number
        const groups = [];
        list.forEach(c => {
          const last = groups[groups.length - 1];
          const key = (c.number || 'hidden') + (c.status === 'missed' && !c.outgoing ? 'm' : '');
          if (last && last.key === key && Fmt.sameDay(Fmt.date(last.items[0].created_at), Fmt.date(c.created_at))) last.items.push(c);
          else groups.push({ key, items: [c] });
        });
        swap(page.body, h('div.list.plain.inset-list', groups.map(g => {
          const c = g.items[0];
          const missed = c.status === 'missed' && !c.outgoing;
          const comp = c.company && OS.companies.find(x => x.id === c.company);
          const name = c.hidden ? t('No Caller ID') : comp && !c.outgoing ? comp.name : OS.contactName(c.number);
          const kind = c.number && OS.findContact(c.number) ? t('mobile') : comp ? t('business') : c.hidden ? '' : t('unknown');
          return UI.swipeRow(UI.row({
            icon: h('span.rc-dir', c.outgoing ? icon('phone-out', '', 14) : null),
            title: h('span' + (missed ? '.missed' : ''), name, g.items.length > 1 ? ` (${g.items.length})` : ''),
            sub: kind,
            right: h('div.rc-right', h('span.row-value', Fmt.day(c.created_at)), c.number ? h('button.info-btn', { html: iconHTML('info', 22), onclick: e => { e.stopPropagation(); page.stack.push(Contacts.page(c.number, { backLabel: t('Recents'), calls: g.items })); } }) : null),
            onClick: c.number ? () => Calls.start(c.number) : null,
          }), [{ label: t('Delete'), color: 'red', onClick: () => { recents = recents.filter(x => !g.items.includes(x)); render(); } }]);
        })));
      };
      page.render = render;
      page.onShow = () => render();
      return page;
    };

    const loadRecents = async () => {
      const list = await NUI.server('calls:recent');
      if (Array.isArray(list)) recents = list;
      OS.setBadge('phone', 0);
      const p = stacks.recents && stacks.recents.pages[0];
      if (p && p.render) p.render();
    };

    /* --------------------------------------------------------- contacts */
    const contactsPage = () => {
      let query = '';
      const page = UI.page({ title: t('Contacts'), large: true, tabbar: true,
        search: { placeholder: t('Search'), onInput: q => { query = q.toLowerCase(); render(); } },
        right: [{ icon: 'plus', onClick: () => Contacts.edit({}, c => { if (c) render(); }) }] });
      const index = h('div.az-index');
      page.el.appendChild(index);
      const render = () => {
        const list = OS.contacts.filter(c => !query || c.name.toLowerCase().includes(query) || c.number.includes(query.replace(/\D/g, '') || '¤'));
        const me = h('div.my-card', { onclick: () => OS.openApp('settings', { page: 'profile' }) },
          UI.avatar(OS.phone.name, OS.settings.avatar, 64, OS.phone.number),
          h('div', h('div.mc-name', OS.phone.name || t('My Card')), h('div.mc-sub', t('My Card') + ' · ' + Fmt.number(OS.phone.number))));
        if (!list.length) {
          swap(page.body, query ? null : me, UI.empty('person-circle', query ? t('No Results') : t('No Contacts'), query ? '' : t('Tap + to add your first contact.')));
          swap(index); return;
        }
        const groups = {};
        list.forEach(c => {
          let L = (c.name.trim()[0] || '#').toUpperCase();
          L = L.normalize ? L.normalize('NFD').replace(/[̀-ͯ]/g, '') : L;
          if (!/[A-Z]/.test(L)) L = '#';
          (groups[L] = groups[L] || []).push(c);
        });
        const letters = Object.keys(groups).sort((a, b) => (a === '#') - (b === '#') || a.localeCompare(b));
        swap(page.body, query ? null : me, letters.map(L => [
          h('div.az-head', { dataset: { letter: L } }, L),
          h('div.list.plain.inset-list', groups[L].map(c => UI.row({ title: h('span', c.name), onClick: () => page.stack.push(Contacts.page(c, { backLabel: t('Contacts') })), noChevron: true }))),
        ]));
        swap(index, letters.map(L => h('button', { onclick: () => { const t2 = $(`.az-head[data-letter="${L}"]`, page.body); if (t2) page.scroll.scrollTop = t2.offsetTop - 100; } }, L)));
      };
      page.onShow = render;
      render();
      return page;
    };

    /* ----------------------------------------------------------- keypad */
    let typed = '';
    const buildKeypad = v => {
      v.classList.add('keypad-view');
      const display = h('div.kp-number');
      const addBtn = h('button.kp-add', { onclick: () => Contacts.edit({ number: typed }) }, t('Add Number'));
      const matchEl = h('div.kp-match');
      const del = h('button.kp-del', { html: iconHTML('arrow-left', 26) });
      const paint = () => {
        display.textContent = typed.length >= 6 && /^\d+$/.test(typed) ? Fmt.number(typed) : typed;
        display.classList.toggle('small', typed.length > 11);
        const c = typed.length >= 3 ? OS.findContact(typed) || OS.companies.find(x => String(x.number || '').replace(/\D/g, '') === typed) : null;
        swap(matchEl, c ? c.name : null);
        addBtn.style.visibility = typed && !c ? 'visible' : 'hidden';
        del.style.visibility = typed ? 'visible' : 'hidden';
      };
      const press = k => { if (typed.length >= 20) return; typed += k; Sound.dtmf(k); paint(); };
      let delTimer;
      del.addEventListener('pointerdown', () => { delTimer = setTimeout(() => { typed = ''; paint(); }, 600); });
      del.addEventListener('pointerup', () => { if (delTimer) { clearTimeout(delTimer); typed = typed.slice(0, -1); paint(); } });
      const keys = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];
      v.append(
        h('div.kp-top', display, matchEl, addBtn),
        h('div.kp-grid', keys.map(([n, l]) => {
          const b = h('button.kp-key', h('span.n' + (n === '*' ? '.star' : ''), n), l ? h('span.l', l) : null);
          let lp;
          b.addEventListener('pointerdown', () => { if (n === '0') lp = setTimeout(() => { lp = null; press('+'); }, 550); });
          b.addEventListener('pointerup', () => { if (n !== '0') press(n); else if (lp) { clearTimeout(lp); press('0'); } });
          return b;
        })),
        h('div.kp-bottom', h('span'), h('button.kp-call', { html: iconHTML('phone-fill', 32), onclick: () => {
          if (!typed) { // iOS: tapping call with an empty pad recalls the last number
            const last = recents.find(r => r.outgoing && r.number);
            if (last) { typed = last.number; paint(); }
            return;
          }
          Calls.start(typed.replace(/^\+/, ''));
        } }), del));
      paint();
      v.paint = paint;
      v.press = press;
      v.del = () => { typed = typed.slice(0, -1); paint(); };
    };

    const onKey = e => {
      if (OS.active !== 'phone' || tab !== 'keypad' || !OS.isOpen || document.activeElement.matches('input,textarea')) return;
      if (/^[\d*#]$/.test(e.key)) views.keypad.press(e.key);
      else if (e.key === 'Backspace') views.keypad.del();
      else if (e.key === 'Enter' && typed) Calls.start(typed);
    };
    document.addEventListener('keydown', onKey);
    const offs = [Bus.on('contacts', () => { ['favourites', 'contacts'].forEach(k => stacks[k] && stacks[k].top.onShow && stacks[k].top.onShow()); }),
      Bus.on('calls:refresh', () => { if (views.recents) loadRecents(); })];

    if (!recents.length) NUI.server('calls:recent').then(l => { if (Array.isArray(l)) recents = l; });
    show(tab);

    const resume = p => {
      if (p.number && !p.contact) { show('keypad'); typed = String(p.number); views.keypad.paint(); }
      else if (p.contact) {
        show('contacts');
        const c = OS.contacts.find(x => x.id === p.contact);
        if (c) { stacks.contacts.popToRoot(); stacks.contacts.push(Contacts.page(c, { backLabel: t('Contacts') })); }
      } else if (p.tab) show(p.tab);
    };
    resume(params);

    return {
      resume,
      onShow() { if (tab === 'recents') loadRecents(); },
      destroy() { document.removeEventListener('keydown', onKey); offs.forEach(f => f()); },
    };
  },
});

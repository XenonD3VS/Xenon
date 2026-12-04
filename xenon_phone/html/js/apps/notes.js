'use strict';
/* ==========================================================================
   Notes
   ========================================================================== */

OS.registerApp({
  id: 'notes',
  name: 'Notes',
  create(el) {
    el.classList.add('notes-app');
    const stack = new UI.Stack(el);
    let notes = null;
    let query = '';

    const titleOf = n => (n.title || (n.content || '').split('\n')[0] || t('New Note')).slice(0, 80);
    const previewOf = n => {
      const lines = (n.content || '').split('\n').filter(Boolean);
      return (n.title ? lines[0] : lines[1]) || t('No additional text');
    };

    const listPage = UI.page({ title: t('Notes'), large: true,
      search: { placeholder: t('Search'), onInput: q => { query = q.toLowerCase(); render(); } } });
    const footer = h('div.notes-footer', h('span'), h('span.nf-count'), h('button', { html: iconHTML('compose', 24), onclick: () => stack.push(editor({})) }));
    listPage.el.appendChild(footer);

    const groupLabel = ts => {
      const d = Fmt.date(ts), now = OS.now();
      const days = (now - d) / 86400000;
      if (Fmt.sameDay(d, now)) return t('Today');
      if (days < 7) return t('Previous 7 Days');
      if (days < 30) return t('Previous 30 Days');
      return d.toLocaleDateString(Fmt.cfg.dateLocale, { month: 'long', year: 'numeric' });
    };

    const render = () => {
      if (!notes) { swap(listPage.body, UI.spinner()); return; }
      const list = notes.filter(n => !query || (n.title + ' ' + n.content).toLowerCase().includes(query));
      $('.nf-count', footer).textContent = t('{n} Notes', { n: notes.length });
      if (!list.length) { swap(listPage.body, UI.empty('note', query ? t('No Results') : t('No Notes'), query ? '' : t('Tap the compose button to write your first note.'))); return; }
      const groups = [];
      const pinned = list.filter(n => n.pinned);
      if (pinned.length) groups.push({ label: t('Pinned'), items: pinned, pin: true });
      list.filter(n => !n.pinned).forEach(n => {
        const label = groupLabel(n.updated_at);
        let g = groups.find(x => x.label === label && !x.pin);
        if (!g) groups.push(g = { label, items: [] });
        g.items.push(n);
      });
      swap(listPage.body, groups.map(g => [
        h('div.list-head.big', g.pin ? h('span.flex', { style: { gap: '6px' } }, icon('pin-fill', '', 16), g.label) : g.label),
        h('div.list', g.items.map(n => UI.swipeRow(
          UI.row({ title: titleOf(n), sub: h('span', h('b.note-date', Fmt.day(n.updated_at)), '  ', previewOf(n)), onClick: () => stack.push(editor(n)), noChevron: true }),
          [
            { icon: n.pinned ? 'pin' : 'pin-fill', color: 'orange', onClick: async () => { await NUI.server('notes:save', Object.assign({}, n, { pinned: !n.pinned })); load(); } },
            { icon: 'trash', color: 'red', onClick: async () => { await NUI.server('notes:delete', { id: n.id }); notes = notes.filter(x => x !== n); render(); } },
          ]))),
      ]));
    };

    const load = async () => {
      const list = await NUI.server('notes:list');
      notes = Array.isArray(list) ? list : [];
      render();
    };

    const editor = n => {
      let note = Object.assign({ title: '', content: '', pinned: false }, n);
      let dirty = false;
      const p = UI.page({ back: true, backLabel: t('Notes'), plain: true, className: 'note-editor',
        right: [
          { icon: 'share', onClick: () => { const text = [note.title, note.content].filter(Boolean).join('\n'); OS.openApp('messages', { share: true, draft: text }); } },
          { label: t('Done'), bold: true, onClick: () => { ta.blur(); save(); } },
        ] });
      const date = h('div.note-stamp', note.updated_at ? Fmt.date(note.updated_at).toLocaleString(Fmt.cfg.dateLocale, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
      const ta = h('textarea.note-text', { placeholder: t('Start typing…') });
      ta.value = [note.title, note.content].filter(s => s !== '').join('\n');
      const autosize = () => { ta.style.height = 'auto'; ta.style.height = Math.max(500, ta.scrollHeight) + 'px'; };
      ta.addEventListener('input', () => { dirty = true; autosize(); });
      p.body.append(date, ta);
      const save = async () => {
        if (!dirty) return;
        dirty = false;
        const lines = ta.value.split('\n');
        const title = (lines.shift() || '').trim();
        const content = lines.join('\n');
        if (!title && !content.trim()) {
          if (note.id) { await NUI.server('notes:delete', { id: note.id }); notes = (notes || []).filter(x => x.id !== note.id); }
          return;
        }
        const res = await NUI.server('notes:save', { id: note.id, title, content, pinned: note.pinned });
        if (res && !res.error) note = res;
        load();
      };
      p.onDestroy = save;
      if (!note.id) setTimeout(() => ta.focus(), 450);
      setTimeout(autosize, 0);
      return p;
    };

    stack.push(listPage, false);
    listPage.onShow = load;
    load();
    return { onShow: () => { if (stack.top === listPage) load(); }, onHide: () => { const top = stack.top; if (top && top.onDestroy && top !== listPage) top.onDestroy(); } };
  },
});

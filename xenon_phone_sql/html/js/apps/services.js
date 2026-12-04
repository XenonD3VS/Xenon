'use strict';
/* ==========================================================================
   Services – contact companies, employees answer from the same app
   ========================================================================== */

OS.registerApp({
  id: 'services',
  name: 'Services',
  suppress: n => n.data && Services.open === n.data.thread,
  create(el, params) {
    const root = h('div.app-root');
    el.appendChild(root);
    const stacks = {};
    const views = {};
    let tab = 'companies';
    let myThreads = [];

    const companies = () => OS.companies || [];
    const employer = () => companies().filter(c => c.employee);

    const tabs = [
      { id: 'companies', label: t('Services'), icon: 'briefcase' },
      { id: 'messages', label: t('Messages'), icon: 'chat' },
    ];
    if (employer().length) tabs.push({ id: 'work', label: t('Work'), icon: 'shield' });
    const tabbar = UI.tabbar(tabs, tab, id => show(id));
    el.appendChild(tabbar);

    const companyIcon = (c, size = 44) => h('div.svc-ic', { style: { width: size + 'px', height: size + 'px', background: `linear-gradient(160deg, ${c.color || '#5856d6'}, ${shade(c.color || '#5856d6')})` }, html: iconHTML(c.icon || 'briefcase', size * 0.5) });
    function shade(hex) {
      const n = parseInt(hex.slice(1), 16);
      const f = v => Math.max(0, Math.round(v * 0.62)).toString(16).padStart(2, '0');
      return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
    }

    /* ------------------------------------------------------- companies */
    const companiesPage = () => {
      const p = UI.page({ title: t('Services'), large: true, tabbar: true });
      const render = () => swap(p.body,
        h('div.svc-grid', companies().map(c => h('div.svc-card', { onclick: () => stacks.companies.push(companyPage(c)) },
          companyIcon(c, 48),
          h('b', c.name),
          h('span.svc-status' + (c.online ? '.on' : ''), c.online ? t('{n} available', { n: c.online }) : t('Unavailable'))))),
        h('div.list-foot', { style: { marginTop: '6px' } }, t('Emergency? Call the number directly from the company page.')));
      p.render = render;
      render();
      return p;
    };

    const companyPage = c => {
      const p = UI.page({ back: true, backLabel: t('Services'), title: c.name });
      p.body.append(
        h('div.svc-hero', { style: { background: `linear-gradient(160deg, ${c.color}, ${shade(c.color || '#5856d6')})` } },
          companyIcon(c, 76), h('h2', c.name), h('p', c.description || ''), h('span.svc-pill' + (c.online ? '.on' : ''), c.online ? t('{n} available', { n: c.online }) : t('Nobody on duty'))),
        h('div.svc-actions',
          c.canCall ? h('button', { onclick: () => Calls.start(c.number, { company: { id: c.id, name: c.name, color: c.color, icon: c.icon } }) }, h('span', { html: iconHTML('phone-fill', 22) }), t('Call')) : null,
          c.canMessage ? h('button', { onclick: () => stacks.companies.push(chatPage({ company: c.id })) }, h('span', { html: iconHTML('bubble', 22) }), t('Message')) : null,
          c.location ? h('button', { onclick: () => { NUI.post('setWaypoint', { x: c.location.x, y: c.location.y }); UI.hud(t('Waypoint set'), 'navigate'); } }, h('span', { html: iconHTML('navigate', 22) }), t('Directions')) : null),
        UI.list([
          UI.row({ title: t('Phone'), value: c.number }),
          UI.row({ title: t('Status'), value: c.online ? t('Open') : t('Closed') }),
        ]));
      return p;
    };

    /* ------------------------------------------------------ my threads */
    const threadsPage = (company) => {
      const p = UI.page({ title: company ? company.name : t('Messages'), large: !company, back: !!company, backLabel: t('Work'), tabbar: true });
      let list = null;
      const render = () => {
        if (!list) { swap(p.body, UI.spinner()); return; }
        if (!list.length) { swap(p.body, UI.empty('chat', t('No Conversations'), company ? t('Messages from citizens will appear here.') : t('Contact a company from the Services tab.'))); return; }
        swap(p.body, h('div.conv-list', list.map(th => {
          const c = companies().find(x => x.id === th.company) || { name: th.companyName, color: th.color, icon: th.icon };
          const row = h('div.conv' + (th.unread ? '.unread' : ''), { onclick: () => (company ? stacks.work : stacks.messages).push(chatPage({ threadId: th.id, company: th.company, employee: !!company, title: company ? th.name : c.name })) },
            h('i.dot'),
            company ? UI.avatar(th.name, null, 46, th.number) : companyIcon(c, 46),
            h('div.conv-main',
              h('div.conv-top', h('b', company ? th.name : c.name), h('span', th.lastAt ? Fmt.day(th.lastAt) : ''), icon('chevron-right', 'chev', 12)),
              h('div.conv-text', th.lastMessage || '')));
          return company ? UI.swipeRow(row, [{ icon: 'trash', color: 'red', onClick: async () => { if (await NUI.server('services:deleteThread', { id: th.id })) load(); } }]) : row;
        })));
      };
      const load = async () => {
        const res = await NUI.server('services:threads', company ? { company: company.id } : {});
        list = Array.isArray(res) ? res : [];
        if (!company) myThreads = list;
        render();
      };
      p.render = render;
      p.reload = load;
      p.onShow = load;
      load();
      return p;
    };

    /* ------------------------------------------------------------ work */
    const workPage = () => {
      const p = UI.page({ title: t('Work'), large: true, tabbar: true });
      const render = () => swap(p.body, employer().map(c => [
        h('div.work-card', { style: { background: `linear-gradient(160deg, ${c.color}, ${shade(c.color || '#5856d6')})` } },
          companyIcon(c, 52),
          h('div.flex1', h('b', c.name), h('span', c.duty ? t('On duty') : t('Off duty'))),
          UI.switch(c.duty, async v => {
            const res = await NUI.server('services:duty', { company: c.id, value: v });
            if (Array.isArray(res)) { OS.companies = res; render(); UI.toast(v ? t('You are now on duty') : t('You are now off duty')); }
          })),
        UI.list([
          UI.row({ icon: sqIcon('chat', c.color), title: t('Customer messages'), onClick: () => stacks.work.push(threadsPage(c)) }),
          UI.row({ icon: sqIcon('people', '#8e8e93'), title: t('Colleagues on duty'), value: String(c.online) }),
        ]),
      ]));
      p.render = render;
      render();
      return p;
    };

    /* ------------------------------------------------------------ chat */
    const chatPage = target => {
      const c = companies().find(x => x.id === target.company) || {};
      let thread = null;
      let messages = [];
      const p = UI.page({ back: true, backLabel: '', title: target.title || c.name || '', solid: true, className: 'chat' });
      const list = h('div.bubbles');
      p.body.appendChild(list);
      const render = () => {
        swap(list,
          !messages.length ? h('div.chat-empty', companyIcon(c, 76), h('b', c.name || ''), h('span', target.employee ? '' : t('Describe what you need. An employee will answer as soon as possible.'))) : null,
          messages.map((m, i) => {
            const prev = messages[i - 1];
            const showName = !m.mine && m.senderName && (!prev || prev.senderName !== m.senderName);
            const loc = (m.attachments || []).find(a => a.type === 'location');
            return [
              !prev || m.createdAt - prev.createdAt > 900 ? h('div.b-stamp', Fmt.stamp(m.createdAt)) : null,
              h('div.b-row' + (m.mine ? '.out' : '.in'),
                showName ? h('div.b-sender', m.senderName) : null,
                h('div.bubble.tail' + (m.mine ? '.out' : '.in') + (loc && !m.content ? '.media' : ''), loc ? attachmentEl(loc, m.mine) : null, m.content ? h('div.b-text', richText(m.content)) : null)),
            ];
          }));
        requestAnimationFrame(() => { p.scroll.scrollTop = p.scroll.scrollHeight; });
      };
      const load = async () => {
        const res = await NUI.server('services:messages', target.threadId ? { threadId: target.threadId } : { company: target.company });
        if (!res || res.error) { UI.error(res); return; }
        thread = res.thread || null;
        messages = res.messages || [];
        Services.open = thread ? thread.id : null;
        render();
      };
      const input = h('textarea.cmp-input', { rows: 1, placeholder: t('Message'), maxLength: 1000 });
      const send = async (extra = {}) => {
        const content = input.value.trim();
        if (!content && !extra.location) return;
        input.value = '';
        const res = await NUI.server('services:send', Object.assign(thread ? { threadId: thread.id } : { company: target.company }, { content }, extra));
        if (!res || res.error) { UI.error(res); input.value = content; return; }
        Sound.ui('send');
        if (!thread) thread = { id: res.threadId };
        Services.open = thread.id;
        messages.push(res.message);
        render();
      };
      input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
      p.el.appendChild(h('div.composer', h('div.cmp-row',
        h('button.cmp-plus', { html: iconHTML('pin-fill', 20), onclick: async () => { const l = await NUI.post('location'); if (l) send({ location: { x: l.x, y: l.y, z: l.z } }); } }),
        h('div.cmp-field', input, h('button.cmp-send.show', { html: iconHTML('arrow-up', 20), onclick: () => send() })))));
      p.el.classList.add('has-composer');
      const off = Bus.on('services:message', d => {
        if (!thread || d.threadId !== thread.id) return;
        if (messages.some(m => m.id === d.message.id)) return;
        messages.push(Object.assign({}, d.message, { mine: target.employee ? !!d.fromCompany : !d.fromCompany }));
        render();
        if (OS.active === 'services') Sound.ui('receive');
      });
      p.onShow = () => { Services.open = thread ? thread.id : null; };
      p.onDestroy = () => { off(); Services.open = null; };
      load();
      return p;
    };

    const show = id => {
      tab = id;
      tabbar.set(id);
      Object.keys(views).forEach(k => views[k].classList.toggle('hidden', k !== id));
      if (!views[id]) {
        const v = views[id] = h('div.tab-view');
        root.appendChild(v);
        stacks[id] = new UI.Stack(v);
        stacks[id].push(id === 'companies' ? companiesPage() : id === 'messages' ? threadsPage() : workPage(), false);
      } else if (stacks[id].top.reload) stacks[id].top.reload();
    };
    show(tab);

    const refreshCompanies = async () => {
      const list = await NUI.server('phone:companies');
      if (Array.isArray(list)) { OS.companies = list; Object.values(stacks).forEach(s => s.pages.forEach(pg => pg.render && pg.render())); }
    };
    const off = Bus.on('services:message', () => { Object.values(stacks).forEach(s => s.top.reload && s.top.reload()); });
    const resume = prm => {
      if (prm && prm.thread) {
        const isEmployee = companies().some(c => c.id === prm.company && c.employee);
        const tb = isEmployee && views.work !== undefined ? 'work' : isEmployee ? 'work' : 'messages';
        if (tabs.some(x => x.id === tb)) show(tb);
        stacks[tb].popToRoot();
        stacks[tb].push(chatPage({ threadId: prm.thread, company: prm.company, employee: isEmployee }), false);
      }
    };
    resume(params);
    return { resume, onShow: refreshCompanies, onHide: () => { Services.open = null; }, destroy: off };
  },
});

const Services = { open: null };

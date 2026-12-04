'use strict';
/* ==========================================================================
   Services – companies on the server, who is on duty, employees,
   (anonymous) calls and messages. Employees work from the same app,
   bosses manage staff and the company account.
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

    const companies = () => OS.companies || [];
    const company = id => companies().find(c => c.id === id);
    const employer = () => companies().filter(c => c.employee);

    const tabs = [
      { id: 'companies', label: t('Services'), icon: 'briefcase' },
      { id: 'messages', label: t('Messages'), icon: 'chat' },
    ];
    if (employer().length) tabs.push({ id: 'work', label: t('Work'), icon: 'shield' });
    const tabbar = UI.tabbar(tabs, tab, id => show(id));
    el.appendChild(tabbar);

    function shade(hex) {
      const n = parseInt((hex || '#5856d6').slice(1), 16);
      const f = v => Math.max(0, Math.round(v * 0.62)).toString(16).padStart(2, '0');
      return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
    }
    const grad = c => `linear-gradient(160deg, ${c.color || '#5856d6'}, ${shade(c.color)})`;
    const companyIcon = (c, size = 44) => h('div.svc-ic', { style: { width: size + 'px', height: size + 'px', background: grad(c) }, html: iconHTML(c.icon || 'briefcase', size * 0.5) });
    const statusText = c => c.online ? t('Open · {n} on duty', { n: c.online }) : t('Closed');
    const waypoint = l => { NUI.post('setWaypoint', { x: l.x, y: l.y }); UI.hud(t('Waypoint set'), 'navigate'); };

    /* ---------------------------------------------------- requests */
    const req = { mine: [], inbox: [], loaded: false };
    const loadRequests = async () => {
      const res = await NUI.server('services:requests');
      if (res && !res.error) { req.mine = res.mine || []; req.inbox = res.inbox || []; req.loaded = true; }
      rerender();
    };
    const REQ_STATUS = {
      open: { label: () => t('Waiting'), cls: 'online' },
      accepted: { label: () => t('Accepted'), cls: 'duty' },
      closed: { label: () => t('Closed'), cls: 'offline' },
    };

    const requestSheet = c => {
      let anonymous = false;
      let sending = false;
      UI.sheet({
        title: t('New Request'), grouped: true,
        content: (body, sheet) => {
          const msg = h('textarea.svc-req-input', { rows: 4, maxLength: 200, placeholder: t('Describe what you need') });
          const presets = (c.presets || []).length ? h('div.svc-presets', c.presets.map(pr => {
            const chip = h('button.svc-preset', { onclick: () => {
              const rest = msg.value.replace(/^[^:]+:\s*/, '');
              msg.value = rest && rest !== msg.value ? `${pr}: ${rest}` : (msg.value && !c.presets.includes(msg.value) ? `${pr}: ${msg.value}` : pr);
              presets.querySelectorAll('.svc-preset').forEach(x => x.classList.toggle('on', x === chip));
            } }, pr);
            return chip;
          })) : null;
          const submit = async () => {
            const message = msg.value.trim();
            if (!message || sending) { if (!message) UI.toast(t('Write a message first.')); return; }
            sending = true;
            const res = await NUI.server('services:request', { company: c.id, message, anonymous });
            sending = false;
            if (!res || res.error) {
              if (res && res.error === 'cooldown') UI.toast(t('Wait {n} s before sending another request.', { n: res.wait || 0 }));
              else UI.error(res);
              return;
            }
            Sound.ui('send');
            sheet.close();
            UI.hud(t('Request sent'), 'paperplane');
            loadRequests();
          };
          sheet.setRight({ label: t('Send'), bold: true, onClick: submit });
          body.append(
            h('div.svc-sheet-head', companyIcon(c, 56), h('b', c.name), h('span', c.online ? t('{n} on duty', { n: c.online }) : t('Closed · nobody on duty'))),
            presets ? h('div.list-head', t('Quick choice')) : null,
            presets,
            h('div.svc-req-box', msg),
            c.anonymous ? UI.list([UI.row({ icon: sqIcon('mask', '#5e5ce6'), title: t('Anonymous'), sub: t('Hides your name and number.'), right: UI.switch(false, v => { anonymous = v; }) })]) : null,
            h('div.list-foot', t('Your current location is sent with the request.')),
            h('div.svc-req-send', h('button.btn.primary.block', { style: { background: c.color }, onclick: submit }, t('Send Request'))));
          setTimeout(() => msg.focus(), 300);
        },
      });
    };

    const myRequestCards = list => list.length ? h('div.svc-reqs',
      h('div.list-head.big', t('My Requests')),
      list.map(r => {
        const st = REQ_STATUS[r.status] || REQ_STATUS.open;
        const c = company(r.company) || { name: r.companyName, color: r.color, icon: r.icon };
        return h('div.svc-req',
          h('div.svc-req-top', companyIcon(c, 34), h('div.flex1', h('b', c.name), h('span', Fmt.ago(r.createdAt))), h('span.svc-st.' + st.cls, st.label())),
          h('p', r.message),
          r.acceptedBy ? h('div.svc-req-meta', icon('person', '', 13), t('Taken by {name}', { name: r.acceptedBy })) : null,
          h('div.svc-req-btns', h('button', { onclick: async () => {
            if (!await UI.confirm(t('Cancel request?'), '', t('Cancel Request'), true)) return;
            const res = await NUI.server('services:closeRequest', { id: r.id });
            if (res && res.error) UI.error(res);
            loadRequests();
          } }, t('Cancel Request'))));
      })) : null;

    const inboxCards = (list, emptyText) => {
      if (!list.length) return emptyText ? UI.empty('paperplane', t('No Requests'), emptyText) : null;
      return list.map(r => {
        const st = r.mine ? { label: () => t('Taken by you'), cls: 'duty' } : (REQ_STATUS[r.status] || REQ_STATUS.open);
        const act = async accept => {
          const res = await NUI.server('services:respond', { id: r.id, accept });
          if (!res || res.error) { UI.error(res); loadRequests(); return; }
          if (accept && res.coords) waypoint(res.coords);
          loadRequests();
        };
        return h('div.svc-req' + (r.mine ? '.mine' : ''),
          h('div.svc-req-top',
            r.anonymous ? h('div.svc-req-anon', { html: iconHTML('mask', 18) }) : UI.avatar(r.name, null, 34, r.number),
            h('div.flex1', h('b', r.name), h('span', [r.number ? Fmt.number(r.number) : null, Fmt.ago(r.createdAt)].filter(Boolean).join(' · '))),
            h('span.svc-st.' + st.cls, st.label())),
          h('p', r.message),
          h('div.svc-req-btns',
            r.mine ? h('button.go', { onclick: () => r.coords && waypoint(r.coords) }, icon('navigate', '', 15), t('Navigate')) : h('button.go', { onclick: () => act(true) }, icon('check', '', 15), t('Accept')),
            r.mine ? h('button', { onclick: async () => { await NUI.server('services:closeRequest', { id: r.id }); loadRequests(); } }, t('Resolved')) : h('button', { onclick: () => act(false) }, t('Decline'))),
          r.number && r.mine ? h('div.svc-req-btns',
            h('button', { onclick: () => Calls.start(r.number) }, icon('phone-fill', '', 14), t('Call')),
            h('button', { onclick: () => OS.openApp('messages', { number: r.number }) }, icon('bubble', '', 14), t('Message'))) : null);
      });
    };

    const STATUS = {
      duty: { label: () => t('On duty'), cls: 'duty' },
      online: { label: () => t('Off duty'), cls: 'online' },
      offline: { label: e => lastSeen(e.lastSeen), cls: 'offline' },
    };
    function lastSeen(ts) {
      if (!ts) return t('Offline');
      const diff = OS.unix() - ts;
      if (diff < 120) return t('Just now');
      if (diff < 7 * 86400) return t('{t} ago', { t: Fmt.ago(ts) });
      return Fmt.date(ts).toLocaleDateString(Fmt.cfg.dateLocale, { day: 'numeric', month: 'numeric' });
    }

    /* ------------------------------------------------------ actions */
    const callCompany = (c, hidden) => Calls.start(c.number, { hidden: !!hidden, company: { id: c.id, name: c.name, color: c.color, icon: c.icon } });

    const anonymousCall = async c => {
      let seen = false;
      try { seen = localStorage.getItem('xphone.anonCall') === '1'; } catch (e) { /* no storage */ }
      if (!seen) {
        const ok = await UI.confirm(t('Call anonymously?'), t('{company} will not see your number. Employees only see “Anonymous caller”.', { company: c.name }), t('Call'));
        if (!ok) return;
        try { localStorage.setItem('xphone.anonCall', '1'); } catch (e) { /* no storage */ }
      }
      callCompany(c, true);
    };

    const employeeActions = (c, e, ctx = {}) => {
      const m = ctx.manage;
      const grades = ctx.grades || [];
      const canTouch = m && !e.me && (ctx.unlimited || e.grade < ctx.myGrade);
      const idx = grades.findIndex(g => g.grade === e.grade);
      const up = idx >= 0 ? grades[idx + 1] : null;
      const down = idx > 0 ? grades[idx - 1] : null;
      const allowed = g => g && (ctx.unlimited || g.grade <= ctx.myGrade);
      UI.actions({
        title: e.name + (e.gradeLabel ? ' · ' + e.gradeLabel : ''),
        options: [
          e.number && !e.me ? { label: t('Call'), onClick: () => Calls.start(e.number) } : null,
          e.number && !e.me ? { label: t('Send Message'), onClick: () => OS.openApp('messages', { number: e.number }) } : null,
          e.number && !e.me && !OS.findContact(e.number) ? { label: t('Add to Contacts'), onClick: () => addContact(e) } : null,
          canTouch && m.promote && allowed(up) ? { label: t('Promote to {g}', { g: up.label }), onClick: () => setGrade(c, e, up, ctx) } : null,
          canTouch && m.promote && down ? { label: t('Demote to {g}', { g: down.label }), onClick: () => setGrade(c, e, down, ctx) } : null,
          canTouch && m.promote && grades.length > 2 ? { label: t('Change Position…'), onClick: () => pickGrade(c, e, ctx) } : null,
          canTouch && m.fire && e.via !== 'ace' ? { label: t('Fire'), destructive: true, onClick: () => fire(c, e, ctx) } : null,
        ],
      });
    };

    const addContact = async e => {
      const res = await NUI.server('contacts:save', { name: e.name, number: e.number });
      if (!res || res.error) { UI.error(res); return; }
      await OS.reloadContacts();
      UI.hud(t('Saved'));
    };

    const manageCall = async (name, data, ctx, done) => {
      const res = await NUI.server(name, data);
      if (!res || res.error) { UI.error(res); return false; }
      if (ctx.onResult) ctx.onResult(res);
      if (done) UI.hud(done);
      return true;
    };
    const setGrade = (c, e, g, ctx) => manageCall('services:grade', { company: c.id, id: e.id, grade: g.grade }, ctx, t('Position changed'));
    const fire = async (c, e, ctx) => {
      if (!await UI.confirm(t('Fire {name}?', { name: e.name }), t('{name} will no longer work for {company}.', { name: e.name, company: c.name }), t('Fire'), true)) return;
      manageCall('services:fire', { company: c.id, id: e.id }, ctx, t('Employee fired'));
    };
    const pickGrade = (c, e, ctx) => {
      const sheet = UI.sheet({
        title: t('Position'), half: false,
        content: body => {
          body.append(h('div.svc-sheet-head', UI.avatar(e.name, null, 56, e.number), h('b', e.name), h('span', e.gradeLabel || '')));
          body.append(UI.list(ctx.grades.slice().reverse().map(g => {
            const allowed = ctx.unlimited || g.grade <= ctx.myGrade;
            return UI.row({
              title: g.label, sub: g.boss ? t('Can manage the company') : null, check: g.grade === e.grade, cls: allowed ? '' : 'disabled',
              icon: g.boss ? sqIcon('crown', '#ff9f0a') : sqIcon('person', '#8e8e93'),
              onClick: allowed && g.grade !== e.grade ? async () => { if (await setGrade(c, e, g, ctx)) sheet.close(); } : null,
            });
          }), { head: t('Grades'), foot: ctx.unlimited ? '' : t('You can assign positions up to your own.') }));
        },
      });
    };
    const hire = async (c, ctx) => {
      const who = await UI.pickContact({ title: t('Hire'), allowNumber: true });
      if (!who) return;
      const first = (ctx.grades || [])[0];
      const ok = await UI.confirm(t('Hire {name}?', { name: who.name }), first ? t('Starts as {g} at {company}.', { g: first.label, company: c.name }) : '', t('Hire'));
      if (ok) manageCall('services:hire', { company: c.id, number: who.number }, ctx, t('Employee hired'));
    };

    /* ------------------------------------------------- employee rows */
    const employeeRow = (c, e, ctx) => {
      const st = STATUS[e.status] || STATUS.offline;
      return UI.row({
        icon: h('div.svc-av.' + st.cls, UI.avatar(e.name, null, 40, e.number)),
        content: h('div.row-text',
          h('div.row-title.svc-emp-name', e.name, e.boss ? icon('crown', 'svc-crown', 13) : null, e.me ? h('span.svc-me', t('You')) : null),
          h('div.row-sub', [e.gradeLabel, e.number && ctx.showNumber ? Fmt.number(e.number) : null].filter(Boolean).join(' · '))),
        right: h('span.svc-st.' + st.cls, st.label(e)),
        onClick: () => employeeActions(c, e, ctx),
      });
    };

    const employeeSections = (c, list, ctx) => {
      const groups = [
        ['duty', t('On Duty')],
        ['online', t('Online · Off Duty')],
        ['offline', t('Offline')],
      ];
      return groups.map(([k, label]) => {
        const rows = list.filter(e => e.status === k);
        return rows.length ? UI.list(rows.map(e => employeeRow(c, e, ctx)), { head: `${label} · ${rows.length}` }) : null;
      });
    };

    /* -------------------------------------------------- companies */
    const categories = () => {
      const cats = ((OS.config && OS.config.serviceCategories) || []).slice();
      const known = new Set(cats.map(c => c.id));
      const orphans = companies().filter(c => !known.has(c.category || ''));
      if (orphans.length) {
        const ids = [...new Set(orphans.map(c => c.category || ''))];
        ids.forEach(id => cats.push({ id, label: cats.length ? t('Other') : t('Services') }));
      }
      return cats;
    };
    const card = c => h('div.svc-card' + (c.online ? '.open' : ''), { onclick: () => stacks.companies.push(companyPage(c.id)) },
      h('div.svc-card-top', companyIcon(c, 46), c.employee ? h('span.svc-tag', t('Work')) : null),
      h('b', c.name),
      h('p', c.description || (c.number ? t('Phone') + ' ' + Fmt.number(c.number) : '')),
      h('span.svc-status' + (c.online ? '.on' : ''), c.online ? t('{n} on duty', { n: c.online }) : t('Closed')));

    const companiesPage = () => {
      const p = UI.page({ title: t('Services'), large: true, tabbar: true });
      let query = '';
      const grid = h('div');
      const renderGrid = () => {
        const list = companies().filter(c => !query || c.name.toLowerCase().includes(query) || (c.description || '').toLowerCase().includes(query));
        const open = companies().filter(c => c.online > 0).length;
        swap(grid,
          h('div.svc-summary',
            h('div', h('b', String(open)), h('span', t('open now'))),
            h('div', h('b', String(companies().reduce((a, c) => a + (c.online || 0), 0))), h('span', t('on duty'))),
            h('div', h('b', String(companies().length)), h('span', t('companies')))),
          query ? null : myRequestCards(req.mine),
          list.length ? categories().map(cat => {
            const items = list.filter(c => (c.category || '') === cat.id);
            return items.length ? [h('div.list-head.big.svc-cat', cat.label), h('div.svc-grid', items.map(card))] : null;
          }) : UI.empty('search', t('No Results')),
          h('div.list-foot', { style: { marginTop: '6px' } }, t('Companies with someone on duty answer calls immediately.')));
      };
      const render = () => { renderGrid(); };
      if (companies().length > 6) p.body.append(UI.search(t('Search'), q => { query = q.trim().toLowerCase(); renderGrid(); }));
      p.body.append(grid);
      p.render = render;
      render();
      return p;
    };

    const companyPage = id => {
      const c0 = company(id);
      const p = UI.page({ back: true, backLabel: t('Services'), title: c0.name });
      let staff = null;   // { employees, manage, ... } | { error }
      const render = () => {
        const c = company(id) || c0;
        const btn = (glyph, label, onClick, cls = '') => h('button' + cls, { onclick: onClick }, h('span', { html: iconHTML(glyph, 22) }), label);
        swap(p.body,
          h('div.svc-hero', { style: { background: grad(c) } },
            companyIcon(c, 76), h('h2', c.name), h('p', c.description || ''),
            h('span.svc-pill' + (c.online ? '.on' : ''), c.online ? t('Open · {n} on duty', { n: c.online }) : t('Closed · nobody on duty'))),
          h('div.svc-actions',
            c.canCall ? btn('phone-fill', t('Call'), () => callCompany(c)) : null,
            c.canCall && c.anonymous ? btn('mask', t('Anonymous'), () => anonymousCall(c)) : null,
            c.canMessage ? btn('bubble', t('Message'), () => stacks.companies.push(chatPage({ company: c.id }))) : null,
            c.requests ? btn('pin-fill', t('Service Request'), () => requestSheet(c)) : null,
            c.location && !(c.canCall && c.anonymous && c.canMessage && c.requests) ? btn('navigate', t('Directions'), () => waypoint(c.location)) : null),
          UI.list([
            UI.row({ title: t('Phone'), value: Fmt.number(c.number), onClick: c.canCall ? () => callCompany(c) : null, noChevron: true }),
            c.address || c.location ? UI.row({ title: t('Address'), value: c.address || t('Show on map'), onClick: c.location ? () => waypoint(c.location) : null, noChevron: true }) : null,
            UI.row({ title: t('Status'), right: h('span.svc-st.' + (c.online ? 'duty' : 'offline'), c.online ? t('Open') : t('Closed')) }),
            UI.row({ title: t('Employees'), value: c.onlineEmployees ? t('{a} online of {b}', { a: c.onlineEmployees, b: c.employees }) : String(c.employees || 0) }),
          ], { foot: c.anonymous ? t('An anonymous call hides your number from {company}.', { company: c.name }) : (!c.online && c.canMessage && c.messageOffline ? t('Nobody is on duty. You can still leave a message.') : '') }),
          myRequestCards(req.mine.filter(r => r.company === c.id)),
          c.seeEmployees ? employeesBlock(c) : null);
      };
      const employeesBlock = c => {
        if (!staff) return h('div.svc-loading', UI.spinner());
        if (staff.error) return null;
        const list = staff.employees || [];
        if (!list.length) return UI.list([UI.row({ title: t('No employees yet'), cls: 'muted' })], { head: t('Employees') });
        return h('div.svc-staff',
          h('div.list-head.big', t('Employees')),
          employeeSections(c, list, { showNumber: true, manage: null }));
      };
      const load = async () => {
        const c = company(id) || c0;
        if (!c.seeEmployees) return;
        const res = await NUI.server('services:employees', { company: id });
        staff = res && !res.error ? res : { error: true };
        render();
      };
      p.render = render;
      p.reload = load;
      render();
      load();
      return p;
    };

    /* ----------------------------------------------------- threads */
    const threadsPage = (comp) => {
      const p = UI.page({ title: comp ? t('Customer Messages') : t('Messages'), large: !comp, back: !!comp, backLabel: comp ? comp.name : '', tabbar: true });
      let list = null;
      const render = () => {
        if (!list) { swap(p.body, UI.spinner()); return; }
        if (!list.length) { swap(p.body, UI.empty('chat', t('No Conversations'), comp ? t('Messages from citizens will appear here.') : t('Contact a company from the Services tab.'))); return; }
        swap(p.body, h('div.conv-list', list.map(th => {
          const c = company(th.company) || { name: th.companyName, color: th.color, icon: th.icon };
          const row = h('div.conv' + (th.unread ? '.unread' : ''), { onclick: () => (comp ? stacks.work : stacks.messages).push(chatPage({ threadId: th.id, company: th.company, employee: !!comp, title: comp ? th.name : c.name })) },
            h('i.dot'),
            comp ? UI.avatar(th.name, null, 46, th.number) : companyIcon(c, 46),
            h('div.conv-main',
              h('div.conv-top', h('b', comp ? th.name : c.name), h('span', th.lastAt ? Fmt.day(th.lastAt) : ''), icon('chevron-right', 'chev', 12)),
              h('div.conv-text', th.lastMessage || '')));
          return comp && comp.canDelete ? UI.swipeRow(row, [{ icon: 'trash', color: 'red', onClick: async () => { if (await NUI.server('services:deleteThread', { id: th.id })) load(); } }]) : row;
        })));
      };
      const load = async () => {
        const res = await NUI.server('services:threads', comp ? { company: comp.id } : {});
        list = Array.isArray(res) ? res : [];
        render();
      };
      p.render = render;
      p.reload = load;
      p.onShow = load;
      load();
      return p;
    };

    /* -------------------------------------------------------- work */
    const workPage = () => {
      const p = UI.page({ title: t('Work'), large: true, tabbar: true });
      const setFlag = async (name, c, v, toast) => {
        const res = await NUI.server(name, { company: c.id, value: v });
        if (Array.isArray(res)) { OS.companies = res; render(); if (toast) UI.toast(toast); } else { UI.error(res); render(); }
      };
      const render = () => swap(p.body, employer().map(c => [
        h('div.work-card', { style: { background: grad(c) } },
          companyIcon(c, 52),
          h('div.flex1',
            h('b', c.name),
            h('span', [c.gradeLabel, c.duty ? t('On duty') : t('Off duty')].filter(Boolean).join(' · '))),
          c.canDuty ? UI.switch(c.duty, v => setFlag('services:duty', c, v, v ? t('You are now on duty') : t('You are now off duty'))) : h('span.work-badge', t('On duty'))),
        UI.list([
          UI.row({ icon: sqIcon('phone', '#34c759'), title: t('Take Company Calls'), sub: t('Calls to {n} ring on your phone', { n: Fmt.number(c.number) }), right: UI.switch(c.calls !== false, v => setFlag('services:calls', c, v)) }),
          c.requests ? UI.row({ icon: sqIcon('pin-fill', '#ff3b30'), title: t('Requests'), sub: c.duty ? null : t('Go on duty to receive requests'), right: inboxCount(c) ? h('span.svc-count', String(inboxCount(c))) : null, chevron: true, onClick: () => stacks.work.push(inboxPage(c.id)) }) : null,
          UI.row({ icon: sqIcon('chat', c.color), title: t('Customer Messages'), right: c.unread ? h('span.svc-count', String(c.unread)) : null, chevron: true, onClick: () => stacks.work.push(threadsPage(c)) }),
          UI.row({ icon: sqIcon('people', '#5e5ce6'), title: t('Employees'), value: t('{a} of {b} on duty', { a: c.online, b: c.employees }), onClick: () => stacks.work.push(staffPage(c.id)) }),
          c.manage && (c.manage.deposit || c.manage.withdraw) ? UI.row({ icon: sqIcon('card', '#ff9f0a'), title: t('Company Account'), onClick: () => stacks.work.push(accountPage(c.id)) }) : null,
          c.manage && c.manage.hire ? UI.row({ icon: sqIcon('plus', '#007aff'), title: t('Hire Employee'), accent: true, onClick: async () => {
            const res = await NUI.server('services:employees', { company: c.id });
            if (!res || res.error) { UI.error(res); return; }
            hire(c, { grades: res.grades, onResult: () => refreshCompanies() });
          } }) : null,
        ], { foot: c.boss ? t('You manage {company}.', { company: c.name }) : '' }),
      ]));
      p.render = render;
      render();
      return p;
    };

    const inboxCount = c => req.inbox.filter(r => r.company === c.id && r.status === 'open').length;
    const inboxPage = id => {
      const c = company(id);
      const p = UI.page({ back: true, backLabel: t('Work'), title: t('Requests') });
      const render = () => {
        const cc = company(id) || c;
        swap(p.body,
          cc.duty ? null : h('div.svc-banner', icon('info', '', 15), t('You are off duty. New requests only go to employees on duty.')),
          h('div.svc-reqs', inboxCards(req.inbox.filter(r => r.company === id), t('New requests from citizens appear here with their location.'))));
      };
      p.render = render;
      p.reload = loadRequests;
      render();
      loadRequests();
      return p;
    };

    /* ------------------------------------------------- staff (work) */
    const staffPage = id => {
      const c0 = company(id);
      let data = null;
      let query = '';
      const p = UI.page({ back: true, backLabel: t('Work'), title: t('Employees') });
      const listWrap = h('div');
      const ctx = () => ({
        manage: data && data.manage, grades: data && data.grades || [], myGrade: data && data.myGrade, unlimited: data && data.unlimited,
        showNumber: true, onResult: res => { data = Object.assign({}, data, res); renderList(); refreshCompanies(); },
      });
      const renderList = () => {
        const c = company(id) || c0;
        if (!data) { swap(listWrap, UI.spinner()); return; }
        if (data.error) { swap(listWrap, UI.empty('people', t('Not available'), errorText(data.error))); return; }
        const all = data.employees || [];
        const list = all.filter(e => !query || e.name.toLowerCase().includes(query) || (e.gradeLabel || '').toLowerCase().includes(query));
        const count = k => all.filter(e => e.status === k).length;
        swap(listWrap,
          h('div.svc-chips',
            h('div.duty', h('b', String(count('duty'))), h('span', t('On duty'))),
            h('div.online', h('b', String(count('online'))), h('span', t('Off duty'))),
            h('div.offline', h('b', String(count('offline'))), h('span', t('Offline')))),
          list.length ? employeeSections(c, list, ctx()) : UI.empty('people', t('No Results')),
          data.manage ? h('div.list-foot', t('Tap an employee to change their position or fire them.')) : null);
      };
      p.body.append(UI.search(t('Search'), q => { query = q.trim().toLowerCase(); renderList(); }), listWrap);
      const load = async () => {
        const res = await NUI.server('services:employees', { company: id });
        data = res && !res.error ? res : { error: res && res.error || 'server_error' };
        if (data.manage && data.manage.hire) p.setRight([{ icon: 'plus', onClick: () => hire(company(id) || c0, ctx()) }]);
        renderList();
      };
      p.reload = load;
      renderList();
      load();
      return p;
    };

    /* ----------------------------------------------- company account */
    const accountPage = id => {
      const c = company(id);
      let acc = null;
      const p = UI.page({ back: true, backLabel: t('Work'), title: t('Company Account') });
      const render = () => {
        if (!acc) { swap(p.body, UI.spinner()); return; }
        if (acc.error) { swap(p.body, UI.empty('card', t('Not available'), errorText(acc.error))); return; }
        const m = (company(id) || c).manage || {};
        swap(p.body,
          h('div.svc-account', { style: { background: grad(c) } },
            h('div.svc-acc-top', companyIcon(c, 34), h('span', c.name)),
            h('span.svc-acc-label', t('Balance')),
            h('b', Fmt.money(acc.balance || 0)),
            h('div.svc-acc-btns',
              m.deposit ? h('button', { onclick: () => move(true) }, icon('plus', '', 16), t('Deposit')) : null,
              m.withdraw ? h('button', { onclick: () => move(false) }, icon('minus', '', 16), t('Withdraw')) : null)),
          acc.transactions && acc.transactions.length
            ? UI.list(acc.transactions.map(tx => UI.row({
              icon: sqIcon(tx.amount >= 0 ? 'plus' : 'minus', tx.amount >= 0 ? '#34c759' : '#ff3b30'),
              title: tx.label || '', sub: [tx.counterparty, Fmt.day(tx.created_at)].filter(Boolean).join(' · '),
              right: h('span.svc-amt' + (tx.amount >= 0 ? '.pos' : ''), (tx.amount >= 0 ? '+' : '−') + Fmt.money(Math.abs(tx.amount))),
            })), { head: t('Recent Activity') })
            : UI.list([UI.row({ title: t('No transactions yet'), cls: 'muted' })], { head: t('Recent Activity') }));
      };
      const move = async deposit => {
        const v = await UI.prompt(deposit ? t('Deposit') : t('Withdraw'), deposit ? t('Money moves from your wallet to {company}.', { company: c.name }) : t('Money moves from {company} to your wallet.', { company: c.name }), { placeholder: '0', type: 'number', ok: deposit ? t('Deposit') : t('Withdraw') });
        const amount = Math.floor(Number(v));
        if (!v || !(amount > 0)) return;
        const res = await NUI.server(deposit ? 'services:deposit' : 'services:withdraw', { company: c.id, amount });
        if (!res || res.error) { UI.error(res); return; }
        acc = res;
        Sound.ui('send');
        UI.hud(deposit ? t('Deposited') : t('Withdrawn'));
        render();
      };
      const load = async () => {
        const res = await NUI.server('services:account', { company: id });
        acc = res && !res.error ? res : { error: res && res.error || 'server_error' };
        render();
      };
      p.reload = load;
      render();
      load();
      return p;
    };

    /* -------------------------------------------------------- chat */
    const chatPage = target => {
      const c = company(target.company) || {};
      let thread = null;
      let messages = [];
      const p = UI.page({ back: true, backLabel: '', title: target.title || c.name || '', solid: true, className: 'chat' });
      const list = h('div.bubbles');
      p.body.appendChild(list);
      const render = () => {
        swap(list,
          !messages.length ? h('div.chat-empty', companyIcon(c, 76), h('b', c.name || ''), h('span', target.employee ? '' : (c.online ? t('Describe what you need. An employee will answer as soon as possible.') : t('Nobody is on duty right now. Your message will wait for the next employee.')))) : null,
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

    /* ---------------------------------------------------- plumbing */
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

    const rerender = () => Object.values(stacks).forEach(s => s.pages.forEach(pg => pg.render && pg.render()));
    const refreshCompanies = async () => {
      const list = await NUI.server('phone:companies');
      if (Array.isArray(list)) { OS.companies = list; rerender(); }
    };
    const offs = [
      Bus.on('services:request', () => { if (OS.active === 'services') Sound.ui('receive'); loadRequests(); }),
      Bus.on('services:requestUpdate', () => loadRequests()),
      Bus.on('services:message', () => { Object.values(stacks).forEach(s => s.top.reload && s.top.reload()); }),
      Bus.on('services:companies', rerender),
      Bus.on('services:status', () => {
        rerender();
        // the open company page re-reads its employee list
        const top = stacks.companies && stacks.companies.top;
        if (OS.active === 'services' && top && top.reload && stacks.companies.pages.length > 1) top.reload();
      }),
    ];
    const resume = prm => {
      if (prm && prm.thread) {
        const isEmployee = companies().some(c => c.id === prm.company && c.employee);
        const tb = isEmployee ? 'work' : 'messages';
        if (tabs.some(x => x.id === tb)) show(tb);
        stacks[tb].popToRoot();
        stacks[tb].push(chatPage({ threadId: prm.thread, company: prm.company, employee: isEmployee }), false);
      } else if (prm && prm.request && company(prm.company) && company(prm.company).employee) {
        show('work');
        stacks.work.popToRoot();
        stacks.work.push(inboxPage(prm.company), false);
      } else if (prm && prm.company && company(prm.company)) {
        show('companies');
        stacks.companies.popToRoot();
        stacks.companies.push(companyPage(prm.company), false);
        const c = company(prm.company);
        if (prm.ask === 'request' && c.requests) setTimeout(() => requestSheet(c), 350);
        else if (prm.ask === 'message' && c.canMessage) stacks.companies.push(chatPage({ company: c.id }), false);
      }
    };
    resume(params);
    loadRequests();
    return { resume, onShow: () => { refreshCompanies(); loadRequests(); }, onHide: () => { Services.open = null; }, destroy: () => offs.forEach(f => f()) };
  },
});

const Services = { open: null };

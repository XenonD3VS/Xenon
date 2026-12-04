'use strict';
/* ==========================================================================
   App Store – discover, install and remove apps
   ========================================================================== */

const APP_META = {
  chirp: { sub: 'What’s happening right now', cat: 'Social Networking', rating: 4.6, reviews: 18200, age: '12+', color: '#1d9bf0', desc: 'Short posts, replies, reposts and trends. Follow people in the city and see what everybody is talking about.' },
  pixly: { sub: 'Share moments in photos', cat: 'Photo & Video', rating: 4.8, reviews: 25400, age: '12+', color: '#8b5cf6', desc: 'Post photos, follow friends, like and comment. Stories disappear after 24 hours.' },
  vibe: { sub: 'Short clips, endless scroll', cat: 'Entertainment', rating: 4.5, reviews: 31800, age: '16+', color: '#ff3d9a', desc: 'A full screen feed of visual moments. Swipe up for the next one, double tap to like.' },
  flame: { sub: 'Meet new people nearby', cat: 'Lifestyle', rating: 4.2, reviews: 9100, age: '18+', color: '#ff4f6d', desc: 'Create a profile, swipe right on people you like and chat when it’s a match.' },
  pages: { sub: 'Services & business listings', cat: 'Business', rating: 4.4, reviews: 4300, age: '4+', color: '#ffb300', desc: 'Find mechanics, lawyers, taxis and more. Advertise your own service to the whole city.' },
  market: { sub: 'Buy and sell anything', cat: 'Shopping', rating: 4.3, reviews: 7600, age: '12+', color: '#ff5233', desc: 'Sell your car, house or that old jacket. Browse offers from people around you.' },
  crypto: { sub: 'Track and trade coins', cat: 'Finance', rating: 4.1, reviews: 5200, age: '17+', color: '#f7b731', desc: 'Live prices, charts and your portfolio. Buy and sell coins with your bank balance.' },
  shadow: { sub: 'Anonymous encrypted chat', cat: 'Utilities', rating: 3.9, reviews: 1300, age: '17+', color: '#30d158', desc: 'No names, no numbers. Join a channel with a secret password and talk freely.' },
};

OS.registerApp({
  id: 'appstore',
  name: 'App Store',
  create(el) {
    el.classList.add('appstore-app');
    const root = h('div.app-root');
    el.appendChild(root);
    const downloading = {};
    const stacks = {};
    const views = {};
    let tab = 'today';

    const storeApps = () => OS.apps.filter(a => !a.default && OS.registry[a.id]).map(a => a.id);

    /* GET / OPEN / progress button */
    const getButton = (id, big) => {
      const b = h('button.get-btn' + (big ? '.big' : ''));
      const paint = () => {
        clear(b);
        b.className = 'get-btn' + (big ? ' big' : '');
        if (downloading[id] != null) {
          b.classList.add('loading');
          const pct = downloading[id];
          b.appendChild(h('div.get-ring', { style: { background: `conic-gradient(var(--blue) ${pct * 360}deg, var(--fill) 0)` } }, h('i')));
        } else if (OS.isInstalled(id)) {
          b.textContent = t('OPEN');
        } else {
          b.textContent = t('GET');
        }
      };
      b.addEventListener('click', e => {
        e.stopPropagation();
        if (downloading[id] != null) return;
        if (OS.isInstalled(id)) { OS.openApp(id); return; }
        install(id);
      });
      b.paint = paint;
      b.dataset.app = id;
      paint();
      return b;
    };

    const repaintButtons = () => $$('.get-btn', el).forEach(b => b.paint && b.paint());

    const install = id => {
      const total = OS.config.downloadTime || 1800;
      const started = Date.now();
      downloading[id] = 0;
      repaintButtons();
      const step = () => {
        const p = Math.min(1, (Date.now() - started) / total);
        downloading[id] = p;
        $$(`.get-btn[data-app="${id}"] .get-ring`, el).forEach(r => { r.style.background = `conic-gradient(var(--blue) ${p * 360}deg, var(--fill) 0)`; });
        if (p < 1) return requestAnimationFrame(step);
        delete downloading[id];
        Shell.install(id);
        repaintButtons();
        Sound.ui('pay');
      };
      requestAnimationFrame(step);
    };

    const stars = r => h('span.stars', [1, 2, 3, 4, 5].map(i => h('i' + (r >= i - 0.25 ? '.full' : r >= i - 0.75 ? '.half' : ''))));

    const appRow = id => {
      const m = APP_META[id] || {};
      return h('div.as-row', { onclick: () => stacks[tab].push(detailPage(id)) },
        appIcon(id),
        h('div.as-row-text', h('b', OS.appName(id)), h('span', t(m.sub || '')), h('small', t(m.cat || ''))),
        getButton(id));
    };

    /* fake but nice looking screenshots generated from the app colours */
    const shot = (id, i) => {
      const m = APP_META[id] || { color: '#007aff' };
      const lines = Array.from({ length: 5 }, (_, k) => h('div.shot-card', h('i', { style: { background: m.color } }), h('div', h('b'), h('span'))));
      return h('div.shot', { style: { background: `linear-gradient(170deg, ${m.color}, #111 ${120 - i * 18}%)` } },
        h('div.shot-title', [t(m.sub || ''), t('Made for the city'), t('Stay connected')][i % 3]),
        h('div.shot-phone', h('div.shot-head', appIcon(id, 'xs'), h('span', OS.appName(id))), lines));
    };

    /* --------------------------------------------------------------- today */
    const todayPage = () => {
      const p = UI.page({ title: t('Today'), large: true, tabbar: true, right: [h('div.as-me', UI.avatar(OS.phone.name, OS.settings.avatar, 32, OS.phone.number))] });
      p.largeTitle.prepend(h('div.today-date', OS.now().toLocaleDateString(Fmt.cfg.dateLocale, { weekday: 'long', day: 'numeric', month: 'long' })));
      const render = () => {
        const apps = storeApps();
        const featured = apps[OS.now().getDate() % Math.max(1, apps.length)];
        const m = featured ? APP_META[featured] || {} : {};
        swap(p.body,
          featured ? h('div.today-card', { style: { background: `linear-gradient(160deg, ${m.color || '#007aff'}, #0b0b0f 92%)` }, onclick: () => stacks.today.push(detailPage(featured)) },
            h('div.tc-kicker', t('APP OF THE DAY')),
            h('div.tc-title', t(m.sub || '')),
            h('div.tc-icon', appIcon(featured, 'xl')),
            h('div.tc-foot', appIcon(featured, 'sm'), h('div.flex1', h('b', OS.appName(featured)), h('span', t(m.cat || ''))), getButton(featured))) : null,
          h('div.today-list',
            h('div.tl-kicker', t('OUR FAVOURITES')),
            h('div.tl-title', t('Apps everyone in the city uses')),
            apps.slice(0, 4).map(appRow)),
          h('div.today-card.small', { style: { background: 'linear-gradient(160deg,#30d158,#0b3d1d)' } },
            h('div.tc-kicker', t('TIP')),
            h('div.tc-title', t('Hold any icon on the home screen to rearrange your apps')),
            h('div.tc-sub', t('Drag icons between pages or into the dock.'))));
      };
      p.render = render;
      render();
      return p;
    };

    /* ---------------------------------------------------------------- apps */
    const appsPage = () => {
      const p = UI.page({ title: t('Apps'), large: true, tabbar: true });
      const render = () => {
        const apps = storeApps();
        const installedDefaults = OS.apps.filter(a => a.default && OS.registry[a.id]).map(a => a.id);
        swap(p.body,
          h('div.list-head.big', t('Popular Apps')),
          h('div.as-list', apps.map(appRow)),
          h('div.list-head.big', t('Built-in Apps')),
          h('div.as-grid', installedDefaults.map(id => h('div.as-mini', { onclick: () => OS.openApp(id) }, appIcon(id), h('span', OS.appName(id))))));
      };
      p.render = render;
      render();
      return p;
    };

    /* -------------------------------------------------------------- search */
    const searchPage = () => {
      let q = '';
      const p = UI.page({ title: t('Search'), large: true, tabbar: true, search: { placeholder: t('Games, Apps and More'), onInput: v => { q = v.toLowerCase(); render(); } } });
      const render = () => {
        const all = OS.apps.filter(a => OS.registry[a.id]).map(a => a.id);
        const list = all.filter(id => !q || OS.appName(id).toLowerCase().includes(q) || t((APP_META[id] || {}).cat || '').toLowerCase().includes(q));
        if (!q) {
          swap(p.body, h('div.list-head.big', t('Discover')), h('div.discover', storeApps().map(id => h('button', { onclick: () => { p.searchInput.value = OS.appName(id); q = OS.appName(id).toLowerCase(); render(); } }, icon('search', '', 15), OS.appName(id)))));
          return;
        }
        swap(p.body, list.length ? h('div.as-list', list.map(id => APP_META[id] ? appRow(id) : h('div.as-row', { onclick: () => OS.openApp(id) }, appIcon(id), h('div.as-row-text', h('b', OS.appName(id)), h('span', t('Built-in'))), getButton(id)))) : UI.empty('search', t('No Results'), t('Try a different search.')));
      };
      p.render = render;
      render();
      return p;
    };

    /* -------------------------------------------------------------- detail */
    const detailPage = id => {
      const m = APP_META[id] || {};
      const p = UI.page({ back: true, backLabel: t('Back'), title: '' });
      const render = () => swap(p.body,
        h('div.ad-head', appIcon(id, 'xl'),
          h('div.ad-info', h('h1', OS.appName(id)), h('span', t(m.sub || '')), h('div.ad-actions', getButton(id, true), OS.isInstalled(id) && !OS.isDefault(id) ? h('button.ad-remove', { html: iconHTML('trash', 18), onclick: () => Shell.uninstall(id).then(render) }) : null))),
        h('div.ad-stats',
          h('div', h('small', t('{n} RATINGS', { n: Fmt.compact(m.reviews || 0) })), h('b', (m.rating || 4.5).toFixed(1)), stars(m.rating || 4.5)),
          h('div', h('small', t('AGE')), h('b', m.age || '4+'), h('span', t('Years Old'))),
          h('div', h('small', t('CATEGORY')), h('b', { html: iconHTML('grid', 22) }), h('span', t(m.cat || ''))),
          h('div', h('small', t('DEVELOPER')), h('b', { html: iconHTML('person-circle', 22) }), h('span', 'Xenon Labs'))),
        h('div.ad-shots', [0, 1, 2].map(i => shot(id, i))),
        h('div.ad-desc', t(m.desc || '')),
        h('div.list-head.big', t('Ratings & Reviews')),
        h('div.ad-review', h('div.ad-score', h('b', (m.rating || 4.5).toFixed(1)), h('span', t('out of 5'))),
          h('div.ad-bars', [5, 4, 3, 2, 1].map(s => h('div', stars(s), h('i', h('em', { style: { width: Math.max(4, (s === 5 ? 70 : s === 4 ? 18 : 6 - s) * (m.rating || 4.5) / 4.6) + '%' } })))))));
      p.onShow = render;
      render();
      return p;
    };

    const tabbar = UI.tabbar([
      { id: 'today', label: t('Today'), icon: 'note' },
      { id: 'apps', label: t('Apps'), icon: 'layers' },
      { id: 'search', label: t('Search'), icon: 'search' },
    ], tab, id => show(id));
    el.appendChild(tabbar);
    const show = id => {
      tab = id;
      tabbar.set(id);
      Object.keys(views).forEach(k => views[k].classList.toggle('hidden', k !== id));
      if (!views[id]) {
        const v = views[id] = h('div.tab-view');
        root.appendChild(v);
        stacks[id] = new UI.Stack(v);
        stacks[id].push(id === 'today' ? todayPage() : id === 'apps' ? appsPage() : searchPage(), false);
      }
    };
    show(tab);
    const off = Bus.on('installed', () => { Object.values(stacks).forEach(s => s.pages.forEach(pg => (pg.render || pg.onShow) && (pg.render || pg.onShow)())); });
    return { destroy: off };
  },
});

'use strict';
/* ==========================================================================
   Photos – library grid, albums, full screen viewer
   ========================================================================== */

/** full screen image viewer used everywhere (messages, socials, photos) */
const Viewer = {
  open(urls, index = 0, opts = {}) {
    let i = index;
    const img = h('img.viewer-img');
    const counter = h('div.viewer-count');
    const bar = h('div.viewer-bar');
    const el = h('div.viewer', { onclick: e => { if (e.target === el || e.target === img) el.classList.toggle('chrome-hidden'); } },
      h('div.viewer-top', h('button', { onclick: () => close() }, icon('chevron-left', '', 22), t('Back')), counter, h('span', { style: { width: '60px' } })),
      img, bar);
    const paint = () => {
      Media.set(img, urls[i]);
      counter.textContent = urls.length > 1 ? `${i + 1} / ${urls.length}` : '';
      swap(bar,
        h('button', { html: iconHTML('share', 24), onclick: () => AirShare.pick('photo', { url: urls[i] }) }),
        opts.onFavourite ? h('button', { html: iconHTML(opts.isFavourite && opts.isFavourite(i) ? 'heart-fill' : 'heart', 24), onclick: async () => { await opts.onFavourite(i); paint(); } }) : null,
        opts.onSetWallpaper !== false ? h('button', { html: iconHTML('photo', 24), onclick: async () => {
          if (await UI.confirm(t('Use as Wallpaper'), t('Set this photo as your wallpaper?'), t('Set'))) { OS.saveSettings({ wallpaper: urls[i] }); UI.hud(t('Wallpaper set'), 'check'); }
        } }) : null,
        opts.onSave ? h('button', { html: iconHTML('download', 24), onclick: () => opts.onSave(i) }) : null,
        opts.onDelete ? h('button', { html: iconHTML('trash', 24), onclick: async () => {
          if (await opts.onDelete(i)) { urls.splice(i, 1); if (!urls.length) return close(); i = Math.min(i, urls.length - 1); paint(); }
        } }) : null);
    };
    const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
    UI.onSwipe(el, { left: () => { if (i < urls.length - 1) { i++; paint(); } }, right: () => { if (i > 0) { i--; paint(); } }, down: close, threshold: 50 });
    paint();
    UI.layer().appendChild(el);
    return { close };
  },
};

OS.registerApp({
  id: 'photos',
  name: 'Photos',
  create(el, params) {
    const root = h('div.app-root');
    el.appendChild(root);
    let photos = [];
    let tab = 'library';
    let selecting = false;
    const selected = new Set();
    const stacks = {};
    const views = {};

    const tabbar = UI.tabbar([
      { id: 'library', label: t('Library'), icon: 'photos' },
      { id: 'albums', label: t('Albums'), icon: 'layers' },
    ], tab, id => show(id));
    el.appendChild(tabbar);

    const load = async () => {
      const list = await NUI.server('photos:list', {});
      if (Array.isArray(list)) photos = list;
      Object.values(stacks).forEach(s => s.pages.forEach(p => p.render && p.render()));
    };

    const viewerFor = (list, idx) => Viewer.open(list.map(p => p.url), idx, {
      isFavourite: i => list[i].favourite,
      onFavourite: async i => { const p = list[i]; await NUI.server('photos:favourite', { id: p.id, value: !p.favourite }); p.favourite = !p.favourite; },
      onDelete: async i => {
        if (!(await UI.confirm(t('Delete Photo'), t('This photo will be deleted.'), t('Delete Photo'), true))) return false;
        await NUI.server('photos:delete', { id: list[i].id });
        photos = photos.filter(p => p !== list[i]);
        list.splice(i, 1);
        load();
        return true;
      },
    });

    /* grid page used for library + albums */
    const gridPage = (title, filter, opts = {}) => {
      const page = UI.page({ title, large: !opts.back, back: opts.back, backLabel: t('Albums'), tabbar: true, className: 'photos-grid-page' });
      const updateNav = () => page.setRight([{ label: selecting ? t('Cancel') : t('Select'), bold: selecting, onClick: () => { selecting = !selecting; selected.clear(); updateNav(); render(); } }]);
      const actionBar = h('div.photo-actions');
      page.el.appendChild(actionBar);
      const render = () => {
        const list = photos.filter(filter);
        actionBar.classList.toggle('show', selecting);
        swap(actionBar,
          h('button', { html: iconHTML('share', 22), disabled: selected.size !== 1, onclick: () => { const p = photos.find(x => selected.has(x.id)); if (p) AirShare.pick('photo', { url: p.url }); } }),
          h('span', selected.size ? t('{n} selected', { n: selected.size }) : t('Select Items')),
          h('button', { html: iconHTML('trash', 22), disabled: !selected.size, onclick: async () => {
            if (!(await UI.confirm(t('Delete {n} photos?', { n: selected.size }), '', t('Delete'), true))) return;
            await NUI.server('photos:delete', { ids: [...selected] });
            photos = photos.filter(p => !selected.has(p.id));
            selected.clear(); selecting = false; updateNav(); load();
          } }));
        if (!list.length) { swap(page.body, UI.empty('photo', t('No Photos'), opts.empty || t('Photos you take will appear here.'))); return; }
        // group by day
        const days = [];
        list.forEach(p => {
          const d = Fmt.date(p.created_at);
          const key = d.toDateString();
          let g = days[days.length - 1];
          if (!g || g.key !== key) days.push(g = { key, date: d, items: [] });
          g.items.push(p);
        });
        swap(page.body, days.map(g => [
          h('div.photo-day', Fmt.sameDay(g.date, OS.now()) ? t('Today') : g.date.toLocaleDateString(Fmt.cfg.dateLocale, { weekday: 'short', day: 'numeric', month: 'long' })),
          h('div.grid3', g.items.map(p => h('div.tile' + (selected.has(p.id) ? '.sel' : ''), {
            onclick: e => {
              if (selecting) { selected.has(p.id) ? selected.delete(p.id) : selected.add(p.id); e.currentTarget.classList.toggle('sel'); render(); return; }
              viewerFor(list, list.indexOf(p));
            },
          }, Media.img(p.url), p.favourite ? h('span.tile-fav', { html: iconHTML('heart-fill', 14) }) : null, p.kind === 'selfie' ? h('span.tile-kind', { html: iconHTML('person-fill', 12) }) : null))),
        ]), h('div.photo-count', t('{n} Photos', { n: list.length })));
      };
      page.render = render;
      updateNav();
      render();
      return page;
    };

    const albumsPage = () => {
      const page = UI.page({ title: t('Albums'), large: true, tabbar: true });
      const albums = [
        { id: 'recents', name: t('Recents'), filter: () => true },
        { id: 'favourites', name: t('Favourites'), filter: p => p.favourite },
        { id: 'selfies', name: t('Selfies'), filter: p => p.kind === 'selfie' },
        { id: 'shared', name: t('Shared with You'), filter: p => p.kind === 'shared' || p.kind === 'import' },
      ];
      const render = () => {
        swap(page.body,
          h('div.list-head.big', t('My Albums')),
          h('div.albums', albums.map(a => {
            const items = photos.filter(a.filter);
            return h('div.album', { onclick: () => stacks.albums.push(gridPage(a.name, a.filter, { back: true, empty: t('No photos in this album.') })) },
              h('div.album-cover', items[0] ? Media.img(items[0].url) : icon(a.id === 'favourites' ? 'heart' : 'photo', '', 32)),
              h('b', a.name), h('span', items.length));
          })));
      };
      page.render = render;
      render();
      return page;
    };

    const show = id => {
      tab = id;
      tabbar.set(id);
      selecting = false; selected.clear();
      Object.keys(views).forEach(k => views[k].classList.toggle('hidden', k !== id));
      if (!views[id]) {
        const v = views[id] = h('div.tab-view');
        root.appendChild(v);
        stacks[id] = new UI.Stack(v);
        stacks[id].push(id === 'library' ? gridPage(t('Library'), () => true) : albumsPage(), false);
      }
    };
    show(tab);
    load();
    const off = Bus.on('photos:changed', load);
    return {
      onShow: load,
      destroy: off,
    };
  },
});

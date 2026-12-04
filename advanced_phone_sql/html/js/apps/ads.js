'use strict';
/* ==========================================================================
   Pages (yellow pages) + Market (marketplace) – one module, two apps
   ========================================================================== */

const AD_CATEGORIES = {
  pages: [
    { id: 'all', label: 'All', icon: 'grid' },
    { id: 'services', label: 'Services', icon: 'wrench' },
    { id: 'jobs', label: 'Jobs', icon: 'briefcase' },
    { id: 'cars', label: 'Vehicles', icon: 'car' },
    { id: 'housing', label: 'Housing', icon: 'home' },
    { id: 'events', label: 'Events', icon: 'sparkles' },
    { id: 'other', label: 'Other', icon: 'tag' },
  ],
  market: [
    { id: 'all', label: 'All', icon: 'grid' },
    { id: 'cars', label: 'Vehicles', icon: 'car' },
    { id: 'electronics', label: 'Electronics', icon: 'bolt' },
    { id: 'housing', label: 'Property', icon: 'home' },
    { id: 'fashion', label: 'Clothing', icon: 'tag' },
    { id: 'tools', label: 'Tools', icon: 'wrench' },
    { id: 'other', label: 'Other', icon: 'cart' },
  ],
};

function makeAdsApp(app) {
  const market = app === 'market';
  const accent = market ? '#1f7aff' : '#f5b400';
  OS.registerApp({
    id: app,
    name: market ? 'Market' : 'Pages',
    create(el) {
      el.classList.add('ads-app', app + '-app');
      el.style.setProperty('--ad', accent);
      const stack = new UI.Stack(el);
      let category = 'all';
      let query = '';
      let ads = null;
      let mineOnly = false;

      const cats = AD_CATEGORIES[app];
      const catLabel = id => t((cats.find(c => c.id === id) || cats[cats.length - 1]).label);
      const price = v => (v != null && v !== '' ? Fmt.money(v) : t('Price on request'));

      const contact = ad => [
        { label: t('Call {number}', { number: Fmt.number(ad.number) }), onClick: () => Calls.start(ad.number) },
        { label: t('Send Message'), onClick: () => OS.openApp('messages', { number: ad.number, draft: market ? t('Hi, is "{title}" still available?', { title: ad.title }) : '' }) },
      ];

      const adActions = ad => UI.actions({
        title: ad.title,
        options: ad.mine ? [
          market ? { label: ad.sold ? t('Mark as Available') : t('Mark as Sold'), onClick: async () => { await NUI.server('ads:sold', { id: ad.id, value: !ad.sold }); load(); } } : null,
          { label: t('Delete Listing'), destructive: true, onClick: async () => { if (await UI.confirm(t('Delete Listing'), t('This listing will be removed for everyone.'), t('Delete'), true)) { await NUI.server('ads:delete', { id: ad.id }); load(); if (stack.top !== root) stack.pop(); } } },
        ].filter(Boolean) : contact(ad),
      });

      /* ---------------------------------------------------- list page */
      const mineBtn = () => [{ label: mineOnly ? t('All') : t('Mine'), onClick: () => { mineOnly = !mineOnly; root.setLeft(mineBtn()); load(); } }];
      const root = UI.page({
        title: market ? 'Market' : t('Yellow Pages'),
        large: true,
        search: { onInput: debounce(v => { query = v; load(); }, 300) },
        right: [{ icon: 'plus-circle', onClick: () => compose() }],
      });
      root.setLeft(mineBtn());
      const chips = h('div.ad-cats');
      const list = h('div.ad-list');
      root.body.append(chips, list);

      const renderChips = () => swap(chips, cats.map(c => h('button.ad-cat' + (category === c.id ? '.on' : ''), { onclick: () => { category = c.id; renderChips(); load(); } }, icon(c.icon, '', 15), t(c.label))));

      const pagesCard = ad => h('div.yp-card' + (ad.mine ? '.mine' : ''), { onclick: () => stack.push(detail(ad)) },
        h('div.yp-top', UI.avatar(ad.author, null, 38, ad.number), h('div.flex1', h('b', ad.author), h('span', `${catLabel(ad.category)} · ${Fmt.ago(ad.createdAt)}`)), h('button.yp-more', { html: iconHTML('more', 20), onclick: e => { e.stopPropagation(); adActions(ad); } })),
        h('div.yp-title', ad.title),
        ad.description ? h('div.yp-desc', ad.description) : null,
        ad.media.length ? h('div.yp-media', Media.img(ad.media[0])) : null,
        h('div.yp-foot',
          ad.price != null ? h('span.yp-price', Fmt.money(ad.price)) : h('span'),
          !ad.mine ? h('div.yp-btns',
            h('button', { html: iconHTML('bubble', 18), onclick: e => { e.stopPropagation(); contact(ad)[1].onClick(); } }),
            h('button.call', { onclick: e => { e.stopPropagation(); Calls.start(ad.number); } }, icon('phone-fill', '', 16), t('Call'))) : h('span.yp-yours', t('Your listing'))));

      const marketTile = ad => h('div.mk-tile' + (ad.sold ? '.sold' : ''), { onclick: () => stack.push(detail(ad)) },
        h('div.mk-img', ad.media.length ? Media.img(ad.media[0]) : h('span', { html: iconHTML('photo', 34) }), ad.sold ? h('i.mk-sold', t('SOLD')) : null, ad.media.length > 1 ? h('i.mk-count', icon('layers', '', 11), ad.media.length) : null),
        h('b', price(ad.price)),
        h('span', ad.title));

      const render = () => {
        if (!ads) return swap(list, UI.spinner());
        if (!ads.length) {
          return swap(list, UI.empty(market ? 'cart' : 'book', mineOnly ? t('No listings yet') : t('Nothing here'), mineOnly ? t('Tap + to create your first listing.') : t('Try another category or search.'), { label: t('Create Listing'), onClick: () => compose() }));
        }
        list.className = market ? 'ad-list mk-grid' : 'ad-list';
        swap(list, ads.map(market ? marketTile : pagesCard));
      };

      const load = async () => {
        const res = await NUI.server('ads:list', { app, category, query, mine: mineOnly });
        ads = (Array.isArray(res) ? res : []).map(a => Object.assign(a, { media: Array.isArray(a.media) ? a.media : [] }));
        render();
      };

      /* -------------------------------------------------- detail page */
      const detail = ad => {
        const p = UI.page({ back: true, backLabel: market ? 'Market' : t('Pages'), title: '', transparent: market && ad.media.length > 0, right: [{ icon: 'more-circle', onClick: () => adActions(ad) }] });
        let idx = 0;
        const gallery = h('div.mk-gallery');
        const dots = h('div.mk-dots');
        const paint = () => { swap(gallery, ad.media.length ? Media.img(ad.media[idx]) : null); swap(dots, ad.media.length > 1 ? ad.media.map((_, i) => h('i' + (i === idx ? '.on' : ''))) : null); };
        if (ad.media.length) {
          paint();
          gallery.addEventListener('click', () => Viewer.open(ad.media, idx));
          UI.onSwipe(gallery, { left: () => { idx = Math.min(ad.media.length - 1, idx + 1); paint(); }, right: () => { idx = Math.max(0, idx - 1); paint(); } });
        }
        p.body.append(
          ad.media.length ? h('div.mk-hero', gallery, dots) : null,
          h('div.ad-detail',
            h('div.ad-cat-k', catLabel(ad.category)),
            h('h1', ad.title),
            market || ad.price != null ? h('div.ad-price' + (ad.sold ? '.sold' : ''), price(ad.price), ad.sold ? h('span', t('Sold')) : null) : null,
            h('div.ad-meta', icon('clock', '', 13), Fmt.ago(ad.createdAt)),
            ad.description ? h('div.ad-desc', richText(ad.description)) : null),
          h('div.ad-seller', UI.avatar(ad.author, null, 46, ad.number), h('div.flex1', h('b', ad.author), h('span', Fmt.number(ad.number))),
            ad.mine ? null : h('button.ad-round', { html: iconHTML('bubble', 20), onclick: () => contact(ad)[1].onClick() }),
            ad.mine ? null : h('button.ad-round.green', { html: iconHTML('phone-fill', 20), onclick: () => Calls.start(ad.number) })),
          ad.mine ? h('div.p16', market ? h('button.btn.gray', { onclick: async () => { await NUI.server('ads:sold', { id: ad.id, value: !ad.sold }); ad.sold = !ad.sold; p.stack.pop(); load(); } }, ad.sold ? t('Mark as Available') : t('Mark as Sold')) : null,
            h('button.btn.plain.danger', { onclick: async () => { if (await UI.confirm(t('Delete Listing'), t('This listing will be removed for everyone.'), t('Delete'), true)) { await NUI.server('ads:delete', { id: ad.id }); p.stack.pop(); load(); } } }, t('Delete Listing'))) : null);
        return p;
      };

      /* ------------------------------------------------------ compose */
      const compose = () => {
        const d = { title: '', description: '', price: '', category: cats[1].id, media: [] };
        const cost = (OS.config.adsCost || {})[app] || 0;
        let sheet;
        sheet = UI.sheet({
          title: market ? t('New Listing') : t('New Ad'),
          left: { label: t('Cancel'), onClick: () => sheet.close() },
          right: { label: t('Post'), bold: true, onClick: async () => {
            if (!d.title.trim()) return UI.toast(t('Add a title'));
            if (market && !d.media.length) return UI.toast(t('Add at least one photo'));
            if (cost && !(await UI.confirm(t('Post Listing'), t('Posting costs {price}.', { price: Fmt.money(cost) }), t('Pay & Post')))) return;
            const res = await NUI.server('ads:post', Object.assign({ app }, d, { price: d.price === '' ? null : +d.price }));
            if (!res || res.error) return UI.error(res);
            sheet.close();
            UI.hud(t('Posted'));
            category = 'all'; renderChips(); load();
          } },
          grouped: true,
          content: body => {
            body.classList.add('ads-app', app + '-app', 'ad-compose');
            body.style.setProperty('--ad', accent);
            const photos = h('div.ad-photos');
            const paintPhotos = () => swap(photos,
              d.media.map((u, i) => h('div.ad-ph', Media.img(u), h('button', { html: iconHTML('x', 12), onclick: () => { d.media.splice(i, 1); paintPhotos(); } }))),
              d.media.length < 6 ? h('button.ad-ph.add', { onclick: async () => { const urls = await UI.pickPhoto({ multiple: true, max: 6 - d.media.length }); if (urls && urls.length) { d.media.push(...urls); paintPhotos(); } } }, icon('camera', '', 22), h('span', `${d.media.length}/6`)) : null);
            paintPhotos();
            body.append(
              photos,
              UI.list([
                UI.row({ content: h('input.row-input.left.flex1', { placeholder: t('Title'), maxLength: 120, oninput: e => { d.title = e.target.value; } }) }),
                UI.row({ content: h('input.row-input.left.flex1', { placeholder: market ? t('Price') : t('Price (optional)'), type: 'number', min: 0, inputMode: 'numeric', oninput: e => { d.price = e.target.value; } }) }),
                UI.row({ content: h('textarea.row-input.flex1', { placeholder: t('Description'), rows: 5, maxLength: 2000, oninput: e => { d.description = e.target.value; } }) }),
              ]),
              h('div.list-head', t('Category')),
              h('div.ad-cats.wrap', cats.slice(1).map(c => h('button.ad-cat' + (d.category === c.id ? '.on' : ''), { onclick: e => { d.category = c.id; e.currentTarget.parentNode.querySelectorAll('.ad-cat').forEach(b => b.classList.remove('on')); e.currentTarget.classList.add('on'); } }, icon(c.icon, '', 15), t(c.label)))),
              h('div.list-foot', cost ? t('Posting costs {price}. Listings expire automatically after a week.', { price: Fmt.money(cost) }) : t('Your name and phone number are shown with the listing.')));
          },
        });
      };

      stack.push(root, false);
      renderChips();
      render();
      load();
      return { onShow: load };
    },
  });
}

makeAdsApp('pages');
makeAdsApp('market');

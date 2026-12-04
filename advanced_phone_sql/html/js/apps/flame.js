'use strict';
/* ==========================================================================
   Flame – dating: profile, swipe deck, matches, chat
   ========================================================================== */

const FLAME_INTERESTS = ['Cars', 'Music', 'Gym', 'Travel', 'Cooking', 'Gaming', 'Coffee', 'Movies', 'Dogs', 'Cats', 'Nightlife', 'Beach', 'Art', 'Fashion', 'Hiking', 'Photography'];

OS.registerApp({
  id: 'flame',
  name: 'Flame',
  suppress: n => n.data && Flame.openMatch === n.data.match,
  create(el, params) {
    el.classList.add('flame-app');
    const root = h('div.app-root');
    el.appendChild(root);
    let me = null;
    let deck = [];
    let tabbar = null;
    let tab = 'deck';
    const views = {};
    const stacks = {};

    /* ------------------------------------------------------- profile edit */
    const editPage = (first) => {
      const d = me ? JSON.parse(JSON.stringify(me)) : { name: OS.phone.name ? OS.phone.name.split(' ')[0] : '', age: 25, bio: '', photos: [], interests: [], gender: 'x', lookingFor: 'all', active: true };
      const p = UI.page({ title: first ? t('Create profile') : t('Edit profile'), back: !first, backLabel: t('Profile'), solid: true, right: [{ label: t('Done'), bold: true, onClick: () => save() }] });
      const photos = h('div.fl-photos');
      const paintPhotos = () => swap(photos, Array.from({ length: 6 }, (_, i) => {
        const url = d.photos[i];
        return h('div.fl-slot' + (url ? '.has' : ''), { onclick: async () => {
          if (url) { d.photos.splice(i, 1); paintPhotos(); return; }
          const u = await UI.pickPhoto({ title: t('Add photo') });
          if (u) { d.photos.push(u); paintPhotos(); }
        } }, url ? Media.img(url) : null, h('span', { html: iconHTML(url ? 'x' : 'plus', 14) }));
      }));
      paintPhotos();
      const seg = (opts, key) => UI.seg(opts, d[key], v => { d[key] = v; });
      p.body.append(
        h('div.list-head', t('Photos')), photos, h('div.list-foot', { style: { marginTop: '6px' } }, t('Add at least one photo. The first one is your main photo.')),
        UI.list([
          UI.row({ content: h('div.flex1.flex', h('span.ep-label', t('Name')), h('input.row-input.left', { value: d.name, maxLength: 32, oninput: e => { d.name = e.target.value; } })) }),
          UI.row({ content: h('div.flex1.flex', h('span.ep-label', t('Age')), h('input.row-input.left', { value: d.age, type: 'number', min: 18, max: 99, oninput: e => { d.age = +e.target.value; } })) }),
          UI.row({ content: h('div.flex1.flex', { style: { alignItems: 'flex-start' } }, h('span.ep-label', t('About me')), h('textarea.row-input', { value: d.bio, maxLength: 500, rows: 3, oninput: e => { d.bio = e.target.value; } })) }),
        ], { head: t('About') }),
        h('div.list-head', t('I am')), seg([{ id: 'f', label: t('Woman') }, { id: 'm', label: t('Man') }, { id: 'x', label: t('Other') }], 'gender'),
        h('div.list-head', { style: { marginTop: '12px' } }, t('Show me')), seg([{ id: 'f', label: t('Women') }, { id: 'm', label: t('Men') }, { id: 'all', label: t('Everyone') }], 'lookingFor'),
        h('div.list-head', { style: { marginTop: '12px' } }, t('Interests')),
        h('div.fl-interests', FLAME_INTERESTS.map(i => h('button.chip' + (d.interests.includes(t(i)) ? '.on' : ''), { onclick: e => {
          const k = t(i);
          const idx = d.interests.indexOf(k);
          if (idx >= 0) d.interests.splice(idx, 1); else if (d.interests.length < 8) d.interests.push(k);
          e.currentTarget.classList.toggle('on', d.interests.includes(k));
        } }, t(i)))),
        !first ? UI.list([UI.row({ title: t('Show me on Flame'), right: UI.switch(d.active !== false, v => { d.active = v; }) })], { foot: t('Turn off to hide your profile from the deck. Your matches stay.') }) : null);
      const save = async () => {
        const res = await NUI.server('flame:save', d);
        if (!res || res.error) return UI.error(res);
        await loadMe();
        if (first) start(); else { p.stack.pop(); renderProfile(); }
      };
      return p;
    };

    /* ----------------------------------------------------------- deck */
    const deckView = v => {
      v.classList.add('fl-deck-view');
      const head = h('div.fl-head', h('span.fl-logo', { html: APP_ICONS.flame.svg }), h('b', 'flame'));
      const cards = h('div.fl-cards');
      const btn = (cls, glyph, size, fn) => h('button.fl-btn.' + cls, { html: iconHTML(glyph, size), onclick: fn });
      const buttons = h('div.fl-buttons',
        btn('rewind', 'refresh', 22, async () => { await NUI.server('flame:reset'); loadDeck(); UI.toast(t('Passed profiles will show again')); }),
        btn('nope', 'x', 30, () => decide(false)),
        btn('super', 'star-fill', 24, () => decide(true, true)),
        btn('like', 'heart-fill', 30, () => decide(true)),
        btn('boost', 'bolt', 22, () => UI.toast(t('Boost is not available yet'))));
      v.append(head, cards, buttons);

      const cardEl = pr => {
        let pi = 0;
        const photo = h('div.fl-photo');
        const bars = h('div.fl-bars');
        const paintPhoto = () => { swap(photo, pr.photos[pi] ? Media.img(pr.photos[pi]) : null); swap(bars, pr.photos.length > 1 ? pr.photos.map((_, i) => h('i' + (i === pi ? '.on' : ''))) : null); };
        paintPhoto();
        const c = h('div.fl-card', photo, bars,
          h('div.fl-stamp.like', t('LIKE')), h('div.fl-stamp.nope', t('NOPE')), h('div.fl-stamp.super', t('SUPER')),
          h('div.fl-info',
            pr.superLikedYou ? h('div.fl-super-you', icon('star-fill', '', 12), t('Super liked you')) : null,
            h('div.fl-name', h('b', pr.name), h('span', pr.age)),
            pr.bio ? h('div.fl-bio', pr.bio) : null,
            pr.interests && pr.interests.length ? h('div.fl-tags', pr.interests.slice(0, 5).map(i => h('span', i))) : null));
        c.addEventListener('click', e => {
          if (c.dataset.dragged) return;
          const r = c.getBoundingClientRect();
          if (e.clientX - r.left > r.width / 2) pi = Math.min(pr.photos.length - 1, pi + 1); else pi = Math.max(0, pi - 1);
          paintPhoto();
        });
        // drag to swipe
        let sx = 0, sy = 0, dx = 0, dy = 0, dragging = false;
        c.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; dragging = true; dx = dy = 0; c.style.transition = 'none'; delete c.dataset.dragged; c.setPointerCapture(e.pointerId); });
        c.addEventListener('pointermove', e => {
          if (!dragging) return;
          const s = OSScale();
          dx = (e.clientX - sx) / s; dy = (e.clientY - sy) / s;
          if (Math.abs(dx) + Math.abs(dy) > 6) c.dataset.dragged = '1';
          c.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)`;
          c.style.setProperty('--like', clamp(dx / 110, 0, 1));
          c.style.setProperty('--nope', clamp(-dx / 110, 0, 1));
          c.style.setProperty('--super', clamp(-dy / 130, 0, 1) * (Math.abs(dx) < 60 ? 1 : 0));
        });
        const end = () => {
          if (!dragging) return;
          dragging = false;
          c.style.transition = '';
          if (dx > 110) decide(true);
          else if (dx < -110) decide(false);
          else if (dy < -130 && Math.abs(dx) < 60) decide(true, true);
          else { c.style.transform = ''; c.style.setProperty('--like', 0); c.style.setProperty('--nope', 0); c.style.setProperty('--super', 0); }
          setTimeout(() => delete c.dataset.dragged, 50);
        };
        c.addEventListener('pointerup', end);
        c.addEventListener('pointercancel', end);
        return c;
      };

      const render = () => {
        if (!deck.length) {
          swap(cards, h('div.fl-empty', h('div.fl-radar', h('i'), h('i'), h('i'), UI.avatar(me ? me.name : '', me && me.photos[0], 90)), h('b', t('No more people around you')), h('span', t('Come back later or change who you want to see.'))));
          buttons.classList.add('disabled');
          return;
        }
        buttons.classList.remove('disabled');
        swap(cards, deck.slice(0, 3).reverse().map(cardEl));
      };

      const decide = async (liked, superLike) => {
        const pr = deck[0];
        if (!pr) return;
        const c = cards.lastChild;
        if (c) {
          c.style.transition = 'transform .45s ease, opacity .45s';
          c.style.transform = superLike ? 'translate(0, -900px)' : `translate(${liked ? 600 : -600}px, 60px) rotate(${liked ? 28 : -28}deg)`;
          c.style.setProperty(superLike ? '--super' : liked ? '--like' : '--nope', 1);
          c.style.opacity = '0';
        }
        deck.shift();
        setTimeout(render, 300);
        const res = await NUI.server('flame:swipe', { id: pr.id, liked, super: !!superLike });
        if (res && res.match) showMatch(res.profile, res.matchId);
        if (deck.length < 3) loadDeck(true);
      };

      v.render = render;
      render();
    };

    const loadDeck = async (append) => {
      const list = await NUI.server('flame:deck');
      const fresh = Array.isArray(list) ? list : [];
      deck = append ? deck.concat(fresh.filter(x => !deck.some(d => d.id === x.id))) : fresh;
      if (views.deck) views.deck.render();
    };

    const showMatch = (pr, matchId) => {
      Sound.ui('match');
      const el2 = h('div.fl-match',
        h('div.fl-match-title', t('It’s a Match!')),
        h('div.fl-match-sub', t('You and {name} liked each other.', { name: pr.name })),
        h('div.fl-match-pics', UI.avatar(me.name, me.photos[0], 120), UI.avatar(pr.name, pr.photos[0], 120)),
        h('button.btn', { onclick: () => { el2.remove(); switchTab('matches'); stacks.matches.push(chatPage({ id: matchId, profile: pr })); } }, t('Send a message')),
        h('button.btn.plain', { style: { color: '#fff' }, onclick: () => el2.remove() }, t('Keep swiping')));
      UI.layer().appendChild(el2);
    };

    /* -------------------------------------------------------- matches */
    const matchesPage = () => {
      const p = UI.page({ title: t('Matches'), large: true, tabbar: true });
      const load = async () => {
        const list = await NUI.server('flame:matches');
        const items = Array.isArray(list) ? list : [];
        const fresh = items.filter(m => !m.lastMessage);
        const convs = items.filter(m => m.lastMessage);
        swap(p.body,
          !items.length ? UI.empty('heart', t('No matches yet'), t('Keep swiping – your matches will show up here.')) : null,
          fresh.length ? [h('div.list-head', t('New Matches')), h('div.fl-new', fresh.map(m => h('div', { onclick: () => p.stack.push(chatPage(m)) }, UI.avatar(m.profile.name, m.profile.photos[0], 72), h('span', m.profile.name))))] : null,
          convs.length ? [h('div.list-head', t('Messages')), h('div.conv-list', convs.map(m => h('div.conv', { onclick: () => p.stack.push(chatPage(m)) }, h('i.dot'), UI.avatar(m.profile.name, m.profile.photos[0], 52),
            h('div.conv-main', h('div.conv-top', h('b', m.profile.name), h('span', Fmt.day(m.lastAt)), icon('chevron-right', 'chev', 12)), h('div.conv-text', m.lastMessage)))))] : null);
      };
      p.reload = load;
      load();
      return p;
    };

    const chatPage = m => {
      let messages = [];
      const p = UI.page({ back: true, backLabel: '', title: m.profile.name, solid: true, className: 'chat',
        right: [{ icon: 'more-circle', onClick: () => UI.actions({ options: [
          { label: t('View profile'), onClick: () => showProfile(m.profile) },
          { label: t('Unmatch'), destructive: true, onClick: async () => { if (await UI.confirm(t('Unmatch'), t('You will no longer see each other.'), t('Unmatch'), true)) { await NUI.server('flame:unmatch', { id: m.id }); p.stack.pop(); } } },
        ] }) }] });
      const list = h('div.bubbles');
      p.body.appendChild(list);
      const render = () => {
        swap(list, !messages.length ? h('div.chat-empty', UI.avatar(m.profile.name, m.profile.photos[0], 96), h('b', t('You matched with {name}', { name: m.profile.name })), h('span', t('Say hi! 👋'))) : null,
          messages.map((x, i) => [
            !messages[i - 1] || x.createdAt - messages[i - 1].createdAt > 900 ? h('div.b-stamp', Fmt.stamp(x.createdAt)) : null,
            h('div.b-row' + (x.mine ? '.out' : '.in'), h('div.bubble.tail' + (x.mine ? '.out.flame' : '.in'), h('div.b-text', x.content))),
          ]));
        requestAnimationFrame(() => { p.scroll.scrollTop = p.scroll.scrollHeight; });
      };
      const input = h('textarea.cmp-input', { rows: 1, placeholder: t('Type a message'), maxLength: 1000 });
      const send = async () => {
        const content = input.value.trim();
        if (!content) return;
        input.value = '';
        const res = await NUI.server('flame:send', { id: m.id, content });
        if (!res || res.error) { UI.error(res); input.value = content; return; }
        messages.push(res); render(); Sound.ui('send');
      };
      input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
      p.el.appendChild(h('div.composer', h('div.cmp-row', h('div.cmp-field', input, h('button.cmp-send.show.flame', { html: iconHTML('arrow-up', 20), onclick: send })))));
      p.el.classList.add('has-composer');
      const off = Bus.on('flame:message', d => { if (d.matchId === m.id) { messages.push(d.message); render(); Sound.ui('receive'); } });
      p.onShow = () => { Flame.openMatch = m.id; };
      p.onDestroy = () => { off(); Flame.openMatch = null; };
      Flame.openMatch = m.id;
      NUI.server('flame:messages', { id: m.id }).then(res => { messages = Array.isArray(res) ? res : []; render(); });
      render();
      return p;
    };

    const showProfile = pr => UI.sheet({ title: pr.name, content: body => {
      body.append(h('div.fl-profile', pr.photos.map(u => Media.img(u)), h('div.p16', h('h2', `${pr.name}, ${pr.age}`), h('p', pr.bio || ''), h('div.fl-tags.light', (pr.interests || []).map(i => h('span', i))))));
    } });

    /* ------------------------------------------------------- my profile */
    let profileView = null;
    const renderProfile = () => {
      if (!profileView || !me) return;
      swap(profileView.body,
        h('div.fl-me', UI.avatar(me.name, me.photos[0], 120), h('h2', `${me.name}, ${me.age}`), h('span', me.active === false ? t('Hidden from the deck') : t('Visible on Flame')),
          h('div.fl-me-actions',
            h('button', { onclick: () => profileView.stack.push(editPage(false)) }, h('span', { html: iconHTML('edit', 22) }), t('Edit')),
            h('button', { onclick: () => showProfile(me) }, h('span', { html: iconHTML('eye', 22) }), t('Preview')))),
        h('div.fl-gold', h('b', 'Flame Gold'), h('span', t('See who likes you and get unlimited likes.')), h('button.btn.small', { onclick: () => UI.toast(t('Coming soon')) }, t('Learn more'))));
    };
    const profilePage = () => {
      const p = UI.page({ title: t('Profile'), large: true, tabbar: true });
      profileView = p;
      p.reload = renderProfile;
      renderProfile();
      return p;
    };

    /* ------------------------------------------------------------ tabs */
    const switchTab = id => {
      tab = id;
      tabbar.set(id);
      Object.keys(views).forEach(k => views[k].classList.toggle('hidden', k !== id));
      if (!views[id]) {
        const v = views[id] = h('div.tab-view');
        root.appendChild(v);
        if (id === 'deck') deckView(v);
        else { stacks[id] = new UI.Stack(v); stacks[id].push(id === 'matches' ? matchesPage() : profilePage(), false); }
      } else if (stacks[id] && stacks[id].top.reload) stacks[id].top.reload();
    };

    const loadMe = async () => { const res = await NUI.server('flame:me'); me = res && res.profile ? res.profile : null; };
    const start = async () => {
      clear(root);
      Object.keys(views).forEach(k => delete views[k]);
      Object.keys(stacks).forEach(k => delete stacks[k]);
      if (tabbar) { tabbar.remove(); tabbar = null; }
      await loadMe();
      if (!me) {
        const v = h('div.tab-view');
        root.appendChild(v);
        const st = new UI.Stack(v);
        const welcome = UI.page({ noNav: true, plain: true, className: 'fl-welcome' });
        welcome.body.append(h('div.fl-hello', h('span.fl-logo.big', { html: APP_ICONS.flame.svg }), h('h1', 'flame'), h('p', t('Swipe right to like, left to pass. When you both like each other, it’s a match.')),
          h('button.btn', { onclick: () => st.push(editPage(true)) }, t('Create profile'))));
        st.push(welcome, false);
        return;
      }
      tabbar = UI.tabbar([
        { id: 'deck', label: t('Discover'), icon: 'flame' },
        { id: 'matches', label: t('Matches'), icon: 'chat' },
        { id: 'profile', label: t('Profile'), icon: 'person-circle' },
      ], 'deck', id => switchTab(id));
      tabbar.classList.add('flame-tabbar');
      el.appendChild(tabbar);
      switchTab('deck');
      loadDeck();
    };
    start();
    const off = Bus.on('flame:match', d => { if (me) showMatch(d.profile, d.id); });
    return {
      resume: prm => { if (prm && prm.match && tabbar) { switchTab('matches'); } },
      destroy: off,
    };
  },
});

const Flame = { openMatch: null };

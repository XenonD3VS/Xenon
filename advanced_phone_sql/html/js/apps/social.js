'use strict';
/* ==========================================================================
   Social – one engine, three apps:
   Chirp (micro blogging), Pixly (photos + stories), Vibe (full screen feed)
   ========================================================================== */

const SOCIAL_BRAND = {
  chirp: { name: 'Chirp', color: '#1d9bf0', tagline: 'See what’s happening in the city right now.' },
  pixly: { name: 'Pixly', color: '#c13584', tagline: 'Share photos and stories with your friends.' },
  vibe: { name: 'Vibe', color: '#ff3d6e', tagline: 'Watch, create and share moments.' },
};

function makeSocialApp(app) {
  const B = SOCIAL_BRAND[app];
  const api = (name, data) => NUI.server('social:' + name, Object.assign({ app }, data || {}));

  return {
    id: app,
    name: B.name,
    statusBar: app === 'vibe' ? 'light' : 'auto',
    suppress: () => false,
    create(el, params) {
      el.classList.add('social-app', 'social-' + app);
      if (app === 'vibe') el.classList.add('dark');
      const S = { me: null, owned: [] };
      const root = h('div.app-root');
      el.appendChild(root);
      let tabbar = null;
      const stacks = {};
      const views = {};
      let tab = 'home';

      const verified = a => a && a.verified ? h('span.verified', { html: iconHTML('verified', 15) }) : null;
      const handle = a => '@' + (a ? a.username : '');
      const avatar = (a, size) => UI.avatar(a ? a.displayName || a.username : '', a && a.avatar, size, a && a.username);
      const top = () => stacks[tab];

      /* ======================================================== actions */
      const like = async (post, paint) => {
        const target = post.repost || post;
        target.liked = !target.liked;
        target.likes += target.liked ? 1 : -1;
        paint && paint();
        const res = await api('like', { id: target.id });
        if (!res || res.error) { target.liked = !target.liked; target.likes += target.liked ? 1 : -1; paint && paint(); if (res && res.error === 'no_account') UI.error(res); return; }
        target.likes = res.likes; target.liked = res.liked;
        paint && paint();
      };
      const repost = async (post, paint) => {
        const target = post.repost || post;
        const res = await api('repost', { id: target.id });
        if (!res || res.error) return UI.error(res);
        target.reposted = res.reposted; target.reposts = res.reposts;
        paint && paint();
        UI.toast(res.reposted ? t('Reposted') : t('Repost removed'));
      };
      const remove = async (post, after) => {
        if (!(await UI.confirm(t('Delete post?'), t('This can’t be undone.'), t('Delete'), true))) return;
        if (await api('delete', { id: post.id })) { after && after(); UI.toast(t('Post deleted')); }
      };
      const share = post => {
        const target = post.repost || post;
        UI.actions({ title: t('Share'), options: [
          { label: t('Send in Messages'), onClick: () => OS.openApp('messages', { share: true, draft: `${B.name} · @${target.author.username}: ${target.content || ''}`.trim() }) },
          target.media && target.media[0] ? { label: t('Save to Photos'), onClick: async () => { await NUI.server('photos:save', { url: target.media[0].url, kind: 'shared' }); UI.hud(t('Saved'), 'check'); } } : null,
          target.mine ? { label: t('Delete'), destructive: true, onClick: () => remove(target, () => reloadAll()) } : null,
        ] });
      };
      const more = (post, after) => UI.actions({ options: [
        { label: t('Copy text'), onClick: () => { copyText(post.content || ''); UI.toast(t('Copied')); } },
        { label: t('View profile'), onClick: () => openProfile(post.author.id) },
        post.mine ? { label: t('Delete'), destructive: true, onClick: () => remove(post, after) } : null,
      ] });

      const reloadAll = () => Object.values(stacks).forEach(s => s.pages.forEach(p => p.reload && p.reload()));

      /* ======================================================= composer */
      const compose = (opts = {}) => {
        const data = { content: opts.prefill || '', media: [], story: !!opts.story };
        const max = app === 'chirp' ? (OS.config.chirpMax || 280) : 2200;
        const needsMedia = app !== 'chirp' && !opts.replyTo;
        UI.sheet({
          title: opts.replyTo ? t('Reply') : opts.story ? t('New Story') : app === 'chirp' ? '' : t('New Post'),
          right: { label: opts.replyTo ? t('Reply') : t('Post'), bold: true, onClick: () => submit() },
          content: (body, sheetApi) => {
            body.classList.add('compose-sheet');
            const ta = h('textarea.compose-text', { placeholder: opts.replyTo ? t('Post your reply') : app === 'chirp' ? t('What’s happening?') : t('Write a caption…'), maxLength: max });
            ta.value = data.content;
            const counter = h('span.compose-count');
            const mediaWrap = h('div.compose-media');
            const paint = () => {
              const left = max - ta.value.length;
              counter.textContent = app === 'chirp' ? String(left) : '';
              counter.classList.toggle('warn', left < 20);
              swap(mediaWrap, data.media.map((m, i) => h('div.cm-item', Media.img(m.url), h('button', { html: iconHTML('x', 12), onclick: () => { data.media.splice(i, 1); paint(); } }))),
                needsMedia && !data.media.length ? h('button.cm-add', { onclick: addPhoto }, icon('photo', '', 30), h('span', t('Add photo'))) : null);
            };
            const addPhoto = async () => {
              const urls = await UI.pickPhoto({ multiple: !data.story, max: 4 - data.media.length });
              (Array.isArray(urls) ? urls : urls ? [urls] : []).forEach(u => data.media.push({ type: 'image', url: u }));
              paint();
            };
            ta.addEventListener('input', () => { data.content = ta.value; paint(); });
            body.append(
              h('div.compose-row', avatar(S.me, 42), h('div.flex1', opts.replyTo ? h('div.compose-replying', t('Replying to {u}', { u: handle(opts.replyTo.author) })) : null, ta)),
              mediaWrap,
              h('div.compose-tools',
                h('button', { html: iconHTML('photo', 22), onclick: addPhoto }),
                h('button', { html: iconHTML('camera', 22), onclick: () => { sheetApi.close(); Camera.pickOnce(url => { OS.openApp(app); if (url) { setTimeout(() => compose(Object.assign({}, opts, { prefill: data.content, mediaUrl: url })), 300); } }); } }),
                OS.config.allowExternal ? h('button', { html: iconHTML('globe', 22), onclick: async () => {
                  const url = await UI.prompt(t('Media link'), t('Direct link to an image or .mp4 video'), { placeholder: 'https://' });
                  if (url && /^https?:\/\//.test(url)) { data.media.push({ type: /\.(mp4|webm)(\?|$)/i.test(url) ? 'video' : 'image', url }); paint(); }
                } }) : null,
                app === 'pixly' && !opts.replyTo ? h('button.compose-story' + (data.story ? '.on' : ''), { onclick: e => { data.story = !data.story; e.currentTarget.classList.toggle('on', data.story); sheetApi.setTitle(data.story ? t('New Story') : t('New Post')); } }, t('Story')) : null,
                h('span.flex1'), counter));
            if (opts.mediaUrl) data.media.push({ type: 'image', url: opts.mediaUrl });
            paint();
            setTimeout(() => ta.focus(), 400);
            const submit = async () => {
              if (needsMedia && !data.media.length) { UI.error('media_required'); return; }
              if (!data.content.trim() && !data.media.length) return;
              const res = await api('post', { content: data.content.trim(), media: data.media, replyTo: opts.replyTo && opts.replyTo.id, kind: data.story ? 'story' : undefined });
              if (!res || res.error) { UI.error(res); return; }
              Sound.ui('send');
              sheetApi.close();
              opts.onDone ? opts.onDone(res) : reloadAll();
            };
          },
        });
      };

      /* ==================================================== post views */
      const mediaGrid = (media, onOpen) => {
        if (!media || !media.length) return null;
        return h('div.post-media.n' + Math.min(4, media.length), media.slice(0, 4).map((m, i) => h('div', { onclick: e => { e.stopPropagation(); onOpen ? onOpen(i) : Viewer.open(media.map(x => x.url), i); } },
          m.type === 'video' ? h('video', { src: m.url, muted: true, loop: true, autoplay: true, playsinline: true }) : Media.img(m.url))));
      };

      /* Chirp style */
      const chirpPost = (post, opts = {}) => {
        const rp = post.repost;
        const p = rp || post;
        const el2 = h('div.chirp' + (opts.big ? '.big' : ''), { onclick: () => !opts.big && openThread(p) });
        const paint = () => {
          const act = (glyph, n, cls, fn) => h('button.ca' + (cls ? '.' + cls : ''), { onclick: e => { e.stopPropagation(); fn(); } }, icon(glyph, '', 17), n ? h('span', Fmt.compact(n)) : null);
          swap(el2,
            rp ? h('div.chirp-rp', icon('repeat', '', 13), t('{name} reposted', { name: post.mine ? t('You') : post.author.displayName })) : null,
            h('div.chirp-body',
              h('div.chirp-av', { onclick: e => { e.stopPropagation(); openProfile(p.author.id); } }, avatar(p.author, 42)),
              h('div.chirp-main',
                h('div.chirp-head', h('b', p.author.displayName), verified(p.author), h('span', handle(p.author)), opts.big ? null : h('span', '· ' + Fmt.ago(p.createdAt)), h('button.chirp-more', { html: iconHTML('more', 16), onclick: e => { e.stopPropagation(); more(p, () => reloadAll()); } })),
                p.replyTo && !opts.big && !opts.inThread ? h('div.chirp-replying', t('Replying')) : null,
                p.content ? h('div.chirp-text', richText(p.content, { onTag: tag => openSearch('#' + tag), onMention: u => openProfile(null, u) })) : null,
                mediaGrid(p.media),
                opts.big ? h('div.chirp-stamp', Fmt.date(p.createdAt).toLocaleString(Fmt.cfg.dateLocale, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short', year: 'numeric' }), ' · ', h('b', Fmt.compact(p.views || 0)), ' ' + t('Views')) : null,
                h('div.chirp-actions',
                  act('chat', p.replies, '', () => compose({ replyTo: p, onDone: () => opts.onReply ? opts.onReply() : openThread(p) })),
                  act('repeat', p.reposts, p.reposted ? 'rp-on' : '', () => repost(p, paint)),
                  act(p.liked ? 'heart-fill' : 'heart', p.likes, p.liked ? 'like-on' : '', () => like(p, paint)),
                  act('chart', p.views, '', () => {}),
                  act('share', 0, '', () => share(p))))));
        };
        paint();
        return el2;
      };

      /* Pixly style */
      const pixlyPost = (post) => {
        const p = post.repost || post;
        const el2 = h('div.pix');
        const heart = h('div.pix-heart', { html: iconHTML('heart-fill', 90) });
        let idx = 0;
        const paint = () => {
          const m = p.media || [];
          const mediaBox = h('div.pix-media' + (m.length ? '' : '.text'), { style: m.length ? null : { '--tint': `hsl(${hashStr(String(p.id)) % 360},62%,52%)` }, ondblclick: () => { if (!p.liked) like(p, paint); heart.classList.remove('go'); void heart.offsetWidth; heart.classList.add('go'); } },
            m[idx] ? (m[idx].type === 'video' ? h('video', { src: m[idx].url, muted: true, loop: true, autoplay: true, playsinline: true }) : Media.img(m[idx].url)) : h('p', p.content),
            heart,
            m.length > 1 ? h('div.pix-count', `${idx + 1}/${m.length}`) : null);
          UI.onSwipe(mediaBox, { left: () => { if (idx < m.length - 1) { idx++; paint(); } }, right: () => { if (idx > 0) { idx--; paint(); } } });
          swap(el2,
            h('div.pix-head', h('div.pix-av', { onclick: () => openProfile(p.author.id) }, avatar(p.author, 34)), h('b', { onclick: () => openProfile(p.author.id) }, p.author.username), verified(p.author), h('span.flex1'), h('button', { html: iconHTML('more', 18), onclick: () => more(p, () => reloadAll()) })),
            mediaBox,
            m.length > 1 ? h('div.pix-dots', m.map((_, i) => h('i' + (i === idx ? '.on' : '')))) : null,
            h('div.pix-actions',
              h('button' + (p.liked ? '.like-on' : ''), { html: iconHTML(p.liked ? 'heart-fill' : 'heart', 26), onclick: () => like(p, paint) }),
              h('button', { html: iconHTML('chat', 25), onclick: () => comments(p, paint) }),
              h('button', { html: iconHTML('paperplane', 24), onclick: () => share(p) }),
              h('span.flex1'),
              h('button', { html: iconHTML('bookmark', 24), onclick: async () => { if (!m[idx]) return; await NUI.server('photos:save', { url: m[idx].url, kind: 'shared' }); UI.hud(t('Saved to Photos'), 'bookmark'); } })),
            h('div.pix-likes', t('{n} likes', { n: Fmt.num(p.likes) })),
            p.content && m.length ? h('div.pix-caption', h('b', p.author.username), ' ', richText(p.content, { onTag: tag => openSearch('#' + tag), onMention: u => openProfile(null, u) })) : null,
            p.replies ? h('button.pix-comments', { onclick: () => comments(p, paint) }, t('View all {n} comments', { n: p.replies })) : null,
            h('div.pix-time', Fmt.ago(p.createdAt)));
        };
        paint();
        return el2;
      };

      /* Vibe style – full screen item */
      const vibeItem = (post) => {
        const p = post.repost || post;
        const el2 = h('div.vibe-item');
        const heart = h('div.pix-heart', { html: iconHTML('heart-fill', 110) });
        const paint = () => {
          const m = (p.media || [])[0];
          swap(el2,
            h('div.vibe-media', { ondblclick: () => { if (!p.liked) like(p, paint); heart.classList.remove('go'); void heart.offsetWidth; heart.classList.add('go'); } },
              m ? (m.type === 'video' ? h('video', { src: m.url, loop: true, autoplay: true, playsinline: true, muted: true }) : Media.img(m.url)) : null, heart),
            h('div.vibe-shade'),
            h('div.vibe-side',
              h('div.vibe-av', { onclick: () => openProfile(p.author.id) }, avatar(p.author, 48), !p.mine ? h('span', { html: iconHTML('plus', 12) }) : null),
              h('button' + (p.liked ? '.like-on' : ''), { onclick: () => like(p, paint) }, h('span', { html: iconHTML('heart-fill', 34) }), Fmt.compact(p.likes)),
              h('button', { onclick: () => comments(p, paint) }, h('span', { html: iconHTML('bubble', 32) }), Fmt.compact(p.replies)),
              h('button', { onclick: () => share(p) }, h('span', { html: iconHTML('share', 30) }), t('Share'))),
            h('div.vibe-info',
              h('b', { onclick: () => openProfile(p.author.id) }, '@' + p.author.username, verified(p.author)),
              p.content ? h('div', richText(p.content, { onTag: tag => openSearch('#' + tag), onMention: u => openProfile(null, u) })) : null,
              h('div.vibe-sound', icon('note-fill', '', 13), t('original sound – {u}', { u: p.author.username }))));
        };
        paint();
        return el2;
      };

      /* comments sheet (pixly / vibe) */
      const comments = (post, repaint) => {
        UI.sheet({ title: t('Comments'), half: app === 'vibe', content: async (body, sheetApi) => {
          body.classList.add('comments-sheet');
          const list = h('div.cm-list', UI.spinner());
          const input = h('input.cm-input', { placeholder: t('Add a comment…'), maxLength: 500 });
          const send = async () => {
            const content = input.value.trim();
            if (!content) return;
            input.value = '';
            const res = await api('post', { content, replyTo: post.id });
            if (!res || res.error) { UI.error(res); return; }
            post.replies++; repaint && repaint();
            load();
          };
          input.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
          body.append(list, h('div.cm-bar', avatar(S.me, 32), input, h('button', { onclick: send }, t('Post'))));
          const load = async () => {
            const res = await api('thread', { id: post.id });
            const replies = res && res.replies ? res.replies : [];
            swap(list, replies.length ? replies.map(r => h('div.cm-row',
              h('div', { onclick: () => { sheetApi.close(); openProfile(r.author.id); } }, avatar(r.author, 34)),
              h('div.flex1', h('div.cm-head', h('b', r.author.username), verified(r.author), h('span', Fmt.ago(r.createdAt))), h('div.cm-text', richText(r.content || ''))),
              h('button.cm-like' + (r.liked ? '.like-on' : ''), { onclick: e => { const btn = e.currentTarget; like(r, () => { btn.className = 'cm-like' + (r.liked ? ' like-on' : ''); btn.innerHTML = iconHTML(r.liked ? 'heart-fill' : 'heart', 14) + (r.likes ? `<span>${r.likes}</span>` : ''); }); } }, h('span', { html: iconHTML(r.liked ? 'heart-fill' : 'heart', 14) }), r.likes ? h('span', r.likes) : null))) : h('div.cm-empty', h('b', t('No comments yet')), h('span', t('Start the conversation.'))));
          };
          load();
          setTimeout(() => input.focus(), 400);
        } });
      };

      /* ======================================================= pages */
      const feedPage = () => {
        let feedTab = 'all';
        let posts = null;
        let loading = false;
        let more = true;
        let p;
        if (app === 'chirp') {
          p = UI.page({ title: '', tabbar: true, className: 'chirp-feed', left: [h('div.nav-av', { onclick: () => switchTab('profile') }, avatar(S.me, 30))] });
          p.titleEl.innerHTML = '';
          p.titleEl.appendChild(h('span.chirp-logo', { html: APP_ICONS.chirp.svg }));
          const seg = h('div.chirp-tabs', h('button.on', { onclick: e => setTab('all', e) }, t('For you')), h('button', { onclick: e => setTab('following', e) }, t('Following')));
          p.scroll.prepend(seg);
          const setTab = (v, e) => { feedTab = v; $$('button', seg).forEach(b => b.classList.toggle('on', b === e.currentTarget)); posts = null; more = true; load(); };
          p.el.appendChild(h('button.fab', { html: iconHTML('plus', 28), onclick: () => compose() }));
        } else if (app === 'pixly') {
          p = UI.page({ title: '', tabbar: true, className: 'pixly-feed', solid: true, right: [{ icon: 'heart', onClick: () => switchTab('activity') }, { icon: 'paperplane', onClick: () => OS.openApp('messages') }] });
          p.titleEl.innerHTML = '';
          p.leftEl.appendChild(h('span.pixly-logo', 'Pixly'));
        } else {
          p = UI.page({ noNav: true, tabbar: true, className: 'vibe-feed' });
          p.el.appendChild(h('div.vibe-top', h('button', { onclick: e => { feedTab = 'following'; e.currentTarget.classList.add('on'); e.currentTarget.nextSibling.classList.remove('on'); posts = null; more = true; load(); } }, t('Following')), h('button.on', { onclick: e => { feedTab = 'all'; e.currentTarget.classList.add('on'); e.currentTarget.previousSibling.classList.remove('on'); posts = null; more = true; load(); } }, t('For You'))));
        }
        const storiesBar = app === 'pixly' ? h('div.stories') : null;
        if (storiesBar) p.body.before(storiesBar);
        const render = () => {
          if (!posts) { swap(p.body, UI.spinner()); return; }
          if (!posts.length) {
            swap(p.body, UI.empty(app === 'chirp' ? 'chat' : 'photo', t('Nothing here yet'), feedTab === 'following' ? t('Follow people to see their posts here.') : t('Be the first to post something.'), { label: t('Create post'), onClick: () => compose() }));
            return;
          }
          swap(p.body, posts.map(x => app === 'chirp' ? chirpPost(x) : app === 'pixly' ? pixlyPost(x) : vibeItem(x)), more ? h('div.feed-more', UI.spinner()) : null);
        };
        const load = async (append) => {
          if (loading) return;
          loading = true;
          const res = await api('feed', { tab: feedTab, before: append && posts && posts.length ? posts[posts.length - 1].id : undefined });
          loading = false;
          const list = Array.isArray(res) ? res : [];
          more = list.length >= 20;
          posts = append ? (posts || []).concat(list) : list;
          render();
          if (storiesBar && !append) loadStories();
        };
        const loadStories = async () => {
          const groups = await api('stories') || [];
          const mineGroup = groups.find(g => g.mine);
          swap(storiesBar,
            h('div.story', { onclick: () => (mineGroup ? openStories(groups, groups.indexOf(mineGroup)) : compose({ story: true })) },
              h('div.story-ring' + (mineGroup ? '' : '.none'), avatar(S.me, 62), !mineGroup ? h('span.story-add', { html: iconHTML('plus', 12) }) : null), h('span', t('Your story'))),
            groups.filter(g => !g.mine).map(g => h('div.story', { onclick: () => openStories(groups, groups.indexOf(g)) }, h('div.story-ring', avatar(g.author, 62)), h('span', g.author.username))));
        };
        p.scroll.addEventListener('scroll', () => {
          if (more && !loading && p.scroll.scrollTop + p.scroll.clientHeight > p.scroll.scrollHeight - 500) load(true);
        }, { passive: true });
        p.reload = () => load();
        load();
        render();
        return p;
      };

      /* stories viewer */
      const openStories = (groups, gi) => {
        let g = gi, i = 0, timer;
        const bars = h('div.sv-bars');
        const media = h('div.sv-media');
        const headEl = h('div.sv-head');
        const el2 = h('div.story-viewer', bars, headEl, media,
          h('div.sv-tap.left', { onclick: () => prev() }), h('div.sv-tap.right', { onclick: () => next() }));
        const close = () => { clearTimeout(timer); el2.classList.add('out'); setTimeout(() => el2.remove(), 250); };
        const show = () => {
          const group = groups[g];
          const item = group.items[i];
          swap(bars, group.items.map((_, k) => h('i', h('em' + (k < i ? '.done' : k === i ? '.run' : '')))));
          swap(headEl, avatar(group.author, 32), h('b', group.author.username), h('span', Fmt.ago(item.createdAt)), h('span.flex1'),
            group.mine ? h('button', { html: iconHTML('trash', 20), onclick: e => { e.stopPropagation(); remove(item, () => { close(); reloadAll(); }); } }) : null,
            h('button', { html: iconHTML('x', 22), onclick: e => { e.stopPropagation(); close(); } }));
          const m = (item.media || [])[0];
          swap(media, m ? Media.img(m.url) : null, item.content ? h('div.sv-text', item.content) : null);
          clearTimeout(timer);
          timer = setTimeout(next, 5000);
        };
        const next = () => { const group = groups[g]; if (i < group.items.length - 1) i++; else if (g < groups.length - 1) { g++; i = 0; } else return close(); show(); };
        const prev = () => { if (i > 0) i--; else if (g > 0) { g--; i = groups[g].items.length - 1; } show(); };
        UI.onSwipe(el2, { down: close });
        UI.layer().appendChild(el2);
        show();
      };

      /* thread page (chirp) */
      const openThread = post => {
        if (app !== 'chirp') return comments(post);
        const p = UI.page({ back: true, backLabel: '', title: t('Post'), solid: true });
        const load = async () => {
          const res = await api('thread', { id: post.id });
          if (!res || res.error) { swap(p.body, UI.empty('x-circle', t('Post not found'))); return; }
          swap(p.body,
            res.parent ? h('div.thread-parent', chirpPost(res.parent, { inThread: true })) : null,
            chirpPost(res.post, { big: true, onReply: load }),
            h('div.thread-reply', { onclick: () => compose({ replyTo: res.post, onDone: load }) }, avatar(S.me, 32), h('span', t('Post your reply'))),
            res.replies.map(r => chirpPost(r, { inThread: true, onReply: load })));
        };
        p.reload = load;
        load();
        top().push(p);
      };

      /* profile page */
      const openProfile = (id, username, asRoot) => {
        let ptab = 'posts';
        let data = null;
        const p = UI.page({ back: !asRoot, backLabel: '', title: '', transparent: app !== 'pixly', solid: app === 'pixly', tabbar: true, className: 'profile-page' });
        const load = async () => {
          const res = await api('profile', id ? { id, tab: ptab } : { username, tab: ptab });
          if (!res || res.error) { swap(p.body, UI.empty('person', t('Account not found'))); return; }
          data = res;
          id = res.id;
          render();
        };
        const render = () => {
          const a = data;
          if (app === 'pixly') p.setTitle(a.username);
          p.setRight(a.isMe ? [{ icon: 'more-circle', onClick: () => accountMenu() }] : []);
          const statsEl = (n, label, type) => h('button.pf-stat', { onclick: () => type && followList(a, type) }, h('b', Fmt.compact(n)), h('span', label));
          const actionBtn = a.isMe
            ? h('button.pf-btn', { onclick: () => editProfile(a) }, t('Edit profile'))
            : h('button.pf-btn' + (a.following ? '' : '.primary'), { onclick: async () => {
              const res = await api('follow', { id: a.id });
              if (res && !res.error) { a.following = res.following; a.stats.followers = res.followers; if (a.private) load(); else render(); }
            } }, a.following ? t('Following') : a.followsYou ? t('Follow back') : t('Follow'));
          const grid = app !== 'chirp';
          swap(p.body,
            app === 'chirp' ? h('div.pf-banner', a.banner ? Media.img(a.banner) : null) : null,
            h('div.pf-head' + (app === 'chirp' ? '.chirp' : ''),
              h('div.pf-top', avatar(a, app === 'chirp' ? 78 : 86),
                app !== 'chirp' ? h('div.pf-stats', statsEl(a.stats.posts, t('posts')), statsEl(a.stats.followers, t('followers'), 'followers'), statsEl(a.stats.following, t('following'), 'following')) : h('span.flex1'),
                app === 'chirp' ? actionBtn : null),
              h('div.pf-name', a.displayName, verified(a), a.private ? icon('lock-fill', '', 13) : null),
              app === 'chirp' ? h('div.pf-handle', handle(a), a.followsYou ? h('span.pf-follows', t('Follows you')) : null) : null,
              a.bio ? h('div.pf-bio', richText(a.bio, { onTag: tag => openSearch('#' + tag), onMention: u => openProfile(null, u) })) : null,
              app === 'chirp' ? h('div.pf-follow-line', statsEl(a.stats.following, t('Following'), 'following'), statsEl(a.stats.followers, t('Followers'), 'followers')) : null,
              app !== 'chirp' ? h('div.pf-actions', actionBtn, !a.isMe ? h('button.pf-btn', { onclick: () => OS.openApp('messages') }, t('Message')) : null) : null),
            h('div.pf-tabs', (app === 'chirp' ? [['posts', t('Posts')], ['replies', t('Replies')], ['media', t('Media')]] : [['posts', grid ? '' : t('Posts')]]).map(([k, label]) => h('button' + (ptab === k ? '.on' : ''), { onclick: () => { ptab = k; load(); } }, label || h('span', { html: iconHTML('grid', 22) })))),
            a.hidden ? h('div.pf-private', icon('lock', '', 40), h('b', t('This account is private')), h('span', t('Follow this account to see their posts.')))
              : !a.posts.length ? UI.empty(grid ? 'photo' : 'chat', t('No posts yet'))
              : grid ? h('div.grid3.pf-grid', a.posts.map(x => h('div.tile', { onclick: () => openPost(x) }, x.media && x.media[0] ? (x.media[0].type === 'video' ? h('video', { src: x.media[0].url, muted: true }) : Media.img(x.media[0].url)) : null, x.media && x.media.length > 1 ? h('span.tile-multi', { html: iconHTML('layers', 14) }) : null)))
              : a.posts.map(x => chirpPost(x)));
        };
        const openPost = x => {
          const pg = UI.page({ back: true, backLabel: '', title: app === 'pixly' ? t('Posts') : '', solid: app === 'pixly', noNav: app === 'vibe', tabbar: true, className: app === 'vibe' ? 'vibe-feed' : '' });
          pg.body.appendChild(app === 'pixly' ? pixlyPost(x) : vibeItem(x));
          if (app === 'vibe') pg.el.appendChild(h('button.vibe-back', { html: iconHTML('chevron-left', 26), onclick: () => top().pop() }));
          top().push(pg);
        };
        p.reload = load;
        load();
        if (asRoot) return p;
        top().push(p);
        return p;
      };

      const followList = (a, type) => {
        const p = UI.page({ back: true, backLabel: '', title: type === 'followers' ? t('Followers') : t('Following'), solid: true, tabbar: true });
        api('followList', { id: a.id, type }).then(list => {
          list = Array.isArray(list) ? list : [];
          swap(p.body, list.length ? h('div.list.plain', list.map(x => UI.row({ icon: avatar(x, 44), title: h('span', x.displayName, verified(x)), sub: handle(x), onClick: () => openProfile(x.id) }))) : UI.empty('people', t('Nobody here yet')));
        });
        top().push(p);
      };

      const editProfile = a => {
        const data = { displayName: a.displayName, bio: a.bio || '', avatar: a.avatar, banner: a.banner, private: !!a.private };
        let sheet;
        UI.sheet({ title: t('Edit profile'), grouped: true, right: { label: t('Save'), bold: true, onClick: async () => {
          const res = await api('editProfile', data);
          if (!res || res.error) return UI.error(res);
          S.me = Object.assign(S.me || {}, res);
          sheet.close();
          reloadAll();
        } }, content: (body, sheetApi) => {
          sheet = sheetApi;
          const av = h('div.ep-av');
          const paint = () => swap(av, avatar(Object.assign({}, a, { avatar: data.avatar }), 92));
          paint();
          body.append(
            h('div.ep-head', av, h('button.btn.small.gray', { onclick: async () => { const u = await UI.pickPhoto({ title: t('Profile photo') }); if (u) { data.avatar = u; paint(); } } }, t('Change photo')),
              app === 'chirp' ? h('button.btn.small.plain', { onclick: async () => { const u = await UI.pickPhoto({ title: t('Header') }); if (u) { data.banner = u; UI.toast(t('Header updated')); } } }, t('Change header')) : null),
            UI.list([
              UI.row({ content: h('div.flex1.flex', h('span.ep-label', t('Name')), h('input.row-input.left', { value: data.displayName, maxLength: 48, oninput: e => { data.displayName = e.target.value; } })) }),
              UI.row({ content: h('div.flex1.flex', { style: { alignItems: 'flex-start' } }, h('span.ep-label', t('Bio')), h('textarea.row-input', { value: data.bio, maxLength: 300, rows: 3, oninput: e => { data.bio = e.target.value; } })) }),
            ]),
            UI.list([UI.row({ title: t('Private account'), right: UI.switch(data.private, v => { data.private = v; }) })], { foot: t('Only people you approve by following back can see your posts.') }));
        } });
      };

      const accountMenu = () => UI.actions({ title: '@' + (S.me ? S.me.username : ''), options: [
        { label: t('Switch account'), onClick: () => logout(true) },
        { label: t('Log out'), destructive: true, onClick: () => logout() },
        { label: t('Delete account'), destructive: true, onClick: async () => {
          const pw = await UI.prompt(t('Delete account'), t('Enter your password to permanently delete @{u}.', { u: S.me.username }), { type: 'password' });
          if (!pw) return;
          const res = await api('deleteAccount', { password: pw });
          if (res !== true) return UI.error(res);
          start();
        } },
      ] });

      const logout = async () => { await api('logout'); start(); };

      /* search / explore */
      let searchPageRef = null;
      const openSearch = q => { switchTab('search'); if (searchPageRef) searchPageRef.search(q); };
      const searchPage = () => {
        let q = '';
        const p = UI.page({ title: app === 'chirp' ? t('Explore') : '', large: app === 'chirp', tabbar: true, solid: app !== 'chirp', search: { placeholder: t('Search'), onInput: v => { q = v; run(); } } });
        const run = debounce(async () => {
          if (!q) return renderIdle();
          const res = await api('search', { query: q });
          const accs = res && res.accounts || [], posts = res && res.posts || [];
          swap(p.body,
            accs.length ? h('div.list.plain', accs.map(x => UI.row({ icon: avatar(x, 44), title: h('span', x.displayName, verified(x)), sub: handle(x), onClick: () => openProfile(x.id) }))) : null,
            posts.length ? (app === 'chirp' ? posts.map(x => chirpPost(x)) : h('div.grid3', posts.filter(x => x.media).map(x => h('div.tile', { onclick: () => comments(x) }, Media.img(x.media[0].url))))) : null,
            !accs.length && !posts.length ? UI.empty('search', t('No results for “{q}”', { q })) : null);
        }, 300);
        const renderIdle = async () => {
          if (app === 'chirp') {
            const trends = await api('trending') || [];
            swap(p.body, h('div.list-head.big', t('Trending in {city}', { city: OS.config.city || 'Los Santos' })), trends.length ? h('div.trends', trends.map((tr, i) => h('div.trend', { onclick: () => { p.searchInput.value = '#' + tr.tag; q = '#' + tr.tag; run(); } },
              h('small', t('{n} · Trending', { n: i + 1 })), h('b', '#' + tr.tag), h('small', t('{n} posts', { n: tr.count }))))) : UI.empty('hashtag', t('No trends yet'), t('Use #hashtags in your posts.')));
          } else {
            const posts = await api('explore') || [];
            swap(p.body, posts.length ? h('div.explore-grid', posts.map((x, i) => h('div.tile' + (i % 10 === 2 ? '.big' : ''), { onclick: () => comments(x) }, x.media[0].type === 'video' ? h('video', { src: x.media[0].url, muted: true }) : Media.img(x.media[0].url)))) : UI.empty('photo', t('Nothing to explore yet')));
          }
        };
        p.search = v => { p.searchInput.value = v; q = v; run(); };
        p.reload = () => { if (!q) renderIdle(); };
        renderIdle();
        searchPageRef = p;
        return p;
      };

      /* activity */
      const activityPage = () => {
        const p = UI.page({ title: app === 'chirp' ? t('Notifications') : t('Activity'), large: true, tabbar: true });
        const load = async () => {
          const list = await api('activity') || [];
          tabbar && tabbar.badge('activity', 0);
          const text = a => ({ like: t('liked your post'), reply: t('replied to your post'), repost: t('reposted your post'), follow: t('started following you'), mention: t('mentioned you') }[a.type] || '');
          swap(p.body, list.length ? h('div.activity', list.map(a => h('div.act-row', { onclick: () => a.post ? (app === 'chirp' ? openThread(a.post) : comments(a.post)) : openProfile(a.from.id) },
            h('div.act-ic.' + a.type, { html: iconHTML({ like: 'heart-fill', reply: 'chat', repost: 'repeat', follow: 'person-fill', mention: 'at' }[a.type] || 'bell', 14) }),
            avatar(a.from, 40),
            h('div.flex1', h('b', a.from.username), ' ' + text(a), h('span.act-time', ' ' + Fmt.ago(a.createdAt)), a.post && a.post.content ? h('div.act-snippet', a.post.content) : null),
            a.post && a.post.media && a.post.media[0] ? h('div.act-thumb', Media.img(a.post.media[0].url)) : null))) : UI.empty('bell', t('No activity yet'), t('Likes, replies and new followers will show up here.')));
        };
        p.reload = load;
        load();
        return p;
      };

      /* ======================================================= auth */
      const authPage = () => {
        let mode = S.owned.length ? 'switch' : 'welcome';
        const p = UI.page({ noNav: true, plain: true, className: 'social-auth' });
        const render = () => {
          const logo = h('div.sa-logo', appIcon(app, 'xl'));
          if (mode === 'welcome' || mode === 'switch') {
            swap(p.body, h('div.sa-wrap', logo, h('h1', B.name), h('p', t(B.tagline)),
              mode === 'switch' ? h('div.sa-owned', S.owned.map(a => h('button.sa-acc', { onclick: () => { mode = 'login'; render(); setTimeout(() => { const u = $('input', p.body); if (u) { u.value = a.username; $$('input', p.body)[1].focus(); } }, 50); } }, avatar(a, 40), h('div.flex1', h('b', a.displayName), h('span', handle(a))), icon('chevron-right', 'chev', 12)))) : null,
              h('div.sa-btns', h('button.btn', { style: { background: B.color }, onclick: () => { mode = 'register'; render(); } }, t('Create account')), h('button.btn.gray', { onclick: () => { mode = 'login'; render(); } }, t('Log in')))));
            return;
          }
          const data = {};
          const field = (key, ph, type) => h('input.input', { placeholder: ph, type: type || 'text', maxLength: 48, oninput: e => { data[key] = e.target.value; } });
          const submit = async () => {
            const res = await api(mode === 'register' ? 'register' : 'login', data);
            if (!res || res.error) return UI.error(res);
            start();
          };
          swap(p.body, h('div.sa-wrap.form', h('button.sa-back', { onclick: () => { mode = S.owned.length ? 'switch' : 'welcome'; render(); } }, icon('chevron-left', '', 20), t('Back')), logo,
            h('h1', mode === 'register' ? t('Create your account') : t('Log in to {app}', { app: B.name })),
            mode === 'register' ? field('displayName', t('Name')) : null,
            field('username', t('Username')),
            field('password', t('Password'), 'password'),
            h('button.btn', { style: { background: B.color, marginTop: '10px' }, onclick: submit }, mode === 'register' ? t('Sign up') : t('Log in')),
            mode === 'register' ? h('p.sa-note', t('Usernames: 3–20 characters, letters, numbers, dots and underscores.')) : null));
        };
        render();
        return p;
      };

      /* ======================================================= tabs */
      const switchTab = id => {
        if (!tabbar) return;
        if (id === 'create') { compose(); return; }
        tab = id;
        tabbar.set(id);
        Object.keys(views).forEach(k => views[k].classList.toggle('hidden', k !== id));
        if (!views[id]) {
          const v = views[id] = h('div.tab-view');
          root.appendChild(v);
          stacks[id] = new UI.Stack(v);
          stacks[id].push(id === 'home' ? feedPage() : id === 'search' ? searchPage() : id === 'activity' ? activityPage() : openProfile(S.me.id, null, true), false);
        } else if (stacks[id].top.reload) stacks[id].top.reload();
      };

      const start = async () => {
        clear(root);
        if (tabbar) { tabbar.remove(); tabbar = null; }
        Object.keys(views).forEach(k => delete views[k]);
        Object.keys(stacks).forEach(k => delete stacks[k]);
        searchPageRef = null;
        const res = await api('me');
        S.me = res && res.account ? res.account : null;
        S.owned = res && res.owned ? res.owned : [];
        if (!S.me) {
          const v = h('div.tab-view');
          root.appendChild(v);
          stacks.auth = new UI.Stack(v);
          stacks.auth.push(authPage(), false);
          tab = 'auth';
          return;
        }
        const tabs = [
          { id: 'home', label: t('Home'), icon: 'home', iconActive: 'home-fill' },
          { id: 'search', label: t('Search'), icon: 'search' },
          app !== 'chirp' ? { id: 'create', label: t('Create'), icon: 'square-plus' } : null,
          { id: 'activity', label: app === 'chirp' ? t('Notifications') : t('Activity'), icon: app === 'chirp' ? 'bell' : 'heart', iconActive: app === 'chirp' ? 'bell-fill' : 'heart-fill' },
          { id: 'profile', label: t('Profile'), icon: 'person-circle' },
        ].filter(Boolean);
        tabbar = UI.tabbar(tabs, 'home', id => switchTab(id));
        tabbar.classList.add('social-tabbar');
        el.appendChild(tabbar);
        if (S.me.unread) tabbar.badge('activity', S.me.unread);
        tab = 'home';
        switchTab('home');
      };
      start();

      return {
        resume: prm => { if (prm && prm.post && S.me) { if (app === 'chirp') openThread({ id: prm.post }); } else if (prm && prm.profile && S.me) openProfile(prm.profile); },
        onShow: () => { if (stacks[tab] && stacks[tab].top && stacks[tab].top.reload && tab !== 'home') stacks[tab].top.reload(); },
      };
    },
  };
}

['chirp', 'pixly', 'vibe'].forEach(app => OS.registerApp(makeSocialApp(app)));

'use strict';
/* ==========================================================================
   AirShare – share photos, contacts and locations with people nearby
   (not an app on the home screen, a system service used by other apps)
   ========================================================================== */

const AirShare = {
  pending: [],

  /** open the share sheet and let the user pick someone nearby */
  pick(type, payload) {
    if (OS.settings.airplane) return UI.toast(t('Turn off Airplane Mode to use AirShare'));
    let sheet;
    let timer;
    sheet = UI.sheet({
      title: 'AirShare',
      half: true,
      left: { label: t('Close'), onClick: () => sheet.close() },
      onClose: () => clearInterval(timer),
      content: body => {
        body.classList.add('as-sheet');
        const preview = type === 'photo' ? h('div.as-preview', Media.img(payload.url))
          : type === 'contact' ? h('div.as-preview.contact', UI.avatar(payload.name, payload.avatar, 46), h('div', h('b', payload.name), h('span', Fmt.number(payload.number))))
          : h('div.as-preview.loc', icon('pin-fill', '', 22), h('b', payload.label || t('My Location')));
        const people = h('div.as-people');
        body.append(preview, h('div.as-radar', h('i'), h('i'), h('i'), h('span', { html: iconHTML('airshare', 30) })), h('div.as-label', t('People nearby')), people,
          h('div.as-foot', t('People must be within a few metres and have AirShare turned on.')));
        const sent = new Set();
        const scan = async () => {
          const list = await NUI.server('airshare:nearby');
          const arr = Array.isArray(list) ? list : [];
          swap(people, !arr.length ? h('div.as-none', UI.spinner(), t('Looking for people…')) : arr.map(p => {
            const el = h('button.as-person' + (sent.has(p.id) ? '.sent' : ''), {
              onclick: async () => {
                if (sent.has(p.id)) return;
                el.classList.add('sending');
                const res = await NUI.server('airshare:send', { target: p.id, type, payload });
                el.classList.remove('sending');
                if (!res || res.error) return UI.error(res);
                sent.add(p.id);
                el.classList.add('sent');
                el.querySelector('small').textContent = t('Waiting…');
              },
            }, h('div.as-ring', UI.avatar(p.name, null, 62, String(p.id))), h('b', p.name), h('small', sent.has(p.id) ? t('Waiting…') : t('Nearby')));
            return el;
          }));
        };
        scan();
        timer = setInterval(scan, 3000);
      },
    });
  },

  incoming(d) {
    if (!OS.isOpen) {
      Peek.show({ app: 'photos', title: 'AirShare', content: t('{name} would like to share {what}. Open your phone to accept.', { name: d.from, what: this.what(d.type) }) });
      Sound.notify(OS.settings.notificationTone);
      this.pending.push(Object.assign({ at: Date.now() }, d));
      return;
    }
    this.prompt(d);
  },

  what(type) { return type === 'photo' ? t('a photo') : type === 'contact' ? t('a contact') : t('a location'); },

  prompt(d) {
    Sound.notify(OS.settings.notificationTone);
    const wrap = h('div.alert-wrap.as-alert-wrap');
    const preview = d.type === 'photo' ? h('div.as-in-photo', Media.img(d.payload.url))
      : d.type === 'contact' ? h('div.as-in-contact', UI.avatar(d.payload.name, null, 56, d.payload.number), h('b', d.payload.name), h('span', Fmt.number(d.payload.number)))
      : h('div.as-in-loc', MapArt.mini(d.payload.x, d.payload.y));
    const done = async accept => {
      wrap.remove();
      const res = await NUI.server('airshare:respond', { id: d.id, accept });
      if (!accept || !res || !res.ok) return;
      if (d.type === 'photo') { Bus.emit('photos:changed'); UI.hud(t('Saved to Photos')); }
      else if (d.type === 'contact') OS.unlockAnd(() => { OS.openApp('phone', { tab: 'contacts' }); setTimeout(() => Contacts.edit({ name: d.payload.name, number: d.payload.number }), 350); });
      else if (d.type === 'location') { NUI.post('setWaypoint', { x: d.payload.x, y: d.payload.y }); UI.hud(t('Waypoint set'), 'navigate'); }
    };
    wrap.appendChild(h('div.alert.as-alert',
      h('div.a-body', preview,
        h('div.a-title', 'AirShare'),
        h('div.a-msg', t('{name} would like to share {what}.', { name: d.from, what: this.what(d.type) }))),
      h('div.a-btns', h('button.a-btn', { onclick: () => done(false) }, t('Decline')), h('button.a-btn.bold', { onclick: () => done(true) }, t('Accept')))));
    UI.layer().appendChild(wrap);
    setTimeout(() => { if (wrap.parentNode) { wrap.remove(); } }, 30000);
  },
};

Bus.on('airshare:incoming', d => AirShare.incoming(d));
Bus.on('airshare:result', d => {
  if (d.accepted) { Island.flash('shared'); Sound.ui('send'); }
  else UI.toast(t('{name} declined', { name: d.name }));
});
Bus.on('open', () => {
  const fresh = AirShare.pending.filter(p => Date.now() - p.at < 28000);
  AirShare.pending = [];
  fresh.forEach(p => setTimeout(() => AirShare.prompt(p), 600));
});

'use strict';
/* ==========================================================================
   Settings
   ========================================================================== */

const WALLPAPERS = ['aurora', 'dusk', 'ocean', 'graphite', 'bloom', 'forest', 'sunrise', 'midnight', 'mono', 'peach'];
const FRAMES = [
  { id: 'titanium', label: 'Natural Titanium', color: '#8f8b84' },
  { id: 'black', label: 'Black Titanium', color: '#3a3a3c' },
  { id: 'white', label: 'White Titanium', color: '#e6e3dd' },
  { id: 'blue', label: 'Blue Titanium', color: '#465366' },
  { id: 'gold', label: 'Desert Gold', color: '#c8a979' },
  { id: 'purple', label: 'Deep Purple', color: '#594a70' },
  { id: 'red', label: 'Product Red', color: '#b8333d' },
  { id: 'green', label: 'Alpine Green', color: '#5d7562' },
];

OS.registerApp({
  id: 'settings',
  name: 'Settings',
  create(el, params) {
    const stack = new UI.Stack(el);
    const S = () => OS.settings;
    const save = patch => OS.saveSettings(patch);
    const sw = (key, onChange, invert) => UI.switch(invert ? !S()[key] : !!S()[key], v => { save({ [key]: invert ? !v : v }); onChange && onChange(v); });

    /* ---------------------------------------------------------- root page */
    const root = UI.page({ title: t('Settings'), large: true,
      search: { placeholder: t('Search'), onInput: q => filter(q) } });
    const sections = h('div');
    root.body.appendChild(sections);
    let lastQuery = '';
    const filter = q => { lastQuery = q.toLowerCase(); renderRoot(); };

    const entries = () => [
      [
        { id: 'airplane', icon: sqIcon('airplane', '#ff9500'), title: t('Airplane Mode'), right: sw('airplane', () => renderRoot()) },
        { id: 'wifi', icon: sqIcon('wifi', '#007aff'), title: t('Wi-Fi'), value: S().wifi && !S().airplane ? (S().wifiName || 'Xenon-Guest') : t('Off'), page: wifiPage },
        { id: 'bluetooth', icon: sqIcon('bluetooth', '#007aff'), title: t('Bluetooth'), value: S().bluetooth ? t('On') : t('Off'), page: bluetoothPage },
        { id: 'cellular', icon: sqIcon('antenna', '#34c759'), title: t('Mobile Service'), value: S().airplane ? t('Off') : (S().carrierName || 'Xenon'), page: cellularPage },
        { id: 'battery', icon: sqIcon('battery', '#34c759'), title: t('Battery'), page: batteryPage, hidden: OS.config.battery === false },
      ],
      [
        { id: 'general', icon: sqIcon('gear', '#8e8e93'), title: t('General'), page: generalPage },
        { id: 'display', icon: sqIcon('sun-fill', '#007aff'), title: t('Display & Brightness'), page: displayPage },
        { id: 'wallpaper', icon: sqIcon('sparkles', '#32ade6'), title: t('Wallpaper'), page: wallpaperPage },
        { id: 'frame', icon: sqIcon('phone', '#5856d6'), title: t('Phone Colour'), page: framePage, hidden: OS.config.allowFrameColor === false },
        { id: 'homescreen', icon: sqIcon('grid', '#5856d6'), title: t('Home Screen'), page: homePage },
      ],
      [
        { id: 'notifications', icon: sqIcon('bell-fill', '#ff3b30'), title: t('Notifications'), page: notificationsPage },
        { id: 'sounds', icon: sqIcon('volume', '#ff2d55'), title: t('Sounds & Haptics'), page: soundsPage },
        { id: 'focus', icon: sqIcon('moon', '#5856d6'), title: t('Focus'), value: S().dnd ? t('On') : '', page: focusPage },
      ],
      [
        { id: 'faceid', icon: sqIcon('lock-fill', '#34c759'), title: t('Face ID & Passcode'), page: passcodePage },
        { id: 'privacy', icon: sqIcon('shield-fill', '#007aff'), title: t('Privacy & Security'), page: privacyPage },
      ],
      [
        { id: 'phoneapp', icon: appIcon('phone', 'sm'), title: t('Phone'), page: phoneSettingsPage },
        { id: 'messagesapp', icon: appIcon('messages', 'sm'), title: t('Messages'), page: messagesSettingsPage },
        { id: 'cameraapp', icon: appIcon('camera', 'sm'), title: t('Camera'), page: cameraSettingsPage },
        { id: 'mailapp', icon: appIcon('mail', 'sm'), title: t('Mail'), value: OS.phone.email || '', page: () => infoPage(t('Mail'), [[t('Address'), OS.phone.email || '—']]) },
        { id: 'walletapp', icon: appIcon('wallet', 'sm'), title: t('Wallet'), page: () => { OS.openApp('wallet'); return null; } },
      ],
    ];

    const renderRoot = () => {
      const q = lastQuery;
      const profile = h('div.list', h('div.row.tap.profile-row', { onclick: () => stack.push(profilePage()) },
        UI.avatar(OS.phone.name, S().avatar, 62, OS.phone.number),
        h('div.row-main', h('div.row-text', h('div.pr-name', OS.phone.name || t('My Phone')), h('div.row-sub', t('Phone number, name & photo'))), icon('chevron-right', 'chev'))));
      const groups = entries().map(g => g.filter(e => !e.hidden && (!q || e.title.toLowerCase().includes(q)))).filter(g => g.length);
      swap(sections, q ? null : profile, groups.map(g => UI.list(g.map(e => UI.row({
        icon: e.icon, title: e.title, value: e.value, right: e.right,
        onClick: e.page ? () => { const p = e.page(); if (p) stack.push(p); } : null,
      })))));
    };
    root.onShow = renderRoot;

    const sub = (title, opts = {}) => UI.page(Object.assign({ title, back: true, backLabel: opts.backLabel || t('Settings') }, opts));
    const infoPage = (title, rows) => {
      const p = sub(title);
      p.body.appendChild(UI.list(rows.map(([a, b]) => UI.row({ title: a, value: b }))));
      return p;
    };

    /* ------------------------------------------------------------ profile */
    const profilePage = () => {
      const p = sub(t('Profile'));
      const render = () => swap(p.body,
        h('div.profile-hero',
          h('div.ph-av', { onclick: pickAvatar }, UI.avatar(OS.phone.name, S().avatar, 96, OS.phone.number), h('span', t('Edit'))),
          h('div.ph-name', OS.phone.name),
          h('div.ph-sub', Fmt.number(OS.phone.number))),
        UI.list([
          UI.row({ title: t('Name'), value: OS.phone.name, onClick: async () => {
            const name = await UI.prompt(t('Name'), t('Shown to people you call and message.'), { value: OS.phone.name, max: 40 });
            if (!name || !name.trim()) return;
            const res = await NUI.server('phone:setName', { name: name.trim() });
            if (res && res.name) { OS.phone.name = res.name; render(); renderRoot(); }
          } }),
          UI.row({ title: t('Phone Number'), value: Fmt.number(OS.phone.number), right: h('button.copy-btn', { html: iconHTML('copy', 16), onclick: e => { e.stopPropagation(); copyText(Fmt.number(OS.phone.number)); UI.toast(t('Copied')); } }) }),
          OS.phone.email ? UI.row({ title: t('Email'), value: OS.phone.email }) : null,
        ]),
        UI.list([UI.row({ title: t('Share My Number'), accent: true, noChevron: true, onClick: () => AirShare.pick('contact', { name: OS.phone.name, number: OS.phone.number, avatar: S().avatar }) })]),
        S().avatar ? UI.list([UI.row({ title: t('Remove Photo'), danger: true, center: true, onClick: () => { save({ avatar: null }); render(); renderRoot(); } })]) : null);
      const pickAvatar = async () => {
        const url = await UI.pickPhoto({ title: t('Profile photo') });
        if (url) { save({ avatar: url }); render(); renderRoot(); }
      };
      render();
      return p;
    };

    /* --------------------------------------------------------- connectivity */
    const wifiPage = () => {
      const p = sub(t('Wi-Fi'));
      const networks = ['Xenon-Guest', 'LS_Public', 'Vespucci Cafe', 'Pillbox-Visitors', 'Mirror Park 5G'];
      const render = () => swap(p.body,
        h('div.feature-head', sqIcon('wifi', '#007aff'), h('h2', t('Wi-Fi')), h('p', t('Connect to Wi-Fi, view available networks and manage settings.'))),
        UI.list([
          UI.row({ title: t('Wi-Fi'), right: UI.switch(S().wifi, v => { save({ wifi: v }); render(); }) }),
          S().wifi ? UI.row({ title: S().wifiName || networks[0], icon: h('span.check-space', icon('check', 'check')), right: h('span.flex', { style: { gap: '8px', color: 'var(--label2)' } }, icon('lock', '', 14), icon('wifi', '', 16)) }) : null,
        ]),
        S().wifi ? UI.list(networks.filter(n => n !== (S().wifiName || networks[0])).map(n => UI.row({ title: n, icon: h('span.check-space'), right: h('span.flex', { style: { gap: '8px', color: 'var(--label2)' } }, n.includes('Public') || n.includes('Guest') ? null : icon('lock', '', 14), icon('wifi', '', 16)), onClick: () => { save({ wifiName: n }); render(); } })), { head: t('Networks') }) : null);
      render();
      return p;
    };

    const bluetoothPage = () => {
      const p = sub(t('Bluetooth'));
      const render = () => swap(p.body,
        h('div.feature-head', sqIcon('bluetooth', '#007aff'), h('h2', t('Bluetooth')), h('p', t('Connect to accessories like headphones and car kits.'))),
        UI.list([UI.row({ title: t('Bluetooth'), right: UI.switch(S().bluetooth, v => { save({ bluetooth: v }); render(); }) })]),
        S().bluetooth ? UI.list([UI.row({ title: 'AirPods Pro', value: t('Not Connected') }), UI.row({ title: t('Car Audio'), value: t('Not Connected') })], { head: t('My Devices') }) : null);
      render();
      return p;
    };

    const cellularPage = () => {
      const p = sub(t('Mobile Service'));
      p.body.append(
        UI.list([
          UI.row({ title: t('Mobile Data'), right: UI.switch(!S().airplane, v => { save({ airplane: !v }); }) }),
          UI.row({ title: t('Network'), value: S().carrierName || 'Xenon' }),
          UI.row({ title: t('My Number'), value: Fmt.number(OS.phone.number) }),
          UI.row({ title: t('Signal'), value: '▂▄▆█'.slice(0, Math.max(1, OS.signal)) }),
        ]),
        UI.list([UI.row({ title: t('Carrier Name'), value: S().carrierName || 'Xenon', onClick: async () => {
          const v = await UI.prompt(t('Carrier Name'), t('Shown in the status bar on the lock screen.'), { value: S().carrierName || 'Xenon', max: 14 });
          if (v != null) { save({ carrierName: v.trim() || 'Xenon' }); stack.pop(); }
        } })]));
      return p;
    };

    const batteryPage = () => {
      const p = sub(t('Battery'));
      const bars = Array.from({ length: 24 }, (_, i) => {
        const hNow = OS.now().getHours();
        const level = clamp(OS.battery + (23 - i) * (OS.charging ? -3 : 2.4) + Math.sin(i) * 3, 3, 100);
        return h('i' + ((hNow - (23 - i) + 24) % 24 < 6 ? '.night' : ''), { style: { height: level + '%', background: level <= 20 ? 'var(--red)' : '' } });
      });
      const render = () => swap(p.body,
        h('div.bat-hero',
          h('div.bat-big', h('div.bat-fill' + (OS.battery <= 20 ? '.low' : '') + (OS.charging ? '.charging' : ''), { style: { width: OS.battery + '%' } })),
          h('div.bat-num', `${Math.round(OS.battery)} %`),
          h('div.muted', OS.charging ? t('Charging') : t('Last charged in the vehicle'))),
        UI.list([
          UI.row({ title: t('Battery Percentage'), right: sw('batteryPercent', null, false) }),
          UI.row({ title: t('Low Power Mode'), right: UI.switch(S().lowPower, v => { save({ lowPower: v }); NUI.post('battery', { lowPower: v }); }) }),
        ], { foot: t('Low Power Mode reduces background activity so the battery lasts longer. You can charge your phone in a vehicle.') }),
        h('div.list-head', t('Last 24 Hours')),
        h('div.list', h('div.bat-chart', bars)));
      if (S().batteryPercent === undefined) OS.settings.batteryPercent = true;
      render();
      return p;
    };

    /* ------------------------------------------------------------ general */
    const generalPage = () => {
      const p = sub(t('General'));
      p.body.append(
        UI.list([
          UI.row({ title: t('About'), onClick: () => stack.push(aboutPage()) }),
        ]),
        UI.list([
          UI.row({ title: t('Date & Time'), value: OS.config.use24 !== false ? '24h' : '12h', onClick: () => stack.push(infoPage(t('Date & Time'), [[t('24-Hour Time'), OS.config.use24 !== false ? t('On') : t('Off')], [t('Time Zone'), OS.config.city || 'Los Santos'], [t('Set Automatically'), t('On')]])) }),
          UI.row({ title: t('Language & Region'), value: I18N.lang.toUpperCase(), onClick: () => stack.push(infoPage(t('Language & Region'), [[t('Language'), I18N.lang === 'cs' ? 'Čeština' : 'English'], [t('Region'), OS.config.city || 'Los Santos'], [t('Currency'), OS.config.currency || 'USD']])) }),
        ]),
        UI.list([
          UI.row({ title: t('Reset Home Screen Layout'), accent: true, noChevron: true, onClick: async () => {
            if (!(await UI.confirm(t('Reset Home Screen Layout'), t('Your home screen will be reset to the default layout.'), t('Reset'), true))) return;
            save({ layout: [[]], dock: OS.config.dock });
            Shell.renderHome();
            UI.hud(t('Done'));
          } }),
          UI.row({ title: t('Reset All Settings'), danger: true, noChevron: true, onClick: async () => {
            if (!(await UI.confirm(t('Reset All Settings'), t('Appearance, sounds and toggles will be reset. Your data stays.'), t('Reset'), true))) return;
            save({ darkMode: true, wallpaper: 'aurora', ringtone: 'ripple', notificationTone: 'chime', volume: 0.6, silent: false, dnd: false, airplane: false, wifi: true, bluetooth: true, brightness: 1, lowPower: false, disabledNotifications: {} });
            renderRoot();
            UI.hud(t('Done'));
          } }),
        ]));
      return p;
    };

    const aboutPage = () => {
      const p = sub(t('About'), { backLabel: t('General') });
      const used = OS.installedApps().length;
      p.body.append(
        UI.list([
          UI.row({ title: t('Name'), value: OS.phone.name }),
          UI.row({ title: t('Software Version'), value: 'XenonOS 18.2' }),
          UI.row({ title: t('Model Name'), value: 'Xenon 16 Pro' }),
          UI.row({ title: t('Phone Number'), value: Fmt.number(OS.phone.number) }),
        ]),
        UI.list([
          UI.row({ title: t('Apps'), value: String(used) }),
          UI.row({ title: t('Capacity'), value: '256 GB' }),
          UI.row({ title: t('Network'), value: S().carrierName || 'Xenon' }),
        ]),
        h('div.list-foot', { style: { marginTop: '-20px', textAlign: 'center' } }, 'Xenon Phone · ' + (OS.config.resource || 'advanced_phone')));
      return p;
    };

    /* ------------------------------------------------------------ display */
    const displayPage = () => {
      const p = sub(t('Display & Brightness'));
      const mode = dark => h('div.ap-mode' + (!!S().darkMode === dark ? '.on' : ''), { onclick: () => { save({ darkMode: dark }); render(); } },
        h('div.ap-prev' + (dark ? '.dark' : ''), h('div.ap-time', '9:41'), h('div.ap-dock')),
        h('span', dark ? t('Dark') : t('Light')),
        h('div.ap-check', !!S().darkMode === dark ? icon('check', '', 13) : null));
      const range = h('input.slider', { type: 'range', min: 15, max: 100, value: Math.round((S().brightness != null ? S().brightness : 1) * 100) });
      range.addEventListener('input', () => { OS.settings.brightness = range.value / 100; OS.applyTheme(); });
      range.addEventListener('change', () => save({ brightness: range.value / 100 }));
      // phone size on screen (multiplies Config.UI.Size)
      const canResize = !(OS.config.ui && OS.config.ui.playerResize === false);
      const sizeVal = () => Math.round((S().phoneSize || 1) * 100);
      const sizeLabel = h('span.size-val', sizeVal() + ' %');
      const size = h('input.slider', { type: 'range', min: 70, max: 130, step: 5, value: sizeVal() });
      size.addEventListener('input', () => { OS.settings.phoneSize = size.value / 100; sizeLabel.textContent = size.value + ' %'; resize(); });
      size.addEventListener('change', () => save({ phoneSize: size.value / 100 }));
      const render = () => swap(p.body,
        h('div.list-head', t('Appearance')),
        h('div.list', h('div.ap-modes', mode(false), mode(true))),
        h('div.list-head', t('Brightness')),
        h('div.list', h('div.slider-row', icon('sun', '', 16), range, icon('sun-fill', '', 22))),
        UI.list([UI.row({ title: t('Bold Text'), right: UI.switch(S().boldText, v => { save({ boldText: v }); $('#phone').classList.toggle('bold-text', v); }) })]),
        canResize ? h('div.list-head', t('Phone Size')) : null,
        canResize ? h('div.list', h('div.slider-row', icon('iphone', '', 14), size, icon('iphone', '', 22), sizeLabel)) : null,
        canResize ? h('div.list-foot', t('Changes how big the phone is on your screen.')) : null,
        canResize && (S().phoneSize || 1) !== 1 ? UI.list([UI.row({ title: t('Reset Size'), accent: true, noChevron: true, onClick: () => { save({ phoneSize: 1 }); render(); } })]) : null);
      render();
      return p;
    };

    /* ---------------------------------------------------------- wallpaper */
    const wallpaperPage = () => {
      const p = sub(t('Wallpaper'));
      const render = () => {
        const cur = S().wallpaper || 'aurora';
        const custom = /^(https?|xmedia):/.test(cur);
        const preview = (cls, url, home) => {
          const d = h('div.wp-prev' + (cls ? '.wp-' + cls : ''), home ? h('div.wp-prev-icons', Array.from({ length: 12 }, () => h('i'))) : h('div.wp-prev-time', Fmt.clock(OS.now())));
          if (url) Media.resolve(url).then(u => { d.style.backgroundImage = `url("${u}")`; });
          return d;
        };
        swap(p.body,
          h('div.wp-current', preview(custom ? null : cur, custom ? cur : null, false), preview(custom ? null : cur, custom ? cur : null, true)),
          h('div.p16', h('button.btn.tinted', { onclick: async () => { const url = await UI.pickPhoto({ title: t('Choose a Photo') }); if (url) { save({ wallpaper: url }); render(); } } }, icon('photo', '', 18), t('Choose from Photos'))),
          h('div.list-head', { style: { marginTop: '24px' } }, t('Collections')),
          h('div.wp-grid', WALLPAPERS.map(w => h('div.wp-tile.wp-' + w + (w === cur ? '.on' : ''), { onclick: () => { save({ wallpaper: w }); render(); } }, w === cur ? h('span', { html: iconHTML('check', 14) }) : null))));
      };
      render();
      return p;
    };

    const framePage = () => {
      const p = sub(t('Phone Colour'));
      const render = () => swap(p.body,
        h('div.frame-preview', h('div.fp-phone.frame-' + (S().frameColor || 'titanium'), h('div.fp-screen.wp-' + (/^(https?|xmedia):/.test(S().wallpaper || '') ? 'aurora' : (S().wallpaper || 'aurora'))))),
        h('div.frame-name', t(FRAMES.find(f => f.id === (S().frameColor || 'titanium')).label)),
        h('div.frame-swatches', FRAMES.map(f => h('button' + (f.id === (S().frameColor || 'titanium') ? '.on' : ''), { style: { background: f.color }, onclick: () => { save({ frameColor: f.id }); render(); } }))));
      render();
      return p;
    };

    const homePage = () => {
      const p = sub(t('Home Screen'));
      p.body.append(
        UI.list([
          UI.row({ title: t('Show Widgets'), right: UI.switch(S().widgets !== false, v => { save({ widgets: v }); Shell.renderHome(); }) }),
          UI.row({ title: t('Edit Home Screen'), accent: true, noChevron: true, onClick: () => { OS.goHome(); setTimeout(() => Shell.enterEdit(), 350); } }),
        ], { foot: t('Hold an app icon on the home screen to rearrange or remove apps.') }));
      return p;
    };

    /* ------------------------------------------------------ notifications */
    const notificationsPage = () => {
      const p = sub(t('Notifications'));
      const disabled = () => S().disabledNotifications || {};
      p.body.append(
        UI.list([UI.row({ title: t('Show Previews'), value: S().hidePreviews ? t('Never') : t('Always'), onClick: () => {
          UI.actions({ options: [{ label: t('Always'), onClick: () => { save({ hidePreviews: false }); stack.pop(); } }, { label: t('Never'), onClick: () => { save({ hidePreviews: true }); stack.pop(); } }] });
        } })]),
        UI.list(OS.installedApps().filter(id => !['calculator', 'clock', 'appstore', 'weather', 'maps', 'notes', 'photos', 'camera'].includes(id)).map(id => UI.row({
          icon: appIcon(id, 'sm'), title: OS.appName(id), sub: disabled()[id] ? t('Off') : t('Banners, Sounds, Badges'),
          right: UI.switch(!disabled()[id], v => { const d = Object.assign({}, disabled()); if (v) delete d[id]; else d[id] = true; save({ disabledNotifications: d }); }),
        })), { head: t('Notification Style') }));
      return p;
    };

    const soundsPage = () => {
      const p = sub(t('Sounds & Haptics'));
      const range = h('input.slider', { type: 'range', min: 0, max: 100, value: Math.round((S().volume != null ? S().volume : 0.6) * 100) });
      range.addEventListener('change', () => { save({ volume: range.value / 100 }); Sound.notify(S().notificationTone, true); });
      const render = () => swap(p.body,
        UI.list([UI.row({ title: t('Silent Mode'), right: UI.switch(S().silent, v => save({ silent: v })) })]),
        h('div.list-head', t('Ringtone and Alert Volume')),
        h('div.list', h('div.slider-row', icon('volume', '', 16), range, icon('volume', '', 22))),
        UI.list([
          UI.row({ title: t('Ringtone'), value: (Sound.ringtones[S().ringtone] || Sound.ringtones.ripple).name, onClick: () => stack.push(tonePage('ring')) }),
          UI.row({ title: t('Text Tone'), value: (Sound.notifications[S().notificationTone] || Sound.notifications.chime).name, onClick: () => stack.push(tonePage('notify')) }),
        ], { head: t('Sounds') }),
        UI.list([UI.row({ title: t('Keyboard Clicks'), right: UI.switch(S().keyClicks !== false, v => save({ keyClicks: v })) })]));
      p.onShow = render;
      render();
      return p;
    };

    const tonePage = kind => {
      const p = sub(kind === 'ring' ? t('Ringtone') : t('Text Tone'), { backLabel: t('Back') });
      const key = kind === 'ring' ? 'ringtone' : 'notificationTone';
      const tones = kind === 'ring' ? Sound.ringtones : Sound.notifications;
      const render = () => swap(p.body, UI.list(Object.keys(tones).map(id => UI.row({
        title: tones[id].name, check: (S()[key] || (kind === 'ring' ? 'ripple' : 'chime')) === id,
        onClick: () => { save({ [key]: id }); Sound.preview(kind === 'ring' ? 'ring' : 'notify', id); render(); },
      })), { head: kind === 'ring' ? t('Ringtones') : t('Alert Tones') }));
      p.onDestroy = () => { if (Sound._preview) { Sound._preview.stop(); Sound._preview = null; } };
      render();
      return p;
    };

    const focusPage = () => {
      const p = sub(t('Focus'));
      const render = () => swap(p.body,
        h('div.feature-head', sqIcon('moon', '#5856d6'), h('h2', t('Do Not Disturb')), h('p', t('Silence calls and notifications. You will still see them in the Notification Centre.'))),
        UI.list([UI.row({ title: t('Do Not Disturb'), right: UI.switch(S().dnd, v => { save({ dnd: v }); render(); }) })]));
      render();
      return p;
    };

    /* ------------------------------------------------------------ security */
    const passcodePage = () => {
      const p = sub(t('Face ID & Passcode'));
      const render = () => swap(p.body,
        UI.list([UI.row({ title: t('Face ID'), right: UI.switch(S().faceId !== false, v => save({ faceId: v })) })], { head: t('Use Face ID to Unlock'), foot: t('Face ID recognises you when you open your phone.') }),
        UI.list([
          UI.row({ title: S().passcode ? t('Turn Passcode Off') : t('Turn Passcode On'), accent: true, noChevron: true, onClick: async () => {
            if (S().passcode) {
              const cur = await UI.prompt(t('Enter Passcode'), '', { type: 'password', max: 6 });
              if (cur !== String(S().passcode)) { if (cur != null) UI.error('wrong_password'); return; }
              save({ passcode: false }); render();
            } else setPasscode();
          } }),
          S().passcode ? UI.row({ title: t('Change Passcode'), accent: true, noChevron: true, onClick: async () => {
            const cur = await UI.prompt(t('Enter your old passcode'), '', { type: 'password', max: 6 });
            if (cur !== String(S().passcode)) { if (cur != null) UI.error('wrong_password'); return; }
            setPasscode();
          } }) : null,
        ]));
      const setPasscode = async () => {
        const code = await UI.prompt(t('Set Passcode'), t('Enter a 4–6 digit passcode.'), { type: 'password', max: 6 });
        if (code == null) return;
        if (!/^\d{4,6}$/.test(code)) { UI.toast(t('Use 4–6 digits')); return; }
        const again = await UI.prompt(t('Verify Passcode'), '', { type: 'password', max: 6 });
        if (again !== code) { UI.toast(t('Passcodes did not match')); return; }
        save({ passcode: code });
        UI.hud(t('Passcode set'), 'lock-fill');
        render();
      };
      render();
      return p;
    };

    const privacyPage = () => {
      const p = sub(t('Privacy & Security'));
      p.body.append(
        UI.list([
          UI.row({ title: t('AirShare'), sub: t('Receive photos and contacts from people nearby'), right: UI.switch(S().airshare !== false, v => save({ airshare: v })) }),
          UI.row({ title: t('Read Receipts'), right: UI.switch(S().readReceipts !== false, v => save({ readReceipts: v })) }),
          UI.row({ title: t('Location Services'), value: t('While Using') }),
        ]));
      return p;
    };

    /* ---------------------------------------------------------------- apps */
    const phoneSettingsPage = () => {
      const p = sub(t('Phone'));
      const render = () => {
        const blocked = S().blocked || [];
        swap(p.body,
          UI.list([UI.row({ title: t('My Number'), value: Fmt.number(OS.phone.number) })]),
          UI.list([UI.row({ title: t('Show My Caller ID'), value: t('dial {p} before the number to hide it', { p: OS.config.hidePrefix || '#31#' }) })]),
          UI.list(blocked.length ? blocked.map(n => UI.swipeRow(UI.row({ title: OS.contactName(n), sub: Fmt.number(n) }), [{ label: t('Unblock'), color: 'red', onClick: async () => {
            const list = await NUI.server('contacts:block', { number: n, value: false });
            if (Array.isArray(list)) OS.settings.blocked = list;
            render();
          } }])) : [UI.row({ title: t('No blocked contacts'), sub: '' })], { head: t('Blocked Contacts') }));
      };
      render();
      return p;
    };

    const messagesSettingsPage = () => {
      const p = sub(t('Messages'));
      p.body.append(UI.list([
        UI.row({ title: t('Send Read Receipts'), right: UI.switch(S().readReceipts !== false, v => save({ readReceipts: v })) }),
      ], { foot: t('When this is on, people are notified when you have read their messages.') }));
      return p;
    };

    const cameraSettingsPage = () => {
      const p = sub(t('Camera'));
      p.body.append(UI.list([
        UI.row({ title: t('Grid'), right: UI.switch(S().cameraGrid, v => save({ cameraGrid: v })) }),
      ], { head: t('Composition') }));
      return p;
    };

    const go = name => {
      const map = { profile: profilePage, wallpaper: wallpaperPage, display: displayPage, sounds: soundsPage, notifications: notificationsPage, battery: batteryPage, passcode: passcodePage, focus: focusPage };
      if (map[name]) { stack.popToRoot(); stack.push(map[name](), false); }
    };
    stack.push(root, false);
    if (params.page) go(params.page);
    const off = Bus.on('settings', () => { if (stack.top === root) renderRoot(); });
    return {
      resume: p => p && p.page && go(p.page),
      onShow: () => { if (stack.top === root) renderRoot(); },
      destroy: off,
    };
  },
});

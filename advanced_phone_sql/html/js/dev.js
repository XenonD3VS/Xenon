'use strict';
/* ==========================================================================
   Browser preview – a tiny fake backend so the UI can be opened without
   FiveM (open html/index.html in Chrome). Never loaded in game.
   ========================================================================== */

(function () {
  const now = () => Math.floor(Date.now() / 1000);
  const ago = s => now() - s;
  const ME = '5550123';

  // generated "photos" – soft abstract gradients, no network needed
  const art = (seed, w = 600, hgt = 750) => {
    const hue = (seed * 67) % 360;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},70%,62%)"/><stop offset="1" stop-color="hsl(${(hue + 60) % 360},65%,38%)"/></linearGradient>
      <radialGradient id="s" cx=".75" cy=".2" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="100%" fill="url(#s)"/>
      <path d="M0 ${hgt * 0.72} Q ${w * 0.3} ${hgt * 0.58} ${w * 0.55} ${hgt * 0.7} T ${w} ${hgt * 0.66} V ${hgt} H 0 Z" fill="hsl(${(hue + 200) % 360},40%,22%)" opacity=".55"/>
      <path d="M0 ${hgt * 0.82} Q ${w * 0.4} ${hgt * 0.7} ${w} ${hgt * 0.84} V ${hgt} H 0 Z" fill="hsl(${(hue + 210) % 360},45%,14%)" opacity=".7"/>
      <circle cx="${w * 0.72}" cy="${hgt * 0.28}" r="${w * 0.09}" fill="#fff" opacity=".8"/></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };
  const face = (seed) => art(seed + 40, 300, 300);

  const contacts = [
    { id: 1, name: 'Anna Nováková', number: '5550199', email: 'anna@xenon.mail', favourite: true, avatar: face(1) },
    { id: 2, name: 'Bára Svobodová', number: '5550177', favourite: true },
    { id: 3, name: 'David Černý', number: '5550144', email: 'david@xenon.mail' },
    { id: 4, name: 'Eliška Malá', number: '5550133', avatar: face(4) },
    { id: 5, name: 'Filip Dvořák', number: '5550122', favourite: true },
    { id: 6, name: 'Jakub Procházka', number: '5550111' },
    { id: 7, name: 'Karolína Veselá', number: '5550100', avatar: face(7) },
    { id: 8, name: 'Lukáš Horák', number: '5550188' },
    { id: 9, name: 'Mechanik Tony', number: '5550166' },
    { id: 10, name: 'Tereza Kučerová', number: '5550155' },
  ];
  const settings = { setupDone: true, wallpaper: 'aurora', ringtone: 'ripple', notificationTone: 'chime', volume: 0.6, installed: ['chirp', 'pixly', 'vibe', 'flame', 'pages', 'market', 'crypto', 'shadow'], worldClocks: ['prague', 'newyork', 'tokyo'], alarms: [{ id: 'a1', h: 7, m: 15, on: true, label: '', days: [1, 2, 3, 4, 5] }, { id: 'a2', h: 9, m: 30, on: false, label: 'Víkend', days: [0, 6] }] };
  const apps = ['phone', 'messages', 'camera', 'photos', 'settings', 'appstore', 'mail', 'wallet', 'clock', 'calculator', 'notes', 'weather', 'maps', 'services', 'music'].map(id => ({ id, default: true }))
    .concat(['chirp', 'pixly', 'vibe', 'flame', 'pages', 'market', 'crypto', 'shadow'].map(id => ({ id, default: false })));
  const base = { messageOffline: true, seeEmployees: true, canCall: true, canMessage: true, requests: true, staff: true };
  const companies = [
    Object.assign({ id: 'police', name: 'Policie', number: '911/1', color: '#0040dd', icon: 'shield', category: 'emergency', description: 'Policejní oddělení Los Santos', address: 'Pillbox Hill', online: 4, onlineEmployees: 5, employees: 9, anonymous: true, location: { x: 441, y: -982 }, presets: ['Krádež', 'Napadení', 'Dopravní nehoda', 'Podezřelá osoba', 'Střelba'] }, base),
    Object.assign({ id: 'ambulance', name: 'Los Santos Emergency Services', number: '911/2', color: '#646261', icon: 'cross', category: 'emergency', description: 'Nemocnice a záchranná služba', address: 'Pillbox Hill', online: 2, onlineEmployees: 2, employees: 6, anonymous: false, location: { x: 298, y: -584 }, presets: ['Bezvědomí', 'Zranění', 'Dopravní nehoda', 'Krvácení', 'Jiná zdravotní potíž'] }, base),
    Object.assign({ id: 'fire', name: 'Los Santos Fire Department', number: '911/3', color: '#ff453a', icon: 'fire', category: 'emergency', description: 'Hasičský záchranný sbor', online: 1, onlineEmployees: 1, employees: 4, anonymous: false, presets: ['Požáry', 'Zranění', 'Dopravní nehoda', 'První pomoc', 'Vyprosťování'] }, base),
    Object.assign({ id: 'lsc', name: 'Los Santos Customs', number: '1240', color: '#110072', icon: 'wrench', category: 'business', description: 'Opravy, tuning a odtah vozidel', address: 'Burton', online: 1, onlineEmployees: 2, employees: 5, anonymous: false, location: { x: -347, y: -133 }, presets: ['Porucha vozidla', 'Odtah', 'Tuning'],
      employee: true, duty: true, grade: 3, gradeLabel: 'Majitel', boss: true, calls: true, canDuty: true, canDelete: true, unread: 2, manage: { hire: true, fire: true, promote: true, deposit: true, withdraw: true } }, base),
    Object.assign({ id: 'bennys', name: 'Benny´s Original Motorworks', number: '1241', color: '#ff9f0a', icon: 'wrench', category: 'business', description: 'Úpravy a tuning vozidel', address: 'Strawberry', online: 0, onlineEmployees: 0, employees: 3, anonymous: false, presets: ['Porucha vozidla', 'Odtah', 'Tuning'] }, base),
    Object.assign({ id: 'redline', name: 'Redline Performance', number: '1242', color: '#c40404', icon: 'wrench', category: 'business', description: 'Výkonové úpravy a servis', online: 2, onlineEmployees: 2, employees: 4, anonymous: false, presets: ['Porucha vozidla', 'Odtah', 'Tuning'] }, base),
    Object.assign({ id: 'redwood', name: 'Redwood Cigarettes', number: '1250', color: '#b3261e', icon: 'cigarette', category: 'business', description: 'Výroba a prodej tabákových výrobků', online: 1, onlineEmployees: 1, employees: 2, anonymous: false, presets: ['Objednávka zboží', 'Velkoodběr', 'Spolupráce', 'Nabídka práce'] }, base),
    Object.assign({ id: 'taxi', name: 'Taxi', number: '14014', color: '#ffd60a', icon: 'car', category: 'business', description: 'Taxislužba po celém městě', address: 'Downtown Vinewood', online: 0, onlineEmployees: 0, employees: 3, anonymous: false, location: { x: 904, y: -174 }, presets: [] }, base),
  ];
  const requests = {
    mine: [{ id: 7, company: 'police', companyName: 'Policie', message: 'Krádež: někdo mi ukradl auto u Legion Square', createdAt: ago(240), status: 'accepted', acceptedBy: 'Petra Novotná' }],
    inbox: [
      { id: 11, company: 'lsc', message: 'Porucha vozidla: nejde nastartovat, stojím u benzínky', createdAt: ago(90), status: 'open', name: 'Eva Svobodová', number: '777123456', coords: { x: 120, y: -1300, z: 29 } },
      { id: 9, company: 'lsc', message: 'Odtah: auto v příkopu na Great Ocean Hwy', createdAt: ago(700), status: 'accepted', mine: true, name: 'Lukáš Dvořák', number: '603456789', coords: { x: -2000, y: 400, z: 20 } },
    ],
  };
  const staff = {
    police: [['Tomáš Král', 5, 'Náčelník', 'duty', true], ['Petra Novotná', 3, 'Poručík', 'duty'], ['Marek Beneš', 1, 'Strážník', 'duty'], ['Jan Kolář', 1, 'Strážník', 'duty'], ['Ondřej Mach', 0, 'Kadet', 'online'], ['Lucie Říhová', 2, 'Seržant', 'offline', false, 5400], ['Pavel Zeman', 1, 'Strážník', 'offline', false, 86400 * 2], ['Iveta Kubíková', 4, 'Kapitán', 'offline', true, 3600 * 7], ['Adam Pokorný', 0, 'Kadet', 'offline', false, 86400 * 5]],
    ambulance: [['Martina Šťastná', 4, 'Ředitel', 'duty', true], ['Vojtěch Hájek', 1, 'Záchranář', 'duty'], ['Klára Dušková', 2, 'Lékař', 'offline', false, 7200], ['Roman Vlček', 1, 'Záchranář', 'offline', false, 86400], ['Simona Bartošová', 0, 'Praktikant', 'offline', false, 86400 * 3], ['Josef Hruška', 3, 'Primář', 'offline', false, 86400 * 9]],
    lsc: [['Daniel Mráz', 3, 'Majitel', 'duty', true, 0, true], ['Mechanik Tony', 1, 'Mechanik', 'online'], ['Radek Fiala', 2, 'Mistr', 'offline', false, 4000], ['Kryštof Liška', 0, 'Učeň', 'offline', false, 86400 * 2], ['Nela Vávrová', 1, 'Mechanik', 'offline', false, 86400 * 4]],
    taxi: [['Igor Petrov', 2, 'Vedoucí', 'offline', true, 3600 * 3], ['Dana Holubová', 0, 'Řidič', 'offline', false, 86400], ['Milan Kratochvíl', 0, 'Řidič', 'offline', false, 86400 * 6]],
  };
  const gradesOf = { lsc: ['Učeň', 'Mechanik', 'Mistr', 'Majitel'] };
  const employees = id => (staff[id] || []).map(([name, grade, gradeLabel, status, boss, last, me], i) => ({ id: i + 1, name, grade, gradeLabel, status, boss: !!boss, me: !!me, via: 'phone', number: '55502' + String(10 + i) + String(id.length), lastSeen: last ? ago(last) : now() }));
  const account = { balance: 48650, transactions: [
    { id: 1, amount: 2500, label: 'Vklad', counterparty: 'Daniel Mráz', created_at: ago(3000) },
    { id: 2, amount: -1200, label: 'Výběr', counterparty: 'Daniel Mráz', created_at: ago(90000) },
    { id: 3, amount: 8400, label: 'Vklad', counterparty: 'Radek Fiala', created_at: ago(200000) },
  ] };
  const photos = Array.from({ length: 14 }, (_, i) => ({ id: i + 1, url: art(i + 3), kind: i % 5 === 0 ? 'selfie' : 'photo', favourite: i % 4 === 1, created_at: ago(i * 30000) }));
  const conversations = [
    { id: 1, isGroup: false, members: [ME, '5550199'], lastMessage: 'Dorazíš večer na pláž? 🌅', lastSender: '5550199', lastAt: ago(240), unread: 2, muted: false },
    { id: 2, isGroup: true, name: 'Parta 🚗', members: [ME, '5550144', '5550122', '5550111'], lastMessage: 'Filip: sraz u Bennyho v 8', lastSender: '5550122', lastAt: ago(3600), unread: 0, muted: false, owner: ME },
    { id: 3, isGroup: false, members: [ME, '5550133'], lastMessage: 'Díky moc, posílám!', lastSender: ME, lastAt: ago(86400), unread: 0, muted: false },
    { id: 4, isGroup: false, members: [ME, '5550166'], lastMessage: 'Auto bude hotové zítra dopoledne.', lastSender: '5550166', lastAt: ago(86400 * 3), unread: 0, muted: true },
  ];
  const messages = {
    1: [
      { id: 11, sender: '5550199', content: 'Ahoj! Jak se máš? 😊', created_at: ago(7200) },
      { id: 12, sender: ME, content: 'Čau, v pohodě, právě jsem dorazil z práce', created_at: ago(7100) },
      { id: 13, sender: ME, content: 'A ty?', created_at: ago(7090) },
      { id: 14, sender: '5550199', content: 'Taky dobrý. Koukni na ten západ slunce', created_at: ago(400) },
      { id: 15, sender: '5550199', content: '', attachments: [{ type: 'image', url: art(9) }], created_at: ago(380) },
      { id: 16, sender: '5550199', content: 'Dorazíš večer na pláž? 🌅', created_at: ago(240) },
    ],
  };
  const recents = [
    { id: 1, number: '5550199', outgoing: false, status: 'answered', duration: 312, created_at: ago(1800) },
    { id: 2, number: '5550177', outgoing: true, status: 'answered', duration: 45, created_at: ago(7200) },
    { id: 3, number: '5550188', outgoing: false, status: 'missed', duration: 0, created_at: ago(20000) },
    { id: 4, number: '5550188', outgoing: false, status: 'missed', duration: 0, created_at: ago(20500) },
    { id: 5, number: '1240', outgoing: true, status: 'answered', duration: 120, created_at: ago(90000), company: 'lsc' },
    { id: 6, number: null, hidden: true, outgoing: false, status: 'missed', duration: 0, created_at: ago(180000) },
  ];
  const author = (id, username, displayName, extra) => Object.assign({ id, username, displayName, avatar: face(id + 10), verified: false }, extra || {});
  const A = [author(1, 'anna.n', 'Anna Nováková', { verified: true }), author(2, 'lsnews', 'Los Santos News', { verified: true }), author(3, 'dave_cerny', 'David Černý'), author(4, 'karol.v', 'Karolína')];
  const post = (id, a, content, media, extra) => Object.assign({ id, author: A[a], content, media: media || [], likes: 12 + id * 7, liked: id % 3 === 0, reposts: id * 2, reposted: false, replies: id % 4, views: 400 + id * 91, createdAt: ago(id * 1900), mine: false }, extra || {});
  const feed = [
    post(1, 1, 'Policie uzavřela Vespucci Blvd kvůli nehodě. Objeďte to přes Strawberry Ave. #doprava', []),
    post(2, 0, 'Nejlepší káva ve městě je pořád v Bean Machine ☕️ kdo jde se mnou?', [{ type: 'image', url: art(21) }]),
    post(3, 2, 'Dneska večer závody na letišti Sandy Shores 🏁 @anna.n jdeš taky?', [{ type: 'image', url: art(22) }, { type: 'image', url: art(23) }]),
    post(4, 3, 'Západ slunce na Del Perro Pier 🌅', [{ type: 'image', url: art(24) }]),
    post(5, 1, 'Počasí: o víkendu slunečno, až 28 °C. #lossantos', []),
  ];

  const R = {
    'phone:load': () => ({ number: ME, name: 'Daniel Novák', email: 'daniel@xenon.mail', battery: 82, settings, contacts, notifications: [
      { id: 1, app: 'messages', title: 'Anna Nováková', content: 'Dorazíš večer na pláž? 🌅', created_at: ago(240) },
      { id: 2, app: 'wallet', title: 'Přijatá platba', content: 'David Černý vám poslal(a) $250', created_at: ago(5400) },
      { id: 3, app: 'chirp', title: 'Los Santos News', content: 'Policie uzavřela Vespucci Blvd kvůli nehodě.', created_at: ago(9000) },
    ], badges: { messages: 2, phone: 2, mail: 1 }, apps, companies, serverTime: now() }),
    'phone:badges': () => ({ messages: 2, phone: 0, mail: 1 }),
    'phone:companies': () => companies,
    'phone:setName': d => ({ name: d.name }),
    'settings:save': () => true,
    'contacts:get': () => contacts,
    'contacts:save': d => { const c = Object.assign({ id: d.id || Date.now() }, d); const i = contacts.findIndex(x => x.id === c.id); if (i >= 0) contacts[i] = c; else contacts.push(c); return c; },
    'contacts:delete': d => { const i = contacts.findIndex(x => x.id === d.id); if (i >= 0) contacts.splice(i, 1); return true; },
    'contacts:favourite': d => { const c = contacts.find(x => x.id === d.id); if (c) c.favourite = d.value; return true; },
    'contacts:block': () => [],
    'calls:recent': () => recents,
    'calls:clear': () => true,
    'call:start': d => ({ id: 1, number: d.number }),
    'messages:list': () => conversations,
    'messages:open': d => {
      const conv = conversations.find(c => c.id === d.conversationId) || conversations.find(c => !c.isGroup && c.members.includes(String(d.number)));
      if (!conv) return { conversation: { id: false, isGroup: false, members: [ME, d.number] }, messages: [] };
      return { conversation: Object.assign({}, conv, { unread: 0 }), messages: (messages[conv.id] || []).map(m => Object.assign({ conversation_id: conv.id, attachments: null }, m)), reads: { 5550199: ago(100) }, more: false };
    },
    'messages:send': d => ({ message: { id: Date.now(), conversation_id: d.conversationId || 1, sender: ME, content: d.content, attachments: d.attachments, created_at: now() }, conversationId: d.conversationId || 1 }),
    'photos:list': () => photos,
    'photos:save': d => { photos.unshift({ id: Date.now(), url: d.url, kind: d.kind || 'photo', created_at: now() }); return true; },
    'upload:config': () => ({ method: 'local', quality: 0.8, maxWidth: 1080 }),
    'media:upload': d => { const id = Date.now(); Media.cache[id] = d.data; return { url: 'xmedia://' + id }; },
    'wallet:get': () => ({ provider: new URLSearchParams(location.search).get('vel') ? 'vel_banking' : 'phone', cash: 1350, balance: 48250, card: { name: 'Daniel Novák', bank: 'Xenon Bank', last4: '4821', currency: 'USD' }, transactions: [
      { id: 1, amount: 250, label: 'Přijatá platba', counterparty: 'David Černý', created_at: ago(5400) },
      { id: 2, amount: -42, label: 'Bean Machine', counterparty: '', created_at: ago(30000) },
      { id: 3, amount: -1200, label: 'Nákup BTC', counterparty: 'Krypto', created_at: ago(90000) },
      { id: 4, amount: 3500, label: 'Výplata', counterparty: '', created_at: ago(200000) },
    ] }),
    'mail:counts': () => ({ inbox: 3, unread: 1, sent: 1, trash: 0 }),
    'mail:list': () => [
      { id: 1, sender: 'noreply@fleeca.bank', sender_name: 'Fleeca Bank', recipient: 'daniel@xenon.mail', subject: 'Váš měsíční výpis je připraven', body: 'Dobrý den,\nváš výpis za tento měsíc je k dispozici v aplikaci Peněženka.', is_read: false, created_at: ago(3000) },
      { id: 2, sender: 'anna@xenon.mail', sender_name: 'Anna Nováková', recipient: 'daniel@xenon.mail', subject: 'Fotky z víkendu', body: 'Posílám slíbené fotky 📸', is_read: true, created_at: ago(90000), attachments: [{ type: 'image', url: art(31) }] },
    ],
    'notes:list': () => [
      { id: 1, title: 'Nákup', content: 'Mléko\nChleba\nKáva', pinned: true, updated_at: ago(4000) },
      { id: 2, title: 'Nápady na víkend', content: 'Výlet na Mount Chiliad, grilovačka u jezera', updated_at: ago(200000) },
    ],
    'services:threads': d => d.company ? [
      { id: 1, company: d.company, name: 'Anna Nováková', number: '5550199', lastMessage: 'Dobrý den, potřebuju odtáhnout auto z Vespucci', lastAt: ago(600), unread: 1 },
      { id: 2, company: d.company, name: Fmt.number('5550981'), number: '5550981', lastMessage: 'Kolik stojí výměna pneumatik?', lastAt: ago(7200), unread: 1 },
    ] : [],
    'services:employees': d => {
      const c = companies.find(x => x.id === d.company) || {};
      const res = { employees: employees(d.company), manage: c.manage || null };
      if (c.manage) Object.assign(res, { grades: (gradesOf[d.company] || ['Zaměstnanec']).map((label, i, a) => ({ grade: i, name: label, label, boss: i === a.length - 1 })), myGrade: c.grade, unlimited: false });
      return res;
    },
    'services:duty': d => { const c = companies.find(x => x.id === d.company); if (c) { c.duty = d.value; c.online += d.value ? 1 : -1; } return companies; },
    'services:calls': d => { const c = companies.find(x => x.id === d.company); if (c) c.calls = d.value; return companies; },
    'services:account': () => account,
    'services:deposit': d => { account.balance += d.amount; account.transactions.unshift({ id: Date.now(), amount: d.amount, label: 'Vklad', counterparty: 'Daniel Mráz', created_at: now() }); return account; },
    'services:withdraw': d => { if (d.amount > account.balance) return { error: 'no_money' }; account.balance -= d.amount; account.transactions.unshift({ id: Date.now(), amount: -d.amount, label: 'Výběr', counterparty: 'Daniel Mráz', created_at: now() }); return account; },
    'services:grade': d => { const r = R['services:employees'](d); const e = r.employees.find(x => x.id === d.id); if (e) { e.grade = d.grade; e.gradeLabel = r.grades[d.grade].label; } return r; },
    'services:fire': d => { const r = R['services:employees'](d); r.employees = r.employees.filter(x => x.id !== d.id); return r; },
    'services:hire': d => R['services:employees'](d),
    'services:requests': () => requests,
    'services:request': d => { const c = companies.find(x => x.id === d.company); if (!c.online) return { error: 'no_employees' }; const r = { id: Date.now(), company: c.id, companyName: c.name, message: d.message, createdAt: now(), status: 'open', anonymous: d.anonymous }; requests.mine.unshift(r); return r; },
    'services:respond': d => { const r = requests.inbox.find(x => x.id === d.id); if (!r) return { error: 'not_found' }; if (d.accept) { r.status = 'accepted'; r.mine = true; return { coords: r.coords }; } requests.inbox = requests.inbox.filter(x => x !== r); return true; },
    'services:closeRequest': d => { requests.mine = requests.mine.filter(x => x.id !== d.id); requests.inbox = requests.inbox.filter(x => x.id !== d.id); return true; },
    'crypto:get': () => {
      const coins = [['btc', 'Bitcoin', 'BTC', 64200, '#f7931a'], ['eth', 'Ethereum', 'ETH', 3150, '#627eea'], ['sol', 'Solana', 'SOL', 145, '#14f195'], ['xnc', 'XenonCoin', 'XNC', 2.35, '#a259ff'], ['doge', 'Dogecoin', 'DOGE', 0.16, '#c2a633']].map(([id, name, symbol, base, color], k) => {
        let p = base; const history = [];
        for (let i = 0; i < 48; i++) { p *= 1 + Math.sin(i * 0.45 + k) * 0.012 + (Math.cos(i * 1.7 + k * 3) * 0.008); history.push(p); }
        return { id, name, symbol, color, price: p, change: (p - history[0]) / history[0] * 100, history };
      });
      return { coins, holdings: { btc: { amount: 0.0342, invested: 1900 }, xnc: { amount: 820, invested: 1500 } }, balance: 48250 };
    },
    'flame:me': () => ({ profile: { id: 1, name: 'Daniel', age: 27, bio: 'Auta, hudba a dobrá káva.', photos: [face(51)], interests: ['Auta', 'Hudba'], gender: 'm', lookingFor: 'f', active: true } }),
    'flame:deck': () => [
      { id: 2, name: 'Karolína', age: 24, bio: 'Miluju západy slunce na pláži a road tripy 🌴', photos: [art(61), art(62)], interests: ['Cestování', 'Pláž', 'Fotografie'] },
      { id: 3, name: 'Eliška', age: 26, bio: 'Kafe, knížky a pejsci.', photos: [art(63)], interests: ['Káva', 'Psi'], superLikedYou: true },
    ],
    'flame:matches': () => [{ id: 1, profile: { name: 'Bára', age: 25, photos: [art(64)] }, lastMessage: null }, { id: 2, profile: { name: 'Tereza', age: 23, photos: [art(65)] }, lastMessage: 'Tak v sobotu? 😊', lastAt: ago(5000) }],
    'shadow:me': () => ({ name: 'ghost_42', key: 'a1b2c3d4e5' }),
    'shadow:channels': () => [{ id: 1, name: 'night-riders', lastMessage: 'sraz ve 2 u doků', lastAt: ago(600), locked: true, members: 6 }, { id: 2, name: 'market', lastMessage: 'mám co potřebuješ', lastAt: ago(8000), locked: false, members: 14 }],
    'shadow:messages': () => [
      { id: 1, name: 'viper', key: 'ffe1', content: 'někdo dneska?', createdAt: ago(900) },
      { id: 2, name: 'ghost_42', key: 'a1b2c3d4e5', content: 'jo, sraz ve 2 u doků', createdAt: ago(600) },
    ],
    'ads:list': d => d.app === 'market'
      ? [{ id: 1, app: 'market', author: 'David Černý', number: '5550144', title: 'Sultan RS – tuning', price: 85000, category: 'cars', media: [art(71)], createdAt: ago(3000) }, { id: 2, app: 'market', author: 'Anna Nováková', number: '5550199', title: 'Horské kolo', price: 1200, category: 'other', media: [art(72)], sold: true, createdAt: ago(60000) }, { id: 3, app: 'market', author: 'Lukáš Horák', number: '5550188', title: 'Byt Vinewood – 2+kk', price: 340000, category: 'housing', media: [art(73), art(74)], createdAt: ago(90000) }]
      : [{ id: 4, app: 'pages', author: 'Mechanik Tony', number: '5550166', title: 'Opravy aut 24/7, přijedu za vámi', description: 'Výměna kol, motory, tuning. Volejte kdykoliv.', category: 'services', createdAt: ago(1500) }, { id: 5, app: 'pages', author: 'Downtown Cab', number: '914', title: 'Hledáme řidiče taxi', description: 'Flexibilní pracovní doba, dobré peníze.', price: 2500, category: 'jobs', createdAt: ago(40000) }],
    'social:me': () => ({ account: Object.assign({}, author(9, 'daniel', 'Daniel Novák'), { stats: { posts: 12, followers: 340, following: 128 }, unread: 3 }) }),
    'social:feed': () => feed,
    'social:stories': () => [{ author: A[0], items: [{ id: 91, media: [{ url: art(81) }], createdAt: ago(3000) }] }, { author: A[3], items: [{ id: 92, media: [{ url: art(82) }], createdAt: ago(5000) }] }],
    'social:trending': () => [{ tag: 'lossantos', count: 128 }, { tag: 'doprava', count: 64 }, { tag: 'závody', count: 31 }],
    'social:activity': () => [],
  };

  window.Dev = {
    async post(name, data) {
      await new Promise(r => setTimeout(r, 30));
      if (name === 'server') {
        const fn = R[data.name];
        if (fn) return fn(data.data || {});
        return /:(list|recent|threads|matches|deck|nearby|channels|messages|feed|activity)$/.test(data.name) ? [] : { ok: true };
      }
      if (name === 'velbank') {
        const vel = window.__vel = window.__vel || { settings: { defaultAccount: 1 }, cash: 1350, accounts: [
          { id: 1, type: 'checking', name: 'Osobní účet', balance: 48250, iban: 'LS12 0800 4417 2290', primary: true },
          { id: 2, type: 'savings', name: 'Spoření', balance: 125000, iban: 'LS12 0800 4417 7731' },
          { id: 3, type: 'business', name: 'Daniel Mráz s.r.o.', balance: 9600, iban: 'LS12 0800 9912 0042' },
        ] };
        if (data.action === 'data') return { ok: true, data: vel };
        if (data.action === 'history') return { ok: true, data: [
          { type: 'transfer_in', amount: 2500, note: '@transfer_from|Eva Svobodová (777-123456)', time: ago(3600) },
          { type: 'withdraw', amount: 400, note: '@cash_withdraw', time: ago(7200) },
          { type: 'deposit', amount: 3200, note: '@paycheck', time: ago(86400) },
          { type: 'transfer_out', amount: 1200, note: '@transfer_to|LS Customs (603-456789) – oprava', time: ago(90000) },
          { type: 'move_out', amount: 5000, note: '@move_to|Spoření', time: ago(200000) },
        ] };
        if (data.action === 'setDefault') { vel.settings.defaultAccount = data.id; return { ok: true, data: vel }; }
        if (data.action === 'move') { const a = vel.accounts.find(x => x.id === data.from), b = vel.accounts.find(x => x.id === data.to); if (a.balance < data.amount) return { ok: false, message: 'Nedostatek peněz na účtu.' }; a.balance -= data.amount; b.balance += data.amount; return { ok: true, data: vel }; }
      }
      if (name === 'world') return { weather: 'EXTRASUNNY', nextWeather: 'CLOUDS', hour: new Date().getHours(), city: 'Los Santos' };
      if (name === 'location') return { x: 215, y: -810, z: 30, heading: 40, street: 'Strawberry Ave', cross: 'Vespucci Blvd', zone: 'Pillbox Hill' };
      if (name === 'close') { OS.close(); setTimeout(() => OS.open(), 600); return true; }
      if (name === 'cameraShot') {
        // stands in for screenshot-basic: a 1920×1080 "game" frame
        if (new URLSearchParams(location.search).get('noshot')) return { error: 'no_screenshot' };
        await new Promise(r => setTimeout(r, data.preview ? 40 : 120));
        const c = document.createElement('canvas'); c.width = 1920; c.height = 1080;
        const x = c.getContext('2d'); const tm = performance.now() / 1000;
        const g = x.createLinearGradient(0, 0, 0, 1080); g.addColorStop(0, '#3d7cc9'); g.addColorStop(0.6, '#f5c690'); g.addColorStop(0.61, '#3a4038'); g.addColorStop(1, '#1f231d');
        x.fillStyle = g; x.fillRect(0, 0, 1920, 1080);
        x.fillStyle = '#fff3c4'; x.beginPath(); x.arc(960 + Math.sin(tm) * 220, 470, 70, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#20251e'; for (let i = 0; i < 14; i++) x.fillRect(i * 145, 650 - ((i * 53) % 190) - 60, 120, 400);
        x.fillStyle = '#fff'; x.font = 'bold 64px sans-serif'; x.textAlign = 'center'; x.fillText('screenshot-basic ' + new Date().toLocaleTimeString(), 960, 900);
        return { image: c.toDataURL('image/jpeg', data.preview ? 0.4 : 0.9) };
      }
      return true;
    },
    start() {
      const cfg = { locale: 'cs', dateLocale: 'cs-CZ', use24: true, city: 'Los Santos', currency: 'USD', cardName: 'Xenon Bank', maxTransfer: 1000000, numberFormat: '{3}-{4}', allowFrameColor: true, allowExternal: true, battery: true, mailDomain: 'xenon.mail', chirpMax: 280,
        stations: [{ name: 'Groove Salad', genre: 'Chillout', url: '', color: '#2fb37a' }, { name: 'Lush', genre: 'Vocal / Electronica', url: '', color: '#d6457a' }, { name: 'Beat Blender', genre: 'Deep House', url: '', color: '#6a5cff' }, { name: 'Indie Pop Rocks', genre: 'Indie', url: '', color: '#ff8a3d' }],
        places: [{ name: 'Nemocnice Pillbox', x: 298, y: -584, icon: 'cross', color: '#ff3b30' }, { name: 'Policie Mission Row', x: 441, y: -982, icon: 'shield', color: '#007aff' }, { name: 'Letiště LSIA', x: -1037, y: -2737, icon: 'plane', color: '#5856d6' }, { name: 'Del Perro Pier', x: -1850, y: -1231, icon: 'star', color: '#00c7be' }],
        downloadTime: 1200, dock: ['phone', 'messages', 'camera', 'music'], cameraHint: true, crypto: true, adsCost: { pages: 0, market: 0 }, resource: 'advanced_phone',
        serviceCategories: [{ id: 'emergency', label: 'Státní složky' }, { id: 'business', label: 'Firmy a služby' }] };
      const q = new URLSearchParams(location.search);
      if (q.get('lang')) cfg.locale = q.get('lang');
      if (q.get('setup')) settings.setupDone = false;
      if (q.get('dark')) settings.darkMode = true;
      if (q.get('nobat')) cfg.battery = false;
      cfg.camera = { preview: q.get('shot') ? 'screenshot' : 'auto', fps: 10, screenshot: !q.get('noshot') };
      NUI.handlers.boot({ phone: R['phone:load'](), config: cfg });
      NUI.handlers.battery({ level: 82, charging: false });
      setTimeout(() => {
        NUI.handlers.open();
        if (q.get('unlock')) OS.unlock();
        if (q.get('app')) setTimeout(() => OS.openApp(q.get('app')), 200);
      }, 300);
    },
  };
})();

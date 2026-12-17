'use strict';
/* CCTV NUI – veškerý text vkládán přes textContent (ochrana proti XSS) */
const RES = (typeof GetParentResourceName === 'function') ? GetParentResourceName() : 'cctv_system';
const $ = (id) => document.getElementById(id);
let S = {};            // překlady
let DATA = null;       // payload tabletu
let sel = { sys: null, biz: null, cam: null };
let toastTimer = null;

const t = (k, d) => (S[k] !== undefined ? S[k] : (d !== undefined ? d : k));
function post(name, data) {
    return fetch(`https://${RES}/${name}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(data || {}),
    }).then((r) => r.json()).catch(() => ({}));
}
function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
}
function toast(msg, type) {
    const n = $('toast');
    n.textContent = msg; n.className = type || '';
    n.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => n.classList.add('hidden'), 3500);
}
function res(r, okMsg) {
    if (r && r.ok) { if (okMsg) toast(okMsg, 'success'); return true; }
    toast((r && r.message) || t('error_generic', 'Chyba'), 'error');
    return false;
}

/* ---------------- Statické texty ---------------- */
function applyStrings() {
    $('tbTitle').textContent = t('title', 'CCTV tablet');
    $('btnRefresh').textContent = t('refresh', 'Obnovit');
    $('btnClose').textContent = t('close', 'Zavřít');
    $('search').placeholder = t('search', 'Hledat…');
    $('btnMembers').textContent = t('members', 'Zaměstnanci');
    $('modalCancel').textContent = t('cancel', 'Zrušit');
    $('modalOk').textContent = t('confirm', 'Potvrdit');
    $('phTitle').textContent = t('placement', 'Instalace kamery');
    $('phPosL').textContent = t('position', 'Pozice');
    $('phRotL').textContent = t('rotation', 'Rotace');
    $('phAxisL').textContent = t('axis', 'Osa');
    $('phLockL').textContent = t('precise', 'Přesný režim');
    $('blackoutText').textContent = t('no_signal', 'NO SIGNAL');
}

/* ---------------- Tablet ---------------- */
function sections() {
    const list = [];
    if (!DATA) return list;
    (DATA.business || []).forEach((b) => list.push({ sys: 'business', biz: b.id, label: b.name, sub: t('business', 'Business'), data: b }));
    if (DATA.police) {
        list.push({ sys: 'police', biz: null, label: DATA.police.department, sub: t('police', 'Policie'), data: DATA.police });
        if ((DATA.police.businessCameras || []).length) {
            list.push({ sys: 'policeBiz', biz: null, label: t('business_cameras', 'Kamery businessů'), sub: t('police', 'Policie'), data: DATA.police });
        }
    }
    return list;
}
function currentSection() {
    const all = sections();
    return all.find((s) => s.sys === sel.sys && s.biz === sel.biz) || all[0] || null;
}
function camsOf(sec) {
    if (!sec) return [];
    if (sec.sys === 'policeBiz') return sec.data.businessCameras || [];
    return sec.data.cameras || [];
}

function createBusinessDialog() {
    const inp = el('input'); inp.maxLength = 40;
    openModal(t('create_business', 'Vytvořit business'), labelled(t('business_name', 'Název businessu'), inp), async () => {
        if (res(await post('createBusiness', { name: inp.value }), t('business_created', 'Business byl vytvořen'))) closeModal();
    });
}

function renderTabs() {
    const box = $('sideTabs'); box.textContent = '';
    if (DATA && DATA.canCreateBusiness) box.appendChild(actionBtn('+ ' + t('create_business', 'Vytvořit business'), 'primary', createBusinessDialog));
    const cur = currentSection();
    let lastSub = null;
    sections().forEach((s) => {
        if (s.sub !== lastSub) { box.appendChild(el('div', 'group', s.sub)); lastSub = s.sub; }
        const tab = el('div', 'tab' + (cur && cur.sys === s.sys && cur.biz === s.biz ? ' active' : ''));
        tab.appendChild(el('div', null, s.label));
        tab.appendChild(el('small', null, `${camsOf(s).length} ${t('cameras', 'kamer')}`));
        tab.onclick = () => { sel = { sys: s.sys, biz: s.biz, cam: null }; renderAll(); };
        box.appendChild(tab);
    });
}

function statusText(s) { return t('status_' + s, s); }
function renderFilters(sec) {
    const fc = $('filterCategory'); const prev = fc.value;
    fc.textContent = '';
    fc.appendChild(new Option(t('all_categories', 'Všechny kategorie'), ''));
    ((sec && sec.data.categories) || []).forEach((c) => fc.appendChild(new Option(c.label, c.key)));
    fc.value = [...fc.options].some((o) => o.value === prev) ? prev : '';
    const fs = $('filterStatus'); const ps = fs.value;
    fs.textContent = '';
    [['', t('all_statuses', 'Všechny stavy')], ['ok', statusText('ok')], ['damaged', statusText('damaged')], ['destroyed', statusText('destroyed')]]
        .forEach(([v, l]) => fs.appendChild(new Option(l, v)));
    fs.value = ps;
}

function catLabel(sec, key) {
    if (!key) return t('no_category', 'Bez kategorie');
    const c = ((sec && sec.data.categories) || []).find((x) => x.key === key);
    return c ? c.label : key;
}

function renderList(sec) {
    const box = $('camList'); box.textContent = '';
    const q = $('search').value.trim().toLowerCase();
    const fc = $('filterCategory').value; const fs = $('filterStatus').value;
    const cams = camsOf(sec).filter((c) =>
        (!q || (c.name || '').toLowerCase().includes(q) || (c.location || '').toLowerCase().includes(q) || String(c.id) === q) &&
        (!fc || c.category === fc) && (!fs || c.status === fs));
    if (!sec) { box.appendChild(el('div', 'empty', t('no_business_hint', 'Zatím nemáš žádný business.'))); return; }
    if (!cams.length) { box.appendChild(el('div', 'empty', t('no_cameras', 'Žádné kamery'))); return; }
    const groups = {};
    cams.forEach((c) => { const k = c.category || ''; (groups[k] = groups[k] || []).push(c); });
    Object.keys(groups).sort().forEach((k) => {
        box.appendChild(el('div', 'cat-title', catLabel(sec, k)));
        groups[k].forEach((c) => {
            const card = el('div', 'cam-card' + (sel.cam === c.id ? ' active' : ''));
            const left = el('div');
            left.appendChild(el('b', null, c.name));
            left.appendChild(el('div', 'meta', `#${c.id} · ${c.location || ''}`));
            card.appendChild(left);
            card.appendChild(el('span', 'badge ' + c.status, statusText(c.status)));
            card.onclick = () => { sel.cam = c.id; renderList(sec); renderDetail(sec); };
            box.appendChild(card);
        });
    });
}

function row(label, value) {
    const r = el('div', 'detail-row'); r.appendChild(el('span', null, label)); r.appendChild(el('span', null, value)); return r;
}
function actionBtn(text, cls, fn) {
    const b = el('button', 'btn ' + (cls || ''), text); b.onclick = fn; return b;
}

function renderDetail(sec) {
    const box = $('camDetail'); box.textContent = '';
    const cam = camsOf(sec).find((c) => c.id === sel.cam);
    if (!cam) { box.appendChild(el('div', 'empty', t('select_camera', 'Vyber kameru ze seznamu'))); return; }
    box.appendChild(el('h2', null, cam.name));
    box.appendChild(row('ID', '#' + cam.id));
    box.appendChild(row(t('category', 'Kategorie'), catLabel(sec, cam.category)));
    box.appendChild(row(t('location', 'Lokace'), cam.location || '-'));
    box.appendChild(row(t('model', 'Model'), cam.modelLabel || '-'));
    box.appendChild(row(t('type', 'Typ'), t('type_' + cam.type, cam.type)));
    box.appendChild(row(t('status', 'Stav'), statusText(cam.status)));
    box.appendChild(row(t('health', 'Zdraví'), Math.max(0, Math.round(cam.health)) + ' %'));
    box.appendChild(row(t('installed', 'Nainstalováno'), cam.installedAt || '-'));
    box.appendChild(row(t('installer', 'Instaloval'), cam.installerName || '-'));
    if (cam.businessName) box.appendChild(row(t('business', 'Business'), cam.businessName));

    const can = cam.can || {};
    const acts = el('div', 'detail-actions');
    if (can.view) {
        const b = actionBtn(t('view', 'Sledovat'), 'primary', () => post('view', { id: cam.id }));
        if (cam.status === 'destroyed') b.textContent = t('view_destroyed', 'Sledovat (bez signálu)');
        acts.appendChild(b);
    }
    acts.appendChild(actionBtn(t('locate', 'Označit na mapě'), '', () => post('locate', { x: cam.x, y: cam.y })));
    if (can.rename) acts.appendChild(actionBtn(t('rename', 'Přejmenovat'), '', () => renameDialog(cam)));
    if (can.category) acts.appendChild(actionBtn(t('set_category', 'Změnit kategorii'), '', () => categoryDialog(sec, cam)));
    if (can.repair && cam.status !== 'ok') acts.appendChild(actionBtn(t('repair', 'Opravit'), '', () => post('repair', { id: cam.id })));
    if (can.remove) acts.appendChild(actionBtn(t('remove', 'Odebrat'), 'danger', () => confirmDialog(t('remove_confirm', 'Opravdu odebrat kameru?') + ' #' + cam.id, async () => {
        if (res(await post('remove', { id: cam.id }))) sel.cam = null;
    })));
    box.appendChild(acts);
}

function renderAll() {
    const sec = currentSection();
    if (sec) { sel.sys = sec.sys; sel.biz = sec.biz; }
    renderTabs();
    renderFilters(sec);
    renderList(sec);
    renderDetail(sec);
    const info = $('sectionInfo');
    if (sec && sec.sys !== 'policeBiz') info.textContent = `${t('limit', 'Limit')}: ${sec.data.count}/${sec.data.limit > 0 ? sec.data.limit : '∞'}`;
    else info.textContent = '';
    const canMembers = sec && sec.sys === 'business' && sec.data.perms && sec.data.perms.manage_perms;
    $('btnMembers').classList.toggle('hidden', !canMembers);
}

/* ---------------- Modály ---------------- */
let modalCb = null;
function openModal(title, body, onOk, okText, hideOk) {
    $('modalTitle').textContent = title;
    const mb = $('modalBody'); mb.textContent = '';
    if (body) mb.appendChild(body);
    $('modalOk').textContent = okText || t('confirm', 'Potvrdit');
    $('modalOk').classList.toggle('hidden', !!hideOk);
    $('modalCancel').textContent = hideOk ? t('close', 'Zavřít') : t('cancel', 'Zrušit');
    modalCb = onOk;
    $('modal').classList.remove('hidden');
    const f = mb.querySelector('input,select'); if (f) f.focus();
}
function closeModal() { $('modal').classList.add('hidden'); modalCb = null; }
$('modalCancel').onclick = closeModal;
$('modalOk').onclick = async () => { const cb = modalCb; if (cb) await cb(); };

function confirmDialog(text, fn) {
    openModal(t('confirm', 'Potvrdit'), el('div', null, text), async () => { closeModal(); await fn(); await post('refresh'); });
}
function labelled(text, input) { const w = el('div'); w.appendChild(el('label', null, text)); w.appendChild(input); return w; }

function renameDialog(cam) {
    const inp = el('input'); inp.value = cam.name; inp.maxLength = 40;
    const w = labelled(t('name', 'Název'), inp);
    openModal(t('rename', 'Přejmenovat'), w, async () => {
        if (res(await post('rename', { id: cam.id, name: inp.value }), t('saved', 'Uloženo'))) closeModal();
    });
}

function categoryDialog(sec, cam) {
    const w = el('div');
    const select = el('select');
    select.appendChild(new Option(t('no_category', 'Bez kategorie'), ''));
    (sec.data.categories || []).forEach((c) => select.appendChild(new Option(c.label, c.key)));
    select.value = cam.category || '';
    w.appendChild(labelled(t('category', 'Kategorie'), select));
    let nameInp = null;
    if (sec.data.canCreateCategory) {
        nameInp = el('input'); nameInp.maxLength = 24; nameInp.placeholder = t('new_category', 'Nová kategorie (volitelné)');
        w.appendChild(labelled(t('new_category', 'Nová kategorie (volitelné)'), nameInp));
    }
    openModal(t('set_category', 'Změnit kategorii'), w, async () => {
        let cat = select.value;
        const nn = nameInp ? nameInp.value.trim() : '';
        if (nn) {
            const sys = sec.sys === 'business' ? 'business' : 'police';
            if (!res(await post('createCategory', { system: sys, businessId: sec.biz, name: nn }))) return;
            cat = nn;
        }
        if (res(await post('setCategory', { id: cam.id, category: cat }), t('saved', 'Uloženo'))) closeModal();
    });
}

/* ---------------- Členové businessu ---------------- */
const BIZ_PERMS = ['view', 'install', 'rename', 'remove', 'repair', 'category', 'manage_perms'];
function permGrid(current, disabled) {
    const g = el('div', 'perm-grid'); const boxes = {};
    BIZ_PERMS.forEach((p) => {
        const l = el('label'); const c = el('input'); c.type = 'checkbox'; c.checked = !!(current && current[p]); c.disabled = !!disabled;
        boxes[p] = c; l.appendChild(c); l.appendChild(document.createTextNode(' ' + t('perm_' + p, p))); g.appendChild(l);
    });
    return { grid: g, read: () => { const o = {}; BIZ_PERMS.forEach((p) => { o[p] = boxes[p].checked; }); return o; } };
}

async function membersDialog() {
    const sec = currentSection(); if (!sec || sec.sys !== 'business') return;
    const r = await post('members', { businessId: sec.biz });
    if (!r.ok) { res(r); return; }
    const w = el('div');
    (r.members || []).forEach((m) => {
        const wrap = el('div', 'member');
        const nm = el('div'); nm.appendChild(el('b', null, m.name));
        wrap.appendChild(nm);
        if (m.owner) { wrap.appendChild(el('span', 'badge ok', t('owner', 'Majitel'))); }
        else {
            const btns = el('div');
            btns.appendChild(actionBtn(t('permissions', 'Práva'), 'small', () => editPerms(sec, m)));
            btns.appendChild(actionBtn(t('remove', 'Odebrat'), 'small danger', async () => {
                if (res(await post('removeMember', { businessId: sec.biz, identifier: m.identifier }), t('saved', 'Uloženo'))) membersDialog();
            }));
            wrap.appendChild(btns);
        }
        w.appendChild(wrap);
    });
    w.appendChild(el('label', null, t('add_member', 'Přidat hráče (server ID)')));
    const idInp = el('input'); idInp.type = 'number'; idInp.min = 1; w.appendChild(idInp);
    const pg = permGrid({ view: true }); w.appendChild(pg.grid);
    w.appendChild(actionBtn(t('add', 'Přidat'), 'primary', async () => {
        if (res(await post('addMember', { businessId: sec.biz, serverId: Number(idInp.value), perms: pg.read() }), t('saved', 'Uloženo'))) membersDialog();
    }));
    openModal(t('members', 'Zaměstnanci') + ' – ' + sec.label, w, null, null, true);
}
function editPerms(sec, m) {
    const pg = permGrid(m.perms);
    openModal(m.name, pg.grid, async () => {
        if (res(await post('setMemberPerms', { businessId: sec.biz, identifier: m.identifier, perms: pg.read() }), t('saved', 'Uloženo'))) membersDialog();
    });
}

/* ---------------- Události tabletu ---------------- */
$('btnClose').onclick = () => post('close');
$('btnRefresh').onclick = () => post('refresh');
$('btnMembers').onclick = membersDialog;
['search', 'filterCategory', 'filterStatus'].forEach((id) => $(id).addEventListener('input', () => { const s = currentSection(); renderList(s); }));
document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('modal').classList.contains('hidden')) closeModal();
    else if (!$('tablet').classList.contains('hidden')) post('close');
});

/* ---------------- HUD kamery ---------------- */
const hud = $('camhud');
let noiseTimer = null;
function startNoise() {
    if (noiseTimer) return;
    const c = $('noise'); c.width = 160; c.height = 90;
    const g = c.getContext('2d');
    noiseTimer = setInterval(() => {
        const img = g.createImageData(160, 90);
        for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
        g.putImageData(img, 0, 0);
    }, 90);
}
function stopNoise() { clearInterval(noiseTimer); noiseTimer = null; }
function setCamStatus(status) {
    hud.classList.remove('damaged', 'destroyed');
    if (status === 'damaged' || status === 'destroyed') hud.classList.add(status);
    $('blackout').classList.toggle('hidden', status !== 'destroyed');
    const st = $('hudStatus'); st.textContent = `${t('status', 'Stav')}: ${statusText(status)}`; st.className = 'status ' + status;
    if (status === 'ok') stopNoise(); else startNoise();
}
function showCamHud(d) {
    if (!d.visible) { hud.classList.add('hidden'); stopNoise(); return; }
    $('hudName').textContent = d.name || '';
    $('hudCat').textContent = d.category || '';
    $('hudId').textContent = '#' + d.id;
    $('hudType').textContent = t('type_' + d.camType, d.camType || '');
    $('hudLoc').textContent = `${t('location', 'Lokace')}: ${d.location || '-'}`;
    $('hudTele').textContent = '';
    const c = $('hudControls'); c.textContent = '';
    (d.controls || []).forEach((x) => c.appendChild(el('span', null, x)));
    setCamStatus(d.status);
    hud.classList.remove('hidden');
}

/* ---------------- HUD instalace ---------------- */
function showPlaceHud(d) {
    const p = $('placehud');
    if (!d.visible) { p.classList.add('hidden'); return; }
    const ul = $('phControls'); ul.textContent = '';
    (S.placeControls || []).forEach((x) => ul.appendChild(el('li', null, x)));
    p.classList.remove('hidden');
}
function updatePlaceHud(d) {
    $('phPos').textContent = `${d.x}, ${d.y}, ${d.z}`;
    $('phRot').textContent = `${d.rx}, ${d.ry}, ${d.rz}`;
    $('phAxis').textContent = String(d.axis || '').toUpperCase();
    $('phLock').textContent = d.locked ? t('yes', 'ANO') : t('no', 'NE');
    const v = $('phValid');
    v.className = 'ph-valid ' + (d.valid ? 'ok' : 'bad');
    v.textContent = d.valid ? t('place_ok', 'Pozice platná') : (d.reason || t('place_invalid', 'Neplatná pozice'));
}

/* ---------------- Zprávy z Lua ---------------- */
window.addEventListener('message', (ev) => {
    const d = ev.data || {};
    switch (d.action) {
        case 'tabletOpen':
            S = d.strings || {}; applyStrings();
            DATA = d.data;
            sel = { sys: null, biz: null, cam: null };
            if (d.focusId) {
                const all = sections();
                for (const s of all) { if (camsOf(s).some((c) => c.id === d.focusId)) { sel = { sys: s.sys, biz: s.biz, cam: d.focusId }; break; } }
            }
            $('search').value = '';
            $('tablet').classList.remove('hidden');
            renderAll();
            break;
        case 'tabletData':
            DATA = d.data; renderAll(); break;
        case 'tabletClose':
            $('tablet').classList.add('hidden'); closeModal(); DATA = null; break;
        case 'camHud':
            if (d.strings) { S = d.strings; applyStrings(); }
            showCamHud(d); break;
        case 'camTelemetry': {
            const parts = [];
            if (d.zoom !== undefined && d.zoom !== null) parts.push(`ZOOM ${d.zoom}x`);
            if (d.pan !== undefined && d.pan !== null) parts.push(`PAN ${d.pan}°`);
            if (d.tilt !== undefined && d.tilt !== null) parts.push(`TILT ${d.tilt}°`);
            $('hudTele').textContent = parts.join(' · ');
            break;
        }
        case 'camClock': $('hudClock').textContent = d.time || ''; break;
        case 'camStatus': setCamStatus(d.status); break;
        case 'placeHud': if (d.strings) { S = d.strings; applyStrings(); } showPlaceHud(d); break;
        case 'placeUpdate': updatePlaceHud(d); break;
    }
});

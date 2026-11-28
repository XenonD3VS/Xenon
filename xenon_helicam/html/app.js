(() => {
    'use strict';

    const RES = typeof GetParentResourceName === 'function' ? GetParentResourceName() : 'xenon_helicam';
    const $ = (id) => document.getElementById(id);

    const hud = $('hud');
    const help = $('help');
    const reticle = $('reticle');

    let L = {};
    let helpDuration = 7500;
    let helpTimer = null;
    let shownAt = 0;
    let clockTimer = null;

    const t = (key) => (L[key] !== undefined ? L[key] : key);
    const pad = (n, len = 3) => String(Math.max(0, Math.round(n)) % (len === 3 ? 360 : 1e9)).padStart(len, '0');
    const mmss = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
    const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

    function fmtPos(x, y) {
        const ns = y >= 0 ? 'N' : 'S';
        const ew = x >= 0 ? 'E' : 'W';
        return `${ns} ${Math.abs(y).toFixed(2)}  ${ew} ${Math.abs(x).toFixed(2)}`;
    }

    // ------------------------------------------------------------------
    // Compass tape
    // ------------------------------------------------------------------
    const PX = 4;
    const WIN = 520;
    const CARD = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    const strip = $('tapeStrip');
    let lastBearing = null;

    (function buildTape() {
        const frag = document.createDocumentFragment();
        for (let d = -180; d <= 540; d += 5) {
            const x = (d + 180) * PX;
            const norm = ((d % 360) + 360) % 360;
            const tick = document.createElement('div');
            tick.className = 'tick' + (norm % 15 === 0 ? ' major' : '');
            tick.style.left = `${x}px`;
            frag.appendChild(tick);
            if (norm % 15 === 0) {
                const label = document.createElement('div');
                const card = CARD[norm];
                label.className = 'tick-label' + (card ? ' card' : '');
                label.style.left = `${x}px`;
                label.textContent = card || String(norm).padStart(3, '0');
                frag.appendChild(label);
            }
        }
        strip.style.width = `${720 * PX}px`;
        strip.appendChild(frag);
    })();

    function setTape(bearing) {
        const jump = lastBearing !== null && Math.abs(bearing - lastBearing) > 180;
        strip.classList.toggle('jump', jump);
        strip.style.transform = `translateX(${WIN / 2 - (bearing + 180) * PX}px)`;
        lastBearing = bearing;
        setText($('tapeReadout'), `${pad(bearing)}°`);
    }

    // ------------------------------------------------------------------
    // Pitch scale
    // ------------------------------------------------------------------
    const PITCH_TOP = 20;
    const PITCH_BOTTOM = -90;
    const PITCH_H = 300;
    const pitchY = (p) => ((PITCH_TOP - p) / (PITCH_TOP - PITCH_BOTTOM)) * PITCH_H;

    (function buildPitch() {
        const scale = $('pitchScale');
        for (let p = PITCH_TOP; p >= PITCH_BOTTOM; p -= 10) {
            const tick = document.createElement('div');
            const major = p % 30 === 0;
            tick.className = 'pitch-tick' + (major ? ' major' : '');
            tick.style.top = `${pitchY(p)}px`;
            if (major) {
                const s = document.createElement('span');
                s.textContent = p;
                tick.appendChild(s);
            }
            scale.appendChild(tick);
        }
    })();

    function setPitch(p) {
        const clamped = Math.max(PITCH_BOTTOM, Math.min(PITCH_TOP, p));
        $('pitchCaret').style.top = `${pitchY(clamped)}px`;
        setText($('pitchValue'), `${Math.round(p)}°`);
    }

    // ------------------------------------------------------------------
    // Gimbal
    // ------------------------------------------------------------------
    const SVG_NS = 'http://www.w3.org/2000/svg';
    (function buildGimbal() {
        const g = $('gimbalTicks');
        for (let a = 0; a < 360; a += 30) {
            const r1 = a % 90 === 0 ? 44 : 47;
            const rad = (a * Math.PI) / 180;
            const line = document.createElementNS(SVG_NS, 'line');
            line.setAttribute('x1', (Math.sin(rad) * r1).toFixed(2));
            line.setAttribute('y1', (-Math.cos(rad) * r1).toFixed(2));
            line.setAttribute('x2', (Math.sin(rad) * 52).toFixed(2));
            line.setAttribute('y2', (-Math.cos(rad) * 52).toFixed(2));
            line.setAttribute('class', 'gt' + (a % 90 === 0 ? ' major' : ''));
            g.appendChild(line);
        }
    })();

    let lastConeFov = null;
    function setGimbal(rel, acBearing, fov) {
        const cone = $('gimbalCone');
        if (lastConeFov === null || Math.abs(fov - lastConeFov) > 0.2) {
            lastConeFov = fov;
            const vRad = (fov * Math.PI) / 180;
            const half = Math.min(Math.atan(Math.tan(vRad / 2) * (16 / 9)), Math.PI / 2.2);
            const r = 50;
            const x = (Math.sin(half) * r).toFixed(2);
            const y = (-Math.cos(half) * r).toFixed(2);
            cone.setAttribute('d', `M0 0 L${-x} ${y} A${r} ${r} 0 0 1 ${x} ${y} Z`);
        }
        cone.setAttribute('transform', `rotate(${rel.toFixed(1)})`);
        $('gimbalNorth').setAttribute('transform', `rotate(${(-acBearing).toFixed(1)})`);
        setText($('relBearing'), pad(rel));
    }

    // ------------------------------------------------------------------
    // Clock
    // ------------------------------------------------------------------
    function tickClock() {
        const iso = new Date().toISOString();
        setText($('clockDate'), iso.slice(0, 10).replace(/-/g, '/'));
        setText($('clockTime'), `${iso.slice(11, 19)}Z`);
        setText($('elapsed'), mmss((Date.now() - shownAt) / 1000));
    }

    // ------------------------------------------------------------------
    // Help
    // ------------------------------------------------------------------
    function buildHelp(rows) {
        const body = $('helpRows');
        body.textContent = '';
        rows.forEach((row) => {
            const tr = document.createElement('tr');
            const label = document.createElement('td');
            label.textContent = row.label;
            const key = document.createElement('td');
            const keySpan = document.createElement('span');
            keySpan.className = 'key';
            keySpan.textContent = row.key || '—';
            key.appendChild(keySpan);
            const padTd = document.createElement('td');
            const padSpan = document.createElement('span');
            padSpan.className = 'key pad';
            padSpan.textContent = row.pad || '—';
            padTd.appendChild(padSpan);
            tr.append(label, key, padTd);
            body.appendChild(tr);
        });
    }

    function showHelp() {
        help.classList.add('shown');
        clearTimeout(helpTimer);
        helpTimer = setTimeout(() => help.classList.remove('shown'), helpDuration);
    }

    // ------------------------------------------------------------------
    // Toasts
    // ------------------------------------------------------------------
    function toast(text, kind) {
        const box = $('toasts');
        const el = document.createElement('div');
        el.className = `toast ${kind || 'info'}`;
        el.textContent = text;
        box.appendChild(el);
        while (box.children.length > 4) box.removeChild(box.firstChild);
        setTimeout(() => {
            el.classList.add('out');
            setTimeout(() => el.remove(), 320);
        }, 2600);
    }

    // ------------------------------------------------------------------
    // Render
    // ------------------------------------------------------------------
    const MODES = { 1: ['tv', 'mode_tv'], 2: ['nv', 'mode_nv'], 3: ['flir', 'mode_flir'] };

    function renderEntity(ent) {
        const box = $('entityInfo');
        box.textContent = '';
        if (!ent) return;
        const add = (label, value) => {
            if (value === undefined || value === null || value === '') return;
            const s = document.createElement('span');
            s.textContent = label;
            const b = document.createElement('b');
            b.textContent = String(value).trim();
            box.append(s, b);
        };
        add(ent.kind === 'vehicle' ? t('hud_vehicle') : t('hud_person'), ent.model);
        if (ent.kind === 'vehicle') add(t('hud_plate'), ent.plate);
        add(t('hud_direction'), ent.dir);
        if (typeof ent.spd === 'number') add(t('hud_true_speed'), `${ent.spd} ${ent.unit}`);
    }

    function renderMeasurement(m) {
        const el = $('meas');
        if (!m) {
            el.textContent = '';
            el.className = 'meas';
            return;
        }
        const label = m.done ? t('hud_meas_result') : t('hud_measuring');
        const value = typeof m.spd === 'number' ? `${m.spd} ${m.unit}` : t('hud_meas_wait');
        el.className = 'meas' + (m.done ? ' done' : '');
        setText(el, `${label}: ${value} · ${t('hud_time')} ${m.t}s`);
    }

    function render(d) {
        const [mode, modeKey] = MODES[d.vision] || MODES[1];
        if (document.body.dataset.mode !== mode) {
            document.body.dataset.mode = mode;
            setText($('mode'), t(modeKey));
        }

        setText($('zoom'), `${d.zoom.toFixed(1)}×`);
        $('markersRow').style.display = d.markersEnabled ? '' : 'none';
        setText($('markers'), `${d.markers}/${d.markerLimit}`);
        $('flagSpot').classList.toggle('on', !!d.spot);
        $('flagStreets').classList.toggle('on', !!d.streets);

        setTape(d.cam.bearing);
        setPitch(d.cam.pitch);
        setGimbal(d.cam.rel, d.ac.bearing, d.fov);

        setText($('acPos'), fmtPos(d.ac.x, d.ac.y));
        setText($('acHdg'), `${pad(d.ac.bearing)}°`);
        setText($('acAlt'), `${d.ac.alt} ${d.ac.altUnit}`);
        setText($('acSpd'), `${d.ac.spd} ${d.ac.spdUnit}`);

        if (d.tgt) {
            setText($('tgtStreet'), d.tgt.street || '—');
            setText($('tgtCross'), d.tgt.cross ? `/ ${d.tgt.cross}` : '');
            setText($('tgtZone'), d.tgt.zone || '');
            setText($('tgtPos'), fmtPos(d.tgt.x, d.tgt.y));
            setText($('tgtDist'), `${d.tgt.dist} ${d.tgt.distUnit}`);
        } else {
            setText($('tgtStreet'), '—');
            setText($('tgtCross'), '');
            setText($('tgtZone'), '');
            setText($('tgtPos'), '');
            setText($('tgtDist'), '—');
        }

        const lock = $('lockState');
        if (d.lock) {
            lock.className = 'lock on';
            setText(lock, `${t('hud_locked')} ${mmss(d.lock.t)}`);
        } else if (d.ent) {
            lock.className = 'lock view';
            setText(lock, t('hud_tracking'));
        } else {
            lock.className = 'lock off';
            setText(lock, t('hud_unlocked'));
        }
        reticle.classList.toggle('locked', !!d.lock);
        reticle.classList.toggle('view', !d.lock && !!d.ent);

        renderEntity(d.ent);
        renderMeasurement(d.meas);
    }

    // ------------------------------------------------------------------
    // Messages
    // ------------------------------------------------------------------
    const handlers = {
        init(d) {
            L = d.locale || {};
            helpDuration = d.helpDuration || helpDuration;
            document.querySelectorAll('[data-l]').forEach((el) => { el.textContent = t(el.dataset.l); });
            buildHelp(d.help || []);
        },
        show(d) {
            if (d.state) {
                shownAt = Date.now();
                lastBearing = null;
                lastConeFov = null;
                $('iconHeli').style.display = d.heli === false ? 'none' : '';
                $('iconPlane').style.display = d.heli === false ? '' : 'none';
                document.body.dataset.mode = 'tv';
                setText($('mode'), t('mode_tv'));
                hud.classList.remove('paused');
                hud.classList.add('shown');
                tickClock();
                clearInterval(clockTimer);
                clockTimer = setInterval(tickClock, 250);
                showHelp();
            } else {
                hud.classList.remove('shown');
                help.classList.remove('shown');
                clearInterval(clockTimer);
            }
        },
        visible(d) { hud.classList.toggle('paused', !d.state); },
        update(d) { render(d); },
        toast(d) { toast(d.text, d.kind); },
        help() { showHelp(); },
    };

    window.addEventListener('message', (event) => {
        const msg = event.data || {};
        const handler = handlers[msg.action];
        if (handler) handler(msg.data || {});
    });

    fetch(`https://${RES}/ready`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: '{}',
    }).catch(() => {});
})();

const $ = id => document.getElementById(id);
const post = (n, d) => fetch(`https://${GetParentResourceName()}/${n}`, {method:'POST', body: JSON.stringify(d||{})});
let S = null;

function gauge(cv, val, max, red){
  const c = cv.getContext('2d'), w = cv.width, h = cv.height, cx = w/2, cy = h/2+8, r = 56;
  c.clearRect(0,0,w,h);
  const a0 = Math.PI*.75, a1 = Math.PI*2.25;
  c.lineWidth = 3; c.strokeStyle = '#2a2a30'; c.beginPath(); c.arc(cx,cy,r,a0,a1); c.stroke();
  c.strokeStyle = '#c0392b'; c.beginPath(); c.arc(cx,cy,r,a0+(a1-a0)*red/max,a1); c.stroke();
  c.fillStyle = '#aaa'; c.font = '9px Arial'; c.textAlign = 'center';
  const steps = 5;
  for(let i=0;i<=steps;i++){
    const a = a0+(a1-a0)*i/steps, x = cx+Math.cos(a)*(r-14), y = cy+Math.sin(a)*(r-14)+3;
    c.fillText(Math.round(max*i/steps), x, y);
  }
  const a = a0+(a1-a0)*Math.min(val,max)/max;
  c.strokeStyle = '#e0a82e'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx,cy); c.lineTo(cx+Math.cos(a)*(r-8), cy+Math.sin(a)*(r-8)); c.stroke();
  c.fillStyle = '#e0a82e'; c.beginPath(); c.arc(cx,cy,4,0,7); c.fill();
}

function render(s){
  S = s;
  $('suction').textContent = s.suction; $('outlet').textContent = s.outlet;
  gauge($('g1'), s.suction, 150, 120); gauge($('g2'), s.outlet, 250, 200);
  const pct = Math.round(s.tank/s.tankMax*100);
  $('tankfill').style.height = pct+'%'; $('tankpct').textContent = pct+' %';
  $('tankl').textContent = Math.round(s.tank); $('tankmax').textContent = s.tankMax;
  $('pumpst').textContent = s.pump ? 'Zapnuto' : 'Vypnuto';
  $('pumpbtn').classList.toggle('gold', s.pump);
  $('setv').textContent = s.set; $('rpm').textContent = s.rpm;
  $('outA').textContent = s.outA; $('outB').textContent = s.outB;
  $('pA').textContent = (s.valves.outA ? s.outlet : 0)+' PSI'; $('pB').textContent = (s.valves.outB ? s.outlet : 0)+' PSI';
  $('pH').textContent = (s.valves.hydrant ? s.suction : 0)+' PSI';
  $('hyinfo').textContent = s.hydrantConnected ? 'Hydrant připojen' : 'Hydrant nepřipojen';
  $('hyc').textContent = s.hydrantConnected ? 'Odpojit' : 'Připojit';
  $('foam').textContent = Math.round(s.foam); $('foammax').textContent = s.foamMax;
  document.querySelectorAll('.v').forEach(b => {
    const on = s.valves[b.dataset.v];
    b.textContent = b.dataset.v === 'foam' ? (on ? 'Zapnuto' : 'Vypnuto') : (on ? 'Otevřeno' : 'Zavřeno');
    b.classList.toggle('gold', !!on); b.classList.toggle('off', !on);
  });
}

const set = (key, value, sub) => post('set', {key, value, sub});
$('pumpbtn').onclick = () => set('pump', !S.pump);
$('plus').onclick = () => set('pressure', Math.min(S.maxPressure, S.set+5));
$('minus').onclick = () => set('pressure', Math.max(0, S.set-5));
$('preset').onclick = () => set('pressure', 180);
$('idle').onclick = () => { set('pressure', 0); set('pump', false); };
$('foamref').onclick = () => set('foamRefill', true);
$('hyc').onclick = () => post('hydrant');
document.querySelectorAll('.v').forEach(b => b.onclick = () => set('valve', !S.valves[b.dataset.v], b.dataset.v));
$('x1').onclick = () => post('close');
$('hcancel').onclick = () => post('close');
$('hok').onclick = () => post('hoseConfirm', {size: $('hsize').value, length: $('hlen').value});
document.addEventListener('keyup', e => { if (e.key === 'Escape') post('close'); });

window.addEventListener('message', e => {
  const d = e.data;
  if (d.action === 'open') {
    $('panel').classList.toggle('hidden', d.screen !== 'panel');
    $('hose').classList.toggle('hidden', d.screen !== 'hose');
    if (d.screen === 'panel') $('plate').textContent = d.title || '';
    if (d.screen === 'hose') {
      $('hsize').innerHTML = d.sizes.map(s => `<option value="${s.id}" ${s.id==='C52'?'selected':''}>${s.label}</option>`).join('');
      $('hlen').innerHTML = d.lengths.map(l => `<option value="${l}" ${l===40?'selected':''}>${l} m</option>`).join('');
    }
  } else if (d.action === 'close') {
    $('panel').classList.add('hidden'); $('hose').classList.add('hidden');
  } else if (d.action === 'state') render(d.state);
  else if (d.action === 'progress') {
    if (d.stop) { $('prog').classList.add('hidden'); return; }
    $('plabel').textContent = d.label; $('prog').classList.remove('hidden');
    const f = $('pfill'); f.style.transition = 'none'; f.style.width = '0';
    requestAnimationFrame(() => { f.style.transition = `width ${d.ms}ms linear`; f.style.width = '100%'; });
  }
});

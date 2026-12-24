// ---------------------------------------------------------------- Otto Academy, sala allenamento: riprendi un passo, ritoccalo, insegnalo a Otto
import * as Ripresa from './ripresa.js?v=32';

const KEY = 'otto.balli';
const scena = $('scena'), cg = scena.getContext('2d');
const look = randomLook();

Ears.TUNE.voiceGate = false;   // qui la musica c'è di sicuro: il filtro contro le voci farebbe solo perdere battiti
let detector = null, source = null, running = false, mirror = false, facing = 'user';
let recording = false, counting = null, recFrames = [], recBeats = [], recFrom = 0, recStart = 0;
const REC_MAX = 300;   // al massimo 5 minuti
let bars = [], sel = null, offsetMs = 0, playing = null;
const fmt = innerHeight > innerWidth ? 'v' : 'o';
const people = Persone.create(1);
const status = s => $('status').textContent = s;
async function loadDetector() { if (!detector) { status('Carico il riconoscimento del corpo…'); detector = await Ripresa.createDetector(1); } }

// ---------------------------------------------------------------- sorgenti
async function useFile(file) {
  stopAll();
  await loadDetector();
  // un elemento nuovo per ogni video: Web Audio lega l'elemento a un solo contesto audio
  const old = $('video'), v = old.cloneNode(); URL.revokeObjectURL(old.src); old.replaceWith(v);
  v.src = URL.createObjectURL(file); v.controls = false; v.muted = false; mirror = false;
  await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = () => no(new Error('formato non leggibile da questo browser')); });
  await Ears.start('element', v);
  source = 'file'; v.currentTime = 0;
  v.onended = () => { if (recording) stopRec(); };
  ready('Video pronto. Premi Registra: si parte da dove è il video.');
  // Safari può non far partire l'audio se è passato troppo tempo dal tocco
  await v.play().catch(() => status('Tocca il riquadro per far partire il video.'));
}
async function useCam() {
  stopAll();
  // prima il permesso, subito dopo il tocco; poi il modello
  ({ mirror } = await Ripresa.openCam($('video'), facing));
  source = 'cam';
  await Ears.start('mic');
  await loadDetector();
  ready('Fai partire la musica, aspetta i BPM, poi premi Registra.');
  $('btnFlip').hidden = !(Ripresa.PHONE && await Ripresa.camCount() > 1);
  Ripresa.stayAwake(true);
}
async function flipCam() {
  if (recording || counting) return;
  facing = facing === 'user' ? 'environment' : 'user'; people.reset();
  ({ mirror } = await Ripresa.openCam($('video'), facing));
}
function ready(msg) { people.reset(); detector.reset(); Scena.reset(); $('btnRec').disabled = false; status(msg); loop(); if (Ripresa.PHONE) $('view').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function stopAll() {
  cancelCount(); if (recording) stopRec();
  running = false; $('btnRec').disabled = true; $('btnFlip').hidden = true;
  Ripresa.stayAwake(false); Ripresa.closeCam($('video')); $('video').pause(); Ears.stop();
}

// ---------------------------------------------------------------- ciclo: persona, posa, scena
let lastDraw = 0, loopId = 0;
function loop() {
  running = true; const id = ++loopId;
  const step = now => {
    if (!running || id !== loopId) return;
    requestAnimationFrame(step);
    Ears.tick();
    const v = $('video'), list = detector.detect(v, now, recording);
    if (list) found(list, v, performance.now() / 1000);
    if (now - lastDraw > 30) { lastDraw = now; drawScene(v, performance.now() / 1000); }
    if (recording) {
      const len = Math.max(0, Ears.vtime() - recStart);
      $('btnRec').textContent = `■ FERMA ${Math.floor(len / 60)}:${String(Math.floor(len % 60)).padStart(2, '0')}`;
      if (len > REC_MAX) stopRec();
    }
    const S = Ears.S;
    $('bpm').textContent = S.locked ? `${Math.round(S.bpm)} BPM` : (S.running ? 'cerco il tempo…' : '');
    [...$('beat').children].forEach((el, i) => el.classList.toggle('on', S.locked && S.inBar === i));
  };
  requestAnimationFrame(step);
}
function found(list, v, t) {
  const vis = people.update(list.map(L => Persone.normalize(L, v.videoWidth / v.videoHeight, mirror)), t, recording), k = vis[0], at = Ears.vtime();
  if (k && k.seen === t) {
    k.pose = PoseMap.toOtto(k.L, PoseMap.calibrate(k.hist), k.pose);
    if (recording && at >= recFrom) recFrames.push({ t: at, L: k.L });
  }
  $('guide').textContent = !k ? 'Non vedo nessuno' : k.L[27].v > 0.4 && k.L[28].v > 0.4 ? '' : 'Vedo solo il busto: va bene, le gambe le scegli dopo';
}
function drawScene(v, t) {
  const S = Ears.S, k = people.visible(t)[0], me = { slot: 0, color: '#f14345', name: 'Otto', look };
  Scena.draw(cg, fmt, { video: v, mirror, style: 'diviso', t, genre: S.genre, beat: S.locked ? S.beat : 0, hit: S.locked ? Math.exp(-Math.max(0, Ears.vtime() - S.lastBeatT) * 5) : 0,
    people: k ? [Object.assign({ L: k.L }, me)] : [], skeleton: true, names: false,
    dancers: [Object.assign({ x: 0, pose: k && k.pose ? Object.assign({}, k.pose, { conf: undefined }) : { a: ['down', 'down'], l: 'stand' } }, me)] });
}
Ears.on('beat', d => { const b = { t: Ears.S.lastBeatT, inBar: d.inBar, P: Ears.S.P }; if (recording && b.t >= recFrom) recBeats.push(b); });
Ears.on('ended', () => { if (recording) stopRec(); status('Il microfono si è spento. Riaccendi la webcam.'); });

function drawOtto(g, pose) {
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  const p = Object.assign({}, pose); delete p.conf;
  drawChar(g, g.canvas.width / 2, g.canvas.height - 10 - (p.y || 0), p, look, performance.now() / 1000);
}

// ---------------------------------------------------------------- registrazione
function cancelCount() { if (counting) { clearInterval(counting); counting = null; $('count').textContent = ''; $('btnRec').textContent = '● REGISTRA'; } }
function pressRec() {
  if (counting) { cancelCount(); return; }
  if (recording) { stopRec(); return; }
  if (source === 'file') { startRec(); return; }
  let n = 3; $('count').textContent = n; $('btnRec').textContent = '✕ ANNULLA';
  counting = setInterval(() => { if (--n) $('count').textContent = n; else { cancelCount(); startRec(); } }, 1000);
}
function startRec() {
  recFrames = []; recBeats = []; recording = true; recStart = recFrom = Ears.vtime();
  $('result').style.display = 'none';
  if (source === 'file') {
    // si registra da dove è il video; solo se è finito si riparte da capo, e allora i primi 2,5 s
    // non contano: l'analisi ha ancora il battito di prima del salto finché non si riallinea
    const v = $('video');
    if (v.ended) { v.currentTime = 0; recFrom += 2.5; }
    v.play();
  }
  status('Registro… balla!');
}
function stopRec() {
  if (!recording) return;
  recording = false; $('btnRec').textContent = '● REGISTRA';
  if (source === 'file') $('video').pause();
  if (recBeats.length < 8) { status('Non ho agganciato il tempo: servono almeno due battute. Riprova con la musica più forte o più lunga.'); return; }
  if (recFrames.length < 30) { status('Pose insufficienti: il dispositivo è lento o il corpo non si vedeva bene.'); return; }
  sel = null; $('editor').style.display = 'none';
  build(); if (bars[0]) drawOtto(og, bars[0].poses[0]); $('result').style.display = 'block'; status(`Prese ${bars.length} battute. Ora scegli quelle buone.`);
  $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// per ogni battuta (dall'"uno"), 8 pose a mezzo battito
function build() {
  const calib = PoseMap.calibrate(recFrames.map(f => f.L));
  // posa più vicina a t (entro 0,12 s): le pose sono in ordine di tempo, ricerca binaria
  const at = t => {
    let lo = 0, hi = recFrames.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (recFrames[m].t < t) lo = m + 1; else hi = m; }
    let best = null, bd = 0.12;
    for (const f of [recFrames[lo - 1], recFrames[lo]]) if (f && Math.abs(f.t - t) < bd) { bd = Math.abs(f.t - t); best = f; }
    return best;
  };
  bars = [];
  for (let i = 0; i < recBeats.length; i++) {
    if (recBeats[i].inBar !== 0) continue;
    const P = recBeats[i].P, poses = [];
    let prev = null;
    for (let k = 0; k < 8; k++) {
      const f = at(recBeats[i].t + k * P / 2 + offsetMs / 1000);
      const p = f ? PoseMap.toOtto(f.L, calib) : (prev ? Object.assign({}, prev, { conf: 0 }) : { a: ['down', 'down'], l: 'stand', conf: 0 });
      poses.push(p); prev = p;
    }
    bars.push({ poses, keep: true, P });
  }
  renderBars();
}

function renderBars() {
  const box = $('bars'); box.innerHTML = '';
  bars.forEach((b, bi) => {
    const row = document.createElement('div'); row.className = 'bar' + (b.keep ? '' : ' off');
    const num = document.createElement('button'); num.className = 'num'; num.textContent = `#${bi + 1}`; num.title = 'Includi o escludi questa battuta';
    num.onclick = () => { b.keep = !b.keep; renderBars(); };
    row.appendChild(num);
    b.poses.forEach((p, k) => {
      const c = document.createElement('canvas'); c.width = 22; c.height = 24; c.className = 'cell' + (sel && sel[0] === bi && sel[1] === k ? ' sel' : '') + (p.conf < 0.3 ? ' low' : '');
      c.title = `battito ${Math.floor(k / 2) + 1}${k % 2 ? ' e' : ''}`;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      drawChar(g, 11, 22 - (p.y ? 2 : 0), Object.assign({}, p, { conf: undefined }), look, 0);
      c.onclick = () => { sel = [bi, k]; renderBars(); openEditor(); };
      row.appendChild(c);
    });
    box.appendChild(row);
  });
}

// ---------------------------------------------------------------- correzioni a mano
function fillSelect(id, names) { const s = $(id); s.innerHTML = names.map(n => `<option>${n}</option>`).join(''); }
fillSelect('edA0', Object.keys(ARMS)); fillSelect('edA1', Object.keys(ARMS));
fillSelect('edL', Object.keys(LEGS).filter(k => !['sit', 'sitFlat', 'climbA', 'climbB'].includes(k)));
function openEditor() {
  const p = bars[sel[0]].poses[sel[1]];
  $('editor').style.display = 'block';
  $('edTitle').textContent = `BATTUTA ${sel[0] + 1}, BATTITO ${Math.floor(sel[1] / 2) + 1}${sel[1] % 2 ? ' E' : ''}`;
  $('edA0').value = p.a[0]; $('edA1').value = p.a[1]; $('edL').value = p.l; $('edDy').value = p.dy || 0;
  $('edH').value = p.h || ''; $('edF').checked = !!p.f; $('edY').value = p.y || 0; $('edSx').value = p.sx || 0;
}
for (const id of ['edA0', 'edA1', 'edL', 'edDy', 'edH', 'edF', 'edY', 'edSx']) $(id).onchange = () => {
  if (!sel) return;
  const p = bars[sel[0]].poses[sel[1]];
  p.a = [$('edA0').value, $('edA1').value]; p.l = $('edL').value;
  const num = (k, v) => { v = +v; if (v) p[k] = v; else delete p[k]; };
  num('dy', $('edDy').value); num('y', $('edY').value); num('sx', $('edSx').value);
  if ($('edH').value) p.h = $('edH').value; else delete p.h;
  if ($('edF').checked) p.f = true; else delete p.f;
  p.conf = 1; renderBars();
};
$('offset').oninput = e => { offsetMs = +e.target.value; $('offsetVal').textContent = `${offsetMs} ms`; if (recBeats.length) build(); };

const og = $('otto').getContext('2d'); og.imageSmoothingEnabled = false;
// anteprima: le battute tenute, in fila, al tempo registrato
$('btnPlay').onclick = () => {
  if (playing) { cancelAnimationFrame(playing); playing = null; $('btnPlay').textContent = '▶ ANTEPRIMA'; return; }
  const kept = bars.filter(b => b.keep); if (!kept.length) return;
  const P = kept[0].P, t0 = performance.now() / 1000;
  $('btnPlay').textContent = '■ FERMA ANTEPRIMA';
  const step = () => {
    playing = requestAnimationFrame(step);
    const hb = Math.floor((performance.now() / 1000 - t0) / (P / 2)), b = kept[Math.floor(hb / 8) % kept.length];
    drawOtto(og, b.poses[hb % 8]);
  };
  step();
};

// ---------------------------------------------------------------- salvataggio
const saved = () => learnedMoves();
function store(list) { localStorage.setItem(KEY, JSON.stringify(list)); renderSaved(); }
$('btnSave').onclick = () => {
  const kept = bars.filter(b => b.keep); if (!kept.length) { status('Nessuna battuta scelta.'); return; }
  const name = ($('name').value || 'il mio passo').trim(), genre = $('genre').value;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'passo';
  const list = saved().filter(m => !m.id.startsWith(`tuo_${slug}_`));
  kept.forEach((b, i) => list.push({ id: `tuo_${slug}_${i + 1}`, name: `${name} ${i + 1}`, genre, poses: b.poses.map(p => { const q = Object.assign({}, p); delete q.conf; return q; }) }));
  store(list); learnMoves(list);
  status(`Otto ha imparato "${name}": ${kept.length} battut${kept.length === 1 ? 'a' : 'e'}, tra i balli ${$('genre').selectedOptions[0].text}.`);
};
function renderSaved() {
  const ul = $('savedList'); ul.innerHTML = '';
  const list = saved();
  if (!list.length) { ul.innerHTML = '<li class="hint">Ancora nessuno.</li>'; return; }
  // un ballo = tutte le battute salvate con lo stesso nome
  const groups = new Map();
  for (const m of list) { const k = m.id.replace(/_\d+$/, ''); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); }
  for (const [k, ms] of groups) {
    const li = document.createElement('li');
    li.textContent = `${ms[0].name.replace(/ \d+$/, '')} · ${ms.length} battut${ms.length === 1 ? 'a' : 'e'} · ${ms[0].genre}`;
    const del = document.createElement('button'); del.className = 'ghost'; del.textContent = 'dimentica';
    del.onclick = () => store(saved().filter(x => x.id.replace(/_\d+$/, '') !== k));
    li.appendChild(del); ul.appendChild(li);
  }
}
$('btnExport').onclick = () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(saved(), null, 1)], { type: 'application/json' }));
  a.download = 'balli.json'; a.click();
};
$('btnImport').onclick = () => $('importFile').click();
$('importFile').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const add = JSON.parse(await f.text()); if (!Array.isArray(add)) throw new Error('formato');
    const list = saved().filter(m => !add.some(a => a.id === m.id)).concat(add.filter(m => m && m.id && Array.isArray(m.poses) && m.poses.length === 8));
    store(list); learnMoves(list); status(`Importati ${add.length} passi.`);
  } catch (err) { status('File non valido: deve essere un balli.json esportato da qui.'); }
};

// ---------------------------------------------------------------- pulsanti
$('btnFile').onclick = () => $('file').click();
$('file').onchange = e => { const f = e.target.files[0]; if (f) useFile(f).catch(err => status(`Non riesco ad aprire il video: ${err.message || err}`)); };
$('btnCam').onclick = () => useCam().catch(err => { stopAll(); status(`Non riesco ad accendere webcam o microfono (${err.name || err}). Controlla i permessi del browser.`); });
$('btnFlip').onclick = () => flipCam().catch(err => status(`Non riesco a cambiare camera (${err.name || err}).`));
$('btnRec').onclick = pressRec;
scena.onclick = () => { if (source === 'file' && running) { const v = $('video'); if (v.paused) { Ears.wake(); v.play().catch(() => {}); } } };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cancelCount(); if (recording) stopRec(); }
  else { Ears.wake(); if (source === 'cam' && running) Ripresa.stayAwake(true); }
});
Scena.draw(cg, fmt, { video: null, style: 'diviso', people: [], dancers: [{ slot: 0, color: '#f14345', name: 'Otto', look, x: 0, pose: { a: ['down', 'wave'], l: 'stand', happy: true } }], t: 1, beat: 0, hit: 0.5 });
renderSaved();
window.__scuola = { people, get bars() { return bars; }, get recFrames() { return recFrames; }, get recBeats() { return recBeats; } };

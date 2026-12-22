// ---------------------------------------------------------------- scuola di ballo: registra, traduce, ritocca, insegna
import { PoseLandmarker, FilesetResolver } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const KEY = 'otto.balli';
const video = $('video'), skel = $('skel'), sg = skel.getContext('2d');
const otto = $('otto'), og = otto.getContext('2d'); og.imageSmoothingEnabled = false;
const look = randomLook();

Ears.TUNE.voiceGate = false;   // qui la musica c'è di sicuro: il filtro contro le voci farebbe solo perdere battiti
let landmarker = null, source = null, running = false;
let frames = [], beats = [], recording = false, recFrames = [], recBeats = [], recFrom = 0, recStart = 0;
const REC_MAX = 300;   // registrazione al massimo 5 minuti
let bars = [], sel = null, offsetMs = 0, playing = null;
const status = s => $('status').textContent = s;

// ---------------------------------------------------------------- MediaPipe
async function loadLandmarker() {
  if (landmarker) return landmarker;
  status('Carico il riconoscimento del corpo…');
  const fs = await FilesetResolver.forVisionTasks(MP);
  landmarker = await PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' }, runningMode: 'VIDEO', numPoses: 1 });
  return landmarker;
}

// ---------------------------------------------------------------- sorgenti
async function useFile(file) {
  stopAll();
  await loadLandmarker();
  // un elemento nuovo per ogni video: Web Audio lega l'elemento a un solo contesto audio
  const v = video.cloneNode(); v.id = 'video'; video.replaceWith(v);
  v.src = URL.createObjectURL(file); v.classList.remove('mirror'); skel.classList.remove('mirror');
  v.controls = false; v.muted = false;
  await new Promise(r => v.onloadedmetadata = r);
  await Ears.start('element', v);
  source = 'file';
  status('Video pronto. Premi Registra: il video riparte dall\'inizio.');
  $('btnRec').disabled = false;
  v.currentTime = 0; await v.play();
  v.onended = () => { if (recording) stopRec(); };
  loop();
}
async function useCam() {
  stopAll();
  await loadLandmarker();
  const v = $('video');
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
  v.srcObject = stream; v.muted = true; v.classList.add('mirror'); skel.classList.add('mirror');
  await v.play();
  await Ears.start('mic');
  source = 'cam';
  status('Webcam e microfono accesi. Fai partire la musica, poi premi Registra.');
  $('btnRec').disabled = false;
  loop();
}
function stopAll() {
  running = false; recording = false;
  const v = $('video');
  if (v.srcObject) { v.srcObject.getTracks().forEach(t => t.stop()); v.srcObject = null; }
  v.pause(); Ears.stop();
}

// ---------------------------------------------------------------- ciclo: posa, scheletro, Otto dal vivo
let lastVideoT = -1;
function loop() {
  if (running) return; running = true;
  const step = () => {
    if (!running) return;
    requestAnimationFrame(step);
    Ears.tick();
    const v = $('video');
    if (v.readyState >= 2 && v.currentTime !== lastVideoT) {
      lastVideoT = v.currentTime;
      const res = landmarker.detectForVideo(v, performance.now());
      const L = res.landmarks && res.landmarks[0];
      drawSkeleton(L, v);
      if (L) {
        const f = { t: Ears.vtime(), L: L.map(p => ({ x: p.x, y: p.y, v: p.visibility })) };
        frames.push(f); if (frames.length > 300) frames.shift();
        if (recording && f.t >= recFrom) recFrames.push(f);
        const pose = PoseMap.toOtto(f.L, PoseMap.calibrate(frames.slice(-90).map(x => x.L)));
        drawOtto(og, pose, 1); $('live').textContent = `braccia: ${pose.a.join(' / ')} · gambe: ${pose.l} · sicurezza ${Math.round(pose.conf * 100)}%`;
      }
    }
    if (recording && Ears.vtime() - recStart > REC_MAX) stopRec();
    const S = Ears.S;
    $('bpm').textContent = S.locked ? `${Math.round(S.bpm)} BPM` : (S.running ? 'cerco il tempo…' : '');
    [...$('beat').children].forEach((el, i) => el.classList.toggle('on', S.locked && S.inBar === i));
  };
  requestAnimationFrame(step);
}
Ears.on('beat', d => { const b = { t: Ears.S.lastBeatT, inBar: d.inBar, P: Ears.S.P }; beats.push(b); if (beats.length > 64) beats.shift(); if (recording && b.t >= recFrom) recBeats.push(b); });

function drawSkeleton(L, v) {
  const w = skel.width = skel.clientWidth, h = skel.height = skel.clientHeight;
  sg.clearRect(0, 0, w, h); if (!L) return;
  // il video è "contain": calcola il riquadro reale
  const ar = (v.videoWidth || 16) / (v.videoHeight || 9), W = Math.min(w, h * ar), H = W / ar, ox = (w - W) / 2, oy = (h - H) / 2;
  const P = i => [ox + L[i].x * W, oy + L[i].y * H];
  sg.strokeStyle = '#ffcc3d'; sg.lineWidth = 3;
  for (const [a, b] of [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]]) {
    sg.beginPath(); sg.moveTo(...P(a)); sg.lineTo(...P(b)); sg.stroke();
  }
}
function drawOtto(g, pose, scale) {
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  const p = Object.assign({}, pose); delete p.conf;
  drawChar(g, g.canvas.width / 2 - 3, g.canvas.height - 10 - (p.y || 0), p, look, performance.now() / 1000);
}

// ---------------------------------------------------------------- registrazione
function startRec() {
  recFrames = []; recBeats = []; recording = true; recStart = recFrom = Ears.vtime();
  $('btnRec').textContent = '■ FERMA'; $('result').style.display = 'none';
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
  recording = false; $('btnRec').textContent = '● REGISTRA';
  if (source === 'file') $('video').pause();
  if (recBeats.length < 8 || recFrames.length < 30) { status('Troppo poco: servono almeno due battute con il tempo agganciato. Riprova con la musica più forte o più lunga.'); return; }
  status(`Registrate ${recFrames.length} pose e ${recBeats.length} battiti${Ears.vtime() - recStart > REC_MAX ? " (fermata da sola dopo 5 minuti)" : ""}.`);
  build(); $('result').style.display = 'block';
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
    const num = document.createElement('button'); num.className = 'secondary num'; num.textContent = `#${bi + 1}`; num.title = 'Includi o escludi questa battuta';
    num.onclick = () => { b.keep = !b.keep; renderBars(); };
    row.appendChild(num);
    b.poses.forEach((p, k) => {
      const c = document.createElement('canvas'); c.width = 22; c.height = 24; c.className = 'cell' + (sel && sel[0] === bi && sel[1] === k ? ' sel' : '') + (p.conf < 0.4 ? ' low' : '');
      c.title = `battito ${Math.floor(k / 2) + 1}${k % 2 ? ' e' : ''}`;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      drawChar(g, 11 - 3, 22 - (p.y ? 2 : 0), Object.assign({}, p, { conf: undefined }), look, 0);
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

// anteprima: le battute tenute, in fila, al tempo registrato
$('btnPlay').onclick = () => {
  if (playing) { cancelAnimationFrame(playing); playing = null; $('btnPlay').textContent = '▶ ANTEPRIMA'; return; }
  const kept = bars.filter(b => b.keep); if (!kept.length) return;
  const P = kept[0].P, t0 = performance.now() / 1000;
  $('btnPlay').textContent = '■ FERMA ANTEPRIMA';
  const step = () => {
    playing = requestAnimationFrame(step);
    const hb = Math.floor((performance.now() / 1000 - t0) / (P / 2)), b = kept[Math.floor(hb / 8) % kept.length];
    drawOtto(og, b.poses[hb % 8], 1);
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
    const del = document.createElement('button'); del.className = 'secondary'; del.textContent = 'dimentica';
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
$('btnCam').onclick = () => useCam().catch(err => status(`Non riesco ad accendere webcam o microfono (${err.name || err}). Controlla i permessi del browser.`));
$('btnRec').onclick = () => recording ? stopRec() : startRec();
renderSaved();
window.__scuola = { get bars() { return bars; }, get recFrames() { return recFrames; }, get recBeats() { return recBeats; } };

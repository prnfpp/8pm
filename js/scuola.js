// ---------------------------------------------------------------- scuola di ballo: registra, traduce, ritocca, insegna
import { PoseLandmarker, FilesetResolver } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
import * as Clip from './clip.js?v=31';

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const PHONE = matchMedia('(pointer: coarse)').matches;
// sul telefono il modello leggero, sul computer quello più preciso
const MODEL_NAME = PHONE ? 'pose_landmarker_lite' : 'pose_landmarker_full';
const MODEL = `https://storage.googleapis.com/mediapipe-models/pose_landmarker/${MODEL_NAME}/float16/1/${MODEL_NAME}.task`;
const KEY = 'otto.balli';
const MAX_PEOPLE = 4;
const COLORS = ['#ffcc3d', '#4fd8ff', '#ff6fb5', '#7cff4f'];
const scena = $('scena'), cg = scena.getContext('2d');
let look, friends;
function newCast() { look = randomLook(); friends = Object.keys(CAST).sort(() => Math.random() - 0.5).slice(0, MAX_PEOPLE - 1); }
newCast();
const who = slot => slot === 0 ? { name: 'Otto', look } : { name: CAST[friends[slot - 1]].name, look: CAST[friends[slot - 1]].look };

Ears.TUNE.voiceGate = false;   // qui la musica c'è di sicuro: il filtro contro le voci farebbe solo perdere battiti
let landmarker = null, source = null, running = false, mirror = false, facing = 'user', lock = null;
let beats = [], recording = false, clip = null, counting = null, recFrames = [], recBeats = [], recFrom = 0, recStart = 0;
const REC_MAX = 300;   // i passi: al massimo 5 minuti
const CLIP_MAX = 90;   // la clip: al massimo un minuto e mezzo, per non riempire la memoria del telefono
let onCPU = false, slow = 0;
let bars = [], sel = null, offsetMs = 0, playing = null;
let fmt = innerHeight > innerWidth ? 'v' : 'o', mode = 'copia';
const people = Persone.create(MAX_PEOPLE);
const status = s => $('status').textContent = s;

// ---------------------------------------------------------------- MediaPipe
async function loadLandmarker() {
  if (landmarker) return landmarker;
  status('Carico il riconoscimento del corpo…');
  const fs = await FilesetResolver.forVisionTasks(MP);
  const make = delegate => PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses: MAX_PEOPLE, minPoseDetectionConfidence: 0.3 });   // soglia più bassa del normale: chi balla in gruppo sta più lontano
  landmarker = await make('GPU').catch(() => { onCPU = true; return make('CPU'); });
  return landmarker;
}

// ---------------------------------------------------------------- sorgenti
async function useFile(file) {
  stopAll();
  await loadLandmarker();
  // un elemento nuovo per ogni video: Web Audio lega l'elemento a un solo contesto audio
  const old = $('video'), v = old.cloneNode(); URL.revokeObjectURL(old.src); old.replaceWith(v);
  v.src = URL.createObjectURL(file); v.controls = false; v.muted = false; mirror = false;
  await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = () => no(new Error('formato non leggibile da questo browser')); });
  await Ears.start('element', v);
  source = 'file'; $('dur').value = '0';
  v.currentTime = 0;
  v.onended = () => { if (recording) stopRec(); };
  ready('Video pronto. Premi Registra: si parte da dove è il video.');
  // Safari può non far partire l'audio se è passato troppo tempo dal tocco
  await v.play().catch(() => status('Tocca il riquadro per far partire il video.'));
}
const openCam = () => navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: false });
async function showCam() {
  const v = $('video'), stream = await openCam();
  v.srcObject = stream; v.muted = true;
  // allo specchio solo la camera frontale (sul computer non dichiara da che parte guarda)
  mirror = stream.getVideoTracks()[0].getSettings().facingMode !== 'environment';
  await v.play();
}
async function useCam() {
  stopAll();
  // prima il permesso, subito dopo il tocco; il modello si carica mentre ci si mette in posa
  await showCam();
  source = 'cam'; $('dur').value = '30';
  await Ears.start('mic');
  await loadLandmarker();
  ready('Webcam e microfono accesi. Fai partire la musica, poi premi Registra.');
  const cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  $('btnFlip').hidden = !(PHONE && cams.length > 1);
  if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => lock = l).catch(() => {});
}
async function flipCam() {
  if (recording || counting) return;
  facing = facing === 'user' ? 'environment' : 'user';
  $('video').srcObject.getTracks().forEach(t => t.stop());
  people.reset(); Scena.reset();
  await showCam();
}
function ready(msg) { people.reset(); Scena.reset(); $('btnRec').disabled = false; $('stage').classList.add('on'); Clip.preload(); status(msg); loop(); if (PHONE) $('view').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function stopAll() {
  cancelCount(); if (recording) stopRec();
  running = false; $('btnRec').disabled = true; $('btnFlip').hidden = true;
  if (lock) { lock.release().catch(() => {}); lock = null; }
  const v = $('video');
  if (v.srcObject) { v.srcObject.getTracks().forEach(t => t.stop()); v.srcObject = null; }
  v.pause(); Ears.stop();
}

// ---------------------------------------------------------------- ciclo: persone, pose, scena
let lastVideoT = -1, nextDetect = 0, lastDraw = 0, loopId = 0;
function loop() {
  running = true; const id = ++loopId;
  const step = now => {
    if (!running || id !== loopId) return;
    requestAnimationFrame(step);
    Ears.tick();
    const v = $('video');
    // il riconoscimento lascia sempre respiro al disegno: su un telefono lento si fa meno spesso
    if (v.readyState >= 2 && v.currentTime !== lastVideoT && now >= nextDetect) {
      lastVideoT = v.currentTime;
      const t0 = performance.now(); detect(v, t0);
      const took = performance.now() - t0; nextDetect = performance.now() + took * 0.5;
      // senza accelerazione grafica vera la strada "GPU" è la più lenta: dopo un po' di fotogrammi lenti si passa al processore
      slow = took > 150 ? slow + 1 : 0;
      if (slow > 3 && !onCPU && !recording) { onCPU = true; const lm = landmarker; lm.setOptions({ baseOptions: { delegate: 'CPU' } }).catch(e => console.warn(e)); }
    }
    if (now - lastDraw > 30) { lastDraw = now; drawScene(v, now / 1000); }
    const len = Ears.vtime() - recStart, max = +$('dur').value || REC_MAX;
    if (recording) {
      $('btnRec').textContent = `■ FERMA ${Math.floor(len / 60)}:${String(Math.floor(len % 60)).padStart(2, '0')}`;
      if (clip && len > CLIP_MAX) endClip();
      if (len > max) stopRec();
    }
    const S = Ears.S;
    $('bpm').textContent = S.locked ? `${Math.round(S.bpm)} BPM` : (S.running ? 'cerco il tempo…' : '');
    [...$('beat').children].forEach((el, i) => el.classList.toggle('on', S.locked && S.inBar === i));
  };
  requestAnimationFrame(step);
}
function detect(v, now) {
  const res = landmarker.detectForVideo(v, now), aspect = v.videoWidth / v.videoHeight;
  const vis = people.update((res.landmarks || []).map(L => Persone.normalize(L, aspect, mirror)), now / 1000, recording);
  for (const k of vis) if (k.seen === now / 1000) k.pose = PoseMap.toOtto(k.L, PoseMap.calibrate(k.hist), k.pose);
  const first = vis.find(k => k.slot === 0 && k.seen === now / 1000), t = Ears.vtime();
  // si insegnano i passi di chi fa Otto
  if (first && recording && t >= recFrom) recFrames.push({ t, L: first.L });
  const feet = k => k.L[27].v > 0.4 && k.L[28].v > 0.4;
  $('guide').textContent = !vis.length ? 'Non vedo nessuno: il corpo deve occupare almeno metà dell\'altezza' : !vis.every(feet) ? 'Fai un passo indietro: non vedo i piedi' : '';
  $('live').textContent = !vis.length ? '' : vis.length === 1 ? 'In pista: 1 persona' : `In pista: ${vis.length} persone`;
}
function drawScene(v, t) {
  const S = Ears.S, vis = people.visible(t), dress = k => Object.assign({ slot: k.slot, color: COLORS[k.slot] }, who(k.slot));
  const you = vis.map(k => Object.assign(dress(k), { L: k.L }));
  let dancers = vis.filter(k => k.pose).map(k => Object.assign(dress(k), { x: k.b.x, pose: Object.assign({}, k.pose, { conf: undefined, happy: true }) }));
  if (mode === 'maestro') {
    const pose = teacherPose(t);
    dancers = dancers.length ? dancers.map(d => Object.assign(d, { pose })) : [Object.assign({ slot: 0, color: COLORS[0], x: 0, pose }, who(0))];
  } else if (!dancers.length) dancers = [Object.assign({ slot: 0, color: COLORS[0], x: 0, pose: { a: ['down', 'wave'], l: 'stand' } }, who(0))];
  Scena.draw(cg, fmt, { video: v, mirror, people: you, dancers, t, genre: S.genre, beat: S.locked ? S.beat : 0, hit: S.locked ? Math.exp(-Math.max(0, Ears.vtime() - S.lastBeatT) * 5) : 0, names: $('names').checked, skeleton: $('bones').checked });
}

// "Balla come Otto": Otto propone un passo alla volta e lo ripete per due battute, così lo si impara e lo si balla.
// Tutti fanno lo stesso passo. Finché il tempo non è agganciato va a 100 BPM.
let lesson = { bar: -1, move: null };
function teacherPose(t) {
  const S = Ears.S, beat = S.locked ? S.beat - S.inBar : 0;
  const pos = S.locked ? S.inBar + Ears.phase(Ears.vtime()) : (t / 0.6) % 4, bar = S.locked ? beat / 4 : Math.floor(t / 2.4);
  if (lesson.locked !== S.locked || bar - lesson.bar >= 2 || bar < lesson.bar || !lesson.move) lesson = { bar, locked: S.locked, move: buildRoutine(danceGenre(), 1, 0.7) };
  return dancePose(lesson.move, pos, 2, danceGenre());
}
Ears.on('beat', d => { const b = { t: Ears.S.lastBeatT, inBar: d.inBar, P: Ears.S.P }; beats.push(b); if (beats.length > 64) beats.shift(); if (recording && b.t >= recFrom) recBeats.push(b); });
Ears.on('ended', () => { if (recording) stopRec(); status('Il microfono si è spento. Riaccendi la webcam.'); });

function drawOtto(g, pose) {
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  const p = Object.assign({}, pose); delete p.conf;
  drawChar(g, g.canvas.width / 2, g.canvas.height - 10 - (p.y || 0), p, look, performance.now() / 1000);
}

// ---------------------------------------------------------------- registrazione: la clip da scaricare e, insieme, i passi da insegnare
function cancelCount() { if (counting) { clearInterval(counting); counting = null; $('count').textContent = ''; $('btnRec').textContent = '● REGISTRA'; } }
function pressRec() {
  if (counting) { cancelCount(); status('Conto alla rovescia annullato.'); return; }
  if (recording) { stopRec(); return; }
  if (source === 'file') { startRec(); return; }
  // il tempo di allontanarsi dal telefono
  let n = 5; $('count').textContent = n; $('btnRec').textContent = '✕ ANNULLA'; status('Mettiti in posa…');
  counting = setInterval(() => { if (--n) $('count').textContent = n; else { cancelCount(); startRec(); } }, 1000);
}
function startRec() {
  recFrames = []; recBeats = []; recording = true; recStart = recFrom = Ears.vtime();
  $('result').style.display = 'none'; $('clip').style.display = 'none'; $('fmt').disabled = true;
  if (source === 'file') {
    // si registra da dove è il video; solo se è finito si riparte da capo, e allora i primi 2,5 s
    // non contano: l'analisi ha ancora il battito di prima del salto finché non si riallinea
    const v = $('video');
    if (v.ended) { v.currentTime = 0; recFrom += 2.5; }
    v.play();
  }
  clip = null;
  if (Clip.supported()) try { clip = Clip.record(scena, Ears.tap()); } catch (e) { console.warn(e); }
  status(clip ? 'Registro… balla!' : 'Registro i passi. Questo browser non sa creare il video.');
}
async function endClip() {
  const c = clip; clip = null; if (!c) return;
  try { showClip(await c.stop()); } catch (e) { $('clip').style.display = 'none'; status(`Non sono riuscito a creare il video (${e.message || e}).`); }
}
function stopRec() {
  if (!recording) return;
  recording = false; $('btnRec').textContent = '● REGISTRA'; $('fmt').disabled = false;
  if (source === 'file') $('video').pause();
  if (clip) { status('Preparo il video…'); endClip(); }
  if (mode === 'maestro') return;      // i passi sono già di Otto: non c'è niente da insegnargli
  if (recBeats.length < 8 || recFrames.length < 30) { $('teach').textContent = recBeats.length >= 8 ? 'Per insegnare i passi a Otto non bastano le pose raccolte: il dispositivo è lento o il corpo non si vedeva bene.' : 'Per insegnare i passi a Otto servono almeno due battute con il tempo agganciato: riprova con la musica più forte o più lunga.'; return; }
  $('teach').textContent = '';
  sel = null; $('editor').style.display = 'none';
  build(); $('result').style.display = 'block';
}

let clipFile = null, clipUrl = null;
function showClip(blob) {
  const mp4 = blob.type === 'video/mp4', d = new Date(), z = n => String(n).padStart(2, '0');
  const name = `otto-balla-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.${mp4 ? 'mp4' : 'webm'}`;
  if (clipUrl) URL.revokeObjectURL(clipUrl);
  clipFile = new File([blob], name, { type: blob.type }); clipUrl = URL.createObjectURL(clipFile);
  $('clipVideo').src = clipUrl; $('clip').style.display = 'block';
  $('btnSaveClip').textContent = `⬇ SCARICA ${mp4 ? 'MP4' : 'VIDEO'}`;
  $('btnShare').hidden = !(navigator.canShare && navigator.canShare({ files: [clipFile] }));
  $('clipInfo').textContent = `${(blob.size / 1e6).toFixed(1).replace('.', ',')} MB${mp4 ? '' : ' · questo browser non sa scrivere MP4: il file è in WebM. Con Chrome, Edge o Safari esce in MP4.'}`;
  status(recording ? `La clip si ferma a ${CLIP_MAX} secondi ed è pronta qui sotto; i passi continuano.` : 'Video pronto.');
  if (!recording) $('clip').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
$('btnSaveClip').onclick = () => { const a = document.createElement('a'); a.href = clipUrl; a.download = clipFile.name; document.body.append(a); a.click(); a.remove(); };
$('btnShare').onclick = () => navigator.share({ files: [clipFile] }).catch(e => { if (e.name !== 'AbortError') status('Condivisione non riuscita: usa Scarica.'); });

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
$('btnCam').onclick = () => useCam().catch(err => { stopAll(); status(`Non riesco ad accendere webcam o microfono (${err.name || err}). Controlla i permessi del browser.`); });
$('btnFlip').onclick = () => flipCam().catch(err => status(`Non riesco a cambiare camera (${err.name || err}).`));
$('btnRec').onclick = pressRec;
$('btnCast').onclick = newCast;
$('fmt').value = fmt; $('fmt').onchange = e => { fmt = e.target.value; Scena.reset(); };
$('mode').onchange = e => { mode = e.target.value; };
scena.onclick = () => { if (source === 'file' && running) { const v = $('video'); if (v.paused) { Ears.wake(); v.play().catch(() => {}); } } };
// app in secondo piano o telefono bloccato: il disegno si ferma, quindi si chiude la clip con quello che c'è
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cancelCount(); if (recording) stopRec(); }
  else { Ears.wake(); if (source === 'cam' && running && navigator.wakeLock) navigator.wakeLock.request('screen').then(l => lock = l).catch(() => {}); }
});
Scena.draw(cg, fmt, { video: null, people: [], dancers: [Object.assign({ slot: 0, color: COLORS[0], x: 0, pose: { a: ['down', 'wave'], l: 'stand', happy: true } }, who(0))], t: 1, beat: 0, hit: 0.5, names: true });
renderSaved();
window.__scuola = { people, get clip() { return clipFile; }, get bars() { return bars; }, get recFrames() { return recFrames; }, get recBeats() { return recBeats; } };

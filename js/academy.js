// ---------------------------------------------------------------- Otto Academy, sala da ballo: Otto e i suoi amici ballano come chi sta davanti alla camera
// Pensata per funzionare senza toccare lo schermo: mani in alto e parte la registrazione, che si ferma da sola.
import * as Ripresa from './ripresa.js?v=38';
import * as Clip from './clip.js?v=33';

const MAX_PEOPLE = 4, COLORS = ['#ffcc3d', '#4fd8ff', '#ff6fb5', '#7cff4f'];
const HOLD = 1.3;          // secondi con le mani in alto per far partire la registrazione
const KIOSK = /[?&]installazione\b/.test(location.search);
const scena = $('scena'), cg = scena.getContext('2d'), video = $('video');
const store = { get(k, d) { try { return localStorage.getItem('otto.academy.' + k) || d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('otto.academy.' + k, v); } catch (e) {} } };

let look, friends;
function newCast() { look = randomLook(); friends = Object.keys(CAST).sort(() => Math.random() - 0.5).slice(0, MAX_PEOPLE - 1); }
newCast();
const who = slot => Object.assign({ slot, color: COLORS[slot] }, slot === 0 ? { name: 'Otto', look } : { name: CAST[friends[slot - 1]].name, look: CAST[friends[slot - 1]].look });

let state = 'casa';        // casa, attesa (camera accesa), conto, rec, prepara (si scrive il file), pronto (clip da vedere)
let detector = null, mirror = false, facing = 'user', clip = null, recT0 = 0, count = null, handsT = 0, rearm = 0, starting = false;
// si parte dal formato delle storie: verticale, tu e Otto insieme
let fmt = 'v', side = 1, style = store.get('scena2', 'insieme'), dur = +store.get('durata', '15');
// in quanti si balla: MediaPipe da vicino vede la stessa persona più volte, quindi lo dice chi balla. L'installazione parte da 4.
let group = +store.get('persone', KIOSK ? '4' : '1');
const people = Persone.create(MAX_PEOPLE);
Ears.TUNE.voiceGate = false;
const now = () => performance.now() / 1000;
function go(s) { state = s; document.body.dataset.state = s; }
let msgTimer = 0;
function say(text, secs) { clearTimeout(msgTimer); $('msg').textContent = text; if (secs) msgTimer = setTimeout(() => $('msg').textContent = '', secs * 1000); }

// ---------------------------------------------------------------- logo: l'SVG entra nella pagina, le animazioni sono nel CSS
fetch('academy.svg').then(r => r.text()).then(s => { $('logo').innerHTML = s; }).catch(() => {});

// ---------------------------------------------------------------- accensione
async function enter() {
  if (starting) return; starting = true; $('btnGo').disabled = true; $('homeMsg').textContent = 'Accendo la camera…';
  try {
    ({ mirror } = await Ripresa.openCam(video, facing));
    let mic = true; await Ears.start('mic').catch(() => { mic = false; });
    $('homeMsg').textContent = 'Otto si scalda…';
    if (!detector) detector = await Ripresa.createDetector(group);
    await detector.people(group); people.limit(group); people.reset(); detector.reset(); Scena.reset(); Clip.preload(); Ripresa.stayAwake(true);
    go('attesa'); requestAnimationFrame(loop);
    say(mic ? '' : 'Senza microfono: Otto balla, ma il video sarà muto.', 6);
    $('btnFlip').hidden = !(Ripresa.PHONE && await Ripresa.camCount() > 1);
    if (KIOSK && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
    $('homeMsg').textContent = '';
  } catch (e) {
    Ripresa.closeCam(video); Ears.stop(); go('casa');
    $('homeMsg').textContent = e.name === 'NotAllowedError' ? 'Serve il permesso per la camera: attivalo nelle impostazioni del browser.' : `Non riesco a partire (${e.message || e.name}).`;
  }
  starting = false; $('btnGo').disabled = false;
}
function leave() {
  cancelCount(); if (clip) { clip.stop().catch(() => {}); clip = null; } Ripresa.closeCam(video); Ripresa.stayAwake(false); Ears.stop(); go('casa');
}

// ---------------------------------------------------------------- ciclo
let lastDraw = 0;
function loop(ts) {
  if (state === 'casa') return;
  requestAnimationFrame(loop);
  if (state === 'pronto' || state === 'prepara') return;
  Ears.tick();
  const list = detector.detect(video, ts, state === 'rec'), t = now();
  if (list) found(list, t);
  if (ts - lastDraw > 30) { lastDraw = ts; draw(t); }
  if (state === 'rec') {
    const left = dur - (t - recT0);
    $('bar').style.transform = `scaleX(${clamp(1 - left / dur)})`; $('left').textContent = Math.max(0, Math.ceil(left));
    if (left <= 0) stopRec();
  }
}
function found(list, t) {
  const S = Ears.S, aspect = video.videoWidth / video.videoHeight;
  // a che mezzo battito siamo; senza musica si va a 120
  const half = S.locked ? S.beat * 2 + (Ears.phase(Ears.vtime()) >= 0.5 ? 1 : 0) : Math.floor(t * 4);
  const vis = people.update(list.map(L => Persone.normalize(L, aspect, mirror)), t, state === 'rec');
  let hands = false;
  for (const k of vis) if (k.seen === t) {
    k.pose = PoseMap.toOtto(k.L, PoseMap.calibrate(k.hist), k.pose, { half, energy: k.energy }); PoseMap.land(k, t);
    const L = k.L, up = i => L[i].v > 0.4 && L[i].y < L[0].y - k.b.size * 0.15;
    if (up(15) && up(16)) hands = true;
  }
  if (state !== 'attesa') return;
  // dopo una registrazione bisogna prima abbassare le mani
  if (!hands) { handsT = 0; rearm = 0; } else if (!rearm) { handsT = handsT || t; if (t - handsT >= HOLD) { handsT = 0; startCount(3); } }
  $('hold').style.transform = `scaleX(${handsT ? clamp((t - handsT) / HOLD) : 0})`;
  // Otto sta dal lato libero; mentre si registra non si sposta
  if (vis.length === 1) { const x = vis[0].b.x / aspect; if (x > 0.6) side = -1; else if (x < 0.4) side = 1; }
  const narrow = vis.length > 1 && fmt === 'v' && aspect > 1 && style === 'insieme';
  $('hint').textContent = !vis.length ? 'Mettiti davanti, basta il busto' : narrow && !handsT ? 'In gruppo viene meglio ORIZZONTALE' : handsT ? 'Tieni su le mani…' : 'Mani in alto per registrare';
}
function draw(t) {
  const S = Ears.S, vis = people.visible(t);
  let dancers = vis.filter(k => k.pose).map(k => Object.assign(who(k.slot), { x: k.b.x, pose: Object.assign({}, k.pose, { conf: undefined, happy: true }) }));
  if (!dancers.length) dancers = [Object.assign(who(0), { x: 0, pose: { a: ['down', t % 1 < 0.5 ? 'wave' : 'up'], l: 'stand', happy: true } })];
  Scena.draw(cg, fmt, { video, mirror, style, side, t, dancers, people: vis.map(k => Object.assign(who(k.slot), { L: k.L })), names: dancers.length > 1,
    genre: S.genre, beat: S.locked ? S.beat : Math.floor(t), hit: S.locked ? Math.exp(-Math.max(0, Ears.vtime() - S.lastBeatT) * 5) : 0.2 });
}

// ---------------------------------------------------------------- registrazione
function startCount(n) {
  go('conto'); $('count').textContent = n;
  count = setInterval(() => { if (--n) $('count').textContent = n; else { cancelCount(); startRec(); } }, 1000);
}
function cancelCount() { clearInterval(count); count = null; $('count').textContent = ''; }
function startRec() {
  try { if (!Clip.supported()) throw new Error('questo browser non sa creare video'); clip = Clip.record(scena, Ears.tap()); } catch (e) { go('attesa'); rearm = 1; say(`Non riesco a registrare: ${e.message || e}.`, 6); return; }
  recT0 = now(); go('rec');
}
async function stopRec() {
  const c = clip; clip = null; if (!c) return;
  // stato a parte: finché il video non è pronto né le mani in alto né i pulsanti possono avviarne un altro e farlo perdere
  go('prepara');
  let blob;
  try { blob = await c.stop(); } catch (e) { rearm = 1; go('attesa'); say(`Video non riuscito: ${e.message || e}.`, 10); return; }
  const d = new Date(), z = n => String(n).padStart(2, '0'), ext = blob.type === 'video/mp4' ? 'mp4' : 'webm';
  const item = { blob, name: `otto-academy-${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.${ext}` };
  await keep(item);
  if (state !== 'prepara') return;         // si è usciti nel frattempo: il video è comunque nella galleria
  openClip(0, 'attesa');
  // su iPhone il salvataggio in Foto vuole un tocco; altrove il file si scarica da solo
  if (!IOS) { download(); $('clipMsg').textContent = `Scaricato nei Download: ${item.name}`; }
}

// ---------------------------------------------------------------- galleria: gli ultimi video restano nel browser anche se si chiude la pagina
const KEEP = 5;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let clips = [], cur = 0, back = 'attesa', file = null, url = null, kioskTimer = 0;
const db = new Promise((ok, no) => { const r = indexedDB.open('otto-academy', 1); r.onupgradeneeded = () => r.result.createObjectStore('video', { keyPath: 'id', autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
db.catch(() => {});
const inDb = async (how, fn) => { const s = (await db).transaction('video', how).objectStore('video'), r = fn(s); return new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); s.transaction.onabort = () => no(s.transaction.error); }); };
async function keep(item) {
  clips.unshift(item);
  // senza spazio o in navigazione privata il video resta almeno finché la pagina è aperta
  try { item.id = await inDb('readwrite', s => s.add({ blob: item.blob, name: item.name })); } catch (e) { console.warn('galleria:', e); }
  for (const old of clips.splice(KEEP)) if (old.id) inDb('readwrite', s => s.delete(old.id)).catch(() => {});
  shelf();
}
function shelf() { $('btnClips').hidden = !clips.length; $('btnClips').textContent = `I TUOI VIDEO (${clips.length})`; }
inDb('readonly', s => s.getAll()).then(l => { clips = clips.concat(l.reverse()).slice(0, KEEP); shelf(); }).catch(() => {});

function openClip(i, from) {
  cur = i; back = from; const { blob, name } = clips[i];
  file = new File([blob], name, { type: blob.type });
  if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(file);
  const share = Ripresa.PHONE && !!(navigator.canShare && navigator.canShare({ files: [file] }));
  $('btnShare').hidden = !share; $('btnShare').textContent = IOS ? 'SALVA O CONDIVIDI' : 'CONDIVIDI';
  $('btnSave').classList.toggle('ghost', share);
  $('btnSave').textContent = blob.type === 'video/mp4' ? 'SCARICA MP4' : 'SCARICA VIDEO';
  $('clipMsg').textContent = IOS ? (share ? 'Per averlo in Foto: Salva o condividi, poi "Salva video".' : 'Tocca Scarica: finisce nell\'app File, in Download.') : blob.type === 'video/mp4' ? '' : 'Questo browser non sa scrivere MP4: il file è in WebM.';
  $('clipNav').hidden = clips.length < 2; $('clipPos').textContent = `${i + 1} di ${clips.length}`;
  $('btnAgain').textContent = from === 'casa' ? 'CHIUDI' : 'RIFALLO';
  const v = $('clipVideo'); v.src = url; v.muted = false;
  go('pronto');
  v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });     // con l'audio può servire un tocco
  clearTimeout(kioskTimer); if (KIOSK && from === 'attesa') kioskTimer = setTimeout(closeClip, dur * 1000 + 8000);
}
function closeClip() { clearTimeout(kioskTimer); if (state !== 'pronto') return; const v = $('clipVideo'); v.pause(); v.removeAttribute('src'); v.load(); handsT = 0; rearm = 1; go(back); }
function download() { const a = document.createElement('a'); a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove(); }

// ---------------------------------------------------------------- pulsanti
const LABEL = { insieme: 'TU E OTTO INSIEME', diviso: 'METÀ E METÀ', gigante: 'OTTO GIGANTE' };
function labels() { $('btnStyle').textContent = LABEL[style]; $('btnFmt').textContent = fmt === 'v' ? 'VERTICALE' : 'ORIZZONTALE'; $('btnDur').textContent = `${dur} SECONDI`; $('btnWho').textContent = group === 1 ? 'DA SOLO' : `IN ${group}`; }
if (!LABEL[style]) style = 'insieme'; if (![15, 30, 60].includes(dur)) dur = 15; if (![1, 2, 3, 4].includes(group)) group = 1; labels();
const idle = fn => () => { if (state === 'attesa') { fn(); labels(); } };       // a registrazione in corso non si cambia niente
$('btnGo').onclick = enter;
$('btnExit').onclick = leave;
$('btnRec').onclick = () => { if (state === 'attesa') startCount(Ripresa.PHONE ? 5 : 3); else if (state === 'conto') { cancelCount(); rearm = 1; go('attesa'); } else if (state === 'rec') stopRec(); };
$('btnStyle').onclick = idle(() => { style = { insieme: 'diviso', diviso: 'gigante', gigante: 'insieme' }[style]; Scena.reset(); store.set('scena2', style); });
$('btnFmt').onclick = idle(() => { fmt = fmt === 'v' ? 'o' : 'v'; });
$('btnDur').onclick = idle(() => { dur = { 15: 30, 30: 60, 60: 15 }[dur]; store.set('durata', dur); });
$('btnCast').onclick = idle(newCast);
$('btnWho').onclick = idle(() => { group = group % MAX_PEOPLE + 1; store.set('persone', group); people.limit(group); Scena.reset(); detector.people(group).catch(e => console.warn(e)); });
$('btnFlip').onclick = idle(async () => {
  facing = facing === 'user' ? 'environment' : 'user'; people.reset();
  try { ({ mirror } = await Ripresa.openCam(video, facing)); } catch (e) { say('Non riesco a cambiare camera.', 5); }
});
$('btnSave').onclick = download;
$('btnClips').onclick = () => openClip(0, 'casa');
for (const [id, d] of [['btnPrev', -1], ['btnNext', 1]]) $(id).onclick = () => openClip((cur + d + clips.length) % clips.length, back);
$('btnShare').onclick = () => navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') $('clipMsg').textContent = 'Condivisione non riuscita: usa Scarica.'; });
$('btnAgain').onclick = closeClip;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (state === 'conto') { cancelCount(); go('attesa'); } if (state === 'rec') stopRec(); }
  else if (state !== 'casa') { Ears.wake(); Ripresa.stayAwake(true); }
});
go('casa');
window.__academy = { people, get state() { return state; }, get file() { return file; } };

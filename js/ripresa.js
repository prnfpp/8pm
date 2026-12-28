// ---------------------------------------------------------------- camera e riconoscimento del corpo, per le due sale della Otto Academy
import { PoseLandmarker, FilesetResolver } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
export const PHONE = matchMedia('(pointer: coarse)').matches;
// sul telefono il modello leggero, sul computer quello più preciso
const NAME = PHONE ? 'pose_landmarker_lite' : 'pose_landmarker_full';
const MODEL = `https://storage.googleapis.com/mediapipe-models/pose_landmarker/${NAME}/float16/1/${NAME}.task`;

// ---------------------------------------------------------------- camera: sempre la vista più larga che il dispositivo concede
export async function openCam(v, facing = 'user') {
  if (v.srcObject) v.srcObject.getTracks().forEach(t => t.stop());
  // i sensori dei telefoni sono in 4:3: chiedere 16:9 taglia i lati. resizeMode "none" evita ritagli del browser.
  const size = PHONE ? { width: { ideal: 1280 }, height: { ideal: 960 } } : { width: { ideal: 1280 }, height: { ideal: 720 } };
  const ask = more => navigator.mediaDevices.getUserMedia({ video: Object.assign({ frameRate: { ideal: 30 }, resizeMode: { ideal: 'none' } }, size, more), audio: false });
  let stream = await ask({ facingMode: { ideal: facing } });
  let track = stream.getVideoTracks()[0];
  if (facing === 'environment') {      // iPhone e alcuni Android mostrano l'ultragrandangolo come camera a parte
    const ultra = (await navigator.mediaDevices.enumerateDevices()).find(d => d.kind === 'videoinput' && /ultra/i.test(d.label) && !/front|anterior/i.test(d.label));
    if (ultra && ultra.label !== track.label) {
      track.stop();
      stream = await ask({ deviceId: { exact: ultra.deviceId } }).catch(() => ask({ facingMode: { ideal: facing } }));
      track = stream.getVideoTracks()[0];
    }
  }
  const caps = track.getCapabilities ? track.getCapabilities() : {};
  if (caps.zoom && caps.zoom.min) await track.applyConstraints({ advanced: [{ zoom: caps.zoom.min }] }).catch(() => {});
  v.srcObject = stream; v.muted = true;
  await v.play();
  // allo specchio solo la camera frontale (sul computer non dichiara da che parte guarda)
  return { mirror: track.getSettings().facingMode !== 'environment' };
}
export async function camCount() { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput').length; }
export function closeCam(v) { if (v.srcObject) { v.srcObject.getTracks().forEach(t => t.stop()); v.srcObject = null; } }

let lock = null;
export function stayAwake(on) {
  if (!on) { if (lock) lock.release().catch(() => {}); lock = null; }
  else if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => lock = l).catch(() => {});
}

// ---------------------------------------------------------------- riconoscimento
// Il modello riduce il fotogramma a un quadratino: chi è lontano, in un video largo, diventa troppo piccolo.
// Se non trova nessuno prova a guardare solo il centro, e resta lì finché ci vede qualcuno.
export async function createDetector(numPoses) {
  const fs = await FilesetResolver.forVisionTasks(MP);
  let cpu = false, slow = 0, next = 0, lastT = -1, view = 0, empty = 0;
  const make = delegate => PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses, minPoseDetectionConfidence: 0.3 });
  const lm = await make('GPU').catch(() => { cpu = true; return make('CPU'); });
  const crop = document.createElement('canvas'), cg = crop.getContext('2d');
  // lato del ritaglio quadrato, rispetto al lato corto del video; 0 = tutto
  const VIEWS = [0, 1, 0.65];
  return {
    // punti di ogni persona nel fotogramma nuovo, o null se non è il momento
    detect(v, now, busy) {
      if (v.readyState < 2 || v.currentTime === lastT || now < next) return null;
      lastT = v.currentTime;
      const t0 = performance.now(), W = v.videoWidth, H = v.videoHeight;
      let list;
      if (!VIEWS[view]) list = lm.detectForVideo(v, t0).landmarks || [];
      else {
        const s = Math.min(W, H) * VIEWS[view], x = (W - s) / 2, y = (H - s) / 2;
        crop.width = crop.height = 512; cg.drawImage(v, x, y, s, s, 0, 0, 512, 512);
        list = (lm.detectForVideo(crop, t0).landmarks || []).map(L => L.map(p => Object.assign({}, p, { x: (x + p.x * s) / W, y: (y + p.y * s) / H })));
      }
      if (list.length) empty = 0; else if (++empty >= 6) { empty = 0; view = (view + 1) % VIEWS.length; }
      // il riconoscimento lascia sempre respiro al disegno: su un telefono lento si fa meno spesso
      const took = performance.now() - t0; next = performance.now() + took * 0.5;
      // senza accelerazione grafica vera la strada "GPU" è la più lenta: dopo un po' si passa al processore
      slow = took > 150 ? slow + 1 : 0;
      if (slow > 3 && !cpu && !busy) { cpu = true; lm.setOptions({ baseOptions: { delegate: 'CPU' } }).catch(e => console.warn(e)); }
      return list;
    },
    // cercare solo le persone che ci sono: meno doppioni e meno lavoro
    async people(n) { if (n !== numPoses) { numPoses = n; await lm.setOptions({ numPoses: n }); } },
    reset() { view = 0; empty = 0; },
  };
}

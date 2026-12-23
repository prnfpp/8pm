// YAMNet (Google, 521 classi di suoni) in un worker, così la grafica non perde fotogrammi.
// Riceve { x, sr, k }: circa 1 s di suono, la sua frequenza e il guadagno per portarlo a -20 dBFS. Restituisce { s }: 521 punteggi.
// L'audio non esce mai dal dispositivo: dalla rete arrivano solo il motore (~6 MB) e il modello (4 MB), che restano in cache.
// Se accanto alla pagina c'è la cartella yamnet/ (vedi README) si usa quella e internet non serve mai.
const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-audio@1.5.0';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite';
const SR = 16000, WIN = 15600;
const LOCAL = new URL('../yamnet', import.meta.url).href;
let net = null;

async function modelBytes(local) {
  if (local) return new Uint8Array(await (await fetch(LOCAL + '/yamnet.tflite')).arrayBuffer());
  // il server del modello lo lascia in cache solo un'ora: si tiene da parte, così la cornice riparte anche senza rete
  let box = null; try { box = await caches.open('8pm-modelli'); } catch (e) { /* cache non disponibile */ }
  let r = box && await box.match(MODEL);
  if (!r) { r = await fetch(MODEL); if (!r.ok) throw new Error('modello: ' + r.status); if (box) await box.put(MODEL, r.clone()).catch(() => {}); }
  return new Uint8Array(await r.arrayBuffer());
}

// ricampionamento a 16 kHz con seno cardinale finestrato (taglia anche ciò che sta sopra gli 8 kHz)
function resample(x, sr) {
  const out = new Float32Array(WIN), q = sr / SR, fc = Math.min(1, 1 / q) * 0.95, half = Math.ceil(16 * Math.max(1, q));
  for (let i = 0; i < WIN; i++) {
    const c = i * q, a = Math.max(0, Math.ceil(c - half)), b = Math.min(x.length - 1, Math.floor(c + half)); let s = 0;
    for (let j = a; j <= b; j++) { const d = j - c, y = Math.PI * d * fc; s += x[j] * (d === 0 ? 1 : Math.sin(y) / y) * (0.5 + 0.5 * Math.cos(Math.PI * d / half)); }
    out[i] = s * fc;
  }
  return out;
}

async function load() {
  const local = await fetch(LOCAL + '/yamnet.tflite', { method: 'HEAD' }).then(r => r.ok, () => false), base = local ? LOCAL : MP;
  const { AudioClassifier, FilesetResolver } = await import(base + '/audio_bundle.mjs');
  const files = await FilesetResolver.forAudioTasks(base + '/wasm', true);
  net = await AudioClassifier.createFromOptions(files, { baseOptions: { modelAssetBuffer: await modelBytes(local) }, maxResults: -1 });
  net.classify(new Float32Array(WIN), SR);     // il primo giro è il più lento: si fa a vuoto
}
load().then(() => postMessage({ ready: true }), e => postMessage({ error: String(e && e.message || e) }));

onmessage = ev => {
  if (!net) return;
  const { x, sr, k } = ev.data, y = resample(x, sr);
  for (let i = 0; i < WIN; i++) y[i] = Math.max(-1, Math.min(1, y[i] * k));
  try {
    const s = new Float32Array(521);
    for (const c of net.classify(y, SR)[0].classifications[0].categories) s[c.index] = c.score;
    postMessage({ s }, [s.buffer]);
  } catch (e) { postMessage({ error: String(e && e.message || e) }); }
};

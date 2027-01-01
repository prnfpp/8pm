// YAMNet (Google) in un worker, così la grafica non perde fotogrammi.
// Riceve { x, sr, k }: circa 1 s di suono, la sua frequenza e il guadagno per portarlo a -20 dBFS. Restituisce { e }: i 1.024 valori
// che nel modello originale precedono i 521 punteggi (tools/bench/generi/modello.py): distinguono meglio i generi quando c'è gente che parla.
// L'audio non esce mai dal dispositivo. Motore e modello stanno nella cartella yamnet/ del sito: internet non serve.
const SR = 16000, WIN = 15600;
const DIR = new URL('../yamnet', import.meta.url).href;
let net = null;

// MediaPipe manda a Google statistiche d'uso (odml.pa.googleapis.com): qui dentro si parla solo col proprio sito
const webFetch = self.fetch.bind(self);
self.fetch = (r, o) => new URL(r.url || r, self.location.href).origin === self.location.origin ? webFetch(r, o) : Promise.reject(new TypeError('richiesta esterna bloccata'));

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
  const { AudioClassifier, FilesetResolver } = await import(DIR + '/audio_bundle.mjs');
  const files = await FilesetResolver.forAudioTasks(DIR + '/wasm', true);
  const r = await fetch(DIR + '/yamnet-1024.tflite'); if (!r.ok) throw new Error('modello: ' + r.status);
  net = await AudioClassifier.createFromOptions(files, { baseOptions: { modelAssetBuffer: new Uint8Array(await r.arrayBuffer()) }, maxResults: -1 });
  net.classify(new Float32Array(WIN), SR);     // il primo giro è il più lento: si fa a vuoto
}
load().then(() => postMessage({ ready: true }), e => postMessage({ error: String(e && e.message || e) }));

onmessage = ev => {
  if (!net) return;
  const { x, sr, k } = ev.data, y = resample(x, sr);
  for (let i = 0; i < WIN; i++) y[i] = Math.max(-1, Math.min(1, y[i] * k));
  try {
    const e = new Float32Array(1024);
    for (const c of net.classify(y, SR)[0].classifications[0].categories) e[c.index] = c.score;
    postMessage({ e }, [e.buffer]);
  } catch (e) { postMessage({ error: String(e && e.message || e) }); }
};

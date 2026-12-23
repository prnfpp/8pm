'use strict';
// ---------------------------------------------------------------- "mente": è musica? di che genere?
// Una volta al secondo YAMNet (js/yamnet-worker.js) ascolta l'ultimo secondo di suono. Qui si fa la media nel tempo e si
// passa il risultato a Ears.hear(), che decide risveglio e genere. Ritmo, riff e drop restano a js/ears.js.
// Se YAMNet non si carica (niente rete, browser vecchio) Otto funziona come prima, solo col ritmo.
// Soglie e pesi vengono da tools/bench/generi.
function creaMente(pesi) {
  const MUSIC = 132, SHORT = 5, LONG = 10;     // "Music" tra le classi; secondi per dire se è musica, e per il genere
  const ON = 0.5, OFF = 0.25, HOLD = 3;        // per svegliarsi: media sopra ON per 3 s di fila; per smettere: sotto OFF
  let logits = [], music = [], held = 0, isMusic = false;
  const logit = v => { const p = Math.min(0.9999, Math.max(1e-4, v)); return Math.log(p / (1 - p)); };
  return {
    reset() { logits = []; music = []; held = 0; isMusic = false; },
    push(s) {
      const L = new Float32Array(s.length); for (let i = 0; i < L.length; i++) L[i] = logit(s[i]);
      logits.push(L); if (logits.length > LONG) logits.shift();
      music.push(s[MUSIC]); if (music.length > SHORT) music.shift();
      const m = music.reduce((a, b) => a + b, 0) / music.length;
      held = music.length === SHORT && m > ON ? held + 1 : 0;
      if (held >= HOLD) isMusic = true; else if (m < OFF) isMusic = false;
      // regressione lineare multinomiale sulla media dei logit, poi i generi si sommano nei 6 modi di ballare
      const z = pesi.b.map((b, c) => { const w = pesi.w[c]; let v = b; for (let i = 0; i < w.length; i++) { let a = 0; for (const l of logits) a += l[i]; v += w[i] * a / logits.length; } return v; });
      const top = Math.max(...z), e = z.map(v => Math.exp(v - top)), sum = e.reduce((a, b) => a + b, 0), genres = {}, fine = {};
      e.forEach((v, c) => { genres[pesi.ballo[c]] = (genres[pesi.ballo[c]] || 0) + v / sum; fine[pesi.classi[c]] = v / sum; });
      return { music: m, isMusic, genres, fine, n: logits.length };
    },
  };
}
if (typeof module !== 'undefined') module.exports = { creaMente };

const Mente = typeof Worker === 'undefined' || typeof Ears === 'undefined' ? null : (() => {
  const M = { state: 'spenta', last: null, ms: 0 };
  const core = creaMente(GENERI_PESI), LEVEL = 0.1;   // -20 dBFS: a volumi diversi YAMNet cambia idea sul genere
  let worker = null, busy = false, sent = 0, skip = false, buf = null, fill = 0, sr = 0, powers = [];

  function load() {
    if (worker) return;
    M.state = 'carica';
    try { worker = new Worker('js/yamnet-worker.js?v=27', { type: 'module' }); } catch (e) { return fail(e.message); }
    worker.onerror = e => fail(e.message || 'worker non partito');
    worker.onmessage = ev => {
      const d = ev.data;
      if (d.error) return fail(d.error);
      if (d.ready) { M.state = 'pronta'; return; }
      busy = false; M.ms = performance.now() - sent;
      if (skip) { skip = false; return; }       // era il suono di prima del silenzio
      if (Ears.S.running) Ears.hear(M.last = core.push(d.s));
    };
  }
  function fail(why) {
    M.state = 'errore: ' + why; console.warn('YAMNet non disponibile, si continua col solo ritmo:', why);
    if (worker) worker.terminate(); worker = null; busy = false;
    setTimeout(() => { if (Ears.S.running) load(); }, 60000);      // la rete può tornare
  }
  function reset() { core.reset(); powers = []; fill = 0; skip = busy; M.last = null; }

  Ears.on('pcm', d => {
    if (sr !== d.sr) { sr = d.sr; buf = new Float32Array(Math.round(0.975 * sr)); fill = 0; }
    for (let i = 0; i < d.x.length; i++) {
      buf[fill++] = d.x[i];
      if (fill < buf.length) continue;
      fill = 0; let p = 0; for (const v of buf) p += v * v;
      powers.push(p / buf.length); if (powers.length > 10) powers.shift();
      if (M.state !== 'pronta' || busy) continue;                  // dispositivo lento: si salta un secondo
      // livello della musica negli ultimi 10 s, senza contare le pause e il silenzio prima che partisse
      const top = Math.max(...powers), loud = powers.filter(v => v > top / 10), rms = Math.sqrt(loud.reduce((a, b) => a + b, 0) / loud.length);
      if (rms < 1e-7) continue;                                    // silenzio digitale
      busy = true; sent = performance.now(); worker.postMessage({ x: buf, sr, k: LEVEL / rms });
    }
  });
  Ears.on('start', d => { reset(); if (d.mode === 'mic' || d.mode === 'screen') load(); });
  Ears.on('silence', reset);
  return M;
})();

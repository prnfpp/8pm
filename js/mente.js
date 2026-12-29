'use strict';
// ---------------------------------------------------------------- "mente": è musica? di che genere?
// Una volta al secondo YAMNet (js/yamnet-worker.js) ascolta l'ultimo secondo di suono. Qui si fa la media nel tempo e si
// passa il risultato a Ears.hear(), che decide risveglio e genere. Ritmo, riff e drop restano a js/ears.js.
// Se YAMNet non si carica (sito irraggiungibile, browser vecchio) Otto funziona come prima, solo col ritmo.
// Soglie e pesi vengono da tools/bench/generi.
function creaMente(pesi) {
  const MUSIC = 132, SHORT = 5, LONG = 10;     // "Music" tra le classi; secondi per dire se è musica, e per il genere
  const ON = 0.5, OFF = 0.25, HOLD = 3;        // per svegliarsi: media sopra ON per 3 s di fila; per smettere: sotto OFF
  const CLASSIC = 0.4, STAY = 0.1, SCENE = 4;  // in teatro: "classica" sopra CLASSIC per 4 s di fila; si esce sotto STAY per 6 s (soglia_scena.py)
  const RAP = 0.4, RAP_STAY = 0.15;            // rap: stesso conto. Una soglia più alta ne perderebbe troppi (soglia_rap.py)
  let logits = [], music = [], held = 0, isMusic = false, scene = null, wanted = null, sceneN = 0;
  const logit = v => { const p = Math.min(0.9999, Math.max(1e-4, v)); return Math.log(p / (1 - p)); };
  return {
    reset() { logits = []; music = []; held = 0; isMusic = false; scene = null; wanted = null; sceneN = 0; },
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
      const cl = fine.classica || 0, hh = genres.hiphop || 0, want = cl > CLASSIC ? 'teatro' : hh > RAP ? 'rap' : null;
      if (!scene && want !== wanted) { wanted = want; sceneN = 0; }
      sceneN = isMusic && logits.length >= 8 && (scene ? (scene === 'rap' ? hh < RAP_STAY : cl < STAY) : want) ? sceneN + 1 : 0;
      if (sceneN >= (scene ? 6 : SCENE)) { scene = scene ? null : want; wanted = null; sceneN = 0; }
      return { scene, music: m, isMusic, genres, fine, n: logits.length };
    },
  };
}
// Valzer? Autocorrelazione degli attacchi (salti dello spettro in 3 bande) sugli ultimi 30 s, su tutti i tempi da 75 a 210 BPM:
// sopra 0 il ritmo torna ogni 3 battiti più che ogni 2 o 4. Non usa l'aggancio di ears.js, che conta sempre in 4.
// Limite noto: una batteria del tutto regolare in 4/4 verso i 90 BPM può sembrare 3/4; per questo si usa solo in teatro.
// Prove: tools/bench/generi/metro.js
function creaMetro(rate) {
  const q = Math.max(1, Math.round(rate / 11025)), sr = rate / q, N = 512, MAX = 3000, BANDS = [0, 180, 1500, 5500];
  const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), rev = new Uint16Array(N), re = new Float32Array(N), im = new Float32Array(N);
  for (let i = 0; i < N; i++) rev[i] = (rev[i >> 1] >> 1) | (i & 1 ? N >> 1 : 0);
  const cos = Float32Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), sin = Float32Array.from({ length: N / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / N));
  const ring = new Float32Array(N), prev = new Float32Array(N / 2), top = Math.floor(5500 * N / sr);
  let pos = 0, acc = 0, k = 0, next = N, n = 0, gain = 0, flux = [[], [], []];
  function frame() {
    for (let i = 0; i < N; i++) { const j = rev[i]; re[i] = ring[(pos + j) % N] * win[j] * gain; im[i] = 0; }
    for (let len = 2; len <= N; len <<= 1) for (let i = 0, h = len / 2, st = N / len; i < N; i += len) for (let j = 0; j < h; j++) {
      const c = cos[j * st], s = sin[j * st], a = i + j, b = a + h, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
    const f = [0, 0, 0];
    for (let i = 1; i <= top; i++) { const m = Math.log1p(Math.hypot(re[i], im[i])), hz = i * sr / N, d = m - prev[i]; prev[i] = m; if (d > 0) f[hz < BANDS[1] ? 0 : hz < BANDS[2] ? 1 : 2] += d; }
    f.forEach((v, b) => { flux[b].push(v); if (flux[b].length > MAX) flux[b].shift(); });
  }
  return {
    reset() { flux = [[], [], []]; },
    push(x) {
      let p = 0; for (const v of x) p += v * v; p = Math.sqrt(p / x.length);
      const want = 0.04 / Math.max(p, 1e-6); gain = gain ? gain + (Math.min(want, gain * 4) - gain) * 0.05 : want;      // il volume non deve contare
      for (const v of x) { acc += v; if (++k < q) continue; ring[pos] = acc / q; pos = (pos + 1) % N; acc = 0; k = 0; if (++n >= next) { next += sr / 100; frame(); } }
    },
    value() {
      const n = flux[0].length, M = 482; if (n < 1500) return 0;      // meno di 15 s: troppo presto
      const A = new Float64Array(M + 2);
      for (const f of flux) {
        const c = new Float64Array(n + 1); for (let i = 0; i < n; i++) c[i + 1] = c[i] + f[i];
        const y = new Float32Array(n); let z = 0;                     // via il volume che cambia piano: restano gli attacchi
        for (let i = 0; i < n; i++) { const a = Math.max(0, i - 50), b = Math.min(n, i + 50); y[i] = f[i] - (c[b] - c[a]) / (b - a); z += y[i] * y[i]; }
        if (z) for (let l = 27; l < M + 2; l++) { let s = 0; for (let i = l; i < n; i++) s += y[i] * y[i - l]; A[l] += s / (n - l) / (z / n) / 3; }
      }
      const at = l => { const i = Math.floor(l); return A[i] + (A[i + 1] - A[i]) * (l - i); };
      let k3 = -9, k4 = -9;
      for (let b = 75; b <= 210; b++) { const p = 6000 / b; k3 = Math.max(k3, at(p) + at(3 * p) + at(6 * p)); k4 = Math.max(k4, at(p) + at(2 * p) + at(4 * p)); }
      return k3 - k4;
    },
  };
}
if (typeof module !== 'undefined') module.exports = { creaMente, creaMetro };

const Mente = typeof Worker === 'undefined' || typeof Ears === 'undefined' ? null : (() => {
  const M = { state: 'spenta', last: null, ms: 0 };
  const core = creaMente(GENERI_PESI), LEVEL = 0.1;   // -20 dBFS: a volumi diversi YAMNet cambia idea sul genere
  let metro = null, metroAt = 0, waltz = false, waltzN = 0, worker = null, busy = false, sent = 0, skip = false, buf = null, fill = 0, sr = 0, powers = [];

  function load() {
    if (worker) return;
    M.state = 'carica';
    try { worker = new Worker('js/yamnet-worker.js?v=33', { type: 'module' }); } catch (e) { return fail(e.message); }
    worker.onerror = e => fail(e.message || 'worker non partito');
    worker.onmessage = ev => {
      const d = ev.data;
      if (d.error) return fail(d.error);
      if (d.ready) { M.state = 'pronta'; return; }
      busy = false; M.ms = performance.now() - sent;
      if (skip) { skip = false; return; }       // era il suono di prima del silenzio
      if (Ears.S.running) { Ears.hear(M.last = core.push(d.s)); valzer(); }
    };
  }
  function fail(why) {
    M.state = 'errore: ' + why; console.warn('YAMNet non disponibile, si continua col solo ritmo:', why);
    if (worker) worker.terminate(); worker = null; busy = false;
    setTimeout(() => { if (Ears.S.running) load(); }, 60000);      // la rete può tornare
  }
  // il 3/4 si cerca solo in teatro, ogni 3 s; due giudizi di fila per cambiare
  function valzer() {
    if (Ears.S.scene !== 'teatro') { waltz = false; waltzN = 0; } else if (metro && performance.now() - metroAt > 3000) {
      metroAt = performance.now(); const v = M.meter = metro.value();
      waltzN = (waltz ? v < -0.02 : v > 0.03) ? waltzN + 1 : 0;
      if (waltzN >= 2) { waltz = !waltz; waltzN = 0; }
    }
    Ears.S.waltz = waltz;
  }
  function reset() { if (metro) metro.reset(); waltz = false; waltzN = 0; core.reset(); powers = []; fill = 0; skip = busy; M.last = null; }

  Ears.on('pcm', d => {
    if (sr !== d.sr) { sr = d.sr; buf = new Float32Array(Math.round(0.975 * sr)); fill = 0; metro = creaMetro(sr); }
    metro.push(d.x);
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

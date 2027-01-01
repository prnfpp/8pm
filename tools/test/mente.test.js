'use strict';
// Test della "mente" (js/mente.js) e di Ears.hear: risveglio, generi, ritorno al solo ritmo.
// Uso: node --test tools/test/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { creaMente, creaMetro } = require('../../js/mente.js');
const pesi = require('../../js/generi-pesi.js');
const { run } = require('../bench/sim.js');

// valori di YAMNet finti che danno il punteggio "Music" voluto: coi pesi veri, e con un modello finto che lo legge dal posto 132
const logit = p => Math.log(p / (1 - p));
const punti = m => { const { b, w } = pesi.music, k = (logit(m) - b) / w.reduce((a, v) => a + v * v, 0); return Float32Array.from(w, v => v * k); };
const finti = (m, ...altri) => { const v = new Float32Array(1024); v[132] = logit(m); altri.forEach((p, i) => v[i] = logit(p)); return v; };
const MUSIC = { b: 0, w: Array.from({ length: 1024 }, (_, i) => i === 132 ? 1 : 0) };
const tono = secs => ({ sr: 16000, x: Float32Array.from({ length: secs * 16000 }, (_, i) => 0.1 * Math.sin(i / 5)) });

test('i pesi hanno una riga di 1024 numeri per genere, e nessuno enorme', () => {
  assert.strictEqual(pesi.classi.length, pesi.ballo.length); assert.strictEqual(pesi.b.length, pesi.w.length);
  for (const r of [...pesi.w, pesi.music.w]) { assert.strictEqual(r.length, 1024); assert.ok(r.every(v => Math.abs(v) < 10)); }
});

test('è musica solo se "Music" resta alta per qualche secondo', () => {
  const M = creaMente(pesi); let r;
  for (let i = 0; i < 6; i++) r = M.push(punti(0.95));
  assert.ok(!r.isMusic); r = M.push(punti(0.95)); assert.ok(r.isMusic);
  assert.ok(Math.abs(Object.values(r.genres).reduce((a, b) => a + b, 0) - 1) < 1e-6);
  for (let i = 0; i < 2; i++) r = M.push(punti(0.001)); assert.ok(r.isMusic, 'una pausa breve non basta a smettere');
  for (let i = 0; i < 3; i++) r = M.push(punti(0.001)); assert.ok(!r.isMusic);
});

test('Ears.hear: genere senza ritmo, cambio lento, e se YAMNet si ferma non resta appeso', async () => {
  const visti = []; let n = 0, E;
  await run(tono(50), { hook: e => { E = e; const t0 = e.tick; let last = 0;
    e.on('genre', d => visti.push([d.genre, Math.round(n / 60)]));
    e.tick = () => { t0(); n++; const s = Math.floor(n / 60); if (s === last || s > 40) return; last = s;
      e.hear({ music: 0.9, isMusic: s > 7, n: Math.min(10, s), genres: s < 20 ? { chill: 0.8, rock: 0.2 } : { chill: 0.2, rock: 0.8 } }); }; } });
  assert.deepStrictEqual(visti.map(v => v[0]), ['chill', 'rock']);
  assert.ok(visti[0][1] <= 12 && visti[1][1] >= 27, JSON.stringify(visti));
  assert.strictEqual(E.S.music, null); assert.strictEqual(E.S.isMusic, false);
});

test('Ears.hear: dal club al funk basta un vantaggio piccolo, al contrario no', async () => {
  const prova = async (da, a) => {
    const visti = []; let n = 0;
    await run(tono(40), { hook: e => { const t0 = e.tick; let last = 0;
      e.on('genre', d => visti.push(d.genre));
      e.tick = () => { t0(); n++; const s = Math.floor(n / 60); if (s === last) return; last = s;
        e.hear({ music: 0.9, isMusic: s > 7, n: Math.min(10, s), genres: s < 15 ? { [da]: 0.8, [a]: 0.2 } : { [da]: 0.35, [a]: 0.5 } }); }; } });
    return visti;
  };
  assert.deepStrictEqual(await prova('elettronica', 'funk'), ['elettronica', 'funk']);
  assert.deepStrictEqual(await prova('funk', 'elettronica'), ['funk']);
  assert.deepStrictEqual(await prova('elettronica', 'hiphop'), ['elettronica']);
});

test('la scena entra solo con la classica che dura, ed esce piano', () => {
  // un modello finto a due generi: il valore 0 di YAMNet vale "classica"
  const w = k => Array.from({ length: 1024 }, (_, i) => i === 0 ? k : 0), M = creaMente({ music: MUSIC, classi: ['classica', 'techno'], ballo: ['chill', 'elettronica'], b: [0, 0], w: [w(1), w(-1)] });
  const p = c => M.push(finti(0.95, c)).scene, out = [];
  for (let i = 0; i < 14; i++) out.push(p(0.99));
  assert.strictEqual(out[9], null); assert.strictEqual(out[13], 'teatro');
  for (let i = 0; i < 6; i++) out.push(p(0.001));
  assert.strictEqual(out.at(-1), 'teatro', 'pochi secondi diversi non chiudono il sipario');
  for (let i = 0; i < 12; i++) out.push(p(0.001));
  assert.strictEqual(out.at(-1), null);
});

test('il metro distingue il 3/4 dal 4/4', () => {
  const passo = (n, bpm, sr = 22050) => { const x = new Float32Array(sr * 24), P = 60 / bpm;
    for (let i = 0; i < x.length; i++) { const t = i / sr, k = Math.floor(t / P), d = t - k * P, uno = k % n === 0; x[i] = (uno ? 0.5 : 0.2) * Math.sin(2 * Math.PI * (uno ? 80 : 600) * t) * Math.exp(-d * 18); }
    const M = creaMetro(sr); for (let p = 0; p + 4096 <= x.length; p += 4096) M.push(x.subarray(p, p + 4096)); return M.value(); };
  assert.ok(passo(3, 90) > 0.03 && passo(3, 176) > 0.03, 'valzer lento e viennese');
  // non a 90 BPM: lì un 4/4 finto e del tutto regolare è ambiguo (2 battiti su 3 di un 135) e il metro sbaglia. Sui brani veri: metro.js
  assert.ok(passo(4, 124) < 0 && passo(4, 150) < 0, 'quattro quarti');
  assert.strictEqual(creaMetro(22050).value(), 0);
});

test('la scena rap entra col rap che dura, regge i dubbi e lascia il posto alla classica', () => {
  const w = (a, b) => Array.from({ length: 1024 }, (_, i) => i === 0 ? a : i === 1 ? b : 0);
  const M = creaMente({ music: MUSIC, classi: ['classica', 'hiphop', 'rock'], ballo: ['chill', 'hiphop', 'rock'], b: [0, 0, 0], w: [w(1, -1), w(-1, 1), w(0, 0)] });
  const p = (n, c, h) => { let r; for (let i = 0; i < n; i++) r = M.push(finti(0.95, c, h)).scene; return r; };
  assert.strictEqual(p(9, 0.01, 0.99), null); assert.strictEqual(p(5, 0.01, 0.99), 'rap');
  assert.strictEqual(p(10, 0.5, 0.5), 'rap', 'un terzo di probabilità basta per restare');
  assert.strictEqual(p(5, 0.99, 0.01), 'rap', 'non cambia di colpo'); assert.strictEqual(p(14, 0.99, 0.01), 'teatro');
});

test('Ears.force: il genere scelto a mano vince su YAMNet finché non lo si toglie', async () => {
  let n = 0, visti = [];
  await run(tono(40), { hook: e => { const t0 = e.tick; let last = 0;
    e.tick = () => { t0(); n++; const s = Math.floor(n / 60); if (s === last) return; last = s;
      e.hear({ music: 0.9, isMusic: s > 7, n: Math.min(10, s), scene: null, genres: { elettronica: 0.8, funk: 0.2 } });
      if (s === 14) e.force('hiphop'); if (s === 20) e.force('classica'); if (s === 26) e.force(null);
      if ([13, 19, 25, 27, 34].includes(s)) visti.push([e.S.genre, e.S.scene, e.forced()]); }; } });
  assert.deepStrictEqual(visti, [['elettronica', null, null], ['hiphop', 'rap', 'hiphop'], ['chill', 'teatro', 'classica'], [null, null, null], ['elettronica', null, null]]);
});

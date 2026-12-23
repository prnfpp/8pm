'use strict';
// Test della "mente" (js/mente.js) e di Ears.hear: risveglio, generi, ritorno al solo ritmo.
// Uso: node --test tools/test/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { creaMente } = require('../../js/mente.js');
const pesi = require('../../js/generi-pesi.js');
const { run } = require('../bench/sim.js');

const punti = m => { const s = new Float32Array(521); s[132] = m; return s; };
const tono = secs => ({ sr: 16000, x: Float32Array.from({ length: secs * 16000 }, (_, i) => 0.1 * Math.sin(i / 5)) });

test('i pesi hanno una riga di 521 numeri per genere', () => {
  assert.strictEqual(pesi.classi.length, pesi.ballo.length); assert.strictEqual(pesi.b.length, pesi.w.length);
  for (const r of pesi.w) assert.strictEqual(r.length, 521);
});

test('è musica solo se "Music" resta alta per qualche secondo', () => {
  const M = creaMente(pesi); let r;
  for (let i = 0; i < 6; i++) r = M.push(punti(0.95));
  assert.ok(!r.isMusic); r = M.push(punti(0.95)); assert.ok(r.isMusic);
  assert.ok(Math.abs(Object.values(r.genres).reduce((a, b) => a + b, 0) - 1) < 1e-6);
  for (let i = 0; i < 2; i++) r = M.push(punti(0)); assert.ok(r.isMusic, 'una pausa breve non basta a smettere');
  for (let i = 0; i < 3; i++) r = M.push(punti(0)); assert.ok(!r.isMusic);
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

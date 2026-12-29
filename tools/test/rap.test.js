'use strict';
// Test della regia del video rap (js/rap.js): un album finto da 45 minuti, a 88 BPM agganciati a 176.
// Uso: node --test tools/test/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const src = f => fs.readFileSync(path.join(__dirname, '..', '..', 'js', f + '.js'), 'utf8');

function setup() {
  const g = new Proxy({}, { get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } });
  const S = { running: true, locked: true, bpm: 176, quietFor: 0, eq: new Float32Array(16).fill(0.5) };
  const sb = { document: { createElement: () => ({ getContext: () => g }) }, Ears: { S }, Stage: { tension: 0 }, Math, console };
  sb.window = sb; vm.createContext(sb);
  vm.runInContext(['util', 'character', 'cast', 'rap-set', 'rap'].map(src).concat('function rect(g, x, y, w, h, c) { g.fillRect(x, y, w, h); }').join('\n') + '\nvar Game = { look: randomLook() };', sb);
  const R = sb.Rap, P = 60 / 176; let t = 0, beat = 0;
  const run = (secs, each) => { for (let i = 0; i < secs * 30; i++) { t += 1 / 30; if (S.quietFor > 0) S.quietFor += 1 / 30; else while (beat * P < t) R.onBeat(beat++ % 4); R.update(1 / 30); if (i % 6 === 0) R.render(g); if (each) each(t, R.debug()); } };
  const gap = secs => { S.quietFor = 0.01; run(secs); S.quietFor = 0; beat = Math.ceil(t / P); };
  return { R, S, run, gap };
}

test('un album: ogni canzone ha il suo videoclip, con set nuovi e un ritornello sempre uguale', () => {
  const { R, run, gap } = setup(); R.enter();
  let prev = null, breaks = 0;
  for (let song = 0; song < 13; song++) {
    const hooks = new Set(), shots = new Set(), n = R.debug().clip.n; let cuts = -1, lastCut = -9, short = 9, gags = new Set();
    run(200, (t, d) => {
      if (d.cuts !== cuts) { if (cuts >= 0) short = Math.min(short, t - lastCut); cuts = d.cuts; lastCut = t; if (d.inHook) hooks.add(d.key); else shots.add(d.key); }
      if (d.gag) gags.add(d.gag);
    });
    const c = R.debug().clip;
    assert.strictEqual(c.n, n, 'dentro la canzone il videoclip non cambia');
    if (prev) assert.ok(c.sets.every(s => !prev.sets.includes(s)), 'nessun set in comune con la canzone prima');
    assert.strictEqual(hooks.size, 1); assert.ok(shots.size >= 15, `strofe varie: ${shots.size}`); assert.ok(short > 1.9, `stacco dopo ${short} s`); assert.ok(gags.size >= 1);
    prev = c; gap(2); if (R.pausa()) breaks++; run(0.1); if (R.pausa()) breaks++;
    assert.strictEqual(R.debug().clip.n, n + 1, 'dopo la pausa, un altro videoclip');
  }
  assert.ok(breaks >= 1);
});

test('senza stacchi il videoclip cambia da solo, a inizio battuta; una parte che torna anticipa il ritornello', () => {
  const { R, run } = setup(); R.enter(); const n = R.debug().clip.n;
  run(24); R.onReturn(); run(3); assert.ok(R.debug().inHook, 'ritornello anticipato');
  run(190); assert.strictEqual(R.debug().clip.n, n + 1);
  R.onTempo(); run(4); assert.strictEqual(R.debug().clip.n, n + 1, 'subito dopo un cambio il tempo non conta');
  run(45); R.onTempo(); run(4); assert.strictEqual(R.debug().clip.n, n + 2);
});

test('una pausa breve a inizio brano non cambia videoclip, e il drop si chiude da solo', () => {
  const { R, run, gap } = setup(); R.enter(); const n = R.debug().clip.n;
  run(10); gap(1); run(1); assert.strictEqual(R.debug().clip.n, n);
  R.drop(); run(1); assert.strictEqual(R.debug().set, 'riunioni'); run(14); assert.notStrictEqual(R.debug().set, 'riunioni');
});

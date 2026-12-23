'use strict';
// Test del filtro contro le voci (js/ears.js): il parlato vero non aggancia, un ritmo con la cassa sì.
// Uso: node --test tools/test/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { run, readWav } = require('../bench/sim.js');

const lockOf = r => (r.events.find(e => e.ev === 'lock') || {}).t || null;
const voices = ['2277-149896-0030', '2277-149897-0017'].map(f => readWav(path.join(__dirname, 'voci', f + '.wav')));

// le due frasi con una pausa da 3,5 s dopo ognuna: ogni pausa fa ripartire l'analisi da zero
function talk() {
  const sr = voices[0].sr, gap = Math.round(3.5 * sr);
  const x = new Float32Array(voices.reduce((n, v) => n + v.x.length + gap, 0));
  let p = 0; for (const v of voices) { x.set(v.x, p); p += v.x.length + gap; }
  return { sr, x };
}
// cassa in 4/4 con un colpo di rumore in levare
function beat(bpm, secs) {
  const sr = 16000, x = new Float32Array(secs * sr), P = 60 / bpm;
  let seed = 1; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
  for (let i = 0; i < x.length; i++) {
    const t = i / sr, k = t % P, h = (t + P / 2) % P;
    x[i] = 0.3 * Math.sin(2 * Math.PI * 55 * k) * Math.exp(-k * 14) + 0.05 * noise() * Math.exp(-h * 60);
  }
  return { sr, x };
}

test('il parlato con pause non aggancia un ritmo', async () => {
  assert.strictEqual(lockOf(await run(talk())), null);
});

test('un ritmo con la cassa aggancia entro 10 s al BPM giusto', async () => {
  const r = await run(beat(124, 14)), t = lockOf(r);
  assert.ok(t && t < 10, `aggancio a ${t}`);
  assert.ok(Math.abs(r.S.bpm - 124) < 2, `BPM ${r.S.bpm}`);
});

test('dal microfono aggancia anche se sente pianissimo', async () => {
  const b = beat(124, 16); b.x = b.x.map(v => v * 0.03);   // 30 dB sotto il test di prima: senza volume automatico resta sotto GATE
  const r = await run(b, { mic: true });
  assert.ok(lockOf(r), 'nessun aggancio');
  assert.ok(Math.abs(r.S.bpm - 124) < 2, `BPM ${r.S.bpm}`);
});

test('dal microfono, finita la musica, il fruscio della stanza conta come silenzio', async () => {
  const b = beat(124, 40); let quiet = 0;
  b.x = b.x.map((v, i) => i < 16 * b.sr ? v * 0.03 : (Math.random() - 0.5) * 0.0002);
  const r = await run(b, { mic: true, hook: E => E.on('silence', () => quiet++) });
  assert.ok(quiet >= 1 && !r.S.locked, 'crede ci sia ancora musica');
  assert.ok(r.S.quietFor > 15, `quietFor ${r.S.quietFor}`);
});

test('con voiceGate spento (scuola di ballo) il filtro non ferma niente', async () => {
  const r = await run(talk(), { hook: E => { E.TUNE.voiceGate = false; } });
  assert.ok(lockOf(r), 'queste frasi agganciano senza filtro: se no il primo test non prova nulla');
});

// cassa, poi un break con un sibilo che cresce, poi entra piano un basso tenuto senza cassa: niente drop
test('un build-up senza drop si spegne quando tornano i bassi', async () => {
  const sr = 16000, P = 60 / 124, bar = 4 * P, x = new Float32Array(Math.round(40 * bar * sr));
  let seed = 1; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
  for (let i = 0; i < x.length; i++) {
    const t = i / sr, b = t / bar, k = t % P, h = (t + P / 2) % P;
    const kick = b < 20 ? 0.3 * Math.sin(2 * Math.PI * 55 * k) * Math.exp(-k * 14) : 0;
    const bass = b < 26 ? 0 : 0.1 * Math.min(1, (b - 26) / 4) * Math.sin(2 * Math.PI * 70 * t);
    const rise = b >= 20 && b < 26 ? 0.03 * Math.pow(1.4, b - 20) : 0;
    x[i] = kick + bass + (0.05 * Math.exp(-h * 60) + rise) * noise();
  }
  let up = 0; const r = await run({ sr, x }, { hook: E => E.on('buildup', () => up++) }), names = r.events.map(e => e.ev);
  assert.ok(up, 'il build-up va riconosciuto');
  assert.ok(!names.includes('drop'), 'non doveva esserci un drop: ' + names.join());
  assert.strictEqual(r.S.building, false);
});

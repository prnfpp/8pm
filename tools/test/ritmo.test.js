'use strict';
// Test di rete neurale, clock MIDI, tasto "uno" e ritardo dello schermo.
// Uso: node --test tools/test/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { run } = require('../bench/sim.js');

const sr = 16000;
let seed = 1; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
// cassa in 4/4, rullante su 2 e 4, piatto sull'"uno"
function beat(bpm, secs) {
  const x = new Float32Array(secs * sr), P = 60 / bpm;
  for (let i = 0; i < x.length; i++) {
    const t = i / sr, k = t % P, b = Math.floor(t / P) % 4;
    x[i] = 0.3 * Math.sin(2 * Math.PI * 55 * k) * Math.exp(-k * 14) + (b % 2 ? 0.12 * noise() * Math.exp(-k * 25) : 0) + (b === 0 ? 0.08 * noise() * Math.exp(-k * 5) : 0);
  }
  return { sr, x };
}
const hiss = secs => ({ sr, x: Float32Array.from({ length: secs * sr }, () => 0.05 * noise()) });   // musica senza battito
const midi = sb => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'js', 'midi.js'), 'utf8') + ';globalThis.Midi = Midi', sb);

// manda gli impulsi del clock a tempo, con un po' di tremolio; start: quando arriva Start (null = mai)
function clock(bpm, start) {
  const per = 60 / bpm / 24; let i = 0, ready = false, started = false;
  return (t, sb) => {
    if (!ready) { midi(sb); sb.Midi.listen({ name: 'finto' }); ready = true; }
    while ((start || 0) + (i - Math.floor((start || 0) / per)) * per <= t) {
      const at = (start || 0) + (i - Math.floor((start || 0) / per)) * per;
      if (start != null && !started && at >= start - 1e-6) { sb.Midi.message([0xFA], at * 1000); started = true; }
      sb.Midi.message([0xF8], (at + 0.001 * noise()) * 1000); i++;
    }
  };
}

test('con il clock MIDI tempo e "uno" sono quelli della console, anche senza battito nell\'audio', async () => {
  const r = await run(hiss(20), { noTick: true, each: clock(128, 2) });
  const b = r.beats.filter(x => x.t > 6), P = 60 / 128;
  assert.ok(b.length > 25, `battiti ${b.length}`);
  for (const x of b) {
    const n = (x.t - 2) / P;
    assert.ok(Math.abs(n - Math.round(n)) * P < 0.012, `battito a ${x.t}`);
    assert.strictEqual(x.inBar, Math.round(n) % 4);
  }
  assert.ok(Math.abs(r.S.bpm - 128) < 0.3, `BPM ${r.S.bpm}`);
});

test('senza Start il clock MIDI aspetta il tasto "uno"', async () => {
  const c = clock(120, null); let tapped = false;
  const r = await run(hiss(16), { noTick: true, each: (t, sb) => { c(t, sb); if (!tapped && t >= 8) { tapped = true; assert.ok(!sb.Ears.S.locked); sb.Ears.tapOne(); } } });
  const b = r.beats.filter(x => x.t > 9);
  assert.ok(b.length > 10);
  for (const x of b) assert.strictEqual(x.inBar, Math.round((x.t - 8) / 0.5) % 4);
});

test('il tasto "uno" sposta l\'inizio della battuta e la rete non lo cambia più', async () => {
  let at = null;
  const r = await run(beat(120, 40), { noTick: true, each: (t, sb) => { if (at == null && t >= 20.05 && sb.Ears.S.locked) { at = t; sb.Ears.tapOne(); } } });
  assert.ok(at, 'mai agganciato');
  const b = r.beats.filter(x => x.t > 22);
  assert.ok(b.length > 30);
  for (const x of b) assert.strictEqual(x.inBar, Math.round((x.t - 20) / 0.5) % 4, `a ${x.t}`);
});

test('con il ritardo dello schermo i battiti partono prima ma restano al loro posto', async () => {
  const fire = lead => { const d = []; return run(beat(120, 20), { noTick: true, setup: sb => { sb.Ears.S.lead = lead; sb.Ears.on('beat', () => d.push(sb.Ears.now() - sb.Ears.S.lastBeatT)); } }).then(r => ({ d: d.slice(-10), r })); };
  const a = await fire(0), b = await fire(0.15);
  for (const v of a.d) assert.ok(v > -0.01 && v < 0.03, `ritardo ${v}`);
  for (const v of b.d) assert.ok(v > -0.16 && v < -0.12, `anticipo ${v}`);
  assert.ok(Math.abs(b.r.S.bpm - 120) < 1.5, `BPM ${b.r.S.bpm}`);
});

test('se la rete non si carica si torna all\'analisi classica', async () => {
  const r = await run(beat(124, 14), { hook: E => { E.TUNE.neural = false; } });
  assert.ok(r.S.locked && Math.abs(r.S.bpm - 124) < 2, `BPM ${r.S.bpm}`);
});

test('se la rete e l\'analisi classica sentono il battito in due punti diversi, non se lo rimpallano', async () => {
  // rete finta: incerta per 15 s, poi sicura, a mezzo battito dalla cassa che guida l'analisi classica
  const P = 0.5;
  const setup = sb => {
    sb.Neuro.create = (rate, on) => { let n = 0; const hop = rate / 50; return { push(buf) {
      for (let i = 0; i < buf.length; i++) if (++n % hop === 0) {
        const t = n / rate, k = (t + P / 2) % P, d = Math.min(k, P - k);
        on(t < 15 ? 0.05 : d < 0.015 ? 0.9 : 0.01, 0, buf.length - 1 - i);
      }
    } }; };
  };
  const r = await run(beat(120, 45), { noTick: true, setup });
  const flips = r.events.filter(e => e.ev === 'resync' || e.ev === 'tempo');
  assert.ok(flips.length >= 1 && flips.length <= 2, `spostamenti a ${flips.map(e => e.t.toFixed(1))}`);
  const b = r.beats.filter(x => x.t > 30); assert.ok(b.length > 25);
  for (const x of b) assert.ok(Math.abs((x.t % P) - P / 2) < 0.06, `battito a ${x.t}`);
});

test('cassa in battere e basso in levare: anche l\'analisi classica conta sulla cassa', async () => {
  const P = 60 / 126, s = beat(126, 32);
  for (let i = 0; i < s.x.length; i++) { const t = i / sr, k = (t + P / 2) % P; s.x[i] += 0.17 * Math.sin(2 * Math.PI * 55 * t) * Math.exp(-k * 8) + 0.1 * noise() * Math.exp(-k * 14); }
  const r = await run(s, { noTick: true, hook: E => { E.TUNE.neural = false; } }), b = r.beats.filter(x => x.t > 15);
  assert.ok(b.length > 25); const ok = b.filter(x => { const q = x.t / P; return Math.abs(q - Math.round(q)) < 0.17; }).length;
  assert.ok(ok / b.length > 0.9, `sulla cassa ${ok} su ${b.length}`);
});

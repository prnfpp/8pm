'use strict';
// Test di "che genere è?" (js/correzioni.js): la scelta cambia la scena, gli esempi si salvano, e lo script del banco li legge.
// Uso: node --test tools/test/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');

function setup(mode = 'mic', saved = null, full = false) {
  const el = () => ({ hidden: true, style: {}, append() {}, replaceChildren() {}, addEventListener() {} }), els = {}, on = {}, store = { '8pm-correzioni': saved };
  const env = { t: 0, status: '', pref: null, store };
  const S = { running: true, mode, genre: 'elettronica', scene: null, music: 0.9, quietFor: 0, scores: { elettronica: 0.7, funk: 0.3 } };
  let manual = null;
  const sb = { $: id => els[id] = els[id] || el(), document: { createElement: el, body: { style: {} } }, performance: { now: () => env.t * 1000 }, setInterval() {}, setTimeout() {}, addEventListener() {}, btoa, Date,
    clamp: (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), setStatus: s => { env.status = s; }, localStorage: { getItem: k => store[k], setItem: (k, v) => { if (full) throw new Error('piena'); store[k] = v; } },
    Auto: { pref: 'club', setPref(p) { this.pref = env.pref = p; } }, Mente: { last: { n: 10, mean: new Float32Array(1024).fill(0.5), fine: { funk: 0.3, elettronica: 0.7 } } },
    Ears: { S, on: (k, f) => { on[k] = f; }, forced: () => manual, force(g) { if (!S.running) return false; manual = g; S.genre = g; return true; } } };
  vm.createContext(sb); vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/correzioni.js'), 'utf8') + '\nthis.C = Correzioni;', sb);
  const pass = s => { for (let i = 0; i < s * 2; i++) { env.t += 0.5; sb.C.tick(); } };
  return { C: sb.C, S, env, on, pass, E: sb.Ears, silence: () => { manual = null; S.genre = null; } };
}

test('una scelta cambia genere, torna in automatico e salva un esempio ogni 10 s, al massimo 12', () => {
  const { C, env, pass, E } = setup(); C.choose('funk');
  assert.strictEqual(E.forced(), 'funk'); assert.strictEqual(env.pref, 'auto');
  assert.strictEqual(C.list().length, 1); pass(25); assert.strictEqual(C.list().length, 3); pass(200); assert.strictEqual(C.list().length, 12);
  const x = JSON.parse(env.store['8pm-correzioni'])[0];
  assert.strictEqual(x.scelto, 'funk'); assert.strictEqual(x.sentito, 'elettronica'); assert.strictEqual(Buffer.from(x.v, 'base64').length, 1024); assert.strictEqual(Buffer.from(x.v, 'base64')[7], 22);
  pass(150); assert.strictEqual(E.forced(), null, 'dopo 6 minuti decide Otto');
});

test('la scelta finisce col silenzio o con un cambio di tempo, non con uno subito dopo il tocco', () => {
  const a = setup(); a.C.choose('rock'); a.pass(5); a.on.tempo(); assert.strictEqual(a.E.forced(), 'rock'); a.pass(40); a.on.tempo(); assert.strictEqual(a.E.forced(), null);
  const b = setup(); b.C.choose('rock'); b.silence(); b.pass(60); assert.strictEqual(b.C.list().length, 1, 'la canzone dopo non prende il genere di prima');
});

test('chi ci ripensa sostituisce la scelta di prima; i demo non si salvano; la memoria piena si dice', () => {
  const { C } = setup(); C.choose('rock'); C.choose('funk'); assert.strictEqual(C.list().map(x => x.scelto + '<' + x.sentito).join(), 'funk<elettronica');
  const d = setup('demo'); d.C.choose('funk'); assert.strictEqual(d.E.forced(), 'funk'); assert.strictEqual(d.C.list().length, 0);
  const p = setup('mic', null, true); p.C.choose('funk'); assert.match(p.env.status, /memoria/); assert.strictEqual(p.E.forced(), 'funk');
  assert.strictEqual(setup('mic', '{rotto').C.list().length, 0);
});

test('lo script del banco legge il file scaricato', () => {
  const { C } = setup(); C.choose('funk'); const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), '8pm-')), 'c.json');
  fs.writeFileSync(f, JSON.stringify({ versione: 1, passo: 0.022328350692987442, esempi: C.list() }));
  assert.match(execFileSync('node', [path.join(ROOT, 'tools/bench/generi/correzioni.js'), f]).toString(), /Canzoni, dal vivo: giusti 0 su 1/);
});

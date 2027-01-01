'use strict';
// La cornice senza internet (sw.js) e il conto alla rovescia manuale (js/stage.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..', '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const SCOPE = 'https://esempio.it/8pm/';
function worker(net) {
  const on = {}, box = new Map(), wait = [];
  const cache = { match: async k => box.get(k), put: async (k, r) => { box.set(k, r); }, addAll: async l => { for (const k of l) box.set(k, 'cache'); } };
  const sb = { URL, Promise, setTimeout: f => setTimeout(f, 20), fetch: net, caches: { open: async () => cache, keys: async () => [], delete: async () => {} } };
  sb.self = { registration: { scope: SCOPE }, addEventListener: (n, f) => { on[n] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} } };
  vm.runInNewContext(read('sw.js'), sb);
  const ask = url => { let out; on.fetch({ request: { method: 'GET', url }, respondWith: p => { out = p; }, waitUntil() {} }); return out; };
  return { box, ask, install: async () => { on.install({ waitUntil: p => wait.push(p) }); await Promise.all(wait); } };
}

test('la cache della cornice contiene tutti i file di index.html, e i file esistono', async () => {
  const w = worker(); await w.install();
  const files = [...w.box.keys()].map(k => k.slice(SCOPE.length));
  for (const f of files) assert.ok(fs.existsSync(path.join(ROOT, f || 'index.html')), f);
  for (const [, f] of read('index.html').matchAll(/<(?:script|img)[^>]* src="([\w./-]+)/g)) if (f.includes('.')) assert.ok(files.includes(f), f + ' manca in sw.js');
  for (const f of ['js/yamnet-worker.js', 'js/neuro.bin', 'js/auto.js', 'yamnet/yamnet-1024.tflite']) assert.ok(files.includes(f), f);
});

test('8PM non carica niente da altri siti', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /(src|href)="https?:/);
  for (const [, f] of html.matchAll(/src="(js\/[\w-]+\.js)/g)) assert.doesNotMatch(read(f), /(fetch|import|Worker)\(\s*['"`]https?:/, f);
});

test('senza rete, o con una rete che non risponde, si usa la cache; con la rete il file nuovo', async () => {
  for (const net of [async () => { throw new Error('offline'); }, () => new Promise(() => {}), async () => ({ ok: false })]) {
    const w = worker(net); await w.install();
    assert.strictEqual(await w.ask(SCOPE + '?cornice'), 'cache');
    assert.strictEqual(await w.ask(SCOPE + 'js/game.js?v=99'), 'cache');
  }
  const fresh = { ok: true, clone: () => 'nuovo' }, w = worker(async () => fresh); await w.install();
  assert.strictEqual(await w.ask(SCOPE + 'js/game.js?v=99'), fresh);
  assert.strictEqual(w.box.get(SCOPE + 'js/game.js'), 'nuovo');
  assert.strictEqual(await w.ask(SCOPE + 'yamnet/yamnet-1024.tflite'), 'cache');
  assert.strictEqual(w.ask('https://altrove.it/x.js'), undefined);
});

function stage(phase, lead = 0) {
  const env = { drops: 0 }, S = { eq: Array(16).fill(0.5), locked: true, breakdown: true, building: true, beat: 0, breakStart: 0, lead };
  const sb = {
    Math, performance, window: {}, document: { createElement: () => ({ getContext: () => ({}) }) },
    Ears: { S, vtime: () => 0, LOG: [] }, Clock: { phase: () => phase, P: () => 0.5 }, Auto: { view: 'stage' }, sober: () => false,
    clamp: (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mean: a => a.reduce((x, y) => x + y, 0) / a.length,
    $: () => ({ onclick() { env.drops++; } }),
  };
  vm.createContext(sb); vm.runInContext(read('js/stage.js'), sb);
  const beats = n => Array.from({ length: n }, () => { S.beat++; sb.window.Stage.track(S.beat % 4); return sb.window.Stage.count; });
  return { St: sb.window.Stage, env, beats, sb };
}

test('il conto alla rovescia non parte mai da solo, nemmeno in un build-up', () => {
  const { env, beats } = stage(0);
  assert.ok(beats(64).every(n => n === 0));
  assert.strictEqual(env.drops, 0);
});

test('tasto C: 4-3-2-1 e drop, dal battito premuto o dal prossimo; ripremuto si annulla', () => {
  let s = stage(0.1); s.St.startCount();
  assert.strictEqual(s.St.count, 4); assert.deepStrictEqual(s.beats(3), [3, 2, 1]); assert.strictEqual(s.env.drops, 0);
  s.beats(1); assert.strictEqual(s.env.drops, 1); s.beats(8); assert.strictEqual(s.env.drops, 1);
  s = stage(0.8); s.St.startCount();
  assert.strictEqual(s.St.count, 0); assert.deepStrictEqual(s.beats(5), [4, 3, 2, 1, 0]); assert.strictEqual(s.env.drops, 1);
  s = stage(0.1); s.St.startCount(); s.beats(1); s.St.startCount(); s.beats(8); assert.strictEqual(s.env.drops, 0);
  s = stage(0.1); s.sb.Auto.view = 'clock'; s.St.startCount(); assert.strictEqual(s.St.count, 0);
});

test('tasto C con il ritardo dello schermo: conta il battito che si sente, non quello già disegnato', () => {
  // 200 ms di anticipo a 120 BPM: 0,1 battiti dopo la cassa le immagini sono già a 0,5
  let s = stage(0.5, 0.2); s.St.startCount(); assert.strictEqual(s.St.count, 4);
  s = stage(0.9, 0.2); s.St.startCount(); assert.strictEqual(s.St.count, 0); assert.deepStrictEqual(s.beats(1), [4]);
});

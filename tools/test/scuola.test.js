'use strict';
// Test della scuola di ballo: chi è chi tra più persone (js/persone.js) e dal corpo alle pose (js/pose2otto.js).
// Uso: node --test tools/test/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = f => fs.readFileSync(path.join(__dirname, '..', '..', 'js', f), 'utf8');
const sb = { console, document: { createElement: () => ({ getContext: () => ({}) }) } };
vm.createContext(sb);
for (const f of ['util.js', 'character.js', 'pose2otto.js', 'persone.js']) vm.runInContext(src(f), sb);
const { PoseMap, Persone } = vm.runInContext('({ PoseMap, Persone })', sb);

// corpo stilizzato: centro x, altezza del busto s; ogni braccio è [gomito, mano] rispetto alla spalla, x verso l'esterno e y verso l'alto
const DOWN = [[0, -0.5], [0, -1]], OUT = [[0.5, 0], [1, 0]], UP = [[0, 0.5], [0, 1]];
function person(x, { left = DOWN, right = DOWN, s = 0.2, feet = 1 } = {}) {
  const L = Array.from({ length: 33 }, () => ({ x, y: 0.3, v: 1 })), put = (i, dx, y, v = 1) => { L[i] = { x: x + dx * s, y, v }; };
  put(0, 0, 0.3 - 0.45 * s); put(7, 0.15, 0.3 - 0.5 * s); put(8, -0.15, 0.3 - 0.5 * s);
  // visto di fronte: la sinistra della persona è a destra nell'immagine
  for (const [sh, el, wr, sg, a] of [[11, 13, 15, 1, right], [12, 14, 16, -1, left]]) {
    put(sh, sg * 0.35, 0.3); put(el, sg * (0.35 + a[0][0]), 0.3 - a[0][1] * s); put(wr, sg * (0.35 + a[1][0]), 0.3 - a[1][1] * s);
  }
  for (const [h, k, an, sg] of [[23, 25, 27, 1], [24, 26, 28, -1]]) { put(h, sg * 0.2, 0.3 + s); put(k, sg * 0.2, 0.3 + 1.8 * s); put(an, sg * 0.2, 0.3 + 2.6 * s, feet); }
  return L;
}
const toOtto = L => PoseMap.toOtto(L, PoseMap.calibrate([L]));
const run = (P, t0, n, f, lock) => { let v; for (let i = 0; i < n; i++) v = P.update(f(i), t0 + i * 0.05, lock); return v; };
const by = (v, slot) => v.find(k => k.slot === slot);

test('braccia: destra e sinistra dello schermo restano tali', () => {
  assert.deepStrictEqual([...toOtto(person(0.8, { left: OUT, right: DOWN })).a], ['out', 'down']);
  assert.ok(['up', 'reach'].includes(toOtto(person(0.8, { right: UP })).a[1]));
});
test('specchio: il braccio alzato a destra nel video grezzo finisce a sinistra', () => {
  const raw = person(0.8, { right: UP }).map(p => ({ x: p.x / 1.6, y: p.y, visibility: 1 }));
  const a = m => [...toOtto(Persone.normalize(raw, 1.6, m)).a].map(n => n === 'down');
  assert.deepStrictEqual(a(false), [true, false]);
  assert.deepStrictEqual(a(true), [false, true]);
});
test('piedi fuori inquadratura: le gambe restano ferme', () => {
  const L = person(0.8, { feet: 0.1 }); L[27].y -= 0.2;
  assert.strictEqual(toOtto(L).l, 'stand');
});
test('due persone tengono il personaggio anche se MediaPipe le scambia di ordine', () => {
  const P = Persone.create(4);
  const v = run(P, 0, 20, i => i % 2 ? [person(0.4), person(1.2)] : [person(1.2), person(0.4)]);
  assert.strictEqual(v.length, 2);
  const x0 = by(v, 0).b.x;
  const w = run(P, 1, 21, i => i % 2 ? [person(1.2), person(0.4)] : [person(0.4), person(1.2)]);
  assert.ok(Math.abs(by(w, 0).b.x - x0) < 0.01);
});
test('la stessa persona vista due volte conta una volta, un lampo non conta', () => {
  const P = Persone.create(4);
  assert.strictEqual(run(P, 0, 10, () => [person(0.5), person(0.52)]).length, 1);
  assert.strictEqual(run(P, 0.5, 5, i => i === 1 ? [person(0.5), person(1.4)] : [person(0.5)]).length, 1);
});
test('chi esce e rientra dall\'altra parte ritrova il suo personaggio', () => {
  const P = Persone.create(4);
  run(P, 0, 10, () => [person(0.4), person(1.2)]);
  const slot = P.visible(0.45).find(k => k.b.x > 1).slot;
  assert.strictEqual(run(P, 0.5, 20, () => [person(0.4)]).length, 1);
  const v = run(P, 1.5, 10, () => [person(0.4), person(1.7)]);
  assert.strictEqual(v.find(k => k.b.x > 1).slot, slot);
});
test('se Otto se ne va il posto passa a chi resta, ma non mentre si registra', () => {
  for (const lock of [true, false]) {
    const P = Persone.create(4);
    run(P, 0, 10, () => [person(0.4), person(1.2)]);
    const other = P.visible(0.45).find(k => k.slot === 1).b.x;
    const v = run(P, 0.5, 130, () => [person(other)], lock);
    assert.strictEqual(v[0].slot, lock ? 1 : 0);
  }
});
// solo il busto nell'inquadratura: fianchi, ginocchia e caviglie sono tirati a indovinare
const bust = (dy = 0, o) => person(0.8, Object.assign({ feet: 0.1 }, o)).map((p, i) => ({ x: p.x, y: p.y + dy, v: i > 22 ? 0.1 : p.v }));
test('solo il busto: le braccia si leggono, le gambe vanno a tempo se ci si muove', () => {
  const L = bust(0, { left: OUT }), c = PoseMap.calibrate([L]), legs = e => [0, 1, 2, 3].map(half => PoseMap.toOtto(L, c, null, { half, energy: e }).l);
  assert.deepStrictEqual([...PoseMap.toOtto(L, c).a], ['out', 'down']);
  assert.deepStrictEqual(legs(0), ['stand', 'stand', 'stand', 'stand']);
  assert.deepStrictEqual(legs(1), ['stand', 'wide', 'stand', 'wide']);
});
test('solo il busto: abbassarsi e saltare si leggono dalle spalle', () => {
  const c = PoseMap.calibrate([bust()]);
  assert.strictEqual(PoseMap.toOtto(bust(0.09), c).l, 'crouch');
  assert.strictEqual(PoseMap.toOtto(bust(-0.06), c).l, 'tuck');
});
test('mano fuori dal bordo: conta il gomito', () => {
  const L = bust(0, { right: UP }); L[15].v = 0.1;
  assert.ok(['up', 'reach'].includes(toOtto(L).a[1]));
});
test('energia: chi si muove ne ha, chi è fermo no', () => {
  const P = Persone.create(4);
  assert.ok(run(P, 0, 20, () => [person(0.5)])[0].energy < 0.1);
  assert.ok(run(P, 1, 20, i => [person(0.5, { right: i % 8 < 4 ? UP : DOWN })])[0].energy > 0.5);
});
test('da vicino MediaPipe vede quattro volte la stessa persona: stesso naso, spalle diverse, un solo Otto', () => {
  // spalle (centro x, y, larghezza) e naso da un fotogramma vero, più due amici veri affiancati
  const ghost = ([x, y, w], n) => { const L = person(x, { s: w / 0.7, feet: 0.1 }).map((p, i) => ({ x: p.x, y: p.y - 0.3 + y, v: i > 22 ? 0.1 : p.v })); L[0] = { x: n[0], y: n[1], v: 1 }; return L; };
  const real = ghost([0.39, 0.72, 0.28], [0.39, 0.578]), copies = [ghost([0.39, 0.61, 0.13], [0.385, 0.546]), ghost([0.39, 0.54, 0.1], [0.377, 0.51]), ghost([0.39, 0.65, 0.23], [0.389, 0.539])];
  const P = Persone.create(4), v = run(P, 0, 40, i => i % 2 ? [...copies, real] : [real, ...copies.slice(i % 3)], true);
  assert.strictEqual(v.length, 1); assert.strictEqual(v[0].slot, 0);
  assert.strictEqual(run(Persone.create(4), 0, 20, () => [person(0.4), person(0.58)]).length, 2, 'due persone vicine restano due');
});
test('chi si alza e resta in alto non lascia Otto a mezz\'aria', () => {
  const k = { pose: { y: 6, l: 'tuck' } }; PoseMap.land(k, 1); assert.strictEqual(k.pose.y, 6);
  k.pose = { y: 6, l: 'tuck' }; PoseMap.land(k, 1.7); assert.strictEqual(k.pose.y, undefined); assert.strictEqual(k.pose.l, 'stand');
  k.pose = { l: 'stand' }; PoseMap.land(k, 2); k.pose = { y: 5, l: 'tuck' }; PoseMap.land(k, 3); assert.strictEqual(k.pose.y, 5);
});
test('da solo: qualunque cosa veda MediaPipe, in scena c\'è un solo Otto', () => {
  const P = Persone.create(4); P.limit(1);
  const v = run(P, 0, 60, i => i % 3 ? [person(0.8), person(0.3), person(1.4)] : [person(1.4), person(0.8)], true);
  assert.strictEqual(v.length, 1); assert.strictEqual(v[0].slot, 0); assert.ok(Math.abs(v[0].b.x - 0.8) < 0.05);
  P.limit(2); assert.strictEqual(run(P, 3, 20, () => [person(0.8), person(1.4)]).length, 2);
});
test('solo il busto: alzare le braccia solleva le spalle ma non è un salto', () => {
  const L = bust(0, { left: UP, right: UP }); for (const i of [11, 12]) L[i].y -= 0.06;
  assert.notStrictEqual(PoseMap.toOtto(L, PoseMap.calibrate([bust()])).l, 'tuck');
});

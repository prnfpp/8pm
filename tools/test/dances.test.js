'use strict';
// Test dei balli (js/dances.js, js/cast.js): nel chill Otto e gli amici restano sobri, negli altri generi no.
// Uso: node --test tools/test/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = f => fs.readFileSync(path.join(__dirname, '..', '..', 'js', f), 'utf8');
function setup(search = '') {
  const sb = { Ears: { S: { genre: null } }, location: { search, protocol: 'file:' }, localStorage: { getItem: () => null }, console };
  sb.window = sb;
  vm.createContext(sb);
  for (const f of ['util.js', 'dances.js']) vm.runInContext(src(f), sb);
  // di cast.js serve solo friendRoutine: il resto disegna
  vm.runInContext('const CAST = { yuri: { sig: "starjump" } };\n' + src('cast.js').match(/^function friendRoutine.*$/m)[0], sb);
  return vm.runInContext('({ POOLS, UNIVERSAL, FINALE, buildRoutine, dancePose, friendRoutine, danceGenre, sober, S: Ears.S })', sb);
}
const FINE = 15.5;    // beats: ultimo battito di 4 battute, dove sta il finale

test('chill: 1000 routine senza mosse fuori dal gruppo, per Otto e per gli amici', () => {
  const D = setup();
  for (let i = 0; i < 1000; i++) {
    const r = D.buildRoutine('chill', 4, Math.random());
    assert.ok(r.length === 4 && r.every(m => D.POOLS.chill.includes(m)), r.join());
    assert.deepStrictEqual(D.friendRoutine('yuri', r, 'chill'), r);
  }
});

test('chill: niente finale a braccia alzate', () => {
  const D = setup(), r = ['nod', 'nod', 'nod', 'nod'];
  assert.deepStrictEqual([...D.dancePose(r, FINE, 4, 'chill').a], ['down', 'down']);
  assert.deepStrictEqual([...D.dancePose(r, FINE, 4, 'elettronica').a], [...D.FINALE.a]);
});

test('elettronica: restano universali e passo firma degli amici', () => {
  const D = setup(); let uni = 0;
  for (let i = 0; i < 1000; i++) uni += D.buildRoutine('elettronica', 4, 0.8).some(m => !D.POOLS.elettronica.includes(m));
  assert.ok(uni > 200, `${uni} routine su 1000 con una mossa universale`);
  assert.strictEqual(D.friendRoutine('yuri', ['pogo', 'pogo'], 'elettronica')[1], 'starjump');
});

test('genere ignoto: sobrio nella cornice, pop altrove', () => {
  assert.strictEqual(setup('').danceGenre(), 'pop');
  const D = setup('?cornice');
  assert.ok(D.sober());
  D.S.genre = 'rock';
  assert.ok(!D.sober());
});

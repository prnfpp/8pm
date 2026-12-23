'use strict';
// Test del cielo che segue l'ora vera (js/cielo.js) sui mondi veri (js/worlds.js).
// Uso: node --test tools/test/*.test.js
process.env.TZ = 'Europe/Rome';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = f => fs.readFileSync(path.join(__dirname, '..', '..', 'js', f), 'utf8');
const sb = { window: {}, performance, console, Hourglass: { now: () => sb.d } };
vm.createContext(sb);
for (const f of ['util.js', 'worlds.js', 'cielo.js']) vm.runInContext(src(f), sb);
const { sole, creaCielo, Cielo, WORLDS } = vm.runInContext('({ sole, creaCielo, Cielo, WORLDS })', sb);
const at = (m, d, h, min = 0) => new Date(2026, m - 1, d, h, min);

test('alba e tramonto a Bologna, entro 15 minuti', () => {
  for (const [m, d, rise, set] of [[6, 21, 5.48, 21.07], [12, 21, 7.78, 16.63], [3, 20, 6.3, 18.4], [9, 22, 6.97, 19.17]]) {
    const s = sole(at(m, d, 12));
    assert.ok(Math.abs(s.rise - rise) < 0.25 && Math.abs(s.set - set) < 0.25, `${d}/${m}: ${s.rise.toFixed(2)} ${s.set.toFixed(2)}`);
  }
});

test('le sei fasi arrivano in ordine, in ogni mese', () => {
  for (let m = 1; m <= 12; m++) {
    const seen = [];
    for (let i = 0; i < 288; i++) { const f = creaCielo(at(m, 15, 4, i * 5)).fase; if (f !== seen[seen.length - 1]) seen.push(f); }
    assert.strictEqual(seen.join().replace(/^notte,/, ''), 'alba,mattino,pomeriggio,tramonto,sera,notte', `mese ${m}`);
  }
});

test('in ogni mondo il cielo esiste a ogni ora e sfuma senza salti', () => {
  for (const id in WORLDS) {
    let prev = null;
    for (let i = 0; i <= 1440; i++) {
      sb.d = at(6, 21, 0, i); Cielo.c = null;
      assert.ok(WORLDS[id].sky[Cielo.time(WORLDS[id])], id);
      const c = Cielo.colori(WORLDS[id]).flat();
      assert.ok(c.every(Number.isFinite), id);
      if (prev) assert.ok(c.every((v, k) => Math.abs(v - prev[k]) < 6), `${id} salta al minuto ${i}`);
      prev = c;
    }
  }
});

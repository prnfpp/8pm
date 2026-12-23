'use strict';
// Il 3/4 dal vivo: creaMetro() di js/mente.js, a 15, 20 e 29 s dall'inizio del brano, e quanto costa. Uso: node metro.js <ogni N> <cartella di wav>...
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), { readWav } = require('../sim.js'), { creaMetro } = require('../../../js/mente.js');
async function prova(f) {
  const { x, sr } = readWav(f), M = creaMetro(sr), v = []; let next = 16, t0 = performance.now(), ms = 0;
  for (let p = 0; p + 4096 <= x.length; p += 4096) { M.push(x.subarray(p, p + 4096)); if (p / sr > next) { const a = performance.now(); v.push(M.value()); ms = performance.now() - a; next += next < 20 ? 4 : 9; } }
  if (v.length < 3) v.push(M.value());
  return { c: path.basename(path.dirname(f)), v, ms, tot: (performance.now() - t0) / (x.length / sr) };
}
if (!isMainThread) (async () => { for (const f of workerData) { try { parentPort.postMessage(await prova(f)); } catch (e) { /* illeggibile */ } } })();
else {
  const [, , ogni, ...dirs] = process.argv, L = []; for (const d of dirs) fs.readdirSync(d).filter(f => /^[^.].*\.wav$/.test(f)).sort().forEach((f, i) => { if (i % +ogni === 0) L.push(path.join(d, f)); });
  const out = {}; let left = 4; for (let w = 0; w < 4; w++) { const k = new Worker(__filename, { workerData: L.filter((_, i) => i % 4 === w) }); k.on('message', m => (out[m.c] = out[m.c] || []).push(m)); k.on('exit', () => { if (--left) return;
    for (const c in out) console.log(c.padEnd(20), 'n', out[c].length, ...[0, 1, 2].map(k => ['16 s', '20 s', '29 s'][k] + ' ' + [0, .03, .06].map(s => `>${s}: ${(100 * out[c].filter(m => m.v[k] > s).length / out[c].length).toFixed(0)}%`).join(' ') + ' |'), 'ms ' + Math.max(...out[c].map(m => m.ms)).toFixed(0));
  }); }
}

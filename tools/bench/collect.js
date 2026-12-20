'use strict';
// Fa girare tutti i brani in 4/4 e salva, per ogni battito, le caratteristiche grezze e la posizione vera nella battuta.
// Uso: node tools/bench/collect.js <cartella dati> <file di uscita .json>
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const fs = require('fs'), os = require('os'), path = require('path');
const TOL = 0.07;

if (!isMainThread) {
  const { run } = require('./sim.js');
  const { dir, files } = workerData;
  (async () => {
    for (const f of files) {
      try {
        const g = f.split('.')[0];
        const ann = fs.readFileSync(path.join(dir, 'ann', f + '.beats'), 'utf8').trim().split('\n').map(l => l.trim().split(/\s+/).map(Number));
        if (Math.max(...ann.map(a => a[1])) !== 4) continue;
        const recs = [];
        await run(path.join(dir, 'genres', g, f + '.wav'), { hook: E => E.on('rec', r => recs.push({ t: r.t, idx: r.idx, kick: r.kick, snare: r.snare, E: r.E, fp: Array.from(r.fp), ch: Array.from(r.chroma) })) });
        for (const r of recs) { let a = null; for (const x of ann) if (Math.abs(x[0] - r.t) < TOL) a = x; r.pos = a ? a[1] - 1 : -1; }
        parentPort.postMessage({ f, recs });
      } catch (e) { /* file rovinato: si salta */ }
    }
    parentPort.postMessage(null);
  })();
} else {
  const [dir, outFile] = process.argv.slice(2);
  const files = fs.readdirSync(path.join(dir, 'ann')).filter(f => f.endsWith('.beats')).map(f => f.replace('.beats', '')).sort();
  const n = os.cpus().length, ch = Array.from({ length: n }, () => []); files.forEach((f, i) => ch[i % n].push(f));
  const out = [];
  Promise.all(ch.map(c => new Promise(r => { const w = new Worker(__filename, { workerData: { dir, files: c } }); w.on('message', m => m ? out.push(m) : r()); w.on('error', e => { console.error(e); r(); }); })))
    .then(() => { out.sort((a, b) => a.f < b.f ? -1 : 1); fs.writeFileSync(outFile, JSON.stringify(out)); console.log(out.length, 'brani'); });
}

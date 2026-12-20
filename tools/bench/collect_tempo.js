'use strict';
// Raccoglie le autocorrelazioni usate per stimare il tempo, con il BPM vero, per allenare la scelta del tempo.
// Uso: node tools/bench/collect_tempo.js <uscita.json> <lista.tsv>
// lista.tsv: una riga per brano: percorso wav <tab> bpm vero
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const fs = require('fs'), os = require('os');
if (!isMainThread) {
  const { run } = require('./sim.js');
  (async () => {
    for (const [file, bpm] of workerData) {
      try {
        const acs = []; let k = 0;
        await run(file, { hook: E => E.on('ac', d => { if (k++ % 3 === 0 && d.t < 40) acs.push({ t: +d.t.toFixed(2), a0: d.a0, ac: Array.from(d.ac, v => +(v / (d.a0 || 1)).toFixed(4)) }); }) });
        parentPort.postMessage({ file, bpm: +bpm, acs });
      } catch (e) { /* file rovinato */ }
    }
    parentPort.postMessage(null);
  })();
} else {
  const [outFile, listFile] = process.argv.slice(2);
  const list = fs.readFileSync(listFile, 'utf8').trim().split('\n').map(l => l.split('\t'));
  const n = os.cpus().length, ch = Array.from({ length: n }, () => []); list.forEach((x, i) => ch[i % n].push(x));
  const out = [];
  Promise.all(ch.map(c => new Promise(r => { const w = new Worker(__filename, { workerData: c }); w.on('message', m => m ? out.push(m) : r()); w.on('error', e => { console.error(e); r(); }); })))
    .then(() => { fs.writeFileSync(outFile, JSON.stringify(out)); console.log(out.length, 'brani'); });
}

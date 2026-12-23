'use strict';
// Cosa fa Otto OGGI: aggancia? quando? che genere sceglie? BPM? Nessuna modifica a js/ears.js.
// Uso: node oggi.js <uscita.json> <uno ogni N> <cartella di wav>...
const fs = require('fs'), path = require('path'), os = require('os');
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const { run, readWav } = require('../sim.js');
async function prova(f) {
  const w = readWav(f); let e = 0; for (const s of w.x) e += s * s;
  const k = 0.1 / Math.sqrt(e / w.x.length || 1); w.x = w.x.map(s => s * k);
  let ctx = null, sveglia = null, on = 0, tot = 0, musicale = 0;
  const r = await run(w, { hook: E => { ctx = E; const t0 = E.tick; E.tick = () => { t0(); tot++; const S = E.S; if (S.locked) on++; if (S.musical) musicale++; if (S.locked && S.musical && sveglia == null) sveglia = tot / 60; }; } });
  const g = r.events.filter(e => e.ev === 'genre');
  return { f: path.basename(f), c: path.basename(path.dirname(f)), sveglia, on: on / tot, musicale: musicale / tot, genere: r.S.genre, tg: g.length ? g[0].t : null, cambi: g.length, bpm: r.S.bpm, F: ctx && Object.assign({}, ctx.debug().F), drop: r.events.filter(e => e.ev === 'drop').length, tempo: r.events.filter(e => e.ev === 'tempo').length };
}
if (!isMainThread) (async () => { for (const f of workerData) { try { parentPort.postMessage(await prova(f)); } catch (e) { parentPort.postMessage({ f, err: String(e) }); } } })();
else {
  const [, , uscita, ogni, ...dirs] = process.argv, L = [];
  for (const d of dirs) fs.readdirSync(d).filter(f => /^[^.].*\.wav$/.test(f)).sort().forEach((f, i) => { if (i % +ogni === 0) L.push(path.join(d, f)); });
  const W = +process.env.W || os.cpus().length, out = []; let left = W;
  for (let w = 0; w < W; w++) { const k = new Worker(__filename, { workerData: L.filter((_, i) => i % W === w) }); k.on('message', m => out.push(m)); k.on('exit', () => { if (!--left) { fs.writeFileSync(uscita, JSON.stringify(out)); console.log(out.length, 'brani', out.filter(x => x.err).slice(0, 3)); } }); }
}

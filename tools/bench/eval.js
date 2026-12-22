'use strict';
// Banco di prova: confronta battiti e "uno" trovati da ears.js con le annotazioni a mano.
// Uso: node tools/bench/eval.js <cartella dati> [quanti per genere] [generi separati da virgola]
// La cartella dati contiene genres/<genere>/<genere>.000NN.wav e ann/<genere>.000NN.beats
// (GTZAN e le annotazioni di TempoBeatDownbeat/gtzan_tempo_beat).
const fs = require('fs');
const path = require('path');
const os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const TOL = 0.07;   // tolleranza di 70 ms, come nella letteratura

function loadAnn(file) {
  return fs.readFileSync(file, 'utf8').trim().split('\n').map(l => l.trim().split(/\s+/).map(Number)).filter(r => r.length >= 2 && !isNaN(r[0]));
}

function score(res, ann, from) {
  const A = ann.filter(a => a[0] >= from), meter = Math.max(...ann.map(a => a[1]));
  const B = res.beats.filter(b => b.t >= from);
  const near = (t, list) => { let best = null, d = TOL; for (const a of list) { const e = Math.abs(a[0] - t); if (e <= d) { d = e; best = a; } } return best; };
  let hit = 0; for (const b of B) if (near(b.t, A)) hit++;
  const P = B.length ? hit / B.length : 0, R = A.length ? hit / A.length : 0, F = P + R ? 2 * P * R / (P + R) : 0;
  // "uno": tra i battiti giusti, quanti hanno la posizione nella battuta giusta; e quanti sono sfasati di mezza battuta
  let ok = 0, half = 0, n = 0;
  if (meter === 4) for (const b of B) { const a = near(b.t, A); if (!a) continue; n++; const pos = (a[1] - 1 + 4) % 4; if (pos === b.inBar) ok++; else if ((pos + 2) % 4 === b.inBar) half++; }
  return { F, down: n ? ok / n : null, half: n ? half / n : null, n, meter };
}

async function job(file, annFile) {
  const { run } = require('./sim.js');
  const res = await run(file);
  const ann = loadAnn(annFile);
  const ib = []; for (let i = 1; i < ann.length; i++) ib.push(ann[i][0] - ann[i - 1][0]); ib.sort((x, y) => x - y);
  const q = res.S.bpm / (60 / ib[ib.length >> 1]);
  const tempo = Math.abs(q - 1) < 0.04 ? 'ok' : Math.abs(q - 2) < 0.08 ? 'doppio' : Math.abs(q - 0.5) < 0.02 ? 'metà' : 'altro';
  return { tempo, s: score(res, ann, 15), s2: score(res, ann, 0), s3: score(res, ann, 22), lock: (res.events.find(e => e.ev === 'lock') || {}).t || null, bpm: res.S.bpm };
}

if (!isMainThread) {
  (async () => { for (const [f, a] of workerData) { try { parentPort.postMessage({ f, r: await job(f, a) }); } catch (e) { parentPort.postMessage({ f, err: String(e.stack || e) }); } } parentPort.postMessage(null); })();
} else {
  const dir = process.argv[2], per = +(process.argv[3] || 100), only = process.argv[4] ? process.argv[4].split(',') : null;
  const list = [];
  for (const g of fs.readdirSync(path.join(dir, 'genres')).filter(g => !g.startsWith('.')).sort()) {
    if (only && !only.includes(g)) continue;
    // SPLIT=dispari: solo i brani con numero dispari (quelli pari sono serviti ad allenare il modello dell'"uno")
    const split = process.env.SPLIT;
    const files = fs.readdirSync(path.join(dir, 'genres', g)).filter(f => f.endsWith('.wav') && f[0] !== '.').sort()
      .filter(f => !split || (parseInt(f.split('.')[1], 10) % 2 === 1) === (split === 'dispari')).slice(0, per);
    for (const f of files) { const a = path.join(dir, 'ann', f.replace('.wav', '.beats')); if (fs.existsSync(a)) list.push([path.join(dir, 'genres', g, f), a]); }
  }
  const nW = Math.max(1, os.cpus().length), chunks = Array.from({ length: nW }, () => []);
  list.forEach((x, i) => chunks[i % nW].push(x));
  const out = [];
  let done = 0;
  Promise.all(chunks.map(c => new Promise(res => {
    const w = new Worker(__filename, { workerData: c });
    w.on('message', m => { if (m === null) return res(); out.push(m); if (++done % 50 === 0) process.stderr.write(`${done}/${list.length}\n`); });
    w.on('error', e => { console.error(e); res(); });
  }))).then(() => {
    const by = {};
    for (const { f, r, err } of out) {
      if (err) { console.error(f, err.split('\n')[0]); continue; }
      const g = path.basename(f).split('.')[0]; (by[g] = by[g] || []).push(r);
    }
    const avg = (a, k) => { const v = a.map(k).filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : NaN; };
    const pct = v => isNaN(v) ? '  -  ' : (100 * v).toFixed(1).padStart(5);
    console.log('genere      brani  battiti-F  uno-giusto  mezza-battuta  uno-dopo-22s  aggancio(s)  bpm-giusto  doppio  metà');
    const all = [];
    for (const g of Object.keys(by).sort()) {
      const a = by[g]; all.push(...a);
      console.log(`${g.padEnd(11)} ${String(a.length).padStart(5)}  ${pct(avg(a, r => r.s.F))}      ${pct(avg(a, r => r.s.down))}       ${pct(avg(a, r => r.s.half))}       ${pct(avg(a, r => r.s3.down))}        ${avg(a, r => r.lock).toFixed(1)}        ${pct(avg(a, r => r.tempo === 'ok' ? 1 : 0))}   ${pct(avg(a, r => r.tempo === 'doppio' ? 1 : 0))}  ${pct(avg(a, r => r.tempo === 'metà' ? 1 : 0))}`);
    }
    console.log(`${'TOTALE'.padEnd(11)} ${String(all.length).padStart(5)}  ${pct(avg(all, r => r.s.F))}      ${pct(avg(all, r => r.s.down))}       ${pct(avg(all, r => r.s.half))}       ${pct(avg(all, r => r.s3.down))}        ${avg(all, r => r.lock).toFixed(1)}        ${pct(avg(all, r => r.tempo === 'ok' ? 1 : 0))}   ${pct(avg(all, r => r.tempo === 'doppio' ? 1 : 0))}  ${pct(avg(all, r => r.tempo === 'metà' ? 1 : 0))}`);
    if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify(out));
  });
}

'use strict';
// Banco del brusio: voci e chiacchiere non devono far agganciare un ritmo a js/ears.js.
// Uso: node tools/bench/brusio.js /cartella/voci [prove]
//   voci/*.wav  frasi parlate, una per file (16 bit, tutte alla stessa frequenza)
// Con quelle frasi compone prove da 90 s: parlato continuo, parlato con pause, brusio di 4 e di 8 voci.
// DUMP=file.json salva le misure secondo per secondo, per tarare MUSICAL e MUSICAL_SN.
const fs = require('fs');
const path = require('path');
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const os = require('os');
const { run, readWav } = require('./sim.js');

const DUR = 90, LEVEL = +process.env.LIVELLO || 0.1;   // LIVELLO=0.001 MIC=1: voci lontane, dal percorso del microfono
const CASES = {
  continuo: { voices: 1, gap: 0.3 },
  pause: { voices: 1, gap: 3.5 },          // più di 2,5 s: ogni pausa chiude la "canzone" e l'analisi riparte da zero
  'brusio 4': { voices: 4, gap: 0.3 },
  'brusio 8': { voices: 8, gap: 0.3 },
};

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }   // sempre le stesse prove
function compose(files, c, seed) {
  const R = rng(seed); R(); R();
  let sr = 0, out = null;
  for (let v = 0; v < c.voices; v++) {
    let p = 0;
    do {
      const w = readWav(files[Math.floor(R() * files.length)]);
      if (!out) { sr = w.sr; out = new Float32Array(DUR * sr); p = 0; }
      if (w.sr !== sr) throw new Error('le voci devono avere tutte la stessa frequenza');
      let e = 0; for (const s of w.x) e += s * s;
      const k = LEVEL / Math.sqrt(e / w.x.length || 1) / Math.sqrt(c.voices);
      for (let i = 0; i < w.x.length && p + i < out.length; i++) out[p + i] += w.x[i] * k;
      p += w.x.length + Math.round(c.gap * (0.9 + 0.4 * R()) * sr);
    } while (p < out.length);
  }
  return { sr, x: out };
}

// secondi agganciati e primo aggancio
async function prova(files, name, i) {
  const est = [];
  let on = 0, last = 0;
  const r = await run(compose(files, CASES[name], 7919 * i + 13), { noTick: true, mic: !!process.env.MIC, hook: e => {
    e.on('est', d => est.push([+d.t.toFixed(1), +d.b.toFixed(1), +d.conf.toFixed(3), +d.beatP.toFixed(3)]));
    e.on('silence', () => est.push(null));
    e.on('beat', () => { const t = e.S.lastBeatT; if (t - last < 1.2) on += t - last; last = t; });
  } });
  return { name, i, lock: (r.events.find(e => e.ev === 'lock') || {}).t || null, on, est };
}

if (!isMainThread) {
  (async () => { for (const [name, i] of workerData.jobs) parentPort.postMessage(await prova(workerData.files, name, i)); })();
} else {
  const dir = process.argv[2], n = +process.argv[3] || 24;
  if (!dir) { console.error('Uso: node tools/bench/brusio.js /cartella/voci [prove]'); process.exit(1); }
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.wav')).sort().map(f => path.join(dir, f));
  const jobs = []; for (let i = 0; i < n; i++) for (const name in CASES) jobs.push([name, i]);
  const W = Math.min(os.cpus().length, jobs.length), out = [];
  let left = W;
  for (let w = 0; w < W; w++) {
    const k = new Worker(__filename, { workerData: { files, jobs: jobs.filter((_, j) => j % W === w) } });
    k.on('message', r => out.push(r));
    k.on('error', e => { throw e; });
    k.on('exit', () => {
      if (--left) return;
      console.log(`${files.length} frasi, ${n} prove da ${DUR} s per tipo`);
      console.log('prova       agganciano   tempo agganciato');
      for (const name in CASES) {
        const a = out.filter(r => r.name === name);
        console.log(`${name.padEnd(11)} ${String(a.filter(r => r.lock).length).padStart(3)} su ${a.length}   ${(100 * a.reduce((s, r) => s + r.on, 0) / a.length / DUR).toFixed(1).padStart(6)}%`);
      }
      if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify(out));
    });
  }
}

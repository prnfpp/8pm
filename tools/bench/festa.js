'use strict';
// Banco della festa: musica con sopra il brusio delle persone. Otto tiene il ritmo?
// Uso: node tools/bench/festa.js /cartella/genres /cartella/voci [brani per genere]
//   genres/<genere>/*.wav  brani GTZAN; voci/*.wav  frasi parlate, alla stessa frequenza dei brani
// Per ogni brano mescola un brusio di 8 voci a vari livelli: "musica +6 dB" vuol dire musica 6 dB sopra le voci.
// LIVELLO=0.001 cambia il volume di tutto (di serie 0.1), come un microfono che sente piano;
// W=2 limita i processi; MIC=1 passa dal percorso del microfono (sensibilità di serie e volume automatico) invece che da quello dei demo.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const { run, readWav } = require('./sim.js');

const SNR = [Infinity, 12, 6, 0, -6], VOICES = 8;
const LEVEL = +process.env.LIVELLO || 0.1, MIC = !!process.env.MIC;
const rms = x => { let e = 0; for (const s of x) e += s * s; return Math.sqrt(e / x.length) || 1; };

function babble(files, n, sr, seed) {
  const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; R(); R();
  const out = new Float32Array(n);
  for (let v = 0; v < VOICES; v++) for (let p = -Math.floor(R() * 5 * sr); p < n;) {
    const w = readWav(files[Math.floor(R() * files.length)]);
    if (w.sr !== sr) throw new Error('voci e brani devono avere la stessa frequenza');
    const k = 1 / rms(w.x);
    for (let i = Math.max(0, -p); i < w.x.length && p + i < n; i++) out[p + i] += w.x[i] * k;
    p += w.x.length + Math.round(0.3 * sr);
  }
  return out;
}

async function prova(file, voci, seed) {
  const m = readWav(file), b = babble(voci, m.x.length, m.sr, seed), km = 1 / rms(m.x), kb = 1 / rms(b), res = [];
  for (const snr of SNR) {
    // il livello totale resta uguale: cambia solo la proporzione
    const a = snr === Infinity ? 0 : Math.pow(10, -snr / 20), k = LEVEL / Math.sqrt(1 + a * a);
    const x = m.x.map((s, i) => k * (s * km + a * kb * b[i]));
    const r = await run({ sr: m.sr, x }, { mic: MIC, noTick: true });
    res.push({ t: (r.events.find(e => e.ev === 'lock') || {}).t || null, bpm: r.S.locked ? r.S.bpm : 0 });
  }
  return res;
}

if (!isMainThread) {
  (async () => { for (const [f, i] of workerData.jobs) parentPort.postMessage(await prova(f, workerData.voci, 7919 * i + 13)); })();
} else {
  const [, , dir, vdir, n = 6] = process.argv;
  if (!vdir) { console.error('Uso: node tools/bench/festa.js /cartella/genres /cartella/voci [brani per genere]'); process.exit(1); }
  const wavs = d => fs.readdirSync(d).filter(f => /^[^.].*\.wav$/.test(f)).sort().map(f => path.join(d, f));
  const voci = wavs(vdir), jobs = [];
  for (const g of fs.readdirSync(dir).filter(g => g[0] !== '.').sort()) for (const f of wavs(path.join(dir, g)).slice(0, +n)) jobs.push([f, jobs.length]);
  const W = Math.min(+process.env.W || os.cpus().length, jobs.length), out = []; let left = W;
  for (let w = 0; w < W; w++) {
    const k = new Worker(__filename, { workerData: { voci, jobs: jobs.filter((_, j) => j % W === w) } });
    k.on('message', r => out.push(r)); k.on('error', e => { throw e; });
    k.on('exit', () => {
      if (--left) return;
      console.log(`${out.length} brani da 30 s, livello ${LEVEL}${MIC ? ', percorso microfono' : ''}`);
      console.log('brusio          aggancia   a metà dei casi entro   stesso BPM di senza brusio');
      SNR.forEach((s, j) => {
        const l = out.filter(r => r[j].t), ts = l.map(r => r[j].t).sort((a, b) => a - b), both = l.filter(r => r[0].bpm && r[j].bpm);
        const same = both.filter(r => Math.abs(r[j].bpm / r[0].bpm - 1) < 0.04).length;
        const name = s === Infinity ? 'nessuno' : `musica ${s > 0 ? '+' : ''}${s} dB`;
        console.log(`${name.padEnd(15)} ${(100 * l.length / out.length).toFixed(0).padStart(6)}%   ${(ts[ts.length >> 1] || 0).toFixed(1).padStart(8)} s   ${String(same).padStart(12)} su ${both.length}`);
      });
    });
  }
}

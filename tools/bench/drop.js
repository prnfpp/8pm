'use strict';
// Banco del drop e dei BPM su brani da discoteca interi (GiantSteps, estratti da 2 minuti).
// Uso: node tools/bench/drop.js <cartella giantsteps-tempo-dataset> <cartella wav> [quanti] [generi separati da virgola]
// SEC=60 usa solo i primi 60 s; META=pari|dispari usa metà dei brani.
// I drop di GiantSteps non sono annotati a mano. Il riferimento si calcola qui guardando il brano intero, futuro compreso:
// almeno 8 s con pochi bassi, poi bassi pieni per almeno 8 s. Dice se Otto coglie i ritorni dei bassi, non se un DJ li chiamerebbe drop.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const { run, readWav } = require('./sim.js');

const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const mean = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);

// energia sotto i 150 Hz ogni 0,1 s (due passa basso di fila)
function bass({ sr, x }) {
  const k = 1 - Math.exp(-2 * Math.PI * 120 / sr), out = []; let a = 0, b = 0, e = 0; const n = Math.round(sr / 10);
  for (let i = 0; i < x.length; i++) { a += (x[i] - a) * k; b += (a - b) * k; e += b * b; if ((i + 1) % n === 0) { out.push(e / n); e = 0; } }
  return out;
}
function reference(w) {
  const e = bass(w), full = [...e].sort((p, q) => p - q)[Math.floor(e.length * 0.75)], out = [];
  for (let i = 80; i + 80 < e.length; i++) {
    const before = mean(e.slice(i - 80, i - 1)), after = mean(e.slice(i, i + 80)), hit = mean(e.slice(i, i + 10));
    if (before < 0.25 * full && after > 0.6 * full && hit > 0.5 * full) {
      let j = i; while (j < i + 20 && e[j] < 0.5 * full) j++;       // il primo decimo di secondo con i bassi pieni
      out.push(j / 10); i = j + 80;
    }
  }
  return out;
}

async function job(f, bpm) {
  const w = readWav(f); if (process.env.SEC) w.x = w.x.subarray(0, w.sr * process.env.SEC);   // SEC=60: solo i primi 60 s
  const ref = reference(w); let count = [], S;
  const r = await run(w, { setup: sb => {
    // il conto alla rovescia 4-3-2-1 è in js/stage.js: gira lo stesso codice, con il resto della pagina finto
    const vm = require('vm');
    vm.runInContext('var document={createElement:()=>({getContext:()=>({})}),getElementById:()=>({})},Game={parts:[]},Director={},WORLDS={},setMode=0,showBanner=()=>{};\n' + fs.readFileSync(path.join(__dirname, '..', '..', 'js', 'stage.js'), 'utf8') + ';globalThis.Stage=Stage', sb);
    S = sb.Stage; sb.Ears.on('beat', d => { const was = S.countFrom; S.track(d.inBar); if (was < 0 && S.countFrom >= 0) count.push(sb.Ears.S.lastBeatT + 4 * sb.Ears.S.P); });
    sb.Ears.on('drop', () => { S.count = 0; S.countFrom = -1; S.tension = 0; S.buildBeat = -1; });
  } });
  const q = r.S.bpm / bpm;
  return { f: path.basename(f), ref, det: r.events.filter(e => e.ev === 'drop').map(e => e.t), count, bpm: r.S.bpm, vero: bpm, lock: (r.events.find(e => e.ev === 'lock') || {}).t || null,
    tempo: Math.abs(q - 1) < 0.04 ? 'giusto' : Math.abs(q - 2) < 0.08 ? 'doppio' : Math.abs(q - 0.5) < 0.02 ? 'metà' : r.S.bpm ? 'altro' : 'nessuno' };
}

if (!isMainThread) (async () => { for (const [f, b] of workerData) parentPort.postMessage(await job(f, b)); })();
else {
  const [, , gs, wavs, n = 1000, only] = process.argv;
  if (!wavs) { console.error('Uso: node tools/bench/drop.js <giantsteps-tempo-dataset> <wav> [quanti] [generi]'); process.exit(1); }
  const read = (d, f, x) => { try { return fs.readFileSync(path.join(gs, d, f + x), 'utf8').trim(); } catch (e) { return ''; } };
  const jobs = fs.readdirSync(wavs).filter(f => /^[^.].*\.wav$/.test(f)).sort().map(f => [f, f.replace('.wav', '')])
    .map(([f, k]) => ({ f: path.join(wavs, f), g: read('annotations/genre', k, '.genre'), bpm: parseFloat(read('annotations_v2/tempo', k, '.bpm')) }))
    .filter(j => j.bpm && (!only || only.split(',').includes(j.g)));
  // presi a intervalli regolari, così un campione piccolo copre tutti i brani
  const step = Math.max(1, jobs.length / +n), pick = []; for (let i = 0; i < jobs.length; i += step) pick.push(jobs[Math.floor(i)]);
  if (process.env.META) pick.splice(0, pick.length, ...pick.filter((_, i) => i % 2 === (process.env.META === 'dispari' ? 1 : 0)));   // META=pari|dispari: una metà per tarare, l'altra per misurare
  const W = Math.min(os.cpus().length, pick.length), out = []; let left = W;
  for (let w = 0; w < W; w++) {
    const k = new Worker(__filename, { workerData: pick.filter((_, i) => i % W === w).map(j => [j.f, j.bpm]) });
    k.on('message', r => out.push(r)); k.on('error', e => { throw e; });
    k.on('exit', () => {
      if (--left) return;
      const all = out.length, pct = v => (100 * v).toFixed(0) + '%', near = (t, l, a, b) => l.some(x => t - x >= a && t - x <= b);
      console.log(`${all} brani. BPM: ` + ['giusto', 'doppio', 'metà', 'altro', 'nessuno'].map(k => `${k} ${pct(out.filter(r => r.tempo === k).length / all)}`).join(', ') + `. Aggancio a metà dei casi entro ${med(out.map(r => r.lock || 999)).toFixed(1)} s`);
      const refs = out.flatMap(r => r.ref.map(t => ({ t, r }))), dets = out.flatMap(r => r.det.map(t => ({ t, r }))), cnt = out.flatMap(r => r.count.map(t => ({ t, r })));
      const got = refs.map(({ t, r }) => r.det.map(d => d - t).filter(d => d >= -1 && d <= 4)[0]).filter(d => d != null);
      const early = refs.filter(({ t }) => t < 25).length;
      console.log(`Drop di riferimento ${refs.length} (${early} nei primi 25 s): presi ${got.length} (${pct(got.length / refs.length)}), ritardo a metà dei casi ${got.length ? med(got).toFixed(2) : '-'} s, entro 0,5 s ${got.filter(d => d <= 0.5).length}`);
      console.log(`Drop annunciati ${dets.length}: ${dets.filter(({ t, r }) => near(t, r.ref, -1, 4)).length} giusti, ${dets.filter(({ t, r }) => !near(t, r.ref, -1, 4)).length} senza un drop di riferimento`);
      console.log(`Conti alla rovescia ${cnt.length}: ${cnt.filter(({ t, r }) => r.ref.some(x => Math.abs(t - x) < 0.6)).length} finiscono sul drop`);
      if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify(out));
    });
  }
}

'use strict';
// Allena la scelta del tempo (TEMPO_W in js/ears.js).
// Per ogni BPM candidato (58-190) un punteggio lineare su: autocorrelazione al periodo, al doppio, al triplo,
// al quadruplo, a metà, a 1.5 e 2/3 del periodo, e distanza da 108 BPM. Impara a dare il punteggio più alto al BPM giusto.
// Uso: [SPLIT=pari] node tools/bench/train_tempo.js <tempo.json> <pesi.json>
const fs = require('fs');
const [inFile, outFile] = process.argv.slice(2);
const data = JSON.parse(fs.readFileSync(inFile));
const GRID = []; for (let b = 58; b <= 190; b += 0.5) GRID.push(b);
function aci(ac, l) { const i = Math.floor(l), f = l - i; return i >= 18 && i + 1 < ac.length ? ac[i] * (1 - f) + ac[i + 1] * f : 0; }
function feat(ac, b) {
  const l = 6000 / b, d = Math.log2(b / 108);
  return [aci(ac, l), aci(ac, 2 * l), aci(ac, 3 * l), aci(ac, 4 * l), aci(ac, l / 2), aci(ac, 1.5 * l), aci(ac, 2 * l / 3), d, d * d];
}
const NF = 9;
const isTrain = d => {
  if (process.env.SPLIT !== 'pari') return true;
  const m = d.file.match(/(\d+)(?:\.LOFI)?\.wav$/); return parseInt(m[1], 10) % 2 === 0;
};
// GENERI_ESCLUSI: file con l'elenco dei brani EDM da non usare (drum and bass, dubstep...: lì il tempo "vero" è una convenzione)
const skip = new Set(process.env.ESCLUDI ? fs.readFileSync(process.env.ESCLUDI, 'utf8').split('\n') : []);
const tr = [], te = [];
for (const d of data) if (!skip.has(require('path').basename(d.file))) for (const s of d.acs) {
  const X = GRID.map(b => feat(s.ac, b)), y = GRID.map(b => Math.abs(b / d.bpm - 1) < 0.03 ? 1 : 0);
  if (!y.some(v => v)) continue;
  (isTrain(d) ? tr : te).push({ X, y, d });
}
let w = [1, 0.5, 0, 0, 0, 0, 0, 0, -0.6];   // partenza vicina alla formula di prima
const lr = 0.5, lam = 1e-4;
for (let it = 0; it < 400; it++) {
  const g = new Array(NF).fill(0);
  for (const { X, y } of tr) {
    const s = X.map(x => x.reduce((a, v, k) => a + v * w[k] * 40, 0)), m = Math.max(...s), e = s.map(v => Math.exp(v - m)), Z = e.reduce((a, b) => a + b);
    const Zy = e.reduce((a, v, i) => a + (y[i] ? v : 0), 0);
    // massimizza la probabilità di cadere nella zona giusta (±3%)
    for (let i = 0; i < X.length; i++) { const c = 40 * (e[i] / Z - (y[i] ? e[i] / Zy : 0)); if (c) for (let k = 0; k < NF; k++) g[k] += c * X[i][k]; }
  }
  for (let k = 0; k < NF; k++) w[k] -= lr * (g[k] / tr.length + lam * w[k]);
}
const acc = S => { let ok = 0; for (const { X, y } of S) { let bi = 0, bs = -1e9; X.forEach((x, i) => { const s = x.reduce((a, v, k) => a + v * w[k], 0); if (s > bs) { bs = s; bi = i; } }); ok += y[bi]; } return (100 * ok / S.length).toFixed(1) + '%'; };
const base = S => { let ok = 0; for (const { X, y } of S) { let bi = 0, bs = -1e9; X.forEach((x, i) => { const s = (x[0] + 0.5 * x[1]) * Math.exp(-0.5 * x[8] / 0.81); if (s > bs) { bs = s; bi = i; } }); ok += y[bi]; } return (100 * ok / S.length).toFixed(1) + '%'; };
console.log('formula di prima: allenamento', base(tr), te.length ? '| test ' + base(te) : '');
const gz = S => S.filter(e => !/LOFI/.test(e.d.file)), gsx = S => S.filter(e => /LOFI/.test(e.d.file));
console.log('pesi', w.map(v => v.toFixed(3)).join(' '));
console.log('BPM giusto (±3%) per stima: allenamento', acc(tr), te.length ? '| test ' + acc(te) : '');
if (te.length) console.log('test GTZAN: prima', base(gz(te)), 'ora', acc(gz(te)), '| test EDM: prima', base(gsx(te)), 'ora', acc(gsx(te)));
fs.writeFileSync(outFile, JSON.stringify(w.map(v => +v.toFixed(3))));

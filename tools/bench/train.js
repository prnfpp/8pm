'use strict';
// Allena i pesi del modello dell'"uno" (DW in js/ears.js). Uso: [SPLIT=pari] node tools/bench/train.js <recs.json> <pesi.json>
const fs = require('fs');
const [inFile, outFile] = process.argv.slice(2);
const data = JSON.parse(fs.readFileSync(inFile));
const cos = (a, b) => { let s = 0, x = 0, y = 0; for (let i = 0; i < 12; i++) { s += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return x > 0 && y > 0 ? s / Math.sqrt(x * y) : 1; };
const add = (a, b) => a.map((v, i) => v + b[i]);
const L = v => Math.log(1e-6 + v);
function raw(B, i) {
  const r = B[i], p = B[i - 1], pp = B[i - 2], nx = B[i + 1];
  return [L(r.kick), L(r.snare), L(r.E[0]), L(r.E[1]), L(r.E[2]), L(r.E[3]), L(r.E[4]),
    1 - cos(r.ch, p.ch), 1 - cos(r.ch, add(p.ch, pp.ch)), cos(r.ch, nx.ch) - cos(p.ch, r.ch),
    L(r.E[1]) - L(p.E[1]), L(r.E[0]) - L(p.E[0]), ...(SMALL ? [0, 1, 2, 3].map(b => L(r.fp[4 * b] + r.fp[4 * b + 1] + r.fp[4 * b + 2] + r.fp[4 * b + 3])) : r.fp.map(L))];
}
const SMALL = false;
const NF = SMALL ? 16 : 28, D = 4 * NF;
function windowZ(B, a, b) {
  const X = []; for (let i = a; i < b; i++) X.push(raw(B, i));
  const m = new Array(NF).fill(0), s = new Array(NF).fill(0);
  for (const x of X) x.forEach((v, k) => m[k] += v / X.length);
  for (const x of X) x.forEach((v, k) => s[k] += (v - m[k]) ** 2 / X.length);
  return X.map(x => x.map((v, k) => (v - m[k]) / (Math.sqrt(s[k]) || 1)));
}
const K = 16;
// finestre: per ogni fase o, somma sulle battute complete del vettore 4×NF
function windows(train) {
  const W = [];
  data.forEach((d, di) => {
    if (process.env.SPLIT === 'pari' ? (parseInt(d.f.split('.')[1], 10) % 2 === 0) !== train : !train) return;
    const B = d.recs;
    for (let end = K + 3; end <= B.length; end += 1) {
      const a = end - K - 1, Z = windowZ(B, a, end - 1);   // battiti a..end-2 (end-1 è il "futuro")
      const tv = [0, 0, 0, 0]; for (let i = a; i < end - 1; i++) if (B[i].pos >= 0) tv[((B[i].idx - B[i].pos) % 4 + 4) % 4]++;
      const tt = Math.max(...tv); if (tt < K / 2) continue;
      const truth = tv.indexOf(tt);
      const F = [0, 1, 2, 3].map(o => { const v = new Float64Array(D); let nb = 0;
        for (let i = a; i + 3 < end - 1; i++) if (((B[i].idx - o) % 4 + 4) % 4 === 0) { nb++; for (let j = 0; j < 4; j++) for (let k = 0; k < NF; k++) v[j * NF + k] += Z[i - a + j][k]; }
        if (nb) for (let k = 0; k < D; k++) v[k] /= nb; return v; });
      W.push({ F, truth });
    }
  });
  return W;
}
const tr = windows(true), te = windows(false);
let w = new Float64Array(D);
const lam = 0.01;
for (let it = 0; it < 300; it++) {
  const g = new Float64Array(D);
  for (const { F, truth } of tr) {
    const s = F.map(v => { let z = 0; for (let k = 0; k < D; k++) z += w[k] * v[k]; return z; });
    const m = Math.max(...s), e = s.map(x => Math.exp(x - m)), Z = e.reduce((a, b) => a + b);
    for (let o = 0; o < 4; o++) { const c = e[o] / Z - (o === truth ? 1 : 0); for (let k = 0; k < D; k++) g[k] += c * F[o][k]; }
  }
  for (let k = 0; k < D; k++) w[k] -= 1.0 * (g[k] / tr.length + lam * w[k]);
}
const acc = W => { let ok = 0, half = 0; for (const { F, truth } of W) { const s = F.map(v => { let z = 0; for (let k = 0; k < D; k++) z += w[k] * v[k]; return z; }); const o = s.indexOf(Math.max(...s)); if (o === truth) ok++; else if ((o + 2) % 4 === truth) half++; } return `giusto ${(100 * ok / W.length).toFixed(1)}% mezza ${(100 * half / W.length).toFixed(1)}% n=${W.length}`; };
console.log(`K=${K} lam=${lam}  TEST ${acc(te)} | TRAIN ${acc(tr)}`);
fs.writeFileSync(outFile, JSON.stringify(Array.from(w, v => +v.toFixed(2))));

// accumulo nel tempo: somma delle evidenze di fase (finestre di K battiti, una ogni battuta) dall'inizio del brano
const cum = { 16: [0, 0, 0], 24: [0, 0, 0], 32: [0, 0, 0], 40: [0, 0, 0] };
data.forEach((d, di) => {
  if (parseInt(d.f.split('.')[1], 10) % 2 === 0) return;
  const B = d.recs, acc = [0, 0, 0, 0];
  for (let end = K + 3; end <= B.length; end += 1) {
    const a = end - K - 1, Z = windowZ(B, a, end - 1);
    if ((end - 1) % 4 !== 0) continue;
    for (let o = 0; o < 4; o++) { let nb = 0, z = 0;
      for (let i = a; i + 3 < end - 1; i++) if (((B[i].idx - o) % 4 + 4) % 4 === 0) { nb++; for (let j = 0; j < 4; j++) for (let k = 0; k < NF; k++) z += w[j * NF + k] * Z[i - a + j][k]; }
      acc[o] += nb ? z / nb : 0; }
    const tv = [0, 0, 0, 0]; for (let i = 0; i < end - 1; i++) if (B[i].pos >= 0) tv[((B[i].idx - B[i].pos) % 4 + 4) % 4]++;
    const tt = Math.max(...tv); if (tt < (end - 1) / 2) continue;
    const truth = tv.indexOf(tt), o = acc.indexOf(Math.max(...acc));
    for (const c of Object.keys(cum)) if (end - 1 >= +c && end - 1 < +c + 4) { cum[c][2]++; if (o === truth) cum[c][0]++; else if ((o + 2) % 4 === truth) cum[c][1]++; }
  }
});
console.log('accumulo dopo N battiti:', Object.entries(cum).map(([c, [ok, h, n]]) => `${c}: ${(100 * ok / n).toFixed(0)}% (mezza ${(100 * h / n).toFixed(0)}%, n=${n})`).join('  '));

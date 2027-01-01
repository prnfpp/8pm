'use strict';
// Le correzioni raccolte con "Che genere è?" (js/correzioni.js): quante volte Otto aveva ragione, e quante ne avrebbe con i pesi di oggi.
// Uso: node tools/bench/generi/correzioni.js <file.json> [altri pesi.js]
const fs = require('fs'), path = require('path');
const [, , file, altri] = process.argv, P = require(altri ? path.resolve(altri) : '../../../js/generi-pesi.js');
const { passo, esempi } = JSON.parse(fs.readFileSync(file, 'utf8'));
function giudica(v) {      // come js/mente.js: i generi fini sommati nei 6 modi di ballare; la classica a parte, sopra la soglia del teatro
  const b = Buffer.from(v, 'base64'), z = P.b.map((q, c) => { for (let i = 0; i < b.length; i++) q += P.w[c][i] * b[i] * passo; return q; });
  const top = Math.max(...z), e = z.map(x => Math.exp(x - top)), sum = e.reduce((a, x) => a + x, 0), s = {};
  e.forEach((x, c) => { s[P.ballo[c]] = (s[P.ballo[c]] || 0) + x / sum; });
  return e[P.classi.indexOf('classica')] / sum > 0.4 ? 'classica' : Object.keys(s).reduce((a, k) => s[k] > s[a] ? k : a);
}
const canzoni = new Map(); for (const x of esempi) canzoni.set(x.canzone, [...(canzoni.get(x.canzone) || []), x]);
const tab = (titolo, righe) => {
  const g = [...new Set(righe.flat())].sort(), ok = righe.filter(([a, b]) => a === b).length;
  console.log(`\n${titolo}: giusti ${ok} su ${righe.length}\n${'scelto \\ sentito'.padEnd(18)}${g.map(k => k.slice(0, 11).padStart(12)).join('')}`);
  for (const r of g) if (righe.some(x => x[0] === r)) console.log(r.padEnd(18) + g.map(c => String(righe.filter(x => x[0] === r && x[1] === c).length).padStart(12)).join(''));
};
tab('Canzoni, dal vivo', [...canzoni.values()].map(l => [l[0].scelto, l[0].sentito || 'nessuno']));
tab('Esempi da 10 s, con questi pesi', esempi.map(x => [x.scelto, giudica(x.v)]));

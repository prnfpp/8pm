'use strict';
// Cambio di canzone e ritornelli per il video rap (js/rap.js), su brani interi e con js/ears.js senza modifiche.
// node canzoni.js <cartella di WAV interi, 16 bit> [parte] [parti]   (es. "0 4" ... "3 4" in parallelo; circa 25 s per brano)
// Per ogni brano: pause della musica dentro il brano, cambi di tempo e "return". Poi l'attacco: ultimo minuto + primo minuto del brano dopo.
const fs = require('fs'), path = require('path');
const { run, readWav } = require('../sim.js');
const [dir, parte = 0, parti = 1] = process.argv.slice(2), F = fs.readdirSync(dir).filter(f => f.endsWith('.wav')).sort();
async function ascolta(inp) {
  const ev = { return: [], tempo: [] }, pause = []; let last = 0;
  await run(inp, { hook: E => {
    for (const k in ev) E.on(k, () => ev[k].push(Math.round(E.vtime())));
    const tick = E.tick; E.tick = () => { tick(); const q = E.S.quietFor; if (q < last && last >= 0.6) pause.push(`${Math.round(E.vtime())}s (${last.toFixed(1)})`); last = q; };
  } });
  return `ritorni ${ev.return.join(' ') || '-'} | tempo ${ev.tempo.join(' ') || '-'} | pause ${pause.join(' ') || '-'}`;
}
(async () => {
  for (let i = +parte; i < F.length; i += +parti) {
    const a = readWav(path.join(dir, F[i])), b = readWav(path.join(dir, F[(i + 1) % F.length])), n = a.sr * 60, x = new Float32Array(2 * n);
    x.set(a.x.subarray(-n)); x.set(b.x.subarray(0, n), n);
    const intero = await ascolta(a);
    console.log(`${F[i]} ${Math.round(a.x.length / a.sr)} s: ${intero}\n  cambio a 60 s: ${await ascolta({ sr: a.sr, x })}`);
  }
})();

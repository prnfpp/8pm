'use strict';
// ---------------------------------------------------------------- il cielo segue l'ora vera
// Alba, mattino, pomeriggio, tramonto, sera, notte e si ricomincia, con la stessa ora dell'orologio.
// Alba e tramonto si spostano con le stagioni: è una stima per il nord Italia, sbaglia di qualche minuto.
// I mondi hanno al massimo 4 cieli disegnati (dawn, day, sunset, night): qui si sfuma dall'uno all'altro.
// Dove un cielo non esiste resta il più vicino: Luna sempre notte, fondale sempre uguale, città neon mai di giorno.
// Per provarlo: ?ora=19:30, anche insieme a ?minuto=1 (un giorno intero in 24 minuti).
function sole(d) {
  const y = d.getFullYear(), day = (Date.UTC(y, d.getMonth(), d.getDate()) - Date.UTC(y, 0, 1)) / 864e5;
  const winter = Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset());
  const noon = 12.25 + (winter - d.getTimezoneOffset()) / 60, half = (12.15 + 3.35 * Math.sin(2 * Math.PI * (day - 80) / 365)) / 2;
  return { rise: noon - half, noon, set: noon + half };
}
function creaCielo(d) {
  const { rise, noon, set } = sole(d), start = rise - 1, buio = Math.max(23, set + 2);
  let h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; if (h < start) h += 24;
  const fase = h < rise + 0.75 ? 'alba' : h < noon ? 'mattino' : h < set - 1 ? 'pomeriggio' : h < set + 0.5 ? 'tramonto' : h < buio ? 'sera' : 'notte';
  const time = { alba: 'dawn', mattino: 'day', pomeriggio: 'day', tramonto: 'sunset', sera: 'night', notte: 'night' }[fase];
  // punti fermi del cielo: [ora, cielo, un po' di quest'altro, quanto]
  const K = [[start, 'night'], [rise, 'dawn'], [rise + 1.5, 'day', 'dawn', 0.25], [noon, 'day'], [set - 1.5, 'day', 'sunset', 0.2], [set, 'sunset'], [set + 1, 'night', 'sunset', 0.35], [buio, 'night'], [start + 24, 'night']];
  let i = 0; while (i < K.length - 2 && h >= K[i + 1][0]) i++;
  const night = time === 'night';
  return {
    fase, time, a: K[i], b: K[i + 1], k: clamp((h - K[i][0]) / (K[i + 1][0] - K[i][0])),
    arco: clamp(night ? (h - set - 0.5) / (start + 24 - set - 0.5) : (h - rise - 0.75) / (set - 1.75 - rise)),   // strada fatta da sole o luna
    velo: night ? 0.28 + 0.17 * clamp((h - set - 0.5) / (buio - set - 0.5)) : 0,                                  // quanto è scura la notte
  };
}
const Cielo = {
  c: null, at: -1e9,
  now() { const t = performance.now(); if (!this.c || t - this.at > 500) { this.at = t; this.c = creaCielo(Hourglass.now()); } return this.c; },
  // il cielo disegnato più vicino a quello chiesto
  key(Wd, k) { return Wd.sky[k] ? k : k !== 'night' && Wd.sky.sunset ? 'sunset' : Object.keys(Wd.sky)[0]; },
  time(Wd) { return this.key(Wd, this.now().time); },
  // i due colori del cielo, in alto e all'orizzonte
  colori(Wd) {
    const C = this.now(), col = (k, i) => hexRGB(Wd.sky[this.key(Wd, k)][i]);
    const at = (K, i) => K[2] ? mixRGB(col(K[1], i), col(K[2], i), K[3]) : col(K[1], i);
    return [0, 1].map(i => mixRGB(at(C.a, i), at(C.b, i), C.k));
  },
};

'use strict';
// ---------------------------------------------------------------- orologio "strada": lo standby della cornice
// Ore e minuti in cifre bianche 8-bit su nero, sotto un attraversamento pedonale.
// A ogni minuto Otto e tre amici attraversano e cambiano le cifre quando ci passano sotto;
// allo scoccare dell'ora attraversa tutto il cast. Accanto, una clessidra che dura un'ora:
// si svuota minuto per minuto e allo scoccare dell'ora si capovolge.
const Hourglass = (() => {
  const FONT = {
    0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
    7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  };
  // font piccolo 3×5 per la scritta in basso
  const SMALL = { 8: '111101111101111', P: '110101110100100', M: '101111111101101', ' ': '000000000000000' };
  function text(g, s, x, y, col, k = 1) {
    s = String(s).toUpperCase(); g.fillStyle = col;
    for (let i = 0; i < s.length; i++) { const m = SMALL[s[i]] || SMALL[' ']; for (let p = 0; p < 15; p++) if (m[p] === '1') g.fillRect(x + (i * 4 + p % 3) * k, y + Math.floor(p / 3) * k, k, k); }
  }
  const textW = (s, k = 1) => (String(s).length * 4 - 1) * k;

  const q = new URLSearchParams(location.search);
  // ?minuto=5 accorcia il minuto a 5 secondi (e l'ora a 5 minuti), per vedere i cambi senza aspettare
  const fast = +(q.get('minuto') || 0);
  const t0 = Date.now();
  function now() { return fast ? new Date(t0 + (Date.now() - t0) * 60 / fast) : new Date(); }

  let clockT = 0, shown = null, prev = null, hourFlipT = -99, lastHour = -1;
  let parade = null;                 // chi sta attraversando

  function digits(d) { return String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0'); }

  function sync(instant) {
    const d = now(), s = digits(d);
    if (shown === null || instant) { shown = s; prev = s; lastHour = d.getHours(); return; }
    if (s !== shown) {
      prev = shown; shown = s;
      if (d.getHours() !== lastHour) { lastHour = d.getHours(); hourFlipT = clockT; }
      startParade(d.getMinutes() === 0);
    }
  }

  // ---------------- clessidra da un'ora
  // profilo del vetro: mezza larghezza (in celle) per riga, dall'alto; il collo è al centro
  const HG = [5, 5, 4, 4, 3, 2, 1, 0, 1, 2, 3, 4, 4, 5, 5];
  const HN = HG.length, NECK = 7;
  function hourglassCells(frac) {
    // frac: quanto della sabbia è già scesa (0 = inizio ora, 1 = ora finita)
    const top = [], bot = [];
    for (let r = 0; r < NECK; r++) for (let c = -HG[r] + 1; c < HG[r]; c++) top.push([r, c]);
    for (let r = HN - 1; r > NECK; r--) for (let c = -HG[r] + 1; c < HG[r]; c++) bot.push([r, c]);
    // sopra la sabbia sta in fondo, vicino al collo: si svuota dalla superficie; sotto si riempie dal fondo
    const order = (a, b) => b[0] - a[0] || Math.abs(a[1]) - Math.abs(b[1]);
    top.sort(order); bot.sort(order);
    const n = Math.min(top.length, bot.length), moved = Math.round(n * frac);
    const upper = top.slice(0, n - moved);
    return { glass: top.concat(bot), sand: upper.concat(bot.slice(0, moved)), n };
  }
  // disegna la clessidra centrata in (cx, cy), celle di lato k; dot(x, y, k, kind) disegna una cella
  function drawHourglass(g, cx, cy, k, dot, frameCol) {
    const d = now(), frac = (d.getMinutes() * 60 + d.getSeconds()) / 3600;
    const flip = clockT - hourFlipT < 0.9 ? Math.floor((clockT - hourFlipT) / 0.9 * 4) : -1;   // 4 scatti da 45°
    g.save(); g.translate(cx, cy);
    if (flip >= 0) g.rotate((flip + 1) * Math.PI / 4);
    const { glass, sand } = hourglassCells(flip >= 0 ? 1 : frac);
    const x0 = -k / 2, y0 = -HN * k / 2;
    for (const [r, c] of glass) dot(g, x0 + c * k, y0 + r * k, k, 'off');
    for (const [r, c] of sand) dot(g, x0 + c * k, y0 + r * k, k, 'on');
    // il filo di sabbia nel collo, che scende a scatti
    if (flip < 0 && frac < 0.999) { const s = Math.floor(clockT * 6) % 3; dot(g, x0, y0 + NECK * k, k, s === 0 ? 'on' : 'off'); for (let r = NECK + 1; r < NECK + 4; r++) if ((r + s) % 3 === 0) dot(g, x0, y0 + r * k, k, 'stream'); }
    g.fillStyle = frameCol; g.fillRect(-6 * k, y0 - k, 12 * k, k); g.fillRect(-6 * k, y0 + HN * k, 12 * k, k);
    g.restore();
  }

  const cv = document.createElement('canvas'); cv.width = 24; cv.height = 30;
  const cg = cv.getContext('2d');
  function startParade(hour) {
    const ids = typeof CAST !== 'undefined' ? Object.keys(CAST) : [];
    const pickN = hour ? ids : ids.sort(() => Math.random() - 0.5).slice(0, 3);
    parade = { t0: clockT, who: [null, ...pickN] };   // null = Otto, in testa
  }
  function renderStrada(g) {
    g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
    const C = 6, DW = 5 * C, gap = C, colW = 3 * C, total = 4 * DW + 2 * gap + colW + 34;
    const X0 = Math.round((W - total) / 2), Y0 = 16;
    const xs = [X0, X0 + DW + gap, X0 + 2 * DW + gap + colW, X0 + 3 * DW + 2 * gap + colW];
    // la parata: chi è in testa cambia le cifre quando ci passa sotto
    const SPEED = 46, SP = 30;
    let leadX = -999;
    if (parade) { leadX = -20 + (clockT - parade.t0) * SPEED; if (leadX - (parade.who.length - 1) * SP > W + 30) parade = null; }
    for (let i = 0; i < 4; i++) {
      const dg = parade && leadX < xs[i] + DW / 2 ? prev[i] : shown[i], f = FONT[dg];
      g.fillStyle = '#ffffff';
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (f[r][c] === '1') g.fillRect(xs[i] + c * C, Y0 + r * C, C, C);
    }
    const cx = X0 + 2 * DW + gap + C; g.fillStyle = '#ffffff'; g.fillRect(cx, Y0 + 2 * C, C, C); g.fillRect(cx, Y0 + 4 * C, C, C);
    drawHourglass(g, X0 + total - 10, Y0 + 3.5 * C, 3, (g2, x, y, kk, kind) => {
      if (kind === 'off') { g2.fillStyle = '#262626'; g2.fillRect(x, y, kk, kk); }
      else { g2.fillStyle = kind === 'stream' ? '#bbbbbb' : '#ffffff'; g2.fillRect(x, y, kk, kk); }
    }, '#777777');
    // strisce pedonali in prospettiva
    const top = 128, bot = 162;
    for (let i = 0; i < 6; i++) {
      const xt = 34 + i * 46, xb = 14 + i * 52;
      g.fillStyle = '#ffffff';
      for (let y = top; y < bot; y++) { const u = (y - top) / (bot - top), x = lerp(xt, xb, u), w = lerp(30, 38, u); g.fillRect(Math.round(x), y, Math.round(w), 1); }
    }
    // a ogni minuto Otto e tre amici attraversano; allo scoccare dell'ora tutto il cast
    if (parade && typeof drawChar === 'function') parade.who.forEach((id, k) => {
      const x = leadX - k * SP; if (x < -30 || x > W + 30) return;
      const ph = ((clockT - parade.t0) * 2.2 + k * 0.5) % 1, step = ph < 0.5;
      const pose = { a: [step ? 'down' : 'swing', step ? 'swing' : 'down'], l: step ? 'wide' : 'stand', h: ph < 0.15 ? 'nod' : '', happy: true };
      const look = id ? CAST[id].look : Game.look;
      cg.clearRect(0, 0, 24, 30); drawChar(cg, 12 - 3, 26, pose, look, clockT);
      g.imageSmoothingEnabled = false; g.drawImage(cv, Math.round(x - 24), top - 52 + 2, 48, 60);
    });
    const label = '8 PM';
    text(g, label, (W - textW(label, 2)) / 2, 170, '#ffffff', 2);
  }

  function update(dt) { clockT += dt; sync(false); }
  function render(g) {
    if (shown === null) sync(true);
    g.save();
    renderStrada(g);
    g.restore();
  }

  return { sync, update, render, reset() { shown = null; parade = null; }, startParade };
})();

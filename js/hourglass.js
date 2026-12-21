'use strict';
// ---------------------------------------------------------------- orologio: lo standby della cornice
// Tre stili (tasto O per cambiarli, oppure ?orologio=led|arcade|strada), tutti con la stessa regola:
// ore e minuti grandi e leggibili, e accanto una clessidra che dura un'ora. Si svuota minuto per minuto
// e allo scoccare dell'ora si capovolge.
// - led: matrice di LED come un tabellone, i punti spenti si intravedono; il minuto nuovo si accende con una passata.
// - arcade: cifre gialle con ombra magenta su un cielo di stelle, punteggi in alto, "INSERISCI MUSICA" che lampeggia piano.
// - strada: cifre bianche e un attraversamento pedonale; a ogni minuto Otto e gli amici attraversano e cambiano le cifre.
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
  // font piccolo 3×5 per le scritte
  const SMALL = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100',
    G: '011100101101011', H: '101101111101101', I: '111010010010111', L: '100100100100111', M: '101111111101101', N: '110101101101101',
    O: '010101101101010', P: '110101110100100', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111',
    V: '101101101101010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
    4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110',
    ' ': '000000000000000', '-': '000000111000000', ':': '000010000010000', '.': '000000000000010',
  };
  function text(g, s, x, y, col, k = 1) {
    s = String(s).toUpperCase(); g.fillStyle = col;
    for (let i = 0; i < s.length; i++) { const m = SMALL[s[i]] || SMALL[' ']; for (let p = 0; p < 15; p++) if (m[p] === '1') g.fillRect(x + (i * 4 + p % 3) * k, y + Math.floor(p / 3) * k, k, k); }
  }
  const textW = (s, k = 1) => (String(s).length * 4 - 1) * k;

  const STYLES = ['led', 'arcade', 'strada'];
  const q = new URLSearchParams(location.search);
  let style = STYLES.includes(q.get('orologio')) ? q.get('orologio') : (() => { try { return STYLES.includes(localStorage.getItem('otto.orologio')) ? localStorage.getItem('otto.orologio') : 'led'; } catch (e) { return 'led'; } })();

  // ?minuto=5 accorcia il minuto a 5 secondi (e l'ora a 5 minuti), per vedere i cambi senza aspettare
  const fast = +(q.get('minuto') || 0);
  const t0 = Date.now();
  function now() { return fast ? new Date(t0 + (Date.now() - t0) * 60 / fast) : new Date(); }

  let clockT = 0, shown = null, prev = null, changeT = -99, hourFlipT = -99, lastHour = -1;
  const cellOn = [];                 // led: luminosità di ogni cella delle 4 cifre
  let parade = null;                 // strada: chi sta attraversando

  // ---------------- giornata: monete e balli di oggi, record (per l'arcade)
  const Stats = {
    d: (() => { try { return JSON.parse(localStorage.getItem('otto.oggi') || 'null'); } catch (e) { return null; } })(),
    seenCoins: 0,
    day() { const n = new Date(); return `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`; },
    get() {
      const day = this.day();
      if (!this.d || this.d.day !== day) this.d = { day, monete: 0, balli: 0, record: Math.max(this.d ? this.d.record || 0 : 0, this.d ? this.d.balli || 0 : 0) };
      if (typeof Game !== 'undefined' && Game.collected > this.seenCoins) { this.d.monete += Game.collected - this.seenCoins; this.seenCoins = Game.collected; this.save(); }
      return this.d;
    },
    dance() { const d = this.get(); d.balli++; d.record = Math.max(d.record, d.balli); this.save(); },
    save() { try { localStorage.setItem('otto.oggi', JSON.stringify(this.d)); } catch (e) {} },
  };

  function digits(d) { return String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0'); }

  function sync(instant) {
    const d = now(), s = digits(d);
    if (shown === null || instant) { shown = s; prev = s; for (let i = 0; i < 4 * 35; i++) cellOn[i] = FONT[s[Math.floor(i / 35)]][Math.floor(i % 35 / 5)][i % 5] === '1' ? 1 : 0; lastHour = d.getHours(); return; }
    if (s !== shown) {
      prev = shown; shown = s; changeT = clockT;
      if (d.getHours() !== lastHour) { lastHour = d.getHours(); hourFlipT = clockT; }
      if (style === 'strada') startParade(d.getMinutes() === 0);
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
  function drawHourglass(g, cx, cy, k, dot, frameCol, streamCol) {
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

  // ---------------------------------------------------------------- stile LED
  function renderLed(g) {
    g.fillStyle = '#050507'; g.fillRect(0, 0, W, H);
    const C = 7, D = 5;                          // passo della cella e lato del LED
    const DW = 5 * C, gap = C, colW = 3 * C;
    const total = 4 * DW + 2 * gap + colW + 40;
    const X0 = Math.round((W - total) / 2), Y0 = 68;
    const xs = [X0, X0 + DW + gap, X0 + 2 * DW + gap + colW, X0 + 3 * DW + 2 * gap + colW];
    const led = (x, y, b) => {
      // spento: grigio scuro; acceso: bianco con alone
      if (b < 0.05) { g.fillStyle = '#16161b'; g.fillRect(x, y, D, D); return; }
      g.globalAlpha = 0.18 * b; g.fillStyle = '#ffffff'; g.fillRect(x - 1, y - 1, D + 2, D + 2); g.globalAlpha = 1;
      g.fillStyle = mixHex('#16161b', '#f6f6f2', b); g.fillRect(x, y, D, D);
      g.fillStyle = '#050507'; g.fillRect(x, y, 1, 1); g.fillRect(x + D - 1, y, 1, 1); g.fillRect(x, y + D - 1, 1, 1); g.fillRect(x + D - 1, y + D - 1, 1, 1);
    };
    // il minuto nuovo si accende con una passata da sinistra: ogni colonna un attimo dopo
    for (let i = 0; i < 4; i++) {
      const f = FONT[shown[i]];
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
        const idx = i * 35 + r * 5 + c, target = f[r][c] === '1' ? 1 : 0;
        const delay = ((i * 5 + c) * 0.035 + r * 0.01);
        if (clockT - changeT > delay) cellOn[idx] += (target - cellOn[idx]) * 0.35;
        led(xs[i] + c * C, Y0 + r * C, cellOn[idx]);
      }
    }
    const cx = X0 + 2 * DW + gap + C;
    led(cx, Y0 + 2 * C, 1); led(cx, Y0 + 4 * C, 1);
    // data in piccolo, sopra a sinistra, fatta di mini LED
    const d = now(), DAYS = ['DOM', 'LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB'];
    text(g, `${DAYS[d.getDay()]} ${d.getDate()}`, X0, Y0 - 18, '#8a8a90', 2);
    drawHourglass(g, X0 + total - 12, Y0 + 3.5 * C, 4, (g2, x, y, k, kind) => {
      g2.fillStyle = kind === 'off' ? '#16161b' : kind === 'stream' ? '#9a9a9a' : '#f6f6f2'; g2.fillRect(x, y, k - 1, k - 1);
    }, '#2a2a32');
  }

  // ---------------------------------------------------------------- stile arcade
  const STARS = Array.from({ length: 60 }, (_, i) => [(i * 97) % W, (i * 53) % H, i % 3]);
  function renderArcade(g) {
    g.fillStyle = '#101028'; g.fillRect(0, 0, W, H);
    for (const [x, y, k] of STARS) { g.fillStyle = k === 0 && Math.sin(clockT * 2 + x) > 0.6 ? '#ffffff' : '#6a6a9a'; g.fillRect(x, y, 1, 1); }
    const s = Stats.get();
    const hud = (lab, val, x, col) => { text(g, lab, x - textW(lab, 2) / 2, 8, col, 2); text(g, val, x - textW(val, 2) / 2, 22, '#ffffff', 2); };
    hud('MONETE', s.monete, 46, '#4fd8ff'); hud('RECORD', s.record, 160, '#ff4fa3'); hud('BALLI', s.balli, 274, '#4fd8ff');
    // cifre: giallo con ombra magenta e un riflesso bianco in alto
    const C = 6, DW = 5 * C, gap = C, colW = 3 * C, total = 4 * DW + 2 * gap + colW + 34;
    const X0 = Math.round((W - total) / 2), Y0 = 52;
    const xs = [X0, X0 + DW + gap, X0 + 2 * DW + gap + colW, X0 + 3 * DW + 2 * gap + colW];
    const k = clockT - changeT;
    for (let i = 0; i < 4; i++) {
      // la cifra nuova cade dall'alto a scatti, la vecchia esce sotto
      const changed = prev[i] !== shown[i] && k < 0.5, u = Math.min(1, k / 0.5), step = Math.floor(u * 7) * C;
      const draw = (dg, dy) => {
        const f = FONT[dg];
        for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (f[r][c] === '1') {
          const y = Y0 + r * C + dy; if (y < Y0 - 1 || y > Y0 + 7 * C) continue;
          g.fillStyle = '#d4207a'; g.fillRect(xs[i] + c * C + 2, y + 2, C, C);
          g.fillStyle = '#ffe14d'; g.fillRect(xs[i] + c * C, y, C, C);
          g.fillStyle = (r === 0 || f[r - 1][c] === '0') ? '#fff7c0' : '#ffe14d'; g.fillRect(xs[i] + c * C, y, C, 1);
        }
      };
      if (changed) { draw(prev[i], step); draw(shown[i], step - 7 * C); } else draw(shown[i], 0);
    }
    const cx = X0 + 2 * DW + gap + C;
    for (const y of [Y0 + 2 * C, Y0 + 4 * C]) { g.fillStyle = '#d4207a'; g.fillRect(cx + 2, y + 2, C, C); g.fillStyle = '#ffe14d'; g.fillRect(cx, y, C, C); }
    drawHourglass(g, X0 + total - 10, Y0 + 3.5 * C, 3, (g2, x, y, kk, kind) => {
      if (kind === 'off') { g2.fillStyle = '#23234a'; g2.fillRect(x, y, kk, kk); }
      else { g2.fillStyle = kind === 'stream' ? '#ffb0d8' : '#ffe14d'; g2.fillRect(x, y, kk, kk); }
    }, '#d4207a');
    // lampeggio lento (1 volta al secondo): ben sotto le soglie di fotosensibilità
    if (Math.floor(clockT) % 2 === 0) { const m = 'INSERISCI MUSICA'; text(g, m, (W - textW(m, 2)) / 2, 140, '#ffffff', 2); }
  }

  // ---------------------------------------------------------------- stile strada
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

  function mixHex(a, b, u) { const A = hexRGB(a), B = hexRGB(b); return rgbStr(mixRGB(A, B, u)); }

  function update(dt) { clockT += dt; sync(false); }
  function render(g) {
    if (shown === null) sync(true);
    g.save();
    if (style === 'arcade') renderArcade(g); else if (style === 'strada') renderStrada(g); else renderLed(g);
    g.restore();
  }
  function setStyle(s) { style = s; parade = null; try { localStorage.setItem('otto.orologio', s); } catch (e) {} }
  function cycle() { setStyle(STYLES[(STYLES.indexOf(style) + 1) % STYLES.length]); }

  return { sync, update, render, reset() { shown = null; parade = null; }, cycle, setStyle, get style() { return style; }, Stats, STYLES, startParade };
})();

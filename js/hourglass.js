'use strict';
// ---------------------------------------------------------------- orologio a sabbia: lo standby della cornice
// L'ora è scritta con un font 8-bit grande e leggibile, fatto di granelli di sabbia.
// Quando cambia il minuto le cifre vecchie si sbriciolano e cadono sul fondo,
// e la sabbia nuova scende dall'alto e riempie le cifre nuove dal basso verso l'alto.
const Hourglass = (() => {
  const FONT = {
    0: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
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
  const G = 2;                 // lato di un granello in pixel del canvas
  const SUB = 4;               // granelli per lato di un pixel del font
  const FP = G * SUB;          // pixel del font = 8 px
  const DW = 5 * FP, DH = 7 * FP;
  const GAP = FP, COLON_GAP = 12;
  const TOTAL = 4 * DW + 2 * GAP + 2 * COLON_GAP + FP;
  const X0 = Math.round((W - TOTAL) / 2), Y0 = Math.round((H - DH) / 2) - 6;
  const SLOT_X = [X0, X0 + DW + GAP, X0 + 2 * DW + GAP + 2 * COLON_GAP + FP, X0 + 3 * DW + 2 * GAP + 2 * COLON_GAP + FP];
  const COLON_X = X0 + 2 * DW + GAP + COLON_GAP;
  const FLOOR = H - 4;
  const SAND = ['#ffcc3d', '#f7bd2f', '#ffd966', '#eeb12c', '#ffe08a'];
  const BG = '#0d0b1a';

  // ?minuto=5 accorcia il minuto a 5 secondi, per vedere la sabbia senza aspettare
  const fast = +(new URLSearchParams(location.search).get('minuto') || 0);
  const t0 = Date.now();
  function now() {
    if (!fast) return new Date();
    const steps = Math.floor((Date.now() - t0) / 1000 / fast);
    return new Date(t0 + steps * 60000);
  }

  let shown = ['', '', '', ''];          // cifre già sullo schermo (o in arrivo)
  let grains = [];                        // granelli: fermi nelle cifre, in caduta, o nel mucchio
  const heap = new Float32Array(Math.ceil(W / G));   // mucchio sul fondo, altezza per colonna in granelli
  let heapSink = 0, lastFall = -99, clockT = 0;

  function targets(digit, slot) {
    const out = [], f = FONT[digit], x0 = SLOT_X[slot];
    for (let fy = 6; fy >= 0; fy--)                     // dal basso verso l'alto: la sabbia riempie come in uno stampo
      for (let gy = SUB - 1; gy >= 0; gy--)
        for (let fx = 0; fx < 5; fx++) if (f[fy][fx] === '1')
          for (let gx = 0; gx < SUB; gx++) out.push([x0 + (fx * SUB + gx) * G, Y0 + (fy * SUB + gy) * G]);
    return out;
  }

  function setDigit(slot, digit, instant) {
    // le cifre vecchie si sbriciolano: prima le righe in basso, con un po' di disordine
    for (const p of grains) if (p.slot === slot && p.state !== 'drop') {
      p.state = 'drop'; p.vy = 0; p.vx = rnd(-8, 8);
      p.delay = (Y0 + DH - p.y) / DH * 0.35 + rnd(0, 0.25);
    }
    const tg = targets(digit, slot), n = tg.length;
    const sx = SLOT_X[slot] + DW / 2;
    tg.forEach(([tx, ty], i) => {
      const col = SAND[(tx * 7 + ty * 13) % SAND.length];
      if (instant) { grains.push({ slot, state: 'set', x: tx, y: ty, tx, ty, col }); return; }
      // la sabbia nuova cade in un filo sottile e si allarga solo vicino al punto d'arrivo
      grains.push({ slot, state: 'pour', x: sx + rnd(-3, 3), y: -rnd(2, 10), sx: sx + rnd(-3, 3), tx, ty, vy: rnd(10, 30), col,
        delay: 0.45 + (i / n) * 2.2 + rnd(0, 0.08) });
    });
    shown[slot] = digit;
  }

  function sync(instant) {
    const d = now(), s = String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
    let changed = false;
    for (let i = 0; i < 4; i++) if (shown[i] !== s[i]) { setDigit(i, s[i], instant); changed = true; }
    if (changed && !instant) { lastFall = clockT; heapSink = 0; }
  }

  function update(dt) {
    clockT += dt;
    sync(false);
    const keep = [];
    for (const p of grains) {
      if (p.state === 'set') { keep.push(p); continue; }
      if (p.delay > 0) { p.delay -= dt; keep.push(p); continue; }
      p.vy += 320 * dt;
      if (p.state === 'pour') {
        p.y += p.vy * dt;
        const near = clamp((p.y - (p.ty - 14)) / 14);
        p.x = lerp(p.sx, p.tx, near * near);
        if (p.y >= p.ty) { p.y = p.ty; p.x = p.tx; p.state = 'set'; }
        keep.push(p);
      } else {
        p.y += p.vy * dt; p.x += p.vx * dt;
        const c = clamp(Math.floor(p.x / G), 0, heap.length - 1);
        if (p.y >= FLOOR - heap[c] * G) {
          // il granello si posa sul mucchio; se la colonna è più alta delle vicine scivola di lato
          let cc = c;
          for (let k = 0; k < 3; k++) {
            const l = Math.max(0, cc - 1), r = Math.min(heap.length - 1, cc + 1);
            if (heap[l] < heap[cc] - 1 && heap[l] <= heap[r]) cc = l; else if (heap[r] < heap[cc] - 1) cc = r; else break;
          }
          heap[cc] += 1;
        } else keep.push(p);
      }
    }
    grains = keep;
    // finita la caduta, il mucchio sul fondo scivola via piano piano
    if (clockT - lastFall > 5) {
      heapSink += dt * 3;
      if (heapSink >= 1) { heapSink = 0; for (let i = 0; i < heap.length; i++) heap[i] = Math.max(0, heap[i] - 1); }
    }
  }

  function render(g) {
    rect(g, 0, 0, W, H, BG);
    // due punti che respirano piano (niente lampeggi)
    const ms = now().getMilliseconds(), a = 0.55 + 0.45 * Math.cos((fast ? clockT : ms / 1000) * Math.PI * 2) ** 2;
    g.globalAlpha = a;
    rect(g, COLON_X, Y0 + 2 * FP, FP, FP, SAND[0]);
    rect(g, COLON_X, Y0 + 4 * FP, FP, FP, SAND[0]);
    g.globalAlpha = 1;
    for (const p of grains) if (p.delay == null || p.delay <= 0 || p.state === 'drop') rect(g, Math.round(p.x), Math.round(p.y), G, G, p.col);
    for (let i = 0; i < heap.length; i++) if (heap[i] > 0) {
      const h = Math.ceil(heap[i]) * G;
      rect(g, i * G, FLOOR - h + G, G, h, SAND[(i * 3) % SAND.length]);
    }
  }

  return { sync, update, render, reset() { shown = ['', '', '', '']; grains = []; heap.fill(0); } };
})();

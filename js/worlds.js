'use strict';
// ---------------------------------------------------------------- mondi
// Ogni mondo: cielo per ora del giorno, 3 strati in parallasse + terreno, oggetti, eventi, attività, uscite (veicoli).
const WORLDS = {};
const defWorld = (id, d) => { d.id = id; WORLDS[id] = d; };

// ---- primitive di disegno
function rect(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function tri(g, cx, top, base, half, col) { g.fillStyle = col; const h = base - top; for (let y = 0; y < h; y++) { const w = Math.round((y + 1) / h * half); g.fillRect(Math.round(cx - w), Math.round(top + y), 2 * w + 1, 1); } }
function disc(g, cx, cy, r, col) { g.fillStyle = col; for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y)); g.fillRect(Math.round(cx - w), Math.round(cy + y), 2 * w + 1, 1); } }
function glowRect(c, x, y, w, h, col) { c.glow.push([x, y + c.dy, w, h, col]); }
function genH(r, base, waves) { const a = new Float32Array(640); const ph = waves.map(() => r() * 6.283); for (let i = 0; i < 640; i++) { const x = i / 640 * 6.283; let v = base; waves.forEach(([f, amp], k) => v += amp * Math.sin(x * f + ph[k])); a[i] = Math.max(0, v); } return a; }
function peaks(r, base, n, hmin, hmax) { const a = new Float32Array(640).fill(base); for (let k = 0; k < n; k++) { const cx = r() * 640, h = hmin + r() * (hmax - hmin), w = h * (1.1 + r()); for (let i = 0; i < 640; i++) { let d = Math.abs(i - cx); d = Math.min(d, 640 - d); const v = base + h * (1 - d / w); if (v > a[i]) a[i] = v; } } return a; }
function ridge(g, col, baseY, hs, off, step = 2) { g.fillStyle = col; for (let x = 0; x < W; x += step) { const h = hs[wrap(Math.floor(x + off), 640)]; g.fillRect(x, Math.round(baseY - h), step, Math.round(h) + H); } }
const hAt = (hs, off, x) => hs[wrap(Math.floor(x + off), 640)];
function each(list, off, period, fn) { for (const it of list) { let x = wrap(it.x - off, period); if (x > W + 60) x -= period; if (x < -90 || x > W + 60) continue; fn(it, Math.round(x)); } }
function makeBuildings(r, period, wmin, wmax, hmin, hmax, cols) { const out = []; for (let x = 0; x < period;) { const w = Math.round(wmin + r() * (wmax - wmin)); out.push({ x, w, h: Math.round(hmin + r() * (hmax - hmin)), col: cols[Math.floor(r() * cols.length)], id: out.length }); x += w + Math.floor(r() * 4); } return out; }
function makeSegments(r, period, lmin, lmax, gmin, gmax) { const out = []; for (let x = 0; x < period - lmin;) { const len = Math.round(lmin + r() * (lmax - lmin)); out.push({ x, len }); x += len + Math.round(gmin + r() * (gmax - gmin)); } return out; }
function spaced(r, period, gmin, gmax) { const out = []; for (let x = r() * gmin; x < period; x += gmin + r() * (gmax - gmin)) out.push({ x, v: r(), id: out.length }); return out; }
function windows(g, c, x, top, w, bottom, base, litCol, seed, every = 4) {
  for (let wy = top + 4; wy < bottom - 3; wy += 6) for (let wx = x + 2; wx < x + w - 2; wx += every) {
    rect(g, wx, wy, 2, 3, base);
    if (c.night && ((wx * 7 + wy * 13 + seed * 5 + (c.beat >> 2)) % 5) < 2) glowRect(c, wx, wy, 2, 3, litCol);
  }
}
function pine(g, x, base, h, col) { for (let i = 0; i < 3; i++) { const w = Math.round(h * 0.35) - i * 2, y = base - h + i * Math.round(h / 4); tri(g, x, y, y + Math.round(h / 2.2), Math.max(2, w), col); } rect(g, x - 1, base - 4, 2, 4, '#3a2a1a'); }
function palm(g, x, base, h, sway) {
  for (let i = 0; i < h; i += 2) rect(g, x + Math.round(Math.sin(i / h * 1.4) * 4), base - i, 3, 2, i % 4 ? '#8a6a3a' : '#a0804a');
  const tx = x + Math.round(Math.sin(1.4) * 4) + 1, ty = base - h;
  for (const [dx, dy] of [[-1, 0], [1, 0], [-0.7, 0.6], [0.7, 0.6], [0, -0.6]]) for (let k = 1; k <= 7; k++) rect(g, tx + dx * k * 1.6 + (k > 4 ? sway : 0), ty + dy * k * 1.2 + (k > 3 ? (k - 3) * 0.8 : 0), 2, 2, '#2f8a3f');
  disc(g, tx, ty + 1, 1, '#6a4a2a');
}
function cactus(g, x, base, h) { rect(g, x, base - h, 4, h, '#3f8a3f'); rect(g, x + 1, base - h, 1, h, '#5fae4f'); rect(g, x - 4, base - h * 0.6, 4, 2, '#3f8a3f'); rect(g, x - 4, base - h * 0.85, 2, h * 0.25, '#3f8a3f'); rect(g, x + 4, base - h * 0.5, 3, 2, '#3f8a3f'); rect(g, x + 5, base - h * 0.75, 2, h * 0.25, '#3f8a3f'); }

const SKY_STARS = Array.from({ length: 60 }, (_, i) => ({ x: (i * 97) % W, y: (i * 53) % 110, k: i % 5 }));
function stars(g, c, dim = 1) { for (const s of SKY_STARS) { const on = (s.k + c.beat) % 5 !== 0; g.fillStyle = on ? `rgba(255,255,255,${0.9 * dim})` : `rgba(160,160,200,${0.6 * dim})`; g.fillRect(s.x, s.y, 1, 1); } }
function defaultBody(g, c) {
  const p = Math.round(c.pulse * 2);
  if (c.time === 'night') { disc(g, 252, 30, 8 + p, '#f4f0d0'); rect(g, 249, 27, 2, 2, '#d8d2b0'); rect(g, 254, 33, 2, 1, '#d8d2b0'); }
  else if (c.time === 'sunset') disc(g, 250, GROUND - 52, 14 + p, '#ffb060');
  else if (c.time === 'dawn') disc(g, 64, GROUND - 46, 12 + p, '#ffd0a0');
  else disc(g, 252, 30, 11 + p, '#fff3a0');
}
function clouds(g, c, col = 'rgba(255,255,255,0.85)') { const off = c.s * 0.05 + c.t * 3; for (let i = 0; i < 5; i++) { const x = wrap(i * 140 - off, 700) - 60, y = 14 + (i * 17) % 40, w = 18 + (i * 7) % 16; rect(g, x, y, w, 4, col); rect(g, x + 4, y - 3, w - 8, 3, col); } }

// ---------------------------------------------------------------- Bologna
defWorld('bologna', {
  name: 'Bologna', sub: ['sotto le Due Torri', 'tra i portici', 'con vista su San Luca', 'tra i tetti rossi'],
  times: ['day', 'sunset', 'night', 'dawn'], weathers: ['clear', 'clear', 'rain'],
  sky: { day: ['#6fb0e8', '#f6e3c0'], sunset: ['#3b4a8a', '#f59a5a'], night: ['#0b0e2a', '#2a2a5a'], dawn: ['#8a8ac8', '#ffc8a0'] },
  climb: 'brick', climbName: 'Torre degli Asinelli: 498 gradini!',
  build: r => ({ hills: genH(r, 20, [[2, 8], [5, 4], [9, 2]]), bld: makeBuildings(r, 640, 10, 22, 16, 40, ['#c8643c', '#d9824a', '#b84a32', '#e0a060', '#cf7a4a']), porti: makeSegments(r, 960, 140, 260, 50, 140) }),
  far(g, c) {
    const off = c.s * 0.06, L = c.L;
    ridge(g, '#7a9a6a', GROUND - 40, L.hills, off);
    each([{ x: 210 }], off, 640, (it, x) => {
      const y = Math.round(GROUND - 40 - hAt(L.hills, off, x));
      rect(g, x - 7, y - 6, 14, 6, '#e8c89a'); disc(g, x, y - 7, 4, '#e8c89a'); rect(g, x - 1, y - 13, 2, 3, '#e8c89a'); rect(g, x + 6, y - 11, 2, 5, '#e8c89a');
      for (let k = 1; k < 28; k++) { const px = x - 8 - k * 3; rect(g, px, Math.round(GROUND - 40 - hAt(L.hills, off, px)) - 2, 2, 2, '#d8a878'); }
    });
  },
  mid(g, c) {
    const off = c.s * 0.3;
    each(c.L.bld, off, 640, (b, x) => { const top = GROUND - 12 - b.h; rect(g, x, top, b.w, b.h + 12, b.col); rect(g, x - 1, top - 2, b.w + 2, 2, shade(b.col, 0.7)); windows(g, c, x, top, b.w, GROUND - 12, '#4a6a3a', '#ffd36b', b.id); });
    each([{ x: 330 }], off, 640, (it, x) => {
      const base = GROUND - 12, hA = 96, hG = 52;
      rect(g, x, base - hA, 7, hA + 12, '#a86a42'); rect(g, x - 1, base - hA - 3, 9, 3, '#8a5232');
      for (let k = 0; k < 3; k++) rect(g, x - 1 + k * 4, base - hA - 5, 2, 2, '#8a5232');
      rect(g, x + 2, base - hA - 10, 3, 5, '#8a5232');
      for (let wy = base - hA + 8; wy < base - 10; wy += 14) rect(g, x + 3, wy, 1, 2, '#3a2010');
      for (let y = 0; y < hG; y++) rect(g, x + 13 + Math.floor(y / 9), base - y, 7, 1, '#b07a52');
      rect(g, x + 13 + Math.floor(hG / 9), base - hG - 2, 7, 2, '#8a5232');
      if (c.night) glowRect(c, x + 3, base - hA - 9, 1, 1, '#ff4a4a');
    });
  },
  near(g, c) {
    const off = c.s * 0.85;
    each(c.L.porti, off, 960, (sg, x) => {
      const len = sg.len, top = GROUND - 36;
      rect(g, x, top + 5, len, 31, '#d9986a');
      for (let sx = x + 6; sx < x + len - 10; sx += 16) { rect(g, sx, top + 14, 8, 22, '#7a4a2a'); if (c.night) glowRect(c, sx + 1, top + 15, 6, 8, '#ffcf7a'); else rect(g, sx + 1, top + 15, 6, 8, '#9fc8d8'); }
      rect(g, x, top, len, 5, '#c0603a'); rect(g, x, top, len, 1, '#8a3a22');
      for (let px = x; px <= x + len - 3; px += 16) { rect(g, px, top + 5, 3, 31, '#ecb27a'); if (px + 16 <= x + len) { rect(g, px + 3, top + 5, 13, 2, '#ecb27a'); rect(g, px + 3, top + 7, 2, 2, '#ecb27a'); rect(g, px + 14, top + 7, 2, 2, '#ecb27a'); } }
      if (c.night) for (let lx = x + 10; lx < x + len; lx += 32) glowRect(c, lx, top + 7, 2, 2, '#ffe08a');
    });
  },
  ground(g, c) { rect(g, 0, GROUND, W, H - GROUND, '#b29a82'); const off = wrap(c.s, 12); for (let y = GROUND + 3; y < H; y += 4) { rect(g, 0, y, W, 1, '#9a846e'); for (let x = -off + ((y >> 2) % 2) * 6; x < W; x += 12) rect(g, x, y - 3, 1, 3, '#9a846e'); } rect(g, 0, GROUND, W, 2, '#8a745e'); },
  item: 'tortellino', hazards: ['bike', 'cone', 'bench'], events: ['pigeons', 'bikeBy', 'balloonFar', 'birds', 'planeFar', 'tortelliniRain'],
  acts: ['stroll', 'stroll', 'climb', 'rest:gelato', 'skate'],
  exits: [{ via: 'plane', to: ['newyork', 'deserto', 'spiaggia'] }, { via: 'train', to: ['montagna'] }, { via: 'tunnel', to: ['neon'] }, { via: 'balloon', to: ['montagna', 'giungla'] }],
});

// ---------------------------------------------------------------- New York
defWorld('newyork', {
  name: 'New York', sub: ['la città che non dorme', 'tra i grattacieli', 'a Manhattan', 'giro in centro'],
  times: ['day', 'sunset', 'night', 'night'], weathers: ['clear', 'clear', 'rain'],
  sky: { day: ['#6fa8dc', '#cfe2f3'], sunset: ['#2a3a7a', '#ff9a6a'], night: ['#05060f', '#1a1f3a'], dawn: ['#7a8ab8', '#ffc0a0'] },
  climb: 'glass', climbName: 'Su per il grattacielo!',
  build: r => ({ sky1: makeBuildings(r, 640, 9, 20, 48, 112, ['#4a5a7a', '#56688a', '#3e4c68', '#5e6e8e']), bro: makeBuildings(r, 640, 18, 30, 22, 42, ['#8a4a3a', '#7a3e30', '#9a5a44']), lamps: spaced(r, 640, 70, 110) }),
  far(g, c) {
    const off = c.s * 0.08;
    each(c.L.sky1, off, 640, (b, x) => { const top = GROUND - 14 - b.h; rect(g, x, top, b.w, b.h + 14, b.col); windows(g, c, x, top, b.w, GROUND - 14, shade(b.col, 0.8), '#ffe9a0', b.id, 3); });
    each([{ x: 260 }], off, 640, (it, x) => { const b = GROUND - 14; rect(g, x, b - 120, 12, 120, '#6a7a9a'); rect(g, x + 2, b - 128, 8, 8, '#6a7a9a'); rect(g, x + 4, b - 134, 4, 6, '#6a7a9a'); rect(g, x + 5, b - 148, 2, 14, '#8a9aba'); if (c.night) glowRect(c, x + 5, b - 149, 2, 2, '#ff4a4a'); });
  },
  mid(g, c) {
    const off = c.s * 0.35;
    each(c.L.bro, off, 640, (b, x) => {
      const top = GROUND - 8 - b.h; rect(g, x, top, b.w, b.h + 8, b.col); rect(g, x, top, b.w, 2, shade(b.col, 0.7));
      windows(g, c, x, top, b.w, GROUND - 8, '#2a1a1a', '#ffcf7a', b.id + 9);
      for (let y = top + 8; y < GROUND - 10; y += 6) { rect(g, x + 2, y, b.w - 4, 1, '#222'); rect(g, x + 3 + ((y >> 1) % 2) * (b.w - 8), y - 5, 1, 5, '#222'); }
    });
  },
  near(g, c) {
    const off = c.s * 0.9;
    each(c.L.lamps, off, 640, (l, x) => { rect(g, x, GROUND - 26, 1, 26, '#2a2a2a'); rect(g, x - 2, GROUND - 27, 5, 2, '#333'); if (c.night) glowRect(c, x - 1, GROUND - 25, 3, 1, '#fff2b0'); });
  },
  ground(g, c) { rect(g, 0, GROUND, W, 7, '#9a9aa0'); rect(g, 0, GROUND + 7, W, 1, '#6a6a70'); rect(g, 0, GROUND + 8, W, H, '#3a3a3e'); const off = wrap(c.s, 24); for (let x = -off; x < W; x += 24) rect(g, x, GROUND + 20, 10, 1, '#e8c547'); for (let x = -wrap(c.s, 16); x < W; x += 16) rect(g, x, GROUND, 1, 7, '#8a8a90'); },
  item: 'apple', hazards: ['hydrant', 'trashcan', 'cone'], events: ['taxi', 'steam', 'pigeons', 'planeFar', 'birds', 'fireworks'],
  acts: ['stroll', 'stroll', 'skate', 'climb', 'rest:mug'],
  exits: [{ via: 'ship', to: ['antartide', 'spiaggia'] }, { via: 'plane', to: ['bologna', 'deserto'] }, { via: 'tunnel', to: ['neon'] }],
});

// ---------------------------------------------------------------- Deserto
defWorld('deserto', {
  name: 'Deserto', sub: ['tra le dune', 'oasi in vista?', 'sotto il sole', 'carovana in arrivo'],
  times: ['day', 'day', 'sunset', 'night'], weathers: ['clear', 'clear', 'sandstorm'],
  sky: { day: ['#8ec5f0', '#f8e0b0'], sunset: ['#6a3a8a', '#ff8a3a'], night: ['#0a0a2a', '#3a2a5a'], dawn: ['#9a8ac8', '#ffd0a0'] },
  outfit: (time) => time === 'day' ? 'sunhat' : null,
  build: r => ({ dunesF: genH(r, 14, [[2, 7], [5, 3]]), dunesM: genH(r, 8, [[3, 6], [7, 3]]), cacti: spaced(r, 640, 60, 140), pyr: [{ x: 120, s: 40 }, { x: 175, s: 28 }, { x: 205, s: 18 }] }),
  far(g, c) {
    const off = c.s * 0.05;
    each(c.L.pyr, off, 640, (p, x) => { tri(g, x, GROUND - 30 - p.s, GROUND - 26, p.s, '#d8b070'); tri(g, x + Math.round(p.s * 0.35), GROUND - 30 - Math.round(p.s * 0.65), GROUND - 26, Math.round(p.s * 0.65), '#c09858'); });
    ridge(g, '#e8c890', GROUND - 26, c.L.dunesF, off * 2);
  },
  mid(g, c) { ridge(g, '#dcb478', GROUND - 6, c.L.dunesM, c.s * 0.3); },
  near(g, c) { each(c.L.cacti, c.s * 0.8, 640, (k, x) => { if (k.v > 0.4) cactus(g, x, GROUND, 16 + Math.round(k.v * 10)); else rect(g, x, GROUND - 4, 8, 4, '#b89a70'); }); },
  ground(g, c) { rect(g, 0, GROUND, W, H - GROUND, '#ecd29a'); for (const [y, sp] of [[GROUND + 5, 1], [GROUND + 13, 1], [GROUND + 24, 1]]) for (let x = -wrap(c.s * sp + y, 14); x < W; x += 14) rect(g, x, y, 6, 1, '#d8ba80'); },
  item: 'water', hazards: ['cactusS', 'tumbleweed', 'scorpion'], events: ['camels', 'mirage', 'birds', 'planeFar', 'ufo'],
  acts: ['stroll', 'stroll', 'slide:sandboard', 'ride:camel', 'rest:campfire'],
  exits: [{ via: 'plane', to: ['bologna', 'newyork', 'spiaggia'] }, { via: 'rocket', to: ['luna', 'marte'] }, { via: 'balloon', to: ['giungla', 'montagna'] }],
});

// ---------------------------------------------------------------- Antartide
defWorld('antartide', {
  name: 'Antartide', sub: ['tra i pinguini', 'ghiaccio a perdita d\'occhio', 'aurora australe', 'base polare'],
  times: ['day', 'sunset', 'night', 'night'], weathers: ['clear', 'snow'],
  sky: { day: ['#9cd0f0', '#eef8ff'], sunset: ['#4a5a9a', '#ffb8a0'], night: ['#020818', '#0a2040'], dawn: ['#7a8ac0', '#ffd8e8'] },
  outfit: () => 'parka',
  body(g, c) {
    defaultBody(g, c);
    if (c.time === 'night') {
      const e = mean(Array.from(c.eq).slice(4, 12));
      for (let k = 0; k < 3; k++) for (let x = 0; x < W; x += 2) {
        const y = 22 + k * 10 + Math.sin(x * 0.025 + c.t * 0.7 + k * 1.7) * (6 + e * 8);
        g.fillStyle = ['rgba(80,255,160,0.22)', 'rgba(120,200,255,0.18)', 'rgba(200,120,255,0.16)'][k]; g.fillRect(x, Math.round(y), 2, 12 + Math.round(e * 10));
      }
    }
  },
  build: r => ({ ice: peaks(r, 8, 7, 18, 46), bergs: spaced(r, 640, 90, 180), drifts: spaced(r, 640, 40, 90) }),
  far(g, c) { const off = c.s * 0.06; ridge(g, '#d6e8f4', GROUND - 26, c.L.ice, off); ridge(g, '#c0d8ea', GROUND - 26, c.L.ice.map(v => Math.max(0, v - 10)), off + 6); },
  mid(g, c) { each(c.L.bergs, c.s * 0.3, 640, (b, x) => { const h = 14 + Math.round(b.v * 18); rect(g, x, GROUND - 8 - h * 0.4, 30, h * 0.4 + 8, '#f4fbff'); tri(g, x + 12, GROUND - 8 - h, GROUND - 8 - h * 0.4, 14, '#f4fbff'); rect(g, x + 20, GROUND - 8 - h * 0.4, 10, h * 0.4 + 8, '#b8dcf0'); }); },
  near(g, c) { each(c.L.drifts, c.s * 0.8, 640, (d, x) => { disc(g, x, GROUND, 4 + Math.round(d.v * 6), '#ffffff'); }); },
  ground(g, c) { rect(g, 0, GROUND, W, H - GROUND, '#f2f8fc'); for (let x = -wrap(c.s, 40); x < W; x += 40) { rect(g, x, GROUND + 8, 7, 1, '#c8e0ee'); rect(g, x + 7, GROUND + 9, 5, 1, '#c8e0ee'); rect(g, x + 20, GROUND + 20, 9, 1, '#c8e0ee'); } },
  item: 'fish', hazards: ['iceblock', 'snowman', 'seal'], events: ['penguins', 'penguins', 'birds', 'whale'],
  acts: ['stroll', 'slide:sled', 'rest:fishing', 'stroll'],
  exits: [{ via: 'ship', to: ['spiaggia', 'newyork'] }, { via: 'submarine', to: ['abisso'] }],
});

// ---------------------------------------------------------------- Luna
defWorld('luna', {
  name: 'Luna', sub: ['un piccolo passo…', 'la Terra all\'orizzonte', 'gravità leggera', 'mare della Tranquillità'],
  times: ['night'], weathers: ['clear', 'meteors'], grav: 0.45, outfit: () => 'spacesuit', alwaysStars: true,
  sky: { night: ['#000005', '#0a0a1a'] },
  body(g, c) { disc(g, 240, 40, 13, '#2a6ad8'); rect(g, 233, 34, 6, 4, '#3ab86e'); rect(g, 242, 42, 5, 5, '#3ab86e'); rect(g, 236, 46, 8, 1, '#ffffff'); rect(g, 244, 33, 4, 1, '#ffffff'); },
  build: r => ({ m1: genH(r, 16, [[2, 8], [6, 4]]), m2: genH(r, 6, [[4, 4], [9, 2]]), rocks: spaced(r, 640, 40, 110), craters: spaced(r, 320, 50, 120) }),
  far(g, c) { ridge(g, '#4a4a56', GROUND - 18, c.L.m1, c.s * 0.06); },
  mid(g, c) { ridge(g, '#6a6a76', GROUND - 4, c.L.m2, c.s * 0.3); },
  near(g, c) { each(c.L.rocks, c.s * 0.8, 640, (k, x) => { rect(g, x, GROUND - 3 - k.v * 4, 6 + k.v * 6, 3 + k.v * 4, '#5a5a66'); rect(g, x + 1, GROUND - 3 - k.v * 4, 3, 1, '#9a9aa6'); }); },
  ground(g, c) { rect(g, 0, GROUND, W, H - GROUND, '#8a8a96'); each(c.L.craters, c.s, 320, (k, x) => { const r = 4 + Math.round(k.v * 6); for (let y = 0; y < 3; y++) rect(g, x - r + y, GROUND + 8 + y + k.v * 12, 2 * (r - y), 1, '#6a6a76'); }); },
  item: 'star', hazards: ['moonrock', 'crater'], events: ['satellite', 'meteor', 'lander', 'ufo'],
  acts: ['stroll', 'bounce', 'rest:stargaze', 'flag'],
  exits: [{ via: 'rocket', to: ['marte', 'bologna', 'newyork'] }],
});

// ---------------------------------------------------------------- Marte
defWorld('marte', {
  name: 'Marte', sub: ['il pianeta rosso', 'tramonto blu (succede davvero!)', 'tra i canyon', 'a caccia di rover'],
  times: ['day', 'sunset', 'night'], weathers: ['clear', 'clear', 'meteors'], grav: 0.6, outfit: () => 'spacesuit',
  sky: { day: ['#b8784a', '#e8b890'], sunset: ['#1a2a5a', '#7aa8e0'], night: ['#08040a', '#2a1210'] },
  body(g, c) {
    if (c.time === 'night') { rect(g, 220, 30, 3, 2, '#d8c8b8'); rect(g, 221, 29, 2, 1, '#d8c8b8'); rect(g, 270, 48, 2, 2, '#c8b8a8'); }
    else if (c.time === 'sunset') { disc(g, 250, GROUND - 50, 6, '#e8f4ff'); disc(g, 250, GROUND - 50, 10, 'rgba(160,200,255,0.25)'); }
    else disc(g, 252, 30, 7, '#fff0d8');
  },
  build: r => ({ mesa: genH(r, 22, [[2, 10], [5, 5]]).map(v => Math.round(v / 7) * 7), dunes: genH(r, 7, [[3, 5], [8, 2]]), rocks: spaced(r, 640, 40, 110), craters: spaced(r, 320, 60, 140) }),
  far(g, c) { ridge(g, '#8a3a22', GROUND - 20, c.L.mesa, c.s * 0.06); },
  mid(g, c) { ridge(g, '#a8482a', GROUND - 4, c.L.dunes, c.s * 0.3); },
  near(g, c) { each(c.L.rocks, c.s * 0.8, 640, (k, x) => { rect(g, x, GROUND - 3 - k.v * 5, 6 + k.v * 7, 3 + k.v * 5, '#6a2a1a'); rect(g, x + 1, GROUND - 3 - k.v * 5, 3, 1, '#a04a2a'); }); },
  ground(g, c) { rect(g, 0, GROUND, W, H - GROUND, '#c0603a'); for (let x = -wrap(c.s, 22); x < W; x += 22) { rect(g, x, GROUND + 6, 2, 1, '#8a3a22'); rect(g, x + 11, GROUND + 17, 3, 1, '#8a3a22'); } },
  item: 'gem', hazards: ['marsrock', 'crater'], events: ['rover', 'dustDevil', 'meteor', 'satellite'],
  acts: ['stroll', 'bounce', 'rest:stargaze', 'flag'],
  exits: [{ via: 'rocket', to: ['luna', 'deserto', 'bologna'] }],
});

// ---------------------------------------------------------------- Montagna
defWorld('montagna', {
  name: 'Montagna', sub: ['tra le vette', 'sentiero nel bosco', 'rifugio in vista', 'aria fresca'],
  times: ['day', 'day', 'sunset', 'night', 'dawn'], weathers: ['clear', 'clear', 'snow', 'rain'],
  sky: { day: ['#5ea8e8', '#d8f0ff'], sunset: ['#3a3a7a', '#ff9a7a'], night: ['#060a1e', '#1a2448'], dawn: ['#7a8ac8', '#ffd0b0'] },
  climb: 'rock', climbName: 'Parete di roccia!',
  outfit: (time, weather) => weather === 'snow' ? 'parka' : null,
  build: r => ({ pk: peaks(r, 12, 7, 30, 72), slope: genH(r, 18, [[3, 7], [7, 3]]), pines: spaced(r, 640, 30, 80), trees: spaced(r, 640, 14, 30) }),
  far(g, c) {
    const off = c.s * 0.05; ridge(g, '#7a8aa8', GROUND - 40, c.L.pk, off);
    for (let x = 0; x < W; x += 2) { const h = hAt(c.L.pk, off, x); if (h > 46) rect(g, x, GROUND - 40 - h, 2, Math.min(8, h - 46), c.weather === 'snow' ? '#ffffff' : '#f4f8ff'); }
  },
  mid(g, c) { const off = c.s * 0.3; ridge(g, c.weather === 'snow' ? '#e8f0f4' : '#3a7a4a', GROUND - 10, c.L.slope, off); each(c.L.trees, off, 640, (t2, x) => { const y = GROUND - 10 - hAt(c.L.slope, off, x); tri(g, x, y - 8, y + 1, 3, c.weather === 'snow' ? '#5a7a6a' : '#2a5a3a'); }); },
  near(g, c) { each(c.L.pines, c.s * 0.85, 640, (p, x) => pine(g, x, GROUND, 18 + Math.round(p.v * 14), c.weather === 'snow' ? '#3e6a52' : '#2e6b3e')); },
  ground(g, c) { const snow = c.weather === 'snow'; rect(g, 0, GROUND, W, H - GROUND, snow ? '#f2f6f8' : '#6aa84f'); rect(g, 0, GROUND + 4, W, 7, snow ? '#dce8ee' : '#b8a070'); if (!snow) for (let x = -wrap(c.s, 18); x < W; x += 18) { rect(g, x, GROUND + 16, 1, 1, '#ffffff'); rect(g, x + 9, GROUND + 22, 1, 1, '#ffd400'); } },
  item: 'edelweiss', hazards: ['rock', 'log'], events: ['marmot', 'eagle', 'cows', 'birds', 'balloonFar'],
  acts: ['stroll', 'stroll', 'climb', 'rest:campfire', 'slide:sled'],
  exits: [{ via: 'train', to: ['bologna'] }, { via: 'balloon', to: ['giungla', 'deserto'] }, { via: 'tunnel', to: ['bologna', 'newyork'] }],
});

// ---------------------------------------------------------------- Giungla
defWorld('giungla', {
  name: 'Giungla', sub: ['tra le liane', 'tempio perduto', 'pappagalli ovunque', 'cascata nascosta'],
  times: ['day', 'day', 'sunset', 'night'], weathers: ['clear', 'rain'],
  sky: { day: ['#8fd0a8', '#eef8d8'], sunset: ['#5a3a6a', '#ff9a5a'], night: ['#04120a', '#103020'], dawn: ['#7aa8a0', '#ffe0b0'] },
  build: r => ({ mist: genH(r, 26, [[2, 10], [5, 4]]), canopy: spaced(r, 640, 14, 26), leaves: spaced(r, 640, 30, 70), vines: spaced(r, 640, 50, 120) }),
  far(g, c) {
    const off = c.s * 0.05; ridge(g, '#9ac8a0', GROUND - 36, c.L.mist, off);
    each([{ x: 300 }], off, 640, (it, x) => { const b = GROUND - 36 - hAt(c.L.mist, off, x) + 4; for (let k = 0; k < 5; k++) rect(g, x - 16 + k * 3, b - 6 - k * 6, 32 - k * 6, 6, k % 2 ? '#8a9a7a' : '#7a8a6a'); rect(g, x - 2, b - 36, 4, 6, '#6a7a5a'); });
  },
  mid(g, c) { const off = c.s * 0.3; each(c.L.canopy, off, 640, (k, x) => { const r = 9 + Math.round(k.v * 8); rect(g, x - 1, GROUND - 30, 3, 30, '#3a2a1a'); disc(g, x, GROUND - 30 - r * 0.5, r, '#2f7a3a'); disc(g, x - 3, GROUND - 32 - r * 0.6, Math.round(r * 0.6), '#3f8a4a'); }); },
  near(g, c) { each(c.L.leaves, c.s * 0.85, 640, (l, x) => { for (let k = 0; k < 4; k++) rect(g, x + k * 2, GROUND - 6 - k * 2, 8 - k, 2, '#1f5a2a'); if (l.v > 0.6) { rect(g, x + 3, GROUND - 12, 2, 2, '#ff4a6a'); } }); },
  front(g, c) {
    each(c.L.vines, c.s * 1.15, 640, (v, x) => {
      const len = 30 + Math.round(v.v * 40), sway = Math.sin(c.t * 1.5 + v.id) * 2 + (c.pulse > 0.5 ? 1 : 0);
      for (let y = 0; y < len; y += 2) { rect(g, x + Math.round(sway * y / len), y, 1, 2, '#2a5a2a'); if (y % 8 === 4) rect(g, x + Math.round(sway * y / len) + 1, y, 2, 1, '#3f8a3f'); }
    });
  },
  ground(g, c) { rect(g, 0, GROUND, W, H - GROUND, '#4a3a22'); rect(g, 0, GROUND, W, 3, '#3a7a2a'); for (let x = -wrap(c.s, 10); x < W; x += 10) rect(g, x, GROUND - 1, 1, 2, '#4a9a3a'); },
  item: 'banana', hazards: ['log', 'frog', 'rock'], events: ['parrots', 'butterflies', 'birds', 'balloonFar'],
  acts: ['stroll', 'stroll', 'vine', 'rest:campfire'],
  exits: [{ via: 'balloon', to: ['deserto', 'montagna'] }, { via: 'ship', to: ['spiaggia'] }, { via: 'plane', to: ['bologna', 'newyork'] }],
});

// ---------------------------------------------------------------- Spiaggia
defWorld('spiaggia', {
  name: 'Spiaggia', sub: ['isola tropicale', 'tramonto sul mare', 'onde e palme', 'delfini in vista'],
  times: ['day', 'day', 'sunset', 'night', 'dawn'], weathers: ['clear', 'clear', 'rain'],
  sky: { day: ['#4fb8f0', '#c8f0ff'], sunset: ['#7a2a7a', '#ffb050'], night: ['#050a25', '#1a2050'], dawn: ['#8a8ac8', '#ffd0b0'] },
  build: r => ({ palms: spaced(r, 640, 70, 150), boats: spaced(r, 640, 160, 300) }),
  far(g, c) {
    const hz = GROUND - 44, sea = c.time === 'night' ? '#0a2a5a' : c.time === 'sunset' ? '#5a4a8a' : '#2a8ad0';
    rect(g, 0, hz, W, GROUND - hz, sea);
    for (let y = hz + 3; y < GROUND; y += 5) for (let x = -wrap(c.t * 8 + y * 3, 22); x < W; x += 22) rect(g, x, y, 8, 1, 'rgba(255,255,255,0.35)');
    const sx = c.time === 'dawn' ? 64 : 250; if (c.time !== 'day') for (let y = hz + 2; y < GROUND - 4; y += 3) rect(g, sx - 6 + ((y * 7) % 5), y, 10 - ((y * 3) % 6), 1, c.time === 'night' ? 'rgba(255,255,220,0.5)' : 'rgba(255,200,120,0.6)');
    each([{ x: 70 }, { x: 420 }], c.s * 0.04, 640, (it, x) => { disc(g, x, hz, 8, '#3a7a4a'); rect(g, x - 9, hz, 18, 1, '#3a7a4a'); });
  },
  mid(g, c) { each(c.L.boats, c.s * 0.2 + c.t * 2, 640, (b, x) => { const y = GROUND - 30 - Math.round(b.v * 6); rect(g, x, y, 12, 3, '#f2f2f2'); tri(g, x + 6, y - 12, y - 1, 5, '#fff8e8'); rect(g, x + 6, y - 12, 1, 12, '#555'); }); },
  near(g, c) { const sway = c.pulse > 0.4 ? 1 : 0; each(c.L.palms, c.s * 0.85, 640, (p, x) => { if (p.v > 0.3) palm(g, x, GROUND + 1, 30 + Math.round(p.v * 16), sway); else { rect(g, x, GROUND - 16, 1, 16, '#ddd'); tri(g, x, GROUND - 22, GROUND - 15, 9, p.id % 2 ? '#e53935' : '#1e88e5'); } }); },
  ground(g, c) { rect(g, 0, GROUND, W, H - GROUND, '#f2dca8'); rect(g, 0, GROUND, W, 3, '#d8c090'); for (let x = -wrap(c.t * 10, 30); x < W; x += 30) rect(g, x, GROUND - 1, 14, 1, '#ffffff'); for (let x = -wrap(c.s, 26); x < W; x += 26) rect(g, x, GROUND + 14, 2, 1, '#d8b878'); },
  item: 'shell', hazards: ['crab', 'sandcastle', 'ball'], events: ['dolphins', 'seagulls', 'whale', 'rainbow'],
  acts: ['stroll', 'stroll', 'rest:sunset', 'skate'],
  exits: [{ via: 'ship', to: ['antartide', 'newyork'] }, { via: 'submarine', to: ['abisso'] }, { via: 'plane', to: ['bologna', 'deserto'] }],
});

// ---------------------------------------------------------------- Abisso (sott'acqua)
defWorld('abisso', {
  name: 'Fondale marino', sub: ['venti metri sotto', 'tra i coralli', 'il relitto misterioso', 'meduse luminose'],
  times: ['day'], weathers: ['clear'], grav: 0.5, outfit: () => 'diver', tint: 'rgba(0,70,150,0.25)', ambient: 'bubbles', noBody: true,
  sky: { day: ['#0a5a8a', '#021a3a'] },
  body(g, c) { for (let k = 0; k < 4; k++) { const x = wrap(k * 90 + c.t * 4, 380) - 40; g.fillStyle = 'rgba(180,230,255,0.07)'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 14, 0); g.lineTo(x + 54, GROUND); g.lineTo(x + 30, GROUND); g.fill(); } },
  build: r => ({ rocks: genH(r, 16, [[3, 8], [7, 4]]), coral: spaced(r, 640, 30, 70), weed: spaced(r, 640, 16, 40) }),
  far(g, c) { ridge(g, '#0a2a4a', GROUND - 20, c.L.rocks, c.s * 0.06); },
  mid(g, c) { each(c.L.coral, c.s * 0.35, 640, (k, x) => { const col = ['#ff6f91', '#ffb347', '#c86fff', '#4fd8ff'][k.id % 4], h = 8 + Math.round(k.v * 14); rect(g, x, GROUND - h, 2, h, col); rect(g, x - 3, GROUND - h * 0.7, 3, 2, col); rect(g, x - 3, GROUND - h, 2, h * 0.3, col); rect(g, x + 2, GROUND - h * 0.5, 3, 2, col); rect(g, x + 4, GROUND - h * 0.8, 2, h * 0.3, col); if (c.pulse > 0.6) glowRect(c, x, GROUND - h, 2, 1, '#ffffff'); }); },
  near(g, c) { each(c.L.weed, c.s * 0.85, 640, (k, x) => { const h = 10 + Math.round(k.v * 20); for (let y = 0; y < h; y += 2) rect(g, x + Math.round(Math.sin(c.t * 2 + y * 0.3 + k.id) * (y / h) * 3), GROUND - y - 2, 2, 2, '#2a8a5a'); }); },
  ground(g, c) { rect(g, 0, GROUND, W, H - GROUND, '#c8b080'); for (let x = -wrap(c.s, 20); x < W; x += 20) rect(g, x, GROUND + 9, 3, 1, '#a89060'); },
  item: 'pearl', hazards: ['crab', 'urchin', 'anchor'], events: ['fishSchool', 'jellyfish', 'turtle', 'whale', 'fishSchool'],
  acts: ['stroll', 'stroll', 'rest:none', 'bounce'],
  exits: [{ via: 'submarine', to: ['spiaggia', 'antartide'] }],
});

// ---------------------------------------------------------------- Città neon
defWorld('neon', {
  name: 'Città neon', sub: ['futuro prossimo', 'luci e ologrammi', 'traffico volante', 'pioggia al neon'],
  times: ['night', 'night', 'sunset'], weathers: ['clear', 'rain'],
  sky: { night: ['#0a0420', '#3a1680'], sunset: ['#2a0a4a', '#ff4fa3'] },
  build: r => ({ sky1: makeBuildings(r, 640, 10, 22, 40, 100, ['#1b0f52', '#24125e', '#160c40']), boards: spaced(r, 640, 110, 200), signs: spaced(r, 640, 60, 120) }),
  far(g, c) { each(c.L.sky1, c.s * 0.08, 640, (b, x) => { const top = GROUND - 14 - b.h; rect(g, x, top, b.w, b.h + 14, b.col); for (let wy = top + 4; wy < GROUND - 16; wy += 5) for (let wx = x + 2; wx < x + b.w - 2; wx += 4) if (((wx * 7 + wy * 13 + b.id * 5 + (c.beat >> 1)) % 5) === 0) glowRect(c, wx, wy, 2, 2, ((wx + wy) >> 2) % 2 ? '#ff2bd6' : '#00e5ff'); }); },
  mid(g, c) {
    each(c.L.boards, c.s * 0.35, 640, (b, x) => {
      const y = GROUND - 62; rect(g, x - 1, y - 1, 34, 22, '#2a1a4a'); rect(g, x, y, 32, 20, '#0a0618'); rect(g, x + 15, y + 20, 2, 42, '#2a1a4a');
      for (let k = 0; k < 8; k++) { const h = Math.round(c.eq[k * 2] * 16); glowRect(c, x + 1 + k * 4, y + 19 - h, 3, h, ['#ff2bd6', '#00e5ff', '#7cff4f'][(k + (c.beat >> 1)) % 3]); }
    });
  },
  near(g, c) { each(c.L.signs, c.s * 0.85, 640, (s, x) => { rect(g, x, GROUND - 30, 2, 30, '#2a2a3a'); glowRect(c, x - 4, GROUND - 30, 10, 2, s.id % 2 ? '#ff2bd6' : '#00e5ff'); glowRect(c, x + 2, GROUND - 26, 1, 8, s.id % 2 ? '#ff2bd6' : '#00e5ff'); }); },
  ground(g, c) { rect(g, 0, GROUND, W, H - GROUND, '#120f2e'); glowRect(c, 0, GROUND, W, 1, c.pulse > 0.5 ? '#7cffff' : '#00a5bf'); for (let x = -wrap(c.s, 32); x < W; x += 32) rect(g, x, GROUND + 14, 16, 1, '#2a2a5a'); },
  item: 'chip', hazards: ['barrier', 'crate', 'drone'], events: ['flyingCars', 'flyingCars', 'planeFar', 'fireworks'],
  acts: ['stroll', 'skate', 'stroll', 'rest:mug'],
  exits: [{ via: 'tunnel', to: ['bologna', 'newyork'] }, { via: 'rocket', to: ['luna'] }, { via: 'plane', to: ['deserto'] }],
});

// ---------------------------------------------------------------- oggetti, ostacoli, creature
// Ogni tipo: layer ('ground' scorre col terreno, 'mid' in parallasse, 'sky' indipendente),
// hazard (si salta), item (si raccoglie), draw(g, e, x, y, c).
const KINDS = {
  // ostacoli
  bike: { hazard: true, draw(g, e, x, y) { for (const dx of [-5, 5]) { rect(g, x + dx - 3, y - 6, 6, 6, '#222'); rect(g, x + dx - 2, y - 5, 4, 4, 'rgba(0,0,0,0)'); rect(g, x + dx - 1, y - 4, 2, 2, '#aaa'); } rect(g, x - 5, y - 6, 10, 1, '#2a6ad8'); rect(g, x - 1, y - 9, 1, 4, '#2a6ad8'); rect(g, x - 3, y - 10, 4, 1, '#333'); rect(g, x + 4, y - 9, 1, 3, '#2a6ad8'); rect(g, x + 3, y - 10, 3, 1, '#333'); } },
  cone: { hazard: true, draw(g, e, x, y) { tri(g, x, y - 9, y - 1, 4, '#ff7a1a'); rect(g, x - 2, y - 5, 5, 1, '#fff'); rect(g, x - 5, y - 1, 11, 1, '#c85a10'); } },
  bench: { hazard: true, draw(g, e, x, y) { rect(g, x - 7, y - 5, 14, 2, '#8a5a3a'); rect(g, x - 7, y - 9, 14, 1, '#8a5a3a'); rect(g, x - 6, y - 3, 1, 3, '#333'); rect(g, x + 5, y - 3, 1, 3, '#333'); } },
  hydrant: { hazard: true, draw(g, e, x, y) { rect(g, x - 2, y - 8, 5, 8, '#d32f2f'); rect(g, x - 3, y - 9, 7, 2, '#b71c1c'); rect(g, x - 4, y - 5, 9, 2, '#d32f2f'); rect(g, x - 1, y - 10, 3, 1, '#b71c1c'); } },
  trashcan: { hazard: true, draw(g, e, x, y) { rect(g, x - 3, y - 9, 7, 9, '#7a7a80'); rect(g, x - 4, y - 10, 9, 2, '#5a5a60'); rect(g, x - 1, y - 7, 1, 6, '#5a5a60'); rect(g, x + 1, y - 7, 1, 6, '#5a5a60'); } },
  cactusS: { hazard: true, draw(g, e, x, y) { cactus(g, x - 2, y, 10); } },
  tumbleweed: { hazard: true, vx: -22, draw(g, e, x, y, c) { const a = c.t * 6; for (let k = 0; k < 10; k++) rect(g, x + Math.round(Math.cos(a + k) * 4), y - 5 + Math.round(Math.sin(a + k * 1.7) * 4), 2, 1, '#a07a40'); } },
  scorpion: { hazard: true, draw(g, e, x, y) { rect(g, x - 4, y - 3, 7, 3, '#6a3a1a'); rect(g, x + 3, y - 6, 2, 3, '#6a3a1a'); rect(g, x + 2, y - 7, 2, 1, '#6a3a1a'); rect(g, x - 6, y - 3, 2, 1, '#6a3a1a'); rect(g, x - 2, y - 1, 1, 1, '#000'); } },
  iceblock: { hazard: true, draw(g, e, x, y) { rect(g, x - 5, y - 9, 10, 9, '#bfe6fa'); rect(g, x - 5, y - 9, 10, 2, '#e8f8ff'); rect(g, x + 2, y - 7, 3, 7, '#9cd0ec'); } },
  snowman: { hazard: true, draw(g, e, x, y) { disc(g, x, y - 4, 4, '#ffffff'); disc(g, x, y - 10, 3, '#ffffff'); rect(g, x + 2, y - 10, 3, 1, '#ff8a00'); rect(g, x - 1, y - 11, 1, 1, '#000'); rect(g, x - 3, y - 14, 6, 1, '#222'); rect(g, x - 2, y - 17, 4, 3, '#222'); } },
  seal: { hazard: true, draw(g, e, x, y) { rect(g, x - 7, y - 4, 13, 4, '#6a7a8a'); rect(g, x + 4, y - 7, 4, 4, '#6a7a8a'); rect(g, x + 6, y - 6, 1, 1, '#000'); rect(g, x - 9, y - 2, 3, 2, '#6a7a8a'); } },
  rock: { hazard: true, draw(g, e, x, y) { rect(g, x - 5, y - 6, 10, 6, '#6e6e7e'); rect(g, x - 3, y - 8, 6, 2, '#6e6e7e'); rect(g, x - 3, y - 7, 3, 2, '#9a9aac'); } },
  moonrock: { hazard: true, draw(g, e, x, y) { rect(g, x - 5, y - 6, 10, 6, '#5a5a66'); rect(g, x - 3, y - 8, 6, 2, '#5a5a66'); rect(g, x - 3, y - 7, 3, 2, '#9a9aa6'); } },
  marsrock: { hazard: true, draw(g, e, x, y) { rect(g, x - 5, y - 6, 10, 6, '#7a2e1a'); rect(g, x - 3, y - 8, 6, 2, '#7a2e1a'); rect(g, x - 3, y - 7, 3, 2, '#b0502e'); } },
  crater: { hazard: true, draw(g, e, x, y) { rect(g, x - 8, y, 16, 3, '#3a3a44'); rect(g, x - 6, y + 3, 12, 2, '#2a2a34'); rect(g, x - 9, y - 1, 18, 1, '#aaaab6'); } },
  log: { hazard: true, draw(g, e, x, y) { rect(g, x - 7, y - 5, 14, 5, '#7a4a22'); rect(g, x - 7, y - 5, 14, 1, '#9a6a3a'); disc(g, x + 6, y - 3, 2, '#c8a070'); rect(g, x + 6, y - 3, 1, 1, '#7a4a22'); } },
  frog: { hazard: true, draw(g, e, x, y, c) { const hop = c.ph < 0.3 ? Math.round(Math.sin(c.ph / 0.3 * Math.PI) * 5) : 0; rect(g, x - 4, y - 4 - hop, 8, 4, '#3fae4a'); rect(g, x - 3, y - 6 - hop, 2, 2, '#3fae4a'); rect(g, x + 1, y - 6 - hop, 2, 2, '#3fae4a'); rect(g, x - 3, y - 6 - hop, 1, 1, '#000'); rect(g, x + 2, y - 6 - hop, 1, 1, '#000'); } },
  crab: { hazard: true, draw(g, e, x, y, c) { const j = c.beat % 2 ? 1 : -1; rect(g, x - 4 + j, y - 4, 8, 4, '#e53935'); rect(g, x - 7 + j, y - 6, 3, 2, '#e53935'); rect(g, x + 4 + j, y - 6, 3, 2, '#e53935'); rect(g, x - 2 + j, y - 6, 1, 2, '#000'); rect(g, x + 1 + j, y - 6, 1, 2, '#000'); } },
  sandcastle: { hazard: true, draw(g, e, x, y) { rect(g, x - 6, y - 6, 12, 6, '#e0c080'); rect(g, x - 6, y - 9, 3, 3, '#e0c080'); rect(g, x + 3, y - 9, 3, 3, '#e0c080'); rect(g, x - 1, y - 11, 2, 5, '#e0c080'); rect(g, x, y - 14, 1, 3, '#555'); rect(g, x + 1, y - 14, 3, 2, '#e53935'); } },
  ball: { hazard: true, draw(g, e, x, y, c) { const b = Math.round(Math.abs(Math.sin(c.ph * Math.PI)) * 3); disc(g, x, y - 4 - b, 4, '#ffffff'); rect(g, x - 4, y - 5 - b, 9, 2, '#e53935'); rect(g, x - 1, y - 8 - b, 2, 8, '#1e88e5'); } },
  urchin: { hazard: true, draw(g, e, x, y) { disc(g, x, y - 3, 3, '#4a1a5a'); for (const [dx, dy] of [[-5, -3], [5, -3], [0, -8], [-4, -7], [4, -7]]) rect(g, x + dx, y + dy, 1, 1, '#4a1a5a'); } },
  anchor: { hazard: true, draw(g, e, x, y) { rect(g, x - 1, y - 12, 2, 12, '#3a3a44'); rect(g, x - 4, y - 10, 8, 1, '#3a3a44'); rect(g, x - 5, y - 2, 10, 2, '#3a3a44'); rect(g, x - 6, y - 4, 2, 2, '#3a3a44'); rect(g, x + 4, y - 4, 2, 2, '#3a3a44'); disc(g, x, y - 13, 1, '#3a3a44'); } },
  barrier: { hazard: true, draw(g, e, x, y) { rect(g, x - 7, y - 7, 14, 4, '#ffd400'); for (let k = 0; k < 4; k++) rect(g, x - 6 + k * 4, y - 7, 2, 4, '#111'); rect(g, x - 6, y - 3, 1, 3, '#555'); rect(g, x + 5, y - 3, 1, 3, '#555'); } },
  crate: { hazard: true, draw(g, e, x, y) { rect(g, x - 5, y - 10, 10, 10, '#8a5a2a'); rect(g, x - 5, y - 10, 10, 1, '#b07a3a'); for (let k = 0; k < 8; k++) { rect(g, x - 4 + k, y - 9 + k, 1, 1, '#5a3a1a'); rect(g, x + 3 - k, y - 9 + k, 1, 1, '#5a3a1a'); } } },
  drone: { hazard: true, draw(g, e, x, y, c) { const h = 4 + Math.round(Math.sin(c.t * 6) * 1); rect(g, x - 4, y - 6 - h, 8, 3, '#6a6a80'); rect(g, x - 7, y - 8 - h, 4, 1, (c.t * 20 | 0) % 2 ? '#ccc' : '#666'); rect(g, x + 3, y - 8 - h, 4, 1, (c.t * 20 | 0) % 2 ? '#666' : '#ccc'); glowRect(c, x, y - 5 - h, 1, 1, '#ff2bd6'); } },
  // da raccogliere
  tortellino: { item: true, draw(g, e, x, y) { rect(g, x - 3, y - 2, 6, 4, '#f0c870'); rect(g, x - 1, y - 1, 2, 2, '#c8963a'); rect(g, x - 3, y - 2, 1, 1, '#c8963a'); } },
  apple: { item: true, draw(g, e, x, y) { disc(g, x, y, 3, '#d32f2f'); rect(g, x, y - 5, 1, 2, '#5a3a1a'); rect(g, x + 1, y - 5, 2, 1, '#3fae4a'); rect(g, x - 2, y - 2, 1, 1, '#ff8a80'); } },
  water: { item: true, draw(g, e, x, y) { rect(g, x, y - 4, 1, 2, '#4fc3f7'); rect(g, x - 1, y - 2, 3, 2, '#4fc3f7'); rect(g, x - 2, y, 5, 2, '#4fc3f7'); rect(g, x - 1, y - 1, 1, 1, '#ffffff'); } },
  fish: { item: true, draw(g, e, x, y) { rect(g, x - 3, y - 1, 6, 3, '#ff8a00'); rect(g, x + 3, y - 2, 2, 5, '#ff8a00'); rect(g, x - 2, y, 1, 1, '#000'); } },
  star: { item: true, draw(g, e, x, y) { rect(g, x, y - 3, 1, 7, '#ffd23f'); rect(g, x - 3, y, 7, 1, '#ffd23f'); rect(g, x - 1, y - 1, 3, 3, '#ffd23f'); } },
  gem: { item: true, draw(g, e, x, y) { rect(g, x - 1, y - 3, 3, 1, '#7cff9f'); rect(g, x - 2, y - 2, 5, 2, '#3fdc7f'); rect(g, x - 1, y, 3, 1, '#2fae5f'); rect(g, x, y + 1, 1, 1, '#2fae5f'); } },
  edelweiss: { item: true, draw(g, e, x, y) { for (const [dx, dy] of [[0, -2], [0, 2], [-2, 0], [2, 0]]) rect(g, x + dx, y + dy, 1, 1, '#ffffff'); rect(g, x - 1, y - 1, 3, 3, '#f4f4e0'); rect(g, x, y, 1, 1, '#ffd400'); } },
  banana: { item: true, draw(g, e, x, y) { rect(g, x - 3, y - 2, 2, 2, '#ffd400'); rect(g, x - 2, y, 4, 2, '#ffd400'); rect(g, x + 2, y - 2, 2, 2, '#ffd400'); rect(g, x + 4, y - 3, 1, 1, '#5a3a1a'); } },
  shell: { item: true, draw(g, e, x, y) { rect(g, x - 3, y, 7, 2, '#ffb0c0'); rect(g, x - 2, y - 2, 5, 2, '#ffb0c0'); rect(g, x - 1, y - 3, 3, 1, '#ffb0c0'); rect(g, x, y - 2, 1, 4, '#e88090'); } },
  pearl: { item: true, draw(g, e, x, y) { disc(g, x, y, 2, '#f4f0ff'); rect(g, x - 1, y - 1, 1, 1, '#ffffff'); } },
  chip: { item: true, draw(g, e, x, y, c) { rect(g, x - 3, y - 3, 6, 6, '#1a1a2a'); rect(g, x - 2, y - 2, 4, 4, '#7cff4f'); for (let k = -2; k < 3; k += 2) { rect(g, x - 4, y + k, 1, 1, '#ccc'); rect(g, x + 3, y + k, 1, 1, '#ccc'); } } },
};

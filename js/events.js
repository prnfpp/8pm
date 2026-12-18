'use strict';
// ---------------------------------------------------------------- eventi e creature
// spawn(G, c) aggiunge entità al gioco. rare=true: easter egg, al massimo una volta per tappa.
function flap(c) { return (c.t * 8 | 0) % 2; }
const EVENTS = {
  pigeons: { spawn(G) { for (let k = 0; k < 3; k++) G.addEnt({ layer: 'ground', x: W + 10 + k * 9, y: GROUND, draw(g, e, x, y, c) {
    if (e.fly) { const d = c.t - e.fly; y = GROUND - d * 60; x -= d * 40; }
    else if (Math.abs(x - CX) < 26) { e.fly = c.t; G.emote('♪'); }
    const pk = !e.fly && (c.beat + k) % 2 ? 1 : 0;
    rect(g, x - 3, y - 4 + pk, 6, 3, '#8a8a9a'); rect(g, x + 2, y - 6 + pk * 2, 2, 2, '#6a6a7a'); rect(g, x + 4, y - 5 + pk * 2, 1, 1, '#e8a040');
    if (e.fly) rect(g, x - 2, y - 6 - flap(c) * 2, 4, 1, '#8a8a9a');
  } }); } },
  bikeBy: { spawn(G) { const shirt = pick(LOOK.color); G.addEnt({ layer: 'ground', x: W + 20, y: GROUND, vx: -55, draw(g, e, x, y, c) {
    for (const dx of [-5, 5]) { rect(g, x + dx - 3, y - 6, 6, 6, '#222'); rect(g, x + dx - 1, y - 4, 2, 2, '#999'); }
    rect(g, x - 5, y - 6, 10, 1, '#c0392b'); rect(g, x - 2, y - 15, 4, 7, shirt); rect(g, x - 2, y - 19, 4, 4, '#e0ac69'); rect(g, x - 2, y - 20, 4, 1, '#3a2a1a');
    const p = (c.t * 10 | 0) % 2; rect(g, x - 1 + p, y - 8, 2, 3, '#333'); rect(g, x + 3, y - 13, 3, 1, '#e0ac69');
  } }); G.emote('!'); } },
  balloonFar: { spawn(G) { G.addEnt({ layer: 'sky', x: W + 20, y: rnd(26, 60), vx: -7, life: 60, draw(g, e, x, y) { disc(g, x, y, 5, '#e53935'); rect(g, x - 1, y - 5, 2, 10, '#ffd400'); rect(g, x - 2, y + 7, 4, 3, '#8a5a3a'); } }); } },
  birds: { spawn(G) { const y0 = rnd(20, 60); for (let k = 0; k < 5; k++) G.addEnt({ layer: 'sky', x: W + 10 + k * 7, y: y0 + Math.abs(k - 2) * 4, vx: -34, life: 20, draw(g, e, x, y, c) { const f = flap(c); rect(g, x - 2, y - f, 2, 1, '#222'); rect(g, x + 1, y - f, 2, 1, '#222'); rect(g, x, y, 1, 1, '#222'); } }); } },
  planeFar: { spawn(G) { G.addEnt({ layer: 'sky', x: -30, y: rnd(16, 40), vx: 26, life: 30, draw(g, e, x, y) { rect(g, x - 40, y + 1, 38, 1, 'rgba(255,255,255,0.6)'); rect(g, x - 2, y, 8, 2, '#e8e8f0'); rect(g, x, y - 2, 2, 2, '#e8e8f0'); rect(g, x + 2, y + 2, 3, 1, '#c8c8d0'); } }); } },
  tortelliniRain: { rare: true, banner: ['PIOGGIA DI TORTELLINI!', 'easter egg bolognese'], spawn(G) { for (let k = 0; k < 16; k++) G.addEnt({ layer: 'ground', kind: 'tortellino', item: true, x: CX + 10 + k * 14, y: -10 - k * 8, fall: true }); } },
  taxi: { spawn(G) { G.addEnt({ layer: 'fg', x: W + 30, y: GROUND + 18, vx: -110, draw(g, e, x, y) {
    rect(g, x - 12, y - 6, 24, 5, '#ffcc00'); rect(g, x - 7, y - 10, 13, 4, '#ffcc00'); rect(g, x - 6, y - 9, 5, 3, '#4fc3f7'); rect(g, x + 0, y - 9, 5, 3, '#4fc3f7');
    rect(g, x - 2, y - 12, 4, 2, '#222'); disc(g, x - 7, y - 1, 2, '#111'); disc(g, x + 7, y - 1, 2, '#111'); rect(g, x - 12, y - 4, 24, 1, '#111');
  } }); G.emote('!'); } },
  steam: { spawn(G) { G.addEnt({ layer: 'ground', x: W + 10, y: GROUND, onBeat(e, x) { for (let k = 0; k < 4; k++) G.parts.push({ x: x + rnd(-3, 3), y: GROUND - 2, vx: rnd(-6, 6), vy: rnd(-30, -16), life: 1, col: 'rgba(230,230,230,0.8)', s: 2, g: 0 }); }, draw(g, e, x, y) { rect(g, x - 5, y, 10, 2, '#555'); rect(g, x - 4, y, 8, 1, '#777'); } }); } },
  fireworks: { night: true, spawn(G) { G.addEnt({ layer: 'sky', x: 0, y: 0, life: 12, onBeat(e) { const fx = rnd(30, W - 30), fy = rnd(20, 70), col = pick(['#ff4a6a', '#ffd400', '#4fd8ff', '#7cff4f', '#ff2bd6']); for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283; G.parts.push({ x: fx, y: fy, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, life: 0.9, col, s: 1, g: 20, glow: true }); } }, draw() {} }); } },
  camels: { spawn(G) { for (let k = 0; k < 3; k++) G.addEnt({ layer: 'mid', x: W + 20 + k * 22, y: GROUND - 10, vx: -6, life: 50, draw(g, e, x, y, c) {
    const st = (c.beat + k) % 2;
    rect(g, x - 7, y - 9, 13, 5, '#a07a50'); rect(g, x - 4, y - 12, 5, 3, '#a07a50'); rect(g, x - 11, y - 14, 3, 8, '#a07a50'); rect(g, x - 13, y - 15, 4, 2, '#a07a50');
    for (const [lx, o] of [[-6, st], [-3, 1 - st], [2, st], [5, 1 - st]]) rect(g, x + lx, y - 4, 1, 4 - o, '#8a6a40');
  } }); } },
  mirage: { rare: true, banner: ['MIRAGGIO!', 'un\'oasi… o forse no'], spawn(G) { G.addEnt({ layer: 'mid', x: W + 30, y: GROUND - 8, life: 14, draw(g, e, x, y, c) {
    const a = clamp(Math.min(c.t - e.born, e.born + 14 - c.t) / 3) * (0.5 + 0.3 * Math.sin(c.t * 6));
    g.globalAlpha = a; rect(g, x - 20, y - 2, 40, 4, '#4fc3f7'); palm(g, x - 12, y, 20, 0); palm(g, x + 8, y, 16, 0); g.globalAlpha = 1;
  } }); } },
  ufo: { rare: true, banner: ['UFO!', 'non siamo soli'], spawn(G) { G.emote('?'); G.addEnt({ layer: 'sky', x: -20, y: 40, vx: 30, life: 16, draw(g, e, x, y, c) {
    y += Math.sin(c.t * 3) * 6;
    if (c.pulse > 0.5) { g.fillStyle = 'rgba(160,255,160,0.18)'; g.beginPath(); g.moveTo(x - 3, y + 3); g.lineTo(x + 3, y + 3); g.lineTo(x + 14, GROUND); g.lineTo(x - 14, GROUND); g.fill(); }
    rect(g, x - 9, y, 18, 3, '#9aa4b4'); rect(g, x - 4, y - 3, 8, 3, '#7cff9f'); for (let k = 0; k < 4; k++) glowRect(c, x - 7 + k * 4, y + 1, 1, 1, (c.beat + k) % 2 ? '#ffd400' : '#ff4a6a');
  } }); } },
  penguins: { spawn(G) { for (let k = 0; k < 4; k++) G.addEnt({ layer: 'ground', x: W + 10 + k * 13, y: GROUND, vx: 9, draw(g, e, x, y, c) {
    const dance = G.dancing, hop = (c.beat + k) % 2 === 0 && c.ph < 0.3 ? 2 : 0, f = dance && ((c.beat * 2 + (c.ph > 0.5 ? 1 : 0) + k) % 2);
    const d = f ? -1 : 1;
    rect(g, x - 3, y - 10 - hop, 7, 10, '#1a1a2a'); rect(g, x - 2 + (d > 0 ? 1 : 0), y - 8 - hop, 4, 7, '#ffffff'); rect(g, x + (d > 0 ? 2 : -1), y - 9 - hop, 1, 1, '#000');
    rect(g, x + (d > 0 ? 4 : -4), y - 8 - hop, 2, 1, '#ff8a00'); rect(g, x - 2, y, 2, 1, '#ff8a00'); rect(g, x + 1, y, 2, 1, '#ff8a00');
    if (dance) { rect(g, x - 5, y - 12 - hop, 2, 4, '#1a1a2a'); rect(g, x + 4, y - 12 - hop, 2, 4, '#1a1a2a'); } else { rect(g, x - 4, y - 8 - hop, 1, 4, '#1a1a2a'); rect(g, x + 4, y - 8 - hop, 1, 4, '#1a1a2a'); }
  } }); } },
  whale: { rare: true, banner: ['BALENA!', 'che spettacolo'], spawn(G) { G.addEnt({ layer: 'mid', x: W + 60, y: GROUND - 40, vx: -5, life: 30, onBeat(e, x, y) { if (G.worldId !== 'abisso') for (let k = 0; k < 6; k++) G.parts.push({ x: x + rnd(-1, 1), y: y - 6, vx: rnd(-8, 8), vy: rnd(-40, -25), life: 0.7, col: 'rgba(220,240,255,0.9)', s: 1, g: 60 }); }, draw(g, e, x, y) {
    if (G.worldId === 'abisso') { rect(g, x - 30, y - 30, 60, 12, '#1a3a5a'); rect(g, x - 24, y - 34, 40, 4, '#1a3a5a'); rect(g, x + 30, y - 32, 10, 4, '#1a3a5a'); rect(g, x + 36, y - 36, 4, 12, '#1a3a5a'); rect(g, x - 22, y - 26, 2, 2, '#9fd3ff'); }
    else { rect(g, x - 10, y - 3, 20, 3, '#2a4a6a'); rect(g, x - 6, y - 5, 12, 2, '#2a4a6a'); }
  } }); } },
  satellite: { spawn(G) { G.addEnt({ layer: 'sky', x: -10, y: rnd(14, 40), vx: 18, life: 25, draw(g, e, x, y, c) { rect(g, x - 1, y - 1, 3, 3, '#ccc'); rect(g, x - 6, y, 4, 1, '#4f7ad8'); rect(g, x + 3, y, 4, 1, '#4f7ad8'); if (c.beat % 2) glowRect(c, x, y - 2, 1, 1, '#ff4a4a'); } }); } },
  meteor: { spawn(G) { G.addEnt({ layer: 'sky', x: 0, y: 0, life: 10, onBeat(e) { if (chance(0.6)) { const x = rnd(40, W), y = rnd(5, 50); for (let k = 0; k < 10; k++) G.parts.push({ x: x - k * 3, y: y + k * 1.5, vx: -90, vy: 45, life: 0.35 - k * 0.02, col: '#ffffff', s: 1, g: 0, glow: true }); } }, draw() {} }); } },
  lander: { rare: true, banner: ['MODULO LUNARE!', 'qualcuno è passato di qui'], spawn(G) { G.addEnt({ layer: 'ground', x: W + 30, y: GROUND, draw(g, e, x, y) {
    rect(g, x - 8, y - 16, 16, 8, '#d8b040'); rect(g, x - 6, y - 22, 12, 6, '#c8c8d0'); rect(g, x - 2, y - 20, 4, 2, '#222');
    for (const dx of [-10, 9]) { rect(g, x + dx, y - 8, 1, 8, '#999'); rect(g, x + dx - 1, y - 1, 3, 1, '#999'); } rect(g, x + 14, y - 14, 1, 14, '#ccc'); rect(g, x + 15, y - 14, 6, 4, '#e53935');
  } }); } },
  rover: { spawn(G) { G.addEnt({ layer: 'ground', x: W + 20, y: GROUND, vx: 12, draw(g, e, x, y, c) {
    rect(g, x - 8, y - 9, 16, 5, '#d8d8d0'); rect(g, x - 1, y - 16, 2, 7, '#aaa'); rect(g, x - 3, y - 18, 6, 2, '#ccc');
    for (const dx of [-6, 0, 6]) disc(g, x + dx, y - 2, 2, '#333'); if (Math.abs(x - CX) < 30 && c.beat % 2) rect(g, x + 4, y - 14, 4, 1, '#ccc');
  } }); } },
  dustDevil: { spawn(G) { G.addEnt({ layer: 'mid', x: W + 20, y: GROUND - 6, vx: -14, life: 25, draw(g, e, x, y, c) { for (let k = 0; k < 14; k++) { const r = 2 + k * 0.8, a = c.t * 8 + k; rect(g, x + Math.cos(a) * r, y - k * 3, 2, 2, 'rgba(200,120,80,0.6)'); } } }); } },
  marmot: { spawn(G) { G.addEnt({ layer: 'ground', x: W + 20, y: GROUND, draw(g, e, x, y, c) {
    const up = c.beat % 4 < 2 ? Math.round(clamp(c.ph * 3) * 6) : 0;
    rect(g, x - 4, y - 1, 8, 2, '#3a2a1a'); if (up) { rect(g, x - 2, y - up, 5, up, '#a07040'); rect(g, x, y - up + 1, 1, 1, '#000'); rect(g, x + 2, y - up + 2, 1, 1, '#000'); }
    if (up && Math.abs(x - CX) < 40 && !e.said) { e.said = 1; G.emote('♪'); }
  } }); } },
  eagle: { spawn(G) { const cx = rnd(150, 260), cy = rnd(30, 50); G.addEnt({ layer: 'sky', x: 0, y: 0, life: 20, draw(g, e, x, y, c) { const a = c.t * 0.8; x = cx + Math.cos(a) * 40; y = cy + Math.sin(a) * 12; const f = flap(c); rect(g, x - 5, y - f, 5, 1, '#3a2a1a'); rect(g, x + 1, y - f, 5, 1, '#3a2a1a'); rect(g, x - 1, y, 3, 2, '#3a2a1a'); rect(g, x, y - 1, 1, 1, '#fff'); } }); } },
  cows: { spawn(G) { G.addEnt({ layer: 'mid', x: W + 20, y: GROUND - 10, draw(g, e, x, y, c) {
    rect(g, x - 8, y - 9, 16, 7, '#f4f4f4'); rect(g, x - 5, y - 9, 4, 3, '#222'); rect(g, x + 2, y - 6, 4, 3, '#222'); rect(g, x + 8, y - 11, 5, 5, '#f4f4f4'); rect(g, x + 11, y - 8, 2, 2, '#ffb0b0');
    for (const dx of [-7, -3, 3, 6]) rect(g, x + dx, y - 2, 1, 2, '#ddd'); if (c.beat % 8 === 0 && c.ph < 0.5) rect(g, x + 14, y - 16, 10, 5, '#fff'); if (c.beat % 8 === 0 && c.ph < 0.5) rect(g, x + 15, y - 15, 8, 1, '#555');
  } }); } },
  parrots: { spawn(G) { for (let k = 0; k < 3; k++) { const col = ['#e53935', '#1e88e5', '#ffd400'][k]; G.addEnt({ layer: 'sky', x: W + 10 + k * 16, y: 30 + k * 8, vx: -30, life: 18, draw(g, e, x, y, c) { y += Math.sin(c.t * 4 + k) * 3; const f = flap(c); rect(g, x - 2, y, 5, 2, col); rect(g, x - 1, y - 1 - f * 2, 3, 1, col); rect(g, x + 3, y - 1, 2, 2, col); rect(g, x + 5, y, 1, 1, '#333'); rect(g, x - 4, y + 1, 2, 1, '#2f8a3f'); } }); } } },
  butterflies: { spawn(G) { for (let k = 0; k < 4; k++) { const col = pick(['#ff6fb5', '#ffd400', '#4fd8ff', '#ffffff']); G.addEnt({ layer: 'ground', x: W + 10 + k * 10, y: GROUND - 20, vx: -8, life: 25, draw(g, e, x, y, c) { x += Math.sin(c.t * 2 + k) * 6; y += Math.sin(c.t * 3 + k * 2) * 6; const f = flap(c); rect(g, x - 1 - f, y, 1 + f, 2, col); rect(g, x + 1, y, 1 + f, 2, col); rect(g, x, y, 1, 2, '#222'); } }); } } },
  dolphins: { spawn(G) { for (let k = 0; k < 2; k++) G.addEnt({ layer: 'mid', x: W + 20 + k * 20, y: GROUND - 20, vx: -10, life: 30, draw(g, e, x, y, c) {
    const u = ((c.beat + k) % 2 + c.ph) / 2; if (u > 0.7) return; const v = u / 0.7, h = Math.sin(v * Math.PI) * 14;
    rect(g, x - 4 + v * 10, y - h, 7, 3, '#7a9ab8'); rect(g, x - 1 + v * 10, y - h - 2, 2, 2, '#7a9ab8'); rect(g, x - 6 + v * 10, y - h + (v < 0.5 ? 1 : -1), 2, 2, '#7a9ab8');
  } }); } },
  seagulls: { spawn(G) { for (let k = 0; k < 3; k++) G.addEnt({ layer: 'sky', x: W + k * 18, y: 30 + k * 10, vx: -22, life: 22, draw(g, e, x, y, c) { const f = flap(c); rect(g, x - 3, y - f, 3, 1, '#ffffff'); rect(g, x + 1, y - f, 3, 1, '#ffffff'); rect(g, x, y, 1, 1, '#ffffff'); } }); } },
  rainbow: { rare: true, banner: ['ARCOBALENO!', 'dopo la pioggia'], spawn(G) { G.addEnt({ layer: 'sky', x: 200, y: GROUND - 20, life: 30, draw(g, e, x, y, c) {
    const a = clamp(Math.min(c.t - e.born, e.born + 30 - c.t) / 3) * 0.55;
    ['#ff4a4a', '#ff9a1a', '#ffe14d', '#5fd35f', '#4fa8ff', '#8a5aff'].forEach((col, k) => { g.fillStyle = col; g.globalAlpha = a; for (let i = -40; i <= 40; i++) { const r = 60 - k * 3, yy = y - Math.sqrt(Math.max(0, r * r - (i * r / 40) ** 2)); g.fillRect(x + i * r / 40, yy, 2, 2); } });
    g.globalAlpha = 1;
  } }); } },
  fishSchool: { spawn(G) { const col = pick(['#ffb347', '#4fd8ff', '#ff6f91', '#ffe14d']), y0 = rnd(50, 110); for (let k = 0; k < 8; k++) G.addEnt({ layer: 'mid', x: W + 10 + (k % 4) * 8, y: y0 + Math.floor(k / 4) * 6 + (k % 2) * 3, vx: -26, life: 30, draw(g, e, x, y, c) { y += Math.sin(c.t * 4 + k) * 2; rect(g, x, y, 4, 2, col); rect(g, x + 4, y - 1, 2, 4, col); } }); } },
  jellyfish: { spawn(G) { for (let k = 0; k < 3; k++) G.addEnt({ layer: 'mid', x: W + 10 + k * 30, y: 60 + k * 15, vx: -4, life: 40, draw(g, e, x, y, c) {
    y += Math.sin(c.t * 1.5 + k) * 8; const col = ['#ff9fe8', '#9fd3ff', '#c89fff'][k];
    rect(g, x - 4, y - 4, 8, 4, col); rect(g, x - 3, y - 5, 6, 1, col); for (let t2 = 0; t2 < 4; t2++) rect(g, x - 3 + t2 * 2, y, 1, 5 + ((c.beat + t2) % 2), col);
    if (c.pulse > 0.4) glowRect(c, x - 3, y - 4, 6, 3, '#ffffff');
  } }); } },
  turtle: { spawn(G) { G.addEnt({ layer: 'mid', x: W + 20, y: 90, vx: -9, life: 40, draw(g, e, x, y, c) { y += Math.sin(c.t) * 4; rect(g, x - 6, y - 3, 12, 5, '#3a7a3a'); rect(g, x - 4, y - 4, 8, 1, '#5a9a4a'); rect(g, x - 9, y - 2, 3, 3, '#8aba7a'); rect(g, x - 9, y - 2, 1, 1, '#000'); const f = flap(c); rect(g, x - 5, y + 2 + f, 3, 2, '#8aba7a'); rect(g, x + 3, y + 2 - f, 3, 2, '#8aba7a'); } }); } },
  flyingCars: { spawn(G) { for (let k = 0; k < 3; k++) { const dir = k % 2 ? 1 : -1, col = pick(['#ff2bd6', '#00e5ff', '#ffd400']); G.addEnt({ layer: 'sky', x: dir > 0 ? -20 - k * 40 : W + 20 + k * 40, y: 28 + k * 14, vx: dir * (50 + k * 10), life: 14, draw(g, e, x, y, c) { rect(g, x - 6, y, 12, 3, '#3a3a5a'); rect(g, x - 3, y - 2, 6, 2, '#5a5a8a'); glowRect(c, x + (dir > 0 ? 6 : -7), y + 1, 1, 1, col); glowRect(c, x - 5, y + 3, 10, 1, col); } }); } } },
};

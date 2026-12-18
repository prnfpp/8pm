'use strict';
// ---------------------------------------------------------------- veicoli e scene di viaggio
function headIn(g, x, y, look) {   // testa del personaggio dentro un finestrino (x,y = angolo in alto a sinistra)
  rect(g, x, y, 5, 5, look.skin); rect(g, x, y, 5, 2, look.hair === 'bald' ? look.skin : look.hairColor);
  rect(g, x + 3, y + 2, 1, 1, '#1a1a2e'); if (look.glasses !== 'none') rect(g, x + 2, y + 2, 3, 1, '#222');
}
function skyGrad(g, top, bot, h = H) { const a = hexRGB(top), b = hexRGB(bot); for (let i = 0; i < 12; i++) rect(g, 0, Math.floor(i * h / 12), W, Math.ceil(h / 12) + 1, rgbStr(mixRGB(a, b, i / 11))); }

const VEHICLES = {
  plane: {
    name: 'aereo', mode: 'ground', verb: 'in volo verso',
    sprite(g, x, y, c, look, inside) {
      const col = '#1e6ad8';
      rect(g, x - 18, y - 14, 36, 8, '#f2f2f2'); rect(g, x + 18, y - 13, 3, 6, '#e8e8e8'); rect(g, x + 21, y - 11, 1, 3, '#d8d8d8');
      rect(g, x - 18, y - 9, 36, 1, col); tri(g, x - 16, y - 23, y - 13, 3, col); rect(g, x - 18, y - 14, 3, 1, col);
      rect(g, x - 8, y - 8, 16, 2, '#cfcfd8'); rect(g, x + 15, y - 13, 3, 2, '#4fc3f7');
      for (let k = 0; k < 5; k++) rect(g, x - 12 + k * 5, y - 13, 2, 2, '#4fc3f7');
      if (inside) headIn(g, x + 9, y - 15, look);
      if (c.onGround) { rect(g, x - 7, y - 6, 1, 4, '#333'); rect(g, x + 8, y - 6, 1, 4, '#333'); rect(g, x - 8, y - 2, 3, 2, '#111'); rect(g, x + 7, y - 2, 3, 2, '#111'); }
    },
    scene(g, c) {
      const sk = c.time === 'night' ? ['#0b0e2a', '#2a2a5a'] : c.time === 'sunset' ? ['#3b4a8a', '#f59a5a'] : ['#4f98e0', '#cfe8ff'];
      skyGrad(g, sk[0], sk[1]);
      if (c.time === 'night') stars(g, c); else disc(g, 250, 30, 10, c.time === 'sunset' ? '#ffb060' : '#fff3a0');
      for (let i = 0; i < 6; i++) { const x = wrap(i * 70 - c.t * 40, 420) - 50, y = 120 + (i * 13) % 40; rect(g, x, y, 34, 6, 'rgba(255,255,255,0.9)'); rect(g, x + 6, y - 4, 20, 4, 'rgba(255,255,255,0.9)'); }
      const y = 90 + Math.sin(c.t * 1.5) * 4 + (c.stunt ? Math.sin(c.t * 8) * 10 : 0) - c.pulse * 2;
      for (let k = 0; k < 30; k += 2) rect(g, 110 - 18 - k * 2, y - 10 + (k % 4 ? 1 : 0), 2, 1, `rgba(255,255,255,${0.6 - k / 60})`);
      this.sprite(g, 120, y, c, c.look, true);
      for (let i = 0; i < 4; i++) { const x = wrap(i * 110 - c.t * 90, 440) - 60, y2 = 20 + (i * 23) % 50; rect(g, x, y2, 26, 5, 'rgba(255,255,255,0.75)'); }
    },
  },
  rocket: {
    name: 'razzo', mode: 'up', verb: 'in rotta verso',
    sprite(g, x, y, c, look, inside, firing) {
      rect(g, x - 4, y - 34, 9, 28, '#f2f2f2'); rect(g, x - 4, y - 34, 2, 28, '#d8d8e0');
      tri(g, x, y - 44, y - 33, 4, '#e53935'); rect(g, x - 8, y - 12, 4, 8, '#e53935'); rect(g, x + 5, y - 12, 4, 8, '#e53935'); rect(g, x - 1, y - 10, 3, 6, '#e53935');
      disc(g, x, y - 24, 3, '#4fc3f7'); if (inside) headIn(g, x - 2, y - 26, look);
      rect(g, x - 4, y - 16, 9, 1, '#e53935');
      if (firing) { const f = (c.t * 30 | 0) % 3; rect(g, x - 3, y - 6, 7, 4 + f, '#ffd400'); rect(g, x - 2, y - 2 + f, 5, 4, '#ff8a00'); rect(g, x - 1, y + 2 + f, 3, 3, '#ff4a2a'); }
    },
    scene(g, c) {
      rect(g, 0, 0, W, H, '#02020a');
      for (let i = 0; i < 70; i++) { const x = (i * 97) % W, sp = 40 + (i % 5) * 50, y = wrap((i * 53) + c.t * sp, H + 20) - 10; rect(g, x, y, 1, 1 + (sp > 150 ? 4 : 1), i % 7 ? '#ffffff' : '#9fd3ff'); }
      const u = c.u;
      if (u < 0.5) disc(g, 160, H + 30 + u * 260, Math.round(60 * (1 - u)), '#2a6ad8');
      if (u > 0.45) { const r = Math.round(10 + (u - 0.45) * 90), col = c.dest === 'marte' ? '#c0603a' : c.dest === 'luna' ? '#9a9aa6' : '#2a6ad8'; disc(g, 160, -40 + (u - 0.45) * 120, r, col); }
      const x = 160 + Math.sin(c.t * 1.3) * 6 + (c.stunt ? Math.sin(c.t * 10) * 8 : 0), y = 120 + Math.sin(c.t * 9) * 1;
      this.sprite(g, x, y, c, c.look, true, true);
    },
  },
  ship: {
    name: 'nave', mode: 'ground', verb: 'in navigazione verso',
    sprite(g, x, y, c, look, inside) {
      if (c.onGround) { rect(g, x - 30, y - 2, 60, H - y + 2, '#2a8ad0'); rect(g, x - 40, y - 3, 12, 3, '#8a5a3a'); }
      rect(g, x - 24, y - 9, 48, 7, '#c0392b'); rect(g, x - 26, y - 10, 52, 2, '#2a2a2a'); rect(g, x + 22, y - 12, 6, 3, '#c0392b');
      rect(g, x - 10, y - 18, 18, 8, '#f2f2f2'); for (let k = 0; k < 3; k++) rect(g, x - 8 + k * 5, y - 16, 3, 2, '#4fc3f7');
      rect(g, x + 2, y - 25, 4, 7, '#e8b13a'); rect(g, x + 2, y - 25, 4, 1, '#222');
      if (inside) headIn(g, x - 8, y - 23, look);
    },
    scene(g, c) {
      const sk = c.time === 'night' ? ['#050a25', '#1a2050'] : c.dest === 'antartide' ? ['#9cd0f0', '#eef8ff'] : ['#4fb8f0', '#c8f0ff'];
      skyGrad(g, sk[0], sk[1], 110); if (c.time === 'night') stars(g, c);
      rect(g, 0, 100, W, H - 100, c.time === 'night' ? '#0a2a5a' : '#2a8ad0');
      for (let y = 104; y < H; y += 6) for (let x = -wrap(c.t * (10 + y / 4), 26); x < W; x += 26) rect(g, x, y, 10, 1, 'rgba(255,255,255,0.4)');
      if (c.dest === 'antartide' && c.u > 0.4) { const x = W - (c.u - 0.4) * 300; rect(g, x, 82, 40, 20, '#f4fbff'); tri(g, x + 14, 66, 84, 14, '#f4fbff'); }
      const rock = Math.sin(c.t * 1.8) * 2 + (c.stunt ? Math.sin(c.t * 9) * 4 : 0);
      this.sprite(g, 140, 120 + rock, c, c.look, true);
      for (let k = 0; k < 4; k++) rect(g, 142 + k * 4 + Math.sin(c.t * 3 + k) * 2, 90 - k * 5 - (c.t * 10 % 5), 3, 3, 'rgba(220,220,220,0.6)');
    },
  },
  train: {
    name: 'treno', mode: 'ground', verb: 'in treno verso',
    sprite(g, x, y, c, look, inside) {
      for (let k = 0; k < 2; k++) { const cx = x - 34 - k * 33; rect(g, cx - 15, y - 16, 31, 12, '#f2f2f2'); rect(g, cx - 15, y - 9, 31, 2, '#c0392b'); for (let w2 = 0; w2 < 4; w2++) rect(g, cx - 12 + w2 * 7, y - 14, 4, 3, '#2a3a5a'); rect(g, cx - 10, y - 4, 4, 3, '#222'); rect(g, cx + 6, y - 4, 4, 3, '#222'); }
      rect(g, x - 18, y - 16, 30, 12, '#f2f2f2'); tri(g, x + 12, y - 16, y - 4, 8, '#f2f2f2'); rect(g, x - 18, y - 9, 36, 2, '#c0392b');
      rect(g, x + 8, y - 14, 6, 3, '#2a3a5a'); rect(g, x - 12, y - 4, 4, 3, '#222'); rect(g, x + 4, y - 4, 4, 3, '#222');
      if (inside) headIn(g, x - 8, y - 15, look);
    },
    scene(g, c) {
      const sk = c.time === 'night' ? ['#060a1e', '#1a2448'] : ['#6fb0e8', '#f0f0d8']; skyGrad(g, sk[0], sk[1], 120); if (c.time === 'night') stars(g, c);
      for (let x = 0; x < W; x += 2) { const h = 20 + Math.sin((x + c.t * 20) * 0.02) * 12 + Math.sin((x + c.t * 20) * 0.05) * 5; rect(g, x, 120 - h, 2, h, '#7a9a6a'); }
      for (let x = 0; x < W; x += 2) { const h = 10 + Math.sin((x + c.t * 70) * 0.04) * 6; rect(g, x, 128 - h, 2, h, '#4a7a4a'); }
      rect(g, 0, 128, W, H - 128, '#5a8a4a'); rect(g, 0, 140, W, 3, '#6a5a4a'); for (let x = -wrap(c.t * 160, 10); x < W; x += 10) rect(g, x, 143, 4, 1, '#3a2a1a');
      const pole = wrap(-c.t * 160 + c.ph * 0, 120); rect(g, pole, 80, 2, 60, '#444'); rect(g, pole - 6, 80, 14, 1, '#444');
      this.sprite(g, 230, 140 + (c.pulse > 0.6 ? -1 : 0), c, c.look, true);
    },
  },
  balloon: {
    name: 'mongolfiera', mode: 'up', verb: 'in mongolfiera verso',
    sprite(g, x, y, c, look, inside) {
      const cols = ['#e53935', '#ffd400', '#1e88e5'];
      disc(g, x, y - 40, 13, cols[0]); for (let k = -2; k <= 2; k++) rect(g, x + k * 5 - 1, y - 52 + Math.abs(k) * 2, 3, 24 - Math.abs(k) * 4, cols[(k + 3) % 3]);
      rect(g, x - 5, y - 28, 1, 14, '#5a3a1a'); rect(g, x + 4, y - 28, 1, 14, '#5a3a1a');
      rect(g, x - 6, y - 14, 12, 8, '#8a5a3a'); rect(g, x - 6, y - 14, 12, 1, '#6a3a1a');
      if (inside) headIn(g, x - 2, y - 19, look);
      if (c.firing) { rect(g, x - 1, y - 27, 3, 3, '#ffd400'); }
    },
    scene(g, c) {
      const sk = c.time === 'night' ? ['#0b0e2a', '#2a2a5a'] : c.time === 'sunset' ? ['#3b4a8a', '#f59a5a'] : ['#6fb0e8', '#f6e3c0'];
      skyGrad(g, sk[0], sk[1]); if (c.time === 'night') stars(g, c);
      for (let x = 0; x < W; x += 2) rect(g, x, 160 - 10 * Math.sin((x + c.t * 6) * 0.03), 2, 40, '#6a8a5a');
      for (let i = 0; i < 5; i++) { const x = wrap(i * 90 - c.t * 12, 420) - 50, y = 40 + (i * 29) % 80; rect(g, x, y, 30, 5, 'rgba(255,255,255,0.8)'); rect(g, x + 5, y - 3, 18, 3, 'rgba(255,255,255,0.8)'); }
      for (let k = 0; k < 3; k++) { const bx = wrap(300 - c.t * 25 - k * 12, 400), by = 50 + k * 4 + (k % 2 ? 0 : (c.beat % 2)); rect(g, bx, by, 2, 1, '#222'); rect(g, bx + 2, by - 1, 2, 1, '#222'); }
      this.sprite(g, 140, 110 + Math.sin(c.t * 0.8) * 6 - c.pulse * 2, Object.assign({}, c, { firing: c.pulse > 0.6 }), c.look, true);
    },
  },
  submarine: {
    name: 'sottomarino', mode: 'ground', verb: 'in immersione verso',
    sprite(g, x, y, c, look, inside) {
      if (c.onGround) { rect(g, x - 30, y - 2, 60, H - y + 2, '#2a8ad0'); }
      rect(g, x - 16, y - 14, 32, 10, '#ffd400'); rect(g, x - 18, y - 12, 2, 6, '#ffd400'); rect(g, x + 16, y - 12, 2, 6, '#ffd400');
      rect(g, x - 3, y - 20, 9, 6, '#ffc400'); rect(g, x + 2, y - 25, 1, 5, '#555'); rect(g, x + 2, y - 25, 3, 1, '#555');
      disc(g, x + 8, y - 9, 2, '#4fc3f7'); disc(g, x - 2, y - 9, 2, '#4fc3f7'); if (inside) headIn(g, x - 4, y - 12, look);
      rect(g, x - 21, y - 12 + ((c.t * 12 | 0) % 2) * 3, 2, 3, '#888');
    },
    scene(g, c) {
      skyGrad(g, '#0a5a8a', '#021a3a');
      for (let i = 0; i < 25; i++) { const x = (i * 131) % W, y = wrap(H - (c.t * (15 + i % 4 * 8) + i * 40), H + 10); rect(g, x, y, 2, 2, 'rgba(200,240,255,0.6)'); }
      for (let k = 0; k < 6; k++) { const fx = wrap(W - c.t * (30 + k * 6) + k * 60, W + 40) - 20, fy = 40 + k * 18; rect(g, fx, fy, 5, 2, '#ff8a00'); rect(g, fx + 5, fy - 1, 2, 4, '#ff8a00'); }
      rect(g, 0, 160, W, 20, '#3a4a5a');
      this.sprite(g, 150, 100 + Math.sin(c.t * 1.2) * 4 + (c.stunt ? Math.sin(c.t * 8) * 6 : 0), c, c.look, true);
    },
  },
  tunnel: {
    name: 'carrello in galleria', mode: 'ground', verb: 'in galleria verso',
    sprite(g, x, y, c, look, inside) {
      if (c.onGround) { rect(g, x + 16, y - 40, 40, 40, '#5a5a5a'); rect(g, x + 22, y - 32, 28, 32, '#0a0a0a'); rect(g, x + 26, y - 36, 20, 4, '#0a0a0a'); }
      rect(g, x - 9, y - 10, 18, 7, '#6a6a70'); rect(g, x - 9, y - 10, 18, 1, '#9a9aa0'); disc(g, x - 5, y - 2, 2, '#222'); disc(g, x + 5, y - 2, 2, '#222');
      if (inside) { headIn(g, x - 2, y - 15, look); rect(g, x + 3, y - 18, 2, 5, look.skin); }
    },
    scene(g, c) {
      rect(g, 0, 0, W, H, '#14100c');
      for (let y = 0; y < H; y += 8) for (let x = -wrap(c.t * 120 + y * 7, 24); x < W; x += 24) rect(g, x, y, 10, 3, '#221a14');
      const lamp = wrap(-c.t * 120 * 0 + (c.beat % 2) * 0, 1);
      for (let k = 0; k < 4; k++) { const lx = wrap(k * 90 - (c.beat + c.ph) * 45, 360) - 20; rect(g, lx, 40, 4, 3, '#ffcf7a'); g.fillStyle = 'rgba(255,200,120,0.12)'; g.beginPath(); g.moveTo(lx, 43); g.lineTo(lx + 4, 43); g.lineTo(lx + 30, 140); g.lineTo(lx - 26, 140); g.fill(); }
      void lamp;
      rect(g, 0, 140, W, 3, '#6a5a4a'); for (let x = -wrap(c.t * 150, 9); x < W; x += 9) rect(g, x, 143, 4, 2, '#3a2a1a');
      if ((c.t * 8 | 0) % 3 === 0) rect(g, 150 + rnd(-8, 8), 138 + rnd(-2, 2), 1, 1, '#ffd400');
      this.sprite(g, 160, 140 - (c.pulse > 0.6 ? 2 : 0), c, c.look, true);
    },
  },
};

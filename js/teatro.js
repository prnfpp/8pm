'use strict';
// ---------------------------------------------------------------- teatro: Otto dirige l'orchestra
// La scena per la musica classica. Si vede con gli occhi dei musicisti: Otto in frac sul podio, la platea e i palchi
// dietro di lui, le spalle dell'orchestra davanti. Non serve un ritmo sicuro: i gesti seguono il volume,
// ogni sezione suona con le sue note (gravi, medie, acute) e il lampadario si accende nei crescendo.
// Se la musica è un valzer (Ears.S.waltz) la platea diventa una sala da ballo e gli amici di Otto girano in coppia.
// Quando la musica tace: inchino, applausi e rose.
const Teatro = (() => {
  // dove arriva la mano destra a ogni battito (coordinate del personaggio), come un vero direttore
  const PATH = { 4: [[14, 12], [11, 8], [20, 7], [15, -1]], 3: [[14, 12], [20, 7], [15, -1]] };
  const REST = [14, 6], FRIENDS = ['kay', 'zef', 'lola', 'mia', 'volt', 'bruna', 'pino', 'yuri'];
  const GOWN = ['#c04060', '#3a6ad8', '#e8b13a', '#7a4fd1'];
  // orchestra di spalle: x, strumento, bande dell'equalizzatore che ascolta
  const PLAYERS = [[4, 'violin', 6, 10], [36, 'violin', 6, 10], [68, 'violin', 7, 11], [100, 'flute', 11, 15], [204, 'horn', 4, 8], [236, 'cello', 1, 5], [270, 'cello', 1, 5], [302, 'timpani', 0, 2]];
  const HAIR = ['#2b1b0e', '#9a9a9a', '#a0522d', '#1a1a1a', '#e8c547', '#6b3e1e', '#f2f2f2', '#1a1a1a'];
  const coupleCv = document.createElement('canvas'); coupleCv.width = 64; coupleCv.height = 40; const coupleG = coupleCv.getContext('2d');
  const bowCv = document.createElement('canvas'); bowCv.width = 64; bowCv.height = 72; const bowG = bowCv.getContext('2d');
  const bandE = PLAYERS.map(() => 0), bow = PLAYERS.map((_, i) => i);
  let t = 0, beat = 0, ph0 = 0, fast = 0, slow = 0, peak = 0.02, loud = 0, swell = 0, light = 0.4, open = 0, floor = 0, quiet = 0, bowT = -99, played = 0, parts = [], turn = 0, hand = [...REST], left = [...REST], hit = 0;

  function enter() { open = 0; quiet = 0; bowT = -99; played = 0; parts = []; floor = 0; beat = 0; }
  function onBeat() { beat++; hit = 1; }

  function update(dt) {
    const S = Ears.S; t += dt; ph0 = Clock.phase(Ears.vtime());
    open = Math.min(1, open + dt / 1.6); hit = Math.max(0, hit - dt * 4);
    // dinamica: volume di adesso rispetto al più forte sentito da poco; crescendo: ultimo secondo contro gli ultimi 5
    fast += (S.rms - fast) * Math.min(1, dt * 4); slow += (S.rms - slow) * Math.min(1, dt * 0.25);
    peak = Math.max(fast, peak * (1 - dt * 0.03), 0.004);
    const silent = S.running && S.quietFor > 1.2;
    loud += ((silent ? 0 : clamp(fast / peak)) - loud) * Math.min(1, dt * 3);
    swell += ((silent ? 0 : clamp((fast / Math.max(slow, 1e-4) - 1.05) * 1.6)) - swell) * Math.min(1, dt * 2);
    light += ((silent ? 0.75 : 0.25 + 0.5 * loud + 0.35 * swell) - light) * Math.min(1, dt * 1.5);
    floor = clamp(floor + (S.waltz ? dt : -dt) / 2);
    turn += dt * (0.8 + 0.5 * loud) * (silent ? 0 : 1);
    PLAYERS.forEach((p, i) => {
      let e = 0; for (let b = p[2]; b <= p[3]; b++) e = Math.max(e, S.eq[b]);
      bandE[i] += ((silent || !S.running ? 0 : e) - bandE[i]) * Math.min(1, dt * 8); bow[i] += dt * (1.5 + 5 * bandE[i]);
    });
    // applausi solo dopo almeno 15 s di musica: non per un colpo di tosse
    if (silent) { quiet += dt; if (quiet > 1 && played > 15) { bowT = t; played = 0; } }
    else { quiet = 0; if (S.running) played += dt; if (played > 3) bowT = -99; }
    if (t - bowT < 7 && Math.random() < dt * 9) parts.push({ x: rnd(70, 250), y: -4, vx: rnd(-10, 10), vy: rnd(40, 70), rose: true, life: 4 });
    if (!silent && swell > 0.35 && Math.random() < dt * 8 * swell) parts.push({ x: 160 + rnd(-60, 60), y: 118, vx: rnd(-14, 14), vy: rnd(-34, -18), life: 2.2 });
    for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.rose && p.y > 141) { p.y = 141; p.vx = p.vy = 0; } }
    parts = parts.filter(p => p.life > 0);
    moveHands(dt, silent);
  }

  function moveHands(dt, silent) {
    const P = PATH[Ears.S.waltz ? 3 : 4], n = P.length, a = P[beat % n], b = P[(beat + 1) % n], e = ph0 * ph0 * (3 - 2 * ph0);
    const amp = 0.45 + 0.6 * loud + 0.35 * swell;                // piano: gesti raccolti; forte: braccia larghe
    let x = lerp(a[0], b[0], e), y = lerp(a[1], b[1], e) - Math.sin(Math.PI * ph0) * 2;      // rimbalzo tra un battito e l'altro
    x = REST[0] + (x - REST[0]) * amp; y = REST[1] + (y - REST[1]) * amp;
    // la sinistra raddoppia nel forte, sale nei crescendo, chiede "piano" con il palmo basso
    let lx = lerp(15, x, clamp(loud * 1.5 - 0.5)), ly = lerp(9 + Math.sin(t * 1.6), y, clamp(loud * 1.5 - 0.5)) - 7 * swell;
    if (silent) { x = lx = 11; y = ly = 11; }
    const k = Math.min(1, dt * 14);
    hand = [lerp(hand[0], x, k), lerp(hand[1], y, k)]; left = [lerp(left[0], lx, k * 0.6), lerp(left[1], ly, k * 0.6)];
  }

  // ---------------------------------------------------------------- disegno
  function render(g) {
    hall(g);
    const clap = t - bowT < 7 ? 1 : 0;
    if (floor < 1) seats(g, clap, 1 - floor);
    if (floor > 0) ballroom(g, floor);
    chandelier(g);
    podium(g);
    for (const p of parts) if (!p.rose) note(g, p);
    otto(g);
    for (const p of parts) if (p.rose) { rect(g, p.x, p.y, 3, 3, '#e5395a'); rect(g, p.x + 1, p.y + 3, 1, 3, '#3a8a3f'); }
    PLAYERS.forEach((p, i) => player(g, p, i));
    curtain(g);
    g.globalAlpha = 1;
  }
  const warm = (dark, bright) => mixHex(dark, bright, clamp(light));

  function hall(g) {
    rect(g, 0, 90, W, H - 90, '#120810');              // buca dell'orchestra e fondo della platea
    for (let i = 0; i < 9; i++) rect(g, 0, i * 12, W, 12, mixHex('#1c0a14', warm('#2c1018', '#5a2426'), i / 8));
    // tre ordini di palchi, più larghi verso i lati per dare la curva della sala
    for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) {
      const u = (i - 5.5) / 5.5, x = 160 + (i - 5.5) * 27, y = 12 + r * 27 - Math.round(u * u * 7);
      rect(g, x - 13, y + 17, 27, 6, warm('#6a4a1c', '#d8a23c')); rect(g, x - 13, y + 17, 27, 1, warm('#9a7430', '#ffe08a')); rect(g, x - 2, y + 19, 4, 2, warm('#7a2020', '#c03a3a'));
      rect(g, x - 9, y, 19, 17, '#16060e'); rect(g, x - 7, y - 2, 15, 2, '#16060e');
      rect(g, x - 13, y - 2, 4, 19, warm('#4a2c18', '#a87430'));
      rect(g, x - 9, y, 3, 17, warm('#5a1420', '#a02a34')); rect(g, x + 7, y, 3, 17, warm('#5a1420', '#a02a34'));
      const s = (i * 7 + r * 5) % 4;                                // spettatori nei palchi
      if (s) { const c = warm('#3a2430', '#8a5a50'); rect(g, x - 4, y + 9, 4, 4, c); rect(g, x - 5, y + 13, 6, 4, '#0e0610'); if (s > 1) { rect(g, x + 2, y + 10, 4, 4, c); rect(g, x + 1, y + 14, 6, 3, '#0e0610'); } }
    }
  }
  function seats(g, clap, alpha) {
    g.globalAlpha = alpha; rect(g, 0, 96, W, 60, '#1a0810');
    for (let r = 0; r < 4; r++) for (let i = 0; i < 22 - r; i++) {
      const step = 14 + r * 2, x = 160 + (i - (21 - r) / 2) * step, y = 98 + r * 11, k = i * 5 + r * 3;
      rect(g, x - 5, y + 4, 11, 9, warm('#4a1018', ['#7a1c28', '#86202c', '#922430', '#9c2834'][r]));
      if (k % 7 === 0) continue;                                     // qualche posto vuoto
      const up = clap && (Math.floor(t * 9 + k) % 2);
      rect(g, x - 2, y - 2 - (clap && k % 3 ? 2 : 0), 5, 5, shade(LOOK.skin[k % LOOK.skin.length], 0.35 + 0.35 * light)); rect(g, x - 2, y - 3 - (clap && k % 3 ? 2 : 0), 5, 2, shade(LOOK.hairColor[k % LOOK.hairColor.length], 0.5));
      if (clap) { const c = shade(LOOK.skin[k % LOOK.skin.length], 0.8); rect(g, x - (up ? 1 : 4), y + 2, 2, 3, c); rect(g, x + (up ? 1 : 4), y + 2, 2, 3, c); }
    }
    g.globalAlpha = 1;
  }
  // sala da ballo: parquet lucido e quattro coppie che girano, su sé stesse e intorno alla sala
  function ballroom(g, alpha) {
    g.globalAlpha = alpha;
    for (let y = 96; y < 156; y += 4) for (let x = -(y % 8) * 2; x < W; x += 16) rect(g, x, y, 16, 4, ((x >> 4) + (y >> 2)) % 2 ? warm('#5a3418', '#a8703a') : warm('#4c2a12', '#986030'));
    const C = [0, 1, 2, 3].map(i => { const a = turn * 0.4 + i * Math.PI / 2; return { i, x: 160 + Math.cos(a) * 104, y: 134 + Math.sin(a) * 12, spin: turn * 2.1 + i }; }).sort((a, b) => a.y - b.y);
    for (const c of C) {
      const s = Math.cos(c.spin), side = Math.round(s * 5), front = Math.sin(c.spin) > 0, w = 12 + Math.round(Math.abs(Math.sin(c.spin)) * 3), col = GOWN[c.i], q = coupleG;
      const A = CAST[FRIENDS[c.i * 2]].look, B = CAST[FRIENDS[c.i * 2 + 1]].look, y = 36 - Math.round(Math.abs(Math.sin(c.spin * 1.5)));
      q.clearRect(0, 0, 64, 40);
      const lead = () => drawChar(q, 32 - side, y, { a: ['hip', 'forward'], l: 'stand', f: s < 0, happy: true }, dressFor(B, 'frac'), t);
      const gown = () => { drawChar(q, 32 + side, y, { a: ['hip', 'forward'], l: 'stand', f: s >= 0, happy: true }, { ...A, top: 'dress', topColor: col, acc: 'none', pattern: 'none', sunhat: false }, t); rect(q, 32 + side - w / 2, y - 5, w, 4, col); rect(q, 32 + side - w / 2 - 1, y - 2, w + 2, 1, shade(col, 0.7)); };
      if (front) { lead(); gown(); } else { gown(); lead(); }
      g.globalAlpha = alpha; rect(g, c.x - 18, c.y - 1, 36, 3, 'rgba(0,0,0,0.3)');
      g.imageSmoothingEnabled = false; g.drawImage(coupleCv, Math.round(c.x) - 64, Math.round(c.y) - 72, 128, 80);
    }
    g.globalAlpha = 1;
  }
  function chandelier(g) {
    const sw = Math.round(Math.sin(t * 0.7) * 1.5);
    g.fillStyle = '#ffd98a'; g.globalAlpha = 0.05 + 0.13 * light; for (const r of [70, 46, 26]) { g.beginPath(); g.arc(160 + sw, 14, r, 0, 6.3); g.fill(); }
    g.globalAlpha = 1; rect(g, 159 + sw, 0, 2, 6, '#8a6a2a'); rect(g, 144 + sw, 12, 33, 2, '#d8a23c'); rect(g, 150 + sw, 6, 21, 2, '#d8a23c');
    for (let i = 0; i < 7; i++) { const x = 144 + i * 5 + sw, on = light > 0.3 + 0.08 * ((i * 3) % 7); rect(g, x, 9, 2, 3, on ? '#fff6c8' : '#8a6a3a'); rect(g, x, 14, 2, 3 + (i % 2) * 2, warm('#7a8aa0', '#dff0ff')); }
  }
  function podium(g) {
    // il fascio di luce su Otto
    g.fillStyle = '#fff0c0'; g.globalAlpha = 0.06 + 0.08 * light; g.beginPath(); g.moveTo(140, 0); g.lineTo(180, 0); g.lineTo(214, 146); g.lineTo(106, 146); g.fill(); g.globalAlpha = 1;
    rect(g, 122, 144, 76, 4, '#b5803c'); rect(g, 122, 144, 76, 1, '#e8b868'); rect(g, 126, 148, 68, 32, '#5a3418'); rect(g, 132, 153, 56, 22, '#6e4220');
  }
  function otto(g) {
    const S = Ears.S, since = t - bowT, bowing = since < 7, look = dressFor(Game.look, 'frac');
    if (bowing) return inchino(g, since, look);
    const pose = { a: [left, hand], l: loud > 0.75 ? 'wide' : 'stand', h: hit > 0.5 && loud > 0.6 ? 'nod' : swell > 0.5 ? 'up' : '', y: 0, sx: 0, prop: 'baton', happy: loud > 0.5 || !S.running, f: false };
    pose.dy = loud < 0.25 && S.running ? 1 : 0;
    bigG.clearRect(0, 0, 64, 72); drawChar(bigG, 32, 64, pose, look, t);
    g.imageSmoothingEnabled = false; g.drawImage(bigCv, 160 - 32 * SCALE, 144 - 64 * SCALE, 64 * SCALE, 72 * SCALE);
  }
  // inchino: le gambe restano ferme e il busto si piega dalla vita, giù, fermo un attimo e su, due volte
  function inchino(g, since, look) {
    const u = since % 3.4, ease = v => v * v * (3 - 2 * v), b = ease(clamp(u / 0.7)) * (1 - ease(clamp((u - 1.7) / 0.8)));
    const HIP = 58, ang = Math.round(b * 8) / 8 * 1.15;           // a scatti, come il resto dei pixel
    bigG.clearRect(0, 0, 64, 72); drawChar(bigG, 32, 64, { a: b > 0.2 ? ['down', [6, 10]] : ['down', 'down'], l: 'stand', happy: true }, look, t);
    bowG.clearRect(0, 0, 64, 72); bowG.drawImage(bigCv, 0, 0, 64, HIP, 0, 0, 64, HIP);
    bigG.clearRect(0, 0, 64, HIP - 1);
    bigG.save(); bigG.translate(32, HIP - 1); bigG.rotate(ang); bigG.drawImage(bowCv, -32, 1 - HIP); bigG.restore();
    g.imageSmoothingEnabled = false; g.drawImage(bigCv, 160 - 32 * SCALE, 144 - 64 * SCALE, 64 * SCALE, 72 * SCALE);
  }
  function note(g, p) { g.globalAlpha = clamp(p.life); rect(g, p.x, p.y, 2, 7, '#ffe08a'); rect(g, p.x + 2, p.y, 3, 2, '#ffe08a'); rect(g, p.x - 2, p.y + 5, 4, 3, '#ffe08a'); g.globalAlpha = 1; }

  // un orchestrale di spalle, in controluce: il bordo si accende quando suona la sua sezione
  function player(g, [x, kind], i) {
    const e = bandE[i], y = 146 + (i % 2) * 3 - Math.round(e * 2 * Math.abs(Math.sin(bow[i]))), d = Math.round(Math.sin(bow[i]) * 5 * clamp(e * 1.6)), rim = mixHex('#3a2430', '#ffcf70', clamp(e * 1.2));
    const flip = x < 160 ? 1 : -1, X = (v, w) => flip > 0 ? x + v : x + 16 - v - w, B = (v, yy, w, h, c) => rect(g, X(v, w), yy, w, h, c);
    if (kind === 'timpani') { rect(g, x - 16, y + 12, 32, 24, '#b5652a'); rect(g, x - 16, y + 10, 32, 3, '#f0e6d0'); rect(g, x - 16, y + 16, 32, 1, '#e8b868'); }
    B(4, y, 8, 9, HAIR[i]); B(4, y, 8, 1, rim); B(6, y + 9, 4, 2, '#a87850');
    B(0, y + 11, 16, 26, '#14101e'); B(0, y + 11, 16, 1, rim); B(15, y + 12, 1, 8, rim);
    if (kind === 'violin') { B(12, y + 6, 8, 4, '#a8502a'); B(20, y + 7, 6, 1, '#3a1a0a'); g.fillStyle = '#f0e0c0'; for (let k = 0; k < 14; k++) g.fillRect(X(12 + k - 4, 1), Math.round(y + 1 + k * 0.6 + d - 2), 1, 1); }
    if (kind === 'cello') { B(17, y - 12, 2, 18, '#3a1a0a'); B(14, y + 6, 8, 24, '#8a3a1c'); B(13, y + 16, 10, 12, '#8a3a1c'); B(9 + d, y + 13, 18, 1, '#f0e0c0'); }
    if (kind === 'horn') { B(14, y + 4, 9, 9, '#e8b13a'); B(17, y + 7, 3, 3, '#5a3a10'); B(22, y + 9, 5, 6, '#ffd868'); }
    if (kind === 'flute') { B(9, y + 6 + Math.round(d / 4), 17, 2, '#dfe6f0'); B(16, y + 6 + Math.round(d / 4), 1, 1, '#8a94a4'); }
    if (kind === 'timpani') { rect(g, x - 9, y + 2 + Math.max(0, d), 2, 8, '#e8d8b0'); rect(g, x - 1, y + 2 + Math.max(0, -d), 2, 8, '#e8d8b0'); }
  }
  // sipario: si apre all'ingresso, poi resta ai lati e in alto
  function curtain(g) {
    const o = open * open * (3 - 2 * open), w = Math.round(lerp(162, 14, o));
    for (let x = 0; x < w; x += 6) { const c = (x / 6) % 2 ? '#8a1826' : '#a82434'; rect(g, x, 0, Math.min(6, w - x), H, c); rect(g, W - x - Math.min(6, w - x), 0, Math.min(6, w - x), H, c); }
    rect(g, w - 1, 0, 1, H, '#e8b13a'); rect(g, W - w, 0, 1, H, '#e8b13a');
    for (let x = 0; x < W; x += 20) { rect(g, x, 0, 20, 5, '#a82434'); rect(g, x + 2, 5, 16, 3, '#8a1826'); rect(g, x + 5, 8, 10, 1, '#e8b13a'); }
  }
  return { enter, onBeat, update, render, debug: () => ({ loud, swell, light, floor, bowing: t - bowT < 7 }) };
})();
window.Teatro = Teatro;

'use strict';
// ---------------------------------------------------------------- club: la scena per l'elettronica
// Un capannone buio: muro di luce, laser, fumo, pubblico in controluce e Otto che ondeggia davanti a tutti.
// Sull'elettronica il battito a volte si perde o cade in levare: qui niente scatta a tempo, quindi non si vede.
// Tutto segue l'intensità del suono e le sue bande con movimenti continui; ognuno del pubblico ha il suo passo.
// Nel build-up la sala si spegne piano, sul drop si riapre. Nessun lampo: la luce cambia sempre in almeno 0,4 s.
const Club = (() => {
  // una tinta alla volta, mai l'arcobaleno: [ombra, luce, laser]
  const TINTS = [['#1a0308', '#d4182c', '#ff4a52'], ['#04101c', '#2f86c8', '#7fd4ff'], ['#0d0d12', '#a8a8b8', '#f4f4ff'], ['#041410', '#1f9c78', '#6fffd0'], ['#100618', '#7a34c8', '#c48aff']];
  const COLS = 20, TINT_TIME = 40;
  const wall = new Float32Array(COLS), crowd = Array.from({ length: 39 }, (_, i) => ({ x: Math.floor(i / 3) * 27 + (i % 3) * 9 + (i * 5) % 7 - 10, row: i % 3, f: 0.7 + (i * 13 % 10) / 14, p: i * 2.4, arm: (i * 7) % 5 === 0 }));
  crowd.sort((a, b) => a.row - b.row);
  const haze = Array.from({ length: 9 }, (_, i) => ({ x: i * 41, y: 40 + (i * 37) % 90, r: 26 + (i * 11) % 22, v: 2 + (i % 4) }));
  let t = 0, sway = 0, fast = 0, peak = 0.02, power = 0, bass = 0, air = 0, light = 0.2, open = 0, boost = 0, tint = 0, prev = 0, fade = 1, tintT = 0;
  let hands = [[13, 12], [13, 12]];

  function enter() { open = 0; boost = 0; tintT = 0; }
  function next() { prev = tint; tint = (tint + 1) % TINTS.length; fade = 0; tintT = 0; }
  function drop() { boost = 1; next(); }

  function update(dt) {
    const S = Ears.S, k = r => Math.min(1, dt * r); t += dt;
    const silent = !S.running || S.quietFor > 1.2;
    open = Math.min(1, open + dt / 2.5); fade = Math.min(1, fade + dt / 2); tintT += dt; if (tintT > TINT_TIME) next();
    fast += (S.rms - fast) * k(3); peak = Math.max(fast, peak * (1 - dt * 0.02), 0.004);
    const band = (a, b) => { let s = 0; for (let i = a; i <= b; i++) s += S.eq[i]; return silent ? 0 : s / (b - a + 1); };
    // medie lente: la cassa si sente come un respiro, non come un colpo
    power += ((silent ? 0 : clamp(fast / peak)) - power) * k(1.5); bass += (band(0, 3) - bass) * k(3); air += (band(9, 15) - air) * k(2);
    boost = Math.max(0, boost - dt / 9);
    const dark = silent ? 0 : Stage.tension;                       // build-up: la sala si spegne e i laser si stringono
    light += (clamp((0.18 + 0.5 * power + 0.35 * boost) * (1 - 0.8 * dark)) - light) * k(2.4);
    for (let i = 0; i < COLS; i++) { const e = S.eq[Math.min(15, Math.floor(Math.abs(i - (COLS - 1) / 2) * 1.6))]; wall[i] += ((silent ? 0.08 : e) - wall[i]) * k(3.5); }
    sway += dt * (0.7 + 1.5 * power + 0.5 * boost);                 // l'ondeggiare accelera con l'energia, non con i BPM
    for (const h of haze) { h.x += h.v * dt * (1 + power); if (h.x > W + 50) h.x = -50; }
    // braccia: giù quando è scarno, su piano piano quando la musica si apre
    const up = clamp(power * 0.7 + boost * 0.8 - 0.35) * (1 - dark);
    [0, 1].forEach(i => { const a = sway * 0.9 + i * 1.9, x = 13 + 2 * Math.sin(a), y = lerp(12, -2, up) + Math.cos(a * 0.8) * (1 + 2 * up); hands[i] = [lerp(hands[i][0], x, k(3)), lerp(hands[i][1], y, k(3))]; });
  }

  const col = i => mixRGB(hexRGB(TINTS[prev][i]), hexRGB(TINTS[tint][i]), fade), css = (c, a) => `rgba(${c.map(Math.round).join(',')},${clamp(a).toFixed(3)})`;

  function render(g) {
    const shadow = col(0), glow = col(1), beam = col(2);
    g.globalAlpha = 1; rect(g, 0, 0, W, H, '#050507');
    for (let i = 0; i < 12; i++) rect(g, 0, i * 12, W, 12, css(shadow, (0.35 + 0.65 * light) * (1 - i / 16)));
    wallOfLight(g, glow, beam); truss(g);
    fog(g, glow); lasers(g, beam);
    rect(g, 0, 146, W, 34, '#060609'); rect(g, 0, 146, W, 1, css(glow, 0.25 + 0.5 * light));      // bordo del palco
    otto(g, beam); people(g, glow);
    if (open < 1) rect(g, 0, 0, W, H, `rgba(0,0,0,${(1 - open).toFixed(3)})`);
  }
  // muro di luce: colonne che crescono dal centro, dai bassi agli acuti
  function wallOfLight(g, glow, beam) {
    for (let i = 0; i < COLS; i++) {
      const x = 62 + i * 10, h = 10 + wall[i] * 58, drift = Math.sin(t * 0.5 + i * 0.7) * 6;
      for (let y = 0; y < 18; y++) {
        const yy = 20 + y * 6, d = Math.abs(yy + 2 - 74 - drift), a = clamp(1 - d / h) * (0.12 + 0.88 * light);
        rect(g, x, yy, 8, 4, css(glow, 0.05 + 0.75 * a)); if (a > 0.7) rect(g, x + 2, yy + 1, 4, 2, css(beam, (a - 0.7) * 2));
      }
    }
  }
  function truss(g) {
    rect(g, 0, 8, W, 2, '#15151d'); rect(g, 0, 15, W, 2, '#15151d'); for (let x = 0; x < W; x += 12) { rect(g, x, 10, 2, 3, '#101017'); rect(g, x + 6, 12, 2, 3, '#101017'); }
    for (const x of [44, 268]) { rect(g, x, 0, 3, 146, '#101017'); rect(g, x + 7, 0, 3, 146, '#101017'); for (let y = 20; y < 146; y += 10) rect(g, x + 2, y, 6, 2, '#0d0d13'); }
    for (const x of [6, 292]) for (let k = 0; k < 4; k++) { rect(g, x, 82 + k * 16, 22, 15, '#0b0b10'); rect(g, x + 4, 85 + k * 16, 14, 9, '#14141c'); }   // casse
  }
  function fog(g, glow) {
    for (const h of haze) for (const [r, a] of [[1, 0.035], [0.65, 0.05]]) { g.fillStyle = css(glow, a * (0.5 + 1.2 * light)); g.beginPath(); g.ellipse(Math.round(h.x), h.y + Math.sin(t * 0.3 + h.x * 0.02) * 5, h.r * r * 1.7, h.r * r * 0.6, 0, 0, 6.3); g.fill(); }
  }
  // due ventagli di laser che si aprono con gli acuti e spazzano la sala lentamente
  function lasers(g, beam) {
    const n = 7, spread = 0.12 + 0.75 * clamp(air * 1.3 + boost * 0.4) * (1 - 0.8 * Stage.tension), a = 0.1 + 0.5 * light;
    g.lineWidth = 1;
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const ang = Math.PI / 2 - s * (0.62 + 0.25 * Math.sin(t * 0.23 + s)) + (i - (n - 1) / 2) / n * spread * 2, x = 160 - s * 113;
      g.strokeStyle = css(beam, a * (0.55 + 0.45 * Math.sin(t * 0.6 + i))); g.beginPath(); g.moveTo(x, 17); g.lineTo(x + Math.cos(ang) * 420, 17 + Math.sin(ang) * 420); g.stroke();
      rect(g, x - 1, 16, 3, 2, css(beam, 0.6));
    }
  }
  // Otto in controluce: i piedi fermi, il corpo ondeggia come un'alga
  function otto(g, beam) {
    const x = 160, floor = 150, amp = 3 + 7 * power, breathe = Math.round(bass * 1.4);
    g.fillStyle = css(beam, 0.025 + 0.05 * light); for (const r of [54, 46, 38, 30]) { g.beginPath(); g.ellipse(x, 104, r, r * 1.15, 0, 0, 6.3); g.fill(); }
    bigG.clearRect(0, 0, 64, 72);
    drawChar(bigG, 32, 64, { a: hands, l: power > 0.55 ? 'wide' : 'stand', h: Stage.tension > 0.4 ? 'down' : power > 0.8 ? 'up' : '', happy: power > 0.4, dy: breathe > 1 ? 1 : 0 }, Game.look, t);
    bigG.globalCompositeOperation = 'source-atop'; bigG.fillStyle = `rgba(6,6,12,${(0.62 - 0.4 * light).toFixed(3)})`; bigG.fillRect(0, 0, 64, 72); bigG.globalCompositeOperation = 'source-over';
    g.imageSmoothingEnabled = false;
    for (let y = 0; y < 72; y++) {
      const u = clamp((64 - y) / 24, 0, 1.4), dx = Math.sin(sway - u * 0.9) * amp * u * u * 0.8;
      g.drawImage(bigCv, 0, y, 64, 1, Math.round(x - 32 * SCALE + dx), floor - (64 - y) * SCALE, 64 * SCALE, SCALE);
    }
  }
  function people(g, glow) {
    for (const p of crowd) {
      const s = Math.sin(sway * p.f + p.p), x = p.x + s * (1.5 + 2 * power), y = 147 + p.row * 9 + (p.f * 14 | 0) % 4 - Math.abs(Math.cos(sway * p.f + p.p)) * 3 * power, c = ['#14141d', '#0c0c12', '#050508'][p.row], rim = css(glow, (0.5 - p.row * 0.14) * (0.25 + light));
      const w = 7 + p.row;
      rect(g, x, y + 1, w, 6, c); rect(g, x + 1, y, w - 2, 1, rim); rect(g, x + 2, y + 7, w - 4, 2, c);              // testa e collo
      rect(g, x - 2, y + 9, w + 4, 1, c); rect(g, x - 4, y + 10, w + 8, 30, c); rect(g, x, y + 1, 1, 2, rim); rect(g, x + w - 1, y + 1, 1, 2, rim);
      const up = p.arm ? clamp(power * 1.2 + boost - 0.55) : 0;
      if (up > 0.05) { rect(g, x + w, y + 8 - up * 20, 3, up * 20, c); rect(g, x + w + s, y + 6 - up * 20, 3, 3, c); }
    }
  }
  return { enter, update, render, drop, next, debug: () => ({ power, light, boost, tint, sway }) };
})();
window.Club = Club;

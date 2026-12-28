'use strict';
// ---------------------------------------------------------------- la scena doppia della scuola: tu da una parte, Otto e gli amici dall'altra
// È disegnata tutta su un canvas, che è anche quello che finisce nella clip: quello che vedi è quello che scarichi.
const Scena = (() => {
  const SIZES = { v: [720, 1280], o: [1280, 720] };
  const PALS = { elettronica: ['#ff2bd6', '#00e5ff', '#7cff4f'], hiphop: ['#ffd700', '#ff5a36', '#ffffff'], rock: ['#ff3b3b', '#ff9f1a', '#ffe14d'], funk: ['#ffd400', '#ff4fa3', '#4fd8ff'], pop: ['#ff6fb5', '#ffe14d', '#6fc3ff'], chill: ['#f59a7a', '#8fbfaf', '#c9a7e8'] };
  const FONT = 'ui-monospace, Menlo, Consolas, "Courier New", monospace';
  const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
  const mk = () => { const c = document.createElement('canvas'); return [c, c.getContext('2d')]; };
  const [blur, bg] = mk(), [low, lg] = mk(), [room, rg] = mk();
  blur.width = blur.height = 24;
  const logo = new Image(); logo.src = 'academy.svg';
  let xs = {}, lastT = 0;
  // in verticale tutto sta sopra SAFE: sotto, le storie mettono la barra per rispondere (20% in basso, 14% in alto)
  const SAFE = 1024, FOOT_V = 850;
  // il logo sta in basso al centro, sotto Otto
  function drawLogo(g, cx, bottom, height) {
    if (!logo.complete || !logo.naturalWidth) return;
    const w = height * logo.naturalWidth / logo.naturalHeight;
    g.save(); g.imageSmoothingEnabled = true; g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 14; g.drawImage(logo, cx - w / 2, bottom - height, w, height); g.restore();
  }

  // disposizioni: "insieme" tu e Otto nella stessa inquadratura (drawTogether); "diviso" metà e metà; "gigante" Otto a tutto schermo, che si vede anche da lontano, e tu in un riquadro.
  // Il riquadro della camera prende la forma del video, così mostra tutto quello che la camera vede.
  function panels(fmt, style, aspect) {
    const [W, H] = SIZES[fmt], v = fmt === 'v';
    if (style === 'gigante') {
      const w = v ? (aspect < 1 ? 270 : 400) : (aspect < 1 ? 230 : 400);
      return { otto: [0, 0, W, H], you: [22, 22, w, Math.round(w / aspect)], inset: true };
    }
    if (v) { const h = Math.round(clamp(W / aspect, 440, 520)); return { you: [0, 0, W, h], otto: [0, h + 6, W, H - h - 6] }; }
    const w = Math.round(clamp(H * aspect, 480, 740)); return { you: [0, 0, w, H], otto: [w + 6, 0, W - w - 6, H] };
  }

  function tag(g, text, x, y, col, size) {
    g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(text).width + size;
    g.fillStyle = '#120c1f'; g.fillRect(Math.round(x - w / 2), Math.round(y - size * 0.8), Math.round(w), Math.round(size * 1.6));
    g.fillStyle = col; g.fillText(text, x, y + 1);
  }

  // inquadratura ferma: niente zoom. Si riempie il riquadro solo se costa meno del 15% dell'immagine.
  // Con fill si riempie sempre, tagliando quello che avanza.
  function drawYou(g, [px, py, pw, ph], o, fill) {
    const v = o.video, vw = v && v.videoWidth, vh = v && v.videoHeight;
    g.fillStyle = '#17181b'; g.fillRect(px, py, pw, ph);
    if (!vw || v.readyState < 2) return;
    const aspect = vw / vh, fit = Math.min(pw / aspect, ph), cover = Math.max(pw / aspect, ph), s = fill ? cover : Math.min(cover, fit * 1.18);
    const x0 = px + (pw - aspect * s) / 2, y0 = py + (ph - s) / 2, X = x => x0 + x * s, Y = y => y0 + y * s;
    g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip();
    if (X(0) > px + 1 || Y(0) > py + 1) {        // il video non riempie il riquadro: dietro va una sua copia sfocata
      bg.drawImage(v, 0, 0, 24, 24); g.imageSmoothingEnabled = true; g.drawImage(blur, px - 20, py - 20, pw + 40, ph + 40);
      g.fillStyle = 'rgba(14,15,17,0.55)'; g.fillRect(px, py, pw, ph);
    }
    g.save(); g.imageSmoothingEnabled = true;
    if (o.mirror) { g.translate(X(0) + X(aspect), 0); g.scale(-1, 1); }
    g.drawImage(v, X(0), Y(0), aspect * s, s);
    g.restore();
    for (const p of o.people) {
      if (o.skeleton) {
        g.strokeStyle = p.color; g.lineWidth = 4;
        for (const [a, b] of BONES) if (p.L[a].v > 0.4 && p.L[b].v > 0.4) { g.beginPath(); g.moveTo(X(p.L[a].x), Y(p.L[a].y)); g.lineTo(X(p.L[b].x), Y(p.L[b].y)); g.stroke(); }
      }
      if (!o.names || o.people.length < 2) continue;
      const nose = p.L[0], top = nose.y - Persone.body(p.L).size * 0.6;
      tag(g, p.name.toUpperCase(), clamp(X(nose.x), px + 70, px + pw - 70), Math.max(py + 24, Y(top)), p.color, 20);
    }
    g.restore();
  }

  // pista da ballo a pixel grossi: fasci di luce e piastrelle che cambiano sul battito
  function drawRoom(g, [px, py, pw, ph], o, level = 0.74) {
    const S = 8, w = Math.ceil(pw / S), h = Math.ceil(ph / S), floor = Math.round(h * level), pal = PALS[o.genre] || PALS.pop;
    if (room.width !== w || room.height !== h) { room.width = w; room.height = h; }
    rg.globalAlpha = 1; rg.fillStyle = '#17112b'; rg.fillRect(0, 0, w, h);
    rg.fillStyle = '#1f183a'; for (let x = 0; x < w; x += 10) rg.fillRect(x, 0, 1, floor);
    const hit = o.hit;
    for (let i = 0; i < 3; i++) {
      const x0 = w * (i + 0.5) / 3, sway = Math.sin(o.t * 0.8 + i * 2) * w * 0.16;
      rg.globalAlpha = 0.1 + 0.14 * hit; rg.fillStyle = pal[(i + o.beat) % 3];
      rg.beginPath(); rg.moveTo(x0 - 1, 0); rg.lineTo(x0 + 1, 0); rg.lineTo(x0 + sway + 9, floor); rg.lineTo(x0 + sway - 9, floor); rg.fill();
      rg.globalAlpha = 1; rg.fillRect(Math.round(x0) - 2, 0, 4, 2);
    }
    for (let y = floor, r = 0; y < h; y += 4, r++) for (let x = 0, c = 0; x < w; x += 8, c++) {
      const on = (r + c + o.beat) % 2 === 0;
      rg.globalAlpha = 1; rg.fillStyle = on ? '#3a2d63' : '#271f47'; rg.fillRect(x, y, 8, 4);
      if (on) { rg.globalAlpha = 0.15 + 0.4 * hit; rg.fillStyle = pal[(r + c) % 3]; rg.fillRect(x, y, 7, 3); }
    }
    rg.globalAlpha = 1;
    g.imageSmoothingEnabled = false; g.drawImage(room, 0, 0, w, h, px, py, w * S, h * S);
    return py + floor * S;
  }

  function drawOtto(g, box, o, dt, footY) {
    const [px, py, pw, ph] = box, v = !!footY;
    g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip();
    const floorY = drawRoom(g, box, o, v ? (footY - py) / ph - 0.08 : 0.74), list = [...o.dancers].sort((a, b) => a.x - b.x), n = Math.max(1, list.length);
    const S = Math.floor(Math.min(v ? (footY - py) / 27 : ph / 38, pw / (n * 23))), w = Math.ceil(pw / S), h = Math.ceil(ph / S);
    if (low.width !== w || low.height !== h) { low.width = w; low.height = h; }
    lg.clearRect(0, 0, w, h);
    const foot = v ? Math.round((footY - py) / S) : Math.round((floorY - py) / S + h * 0.09), step = Math.min(26, w / n), seen = {};
    list.forEach((d, i) => {
      const goal = (i - (n - 1) / 2) * step * S;      // in pixel dello schermo: non salta quando cambia la grandezza
      const x = seen[d.slot] = d.slot in xs ? xs[d.slot] + (goal - xs[d.slot]) * (1 - Math.exp(-dt * 6)) : goal;
      const cx = w / 2 + x / S;
      lg.fillStyle = 'rgba(0,0,0,0.35)'; lg.fillRect(Math.round(cx - 6 + (d.pose.sx || 0)), foot, 12, 1);
      drawChar(lg, cx, foot - (d.pose.y || 0), d.pose, d.look, o.t);
    });
    xs = seen;
    g.imageSmoothingEnabled = false; g.drawImage(low, 0, 0, w, h, px, py, w * S, h * S);
    if (o.names) for (const d of list) tag(g, d.name.toUpperCase(), px + pw / 2 + xs[d.slot], py + foot * S + 34, d.color, n > 3 && pw < 700 ? 14 : 20);
    g.restore();
  }

  // Insieme: la camera a tutto schermo e Otto davanti, su una pedana, dal lato libero (o.side: 1 destra, -1 sinistra).
  function drawTogether(g, fmt, o, dt) {
    const [W, H] = SIZES[fmt], v = fmt === 'v', vid = o.video, wide = vid && vid.videoWidth > vid.videoHeight;
    const names = o.names; o = Object.assign({}, o, { names: false });      // chi è chi si capisce dall'ordine: stanno in fila come voi
    // webcam larga in un video verticale: riempire tutto taglierebbe troppo, quindi sotto resta la pista
    if (v && (wide || !vid)) { const floorY = drawRoom(g, [0, 0, W, H], o, 0.63); if (vid) drawYou(g, [0, 0, W, floorY], o, true); }
    else drawYou(g, [0, 0, W, H], o, true);
    const list = [...o.dancers].sort((a, b) => a.x - b.x), n = Math.max(1, list.length), pal = PALS[o.genre] || PALS.pop;
    const S = Math.floor(Math.min(v ? 15 : 17, n > 1 ? 11 : 99, W / (n * 21))), w = Math.ceil(W / S), h = Math.ceil(H / S), foot = Math.round((v ? FOOT_V : H * 0.8) / S);
    if (low.width !== w || low.height !== h) { low.width = w; low.height = h; }
    lg.clearRect(0, 0, w, h);
    const step = Math.min(24 * S, W / n), seen = {};
    for (const [i, d] of list.entries()) {
      const goal = n === 1 ? o.side * (W / 2 - 11 * S) : (i - (n - 1) / 2) * step;
      const x = seen[d.slot] = d.slot in xs ? xs[d.slot] + (goal - xs[d.slot]) * (1 - Math.exp(-dt * 4)) : goal, cx = Math.round(w / 2 + x / S);
      // pedana: si accende sul battito
      lg.fillStyle = '#120c1f'; lg.fillRect(cx - 10, foot - 1, 20, 4);
      for (let k = 0; k < 6; k++) { lg.globalAlpha = (k + o.beat) % 2 ? 0.35 : 0.6 + 0.4 * o.hit; lg.fillStyle = pal[(k + o.beat) % 3]; lg.fillRect(cx - 9 + k * 3, foot, 3, 2); }
      lg.globalAlpha = 1;
      drawChar(lg, cx, foot - (d.pose.y || 0), Object.assign({}, d.pose, { sx: clamp(d.pose.sx || 0, -2, 2) }), d.look, o.t);
    }
    xs = seen;
    g.imageSmoothingEnabled = false; g.drawImage(low, 0, 0, w, h, 0, 0, w * S, h * S);
    if (names) for (const d of list) tag(g, d.name.toUpperCase(), W / 2 + xs[d.slot], (foot + 5) * S, d.color, n > 3 && v ? 14 : 20);
    drawLogo(g, W / 2, v ? SAFE : H - 8, v ? 96 : 76);
  }

  function draw(g, fmt, o) {
    const [W, H] = SIZES[fmt], v = o.video, P = panels(fmt, o.style, v && v.videoWidth ? v.videoWidth / v.videoHeight : fmt === 'v' ? 0.75 : 16 / 9);
    const dt = clamp(o.t - lastT, 0, 0.2); lastT = o.t;
    if (g.canvas.width !== W || g.canvas.height !== H) { g.canvas.width = W; g.canvas.height = H; }
    g.fillStyle = '#0e0f11'; g.fillRect(0, 0, W, H);
    if (o.style === 'insieme') { drawTogether(g, fmt, o, dt); return; }
    drawOtto(g, P.otto, o, dt, fmt === 'v' ? FOOT_V + 10 : 0);
    if (P.inset) { const [x, y, w, h] = P.you; g.fillStyle = '#e3e3e5'; g.fillRect(x - 4, y - 4, w + 8, h + 8); }
    if (!P.inset || v) drawYou(g, P.you, o);
    drawLogo(g, P.otto[0] + P.otto[2] / 2, fmt === 'v' ? SAFE : H - 8, fmt === 'v' ? 96 : 70);
  }
  return { SIZES, draw, panels, reset() { xs = {}; } };
})();

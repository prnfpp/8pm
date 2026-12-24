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
  const logo = new Image(); logo.src = 'logo.svg';
  let cam = null, xs = {}, lastT = 0;

  function panels(fmt) {
    const [W, H] = SIZES[fmt];
    return fmt === 'v' ? { you: [0, 0, W, 752], otto: [0, 760, W, H - 760] } : { you: [0, 0, 636, H], otto: [644, 0, W - 644, H] };
  }

  // inquadratura: segue le persone e ci zooma sopra, senza mai tagliarle. Unità: altezza del video = 1.
  function frameFor(people, aspect, pa) {
    const whole = Math.max(1, aspect / pa);
    if (!people.length) return { x: aspect / 2, y: 0.5, h: whole };
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of people) for (const q of p.L) if (q.v > 0.4) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    if (x1 < x0) return { x: aspect / 2, y: 0.5, h: whole };
    const h = clamp(Math.max((y1 - y0) * 1.3, (x1 - x0) * 1.35 / pa), 0.5, whole), w = h * pa;
    // in alto un po' più di spazio che in basso: le braccia si alzano
    return { h, x: w >= aspect ? aspect / 2 : clamp((x0 + x1) / 2, w / 2, aspect - w / 2), y: h >= 1 ? 0.5 : clamp((y0 + y1) / 2 - h * 0.04, h / 2, 1 - h / 2) };
  }

  function tag(g, text, x, y, col, size) {
    g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(text).width + size;
    g.fillStyle = '#120c1f'; g.fillRect(Math.round(x - w / 2), Math.round(y - size * 0.8), Math.round(w), Math.round(size * 1.6));
    g.fillStyle = col; g.fillText(text, x, y + 1);
  }

  function drawYou(g, [px, py, pw, ph], o, dt) {
    const v = o.video, vw = v && v.videoWidth, vh = v && v.videoHeight;
    g.fillStyle = '#0d0b1a'; g.fillRect(px, py, pw, ph);
    if (!vw || v.readyState < 2) return;
    const aspect = vw / vh, want = frameFor(o.people, aspect, pw / ph);
    if (!cam || cam.aspect !== aspect || cam.pa !== pw / ph) cam = Object.assign({ aspect, pa: pw / ph }, want);
    const k = 1 - Math.exp(-dt * 2.5); for (const q of ['x', 'y', 'h']) cam[q] += (want[q] - cam[q]) * k;
    const s = ph / cam.h, X = x => px + pw / 2 + (x - cam.x) * s, Y = y => py + ph / 2 + (y - cam.y) * s;
    g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip();
    if (X(0) > px + 1 || Y(0) > py + 1) {        // il video non riempie il riquadro: dietro va una sua copia sfocata
      bg.drawImage(v, 0, 0, 24, 24); g.imageSmoothingEnabled = true; g.drawImage(blur, px - 20, py - 20, pw + 40, ph + 40);
      g.fillStyle = 'rgba(13,11,26,0.55)'; g.fillRect(px, py, pw, ph);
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
      if (!o.names) continue;
      const nose = p.L[0], top = nose.y - Persone.body(p.L).size * 0.6;
      tag(g, p.name.toUpperCase(), clamp(X(nose.x), px + 70, px + pw - 70), Math.max(py + 24, Y(top)), p.color, 20);
    }
    g.restore();
  }

  // pista da ballo a pixel grossi: fasci di luce e piastrelle che cambiano sul battito
  function drawRoom(g, [px, py, pw, ph], o) {
    const S = 8, w = Math.ceil(pw / S), h = Math.ceil(ph / S), floor = Math.round(h * 0.74), pal = PALS[o.genre] || PALS.pop;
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

  function drawOtto(g, box, o, dt) {
    const [px, py, pw, ph] = box;
    g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip();
    const floorY = drawRoom(g, box, o), list = [...o.dancers].sort((a, b) => a.x - b.x), n = Math.max(1, list.length);
    const S = Math.floor(Math.min(ph / 38, pw / (n * 23))), w = Math.ceil(pw / S), h = Math.ceil(ph / S);
    if (low.width !== w || low.height !== h) { low.width = w; low.height = h; }
    lg.clearRect(0, 0, w, h);
    const foot = Math.round((floorY - py) / S + h * 0.09), step = Math.min(26, w / n), seen = {};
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

  function draw(g, fmt, o) {
    const [W, H] = SIZES[fmt], P = panels(fmt), dt = clamp(o.t - lastT, 0, 0.2); lastT = o.t;
    if (g.canvas.width !== W || g.canvas.height !== H) { g.canvas.width = W; g.canvas.height = H; }
    g.fillStyle = '#ffcc3d'; g.fillRect(0, 0, W, H);
    drawYou(g, P.you, o, dt); drawOtto(g, P.otto, o, dt);
    if (logo.complete && logo.naturalWidth) { const w = 120, hh = w * logo.naturalHeight / logo.naturalWidth; g.imageSmoothingEnabled = true; g.drawImage(logo, W - w - 18, P.otto[1] + 18, w, hh); }
  }
  return { SIZES, draw, frameFor, reset() { cam = null; xs = {}; } };
})();

'use strict';
// ---------------------------------------------------------------- rap: il video girato in casa
// Otto e la sua spalla, Gino, fanno un video rap con una videocamera a mano: riprese dal basso, facce enormi,
// zoom a scatti e uno stacco ogni 2 o 4 battute. Loro sono serissimi, è questo che fa ridere.
// Il tempo si conta dimezzato sopra i 120 BPM: il rap a 88 viene spesso agganciato a 176 e gli stacchi sarebbero frenetici.
// Sul drop: sala riunioni, giacca, cravatta e bandana viola. Quando la musica tace restano lì, in imbarazzo, a fissare l'obiettivo.
// Nessun lampo: gli stacchi cadono a inizio battuta, a tempo dimezzato almeno 2 secondi l'uno dall'altro (tranne il drop).
const Rap = (() => {
  const BW = 400, BH = 226;                    // il set è più largo dello schermo, così la camera può muoversi
  const UW = 124, UH = 112, HX = 58, HY = 42;  // un busto: 1 pixel = 1 unità, poi ingrandito; HX, HY è il centro della testa
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
  const [setCv, setG] = mk(BW, BH), [bustCv, bustG] = mk(UW, UH), [silCv2, silG2] = mk(UW, UH), [bodyCv, bodyG] = mk(64, 72);

  const GINO = { ...CAST_BASE, skin: '#f1c27d', hairColor: '#b5542a', hair: 'short', beard: 'mustache', glasses: 'aviator', shoes: '#4a2f1c', bottom: 'pants', bottomColor: '#26262e' };
  const ottoLook = () => Game.look;

  // ogni inquadratura: il set, chi c'è (x, y = centro della testa; s = ingrandimento; dal = lato da cui entra) e l'inclinazione della camera
  const SHOTS = {
    lamiera: { set: 'lamiera', tilt: 0.09, who: [
      { id: 'otto', x: 112, y: 104, s: 2, look: 1, lean: 0.12, arm: 'chop', dal: -1 }, { id: 'gino', x: 262, y: 92, s: 2, look: -1, lean: -0.1, arm: 'cross', dal: 1 }] },
    muro: { set: 'muro', tilt: -0.07, who: [
      { id: 'otto', x: 104, y: 142, s: 2, look: 1, lean: -0.1, arm: 'point', dal: -1 }, { id: 'gino', x: 288, y: 100, s: 3, look: -1, lean: -0.14, arm: 'ear', flip: true, dal: 1 }] },
    porta: { set: 'porta', tilt: 0.03, who: [
      { id: 'gino', x: 138, y: 96, s: 2, look: 1, lean: 0.08, arm: 'chop', flip: true, dal: -1 }, { id: 'otto', x: 254, y: 104, s: 2, look: 0, lean: 0, arm: 'cross', dal: 1 }] },
    magazzino: { set: 'magazzino', tilt: -0.05, body: true, who: [
      { id: 'otto', x: 164, y: 118, s: 3, look: 0, lean: 0.03, arm: 'none', dal: 0 }, { id: 'gino', x: 288, y: 98, s: 2, look: -1, lean: -0.16, arm: 'up', dal: 1, back: true }] },
    telefono: { set: 'scrivania', tilt: 0.1, who: [{ id: 'otto', x: 184, y: 96, s: 3, look: 1, lean: 0.1, arm: 'phone', wide: true, dal: -1 }] },
    risposta: { set: 'centralino', tilt: -0.1, who: [{ id: 'gino', x: 214, y: 96, s: 3, look: -1, lean: -0.1, arm: 'phone', flip: true, wide: true, dal: 1 }] },
    coppia: { set: 'magazzino', tilt: 0.06, full: true, who: [] },
    bandana: { set: 'riunioni', tilt: -0.06, who: [{ id: 'otto', x: 184, y: 92, s: 3, look: 0, lean: 0.08, arm: 'point', suit: true, dal: 0 }] },
  };
  const ORDER = ['lamiera', 'muro', 'porta', 'magazzino', 'telefono', 'risposta', 'coppia'], LEN = [2, 4, 2, 2, 4], ZOOMS = [1, 1.25, 1.1, 1.4];

  let t = 0, shot = 'lamiera', shotT = 0, idx = 0, cuts = 0, left = 2, bars = 0, felt = 0, lastBar = 0, half = false, dropBars = 0;
  let zoom = 1, zoomTo = 1, zi = 0, nodT = -9, side = 1, rapper = 0, adlib = -9, mouth = 0, peak = 0.05, silent = false, quiet = 0, panX = 0, panY = 0, open = 0;

  function cut(name) { shot = name; shotT = 0; cuts++; zi = cuts % 2; zoom = zoomTo = ZOOMS[zi]; rapper = cuts % 2; }
  function next() { idx = (idx + 1) % ORDER.length; left = LEN[cuts % LEN.length]; cut(ORDER[idx]); }
  function enter() { open = 0; idx = 0; cuts = 0; left = 2; bars = 0; felt = 0; lastBar = 0; dropBars = 0; quiet = 0; cut(ORDER[0]); }
  function drop() { dropBars = 4; cut('bandana'); }

  function onBeat(inBar) {
    const bpm = Ears.S.locked ? Ears.S.bpm : 0;
    if (bpm > 120) half = true; else if (bpm < 110) half = false;
    if (half && inBar % 2) return;
    felt++; nodT = t + 0.05; side = -side;                           // il rap sta un po' indietro sul battito
    if (felt % 4 === 3) adlib = t;                                   // la spalla fa eco alla fine della frase
    if (inBar === 0 && felt - lastBar >= 4) { lastBar = felt; onBar(); }
  }
  function onBar() {
    bars++;
    if (dropBars > 0) { if (--dropBars === 0) return next(); zoomTo = ZOOMS[++zi % ZOOMS.length]; return; }
    if (Stage.tension > 0.3) return;                                 // build-up: nessuno stacco, la camera si avvicina piano
    if (--left <= 0) return next();
    zoomTo = ZOOMS[++zi % ZOOMS.length]; rapper = 1 - rapper;
  }

  function update(dt) {
    const S = Ears.S, k = r => Math.min(1, dt * r); t += dt; shotT += dt; open = Math.min(1, open + dt / 0.6);
    silent = !S.running || S.quietFor > 1.2; quiet = silent ? quiet + dt : 0;
    // la bocca segue le bande della voce, rispetto al più forte sentito da poco
    let v = 0; for (let i = 5; i <= 10; i++) v += S.eq[i] / 6;
    peak = Math.max(v, peak * (1 - dt * 0.15), 0.05);
    mouth += ((silent ? 0 : clamp((v / peak - 0.35) * 1.8)) - mouth) * k(18);
    const goal = silent ? 1 : zoomTo + 0.45 * Stage.tension;
    zoom += (goal - zoom) * k(silent || Stage.tension > 0.1 ? 1.2 : 22);   // lo zoom scatta; nel build-up e nel silenzio scivola
    const hand = silent ? 0.4 : 1;                                   // mano che trema, ma piano
    panX = hand * (3 * Math.sin(t * 1.3) + 1.6 * Math.sin(t * 3.7)); panY = hand * (2.4 * Math.sin(t * 1.7 + 1) + 1.2 * Math.sin(t * 4.3));
  }
  const nod = () => { const a = t - nodT; return silent || a < 0 || a > 0.5 ? 0 : Math.round(3 * Math.sin(Math.PI * Math.min(1, a / 0.34)) * (a < 0.34 ? 1 : 0)); };

  // ---------------------------------------------------------------- disegno
  function render(g) {
    const sh = SHOTS[shot];
    setG.globalAlpha = 1; setG.drawImage(background(sh.set), 0, 0);
    if (sh.full) couple(setG); else for (const a of [...sh.who].sort((p, q) => p.s - q.s)) actor(setG, a);
    camera(g, sh.tilt);
    finder(g);
    if (open < 1) rect(g, 0, 0, W, H, `rgba(0,0,0,${(1 - open).toFixed(3)})`);
  }
  // l'inclinazione è una scala di colonne: niente rotazioni, i pixel restano dritti
  function camera(g, tilt) {
    const sw = W / zoom, shh = H / zoom, slope = tilt * (silent ? 0.4 : 1), mx = (BW - sw) / 2, room = (BH - shh) / 2;
    const x0 = mx + clamp(panX, -mx, mx), y0 = room + panY - 4, n = 20, cw = W / n;
    g.imageSmoothingEnabled = false;
    for (let i = 0; i < n; i++) {
      const y = clamp(Math.round(y0 + slope * (i + 0.5 - n / 2) * cw / zoom), 0, BH - shh);
      g.drawImage(setCv, x0 + i * sw / n, y, sw / n, shh, i * cw, 0, cw, H);
    }
  }
  // mirino della videocamera: quattro angoli e il pallino rosso, niente scritte
  function finder(g) {
    const c = 'rgba(255,255,255,0.55)';
    for (const [x, y, a, b] of [[10, 8, 1, 1], [W - 11, 8, -1, 1], [10, H - 9, 1, -1], [W - 11, H - 9, -1, -1]]) { rect(g, a > 0 ? x : x - 11, y, 12, 1, c); rect(g, x, b > 0 ? y : y - 7, 1, 8, c); }
    if (t % 1.6 < 1) { rect(g, 17, 14, 5, 3, '#ff3030'); rect(g, 18, 13, 3, 5, '#ff3030'); }
  }

  function actor(g, a) {
    const i = a.id === 'otto' ? 0 : 1, solo = SHOTS[shot].who.length < 2, lead = solo || rapper === i;
    const e = a.dal ? 1 - Math.pow(1 - clamp(shotT / 0.35), 3) : 1, n = nod();
    let m = lead ? mouth : t - adlib < 0.28 && t > adlib && !silent ? 0.9 : 0;
    // silenzio: prima fissano la camera, poi Gino guarda Otto
    let look = silent ? (quiet > 2.5 && a.id === 'gino' ? a.look : 0) : lead ? 0 : a.look;
    bust(a, { m, look, happy: false, wide: a.wide || Stage.tension > 0.5, nod: n });
    const sway = silent ? 0 : side * (lead ? 2 : 1), x = Math.round(a.x + a.dal * (1 - e) * 170 + sway), lean = a.lean * (silent ? 0.3 : 1);
    // due pezzi con lo stesso disegno: si piega solo quello che sta sopra le spalle
    g.imageSmoothingEnabled = false;
    for (let y = 0; y < UH; y += 2) { const dx = Math.round((HY + 26 - Math.min(y, HY + 26)) * lean); g.drawImage(bustCv, 0, y, UW, 2, x + (dx - HX) * a.s, a.y + (y - HY) * a.s, UW * a.s, 2 * a.s); }
  }

  // ---------------------------------------------------------------- busti
  // macchia tondeggiante fatta di righe: q alto = più squadrata
  function blob(g, cx, cy, w, h, col, q = 2.4) {
    g.fillStyle = col;
    for (let y = 0; y < h; y++) { const u = Math.abs((y + 0.5) / h * 2 - 1), r = Math.max(1, Math.round(w / 2 * Math.pow(1 - Math.pow(u, q), 1 / q))); g.fillRect(Math.round(cx) - r, Math.round(cy - h / 2) + y, r * 2, 1); }
  }
  function bust(a, p) {
    const g = bustG, otto = a.id === 'otto', L = otto ? ottoLook() : GINO, sk = L.skin, dark = shade(sk, 0.78), hy = HY + p.nod, f = a.flip ? -1 : 1;
    g.clearRect(0, 0, UW, UH);
    const R = (x, y, w, h, c) => rect(g, HX + x, y, w, h, c);
    torso(g, R, a);
    const style = otto ? (a.suit ? 'suit' : 'puffer') : 'parka';
    if (a.arm === 'cross') crossed(R, style);
    // collo e testa
    R(-6, HY + 10, 12, 14, dark); blob(g, HX, HY + 24, 12, 6, dark);
    const c = L.hairColor, bald = L.hair === 'bald';
    if (['long', 'braids', 'bob', 'curly'].includes(L.hair)) for (const s of [-1, 1]) R(s < 0 ? -16 : 11, hy - 6, 5, L.hair === 'bob' ? 18 : 28, c);
    if (L.hair === 'ponytail') R(-18, hy - 2, 5, 14, c);
    for (const s of [-1, 1]) { blob(g, HX + s * 13, hy + 1, 6, 9, sk); R(s < 0 ? -14 : 12, hy, 2, 3, dark); }
    blob(g, HX, hy, 26, 33, sk, 2.7);
    g.save(); g.globalCompositeOperation = 'source-atop'; R(9, hy - 12, 4, 26, dark); R(7, hy + 6, 3, 8, dark); g.restore();     // ombra a destra
    if (!bald) for (const s of [-1, 1]) R(s < 0 ? -13 : 11, hy - 9, 2, 8, c);                                                     // basette
    face(g, R, L, hy, p, sk, dark);
    hat(g, R, a, otto, hy);
    if (a.arm === 'ear') ear(g, R, style, sk, hy, f);
    if (a.arm === 'phone') phone(g, R, style, sk, hy, f);
    if (a.arm === 'point') point(g, R, style, sk);
    if (a.arm === 'chop') chop(g, R, style, sk, f);
    if (a.arm === 'up') up(g, R, style, sk);
    // contorno scuro, come per gli altri personaggi
    silG2.globalCompositeOperation = 'source-over'; silG2.clearRect(0, 0, UW, UH);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) silG2.drawImage(bustCv, dx, dy);
    silG2.globalCompositeOperation = 'source-in'; silG2.fillStyle = '#120c1f'; silG2.fillRect(0, 0, UW, UH);
    g.globalCompositeOperation = 'destination-over'; g.drawImage(silCv2, 0, 0); g.globalCompositeOperation = 'source-over';
  }
  const CLOTH = { puffer: ['#2f5be0', '#1d3aa0', '#6f94ff'], parka: ['#5f6b38', '#434c26', '#828f54'], suit: ['#2a2c44', '#1b1c30', '#3e4162'] };

  function torso(g, R, a) {
    const otto = a.id === 'otto', style = otto ? (a.suit ? 'suit' : 'puffer') : 'parka', [c, d, l] = CLOTH[style];
    if (style === 'parka') blob(g, HX, HY + 25, 44, 20, d);           // cappuccio sulle spalle
    for (let y = 0; y < UH - HY - 22; y++) { const w = Math.min(43, Math.round(13 + 30 * Math.sqrt(y / 22))); R(-w, HY + 22 + y, w * 2, 1, c); }
    if (style === 'puffer') for (const y of [36, 47, 58]) { R(-41, HY + y, 82, 1, d); R(-38, HY + y + 2, 76, 1, l); }
    if (style === 'parka') { R(-34, HY + 46, 16, 2, d); R(18, HY + 46, 16, 2, d); R(-30, HY + 30, 2, 40, l); R(28, HY + 30, 2, 40, d); }
    // apertura davanti
    const inner = style === 'puffer' ? '#17171f' : '#f4f4f4';
    for (let y = 0; y < 52; y++) { const w = Math.max(5, 11 - (y >> 3)); R(-w, HY + 20 + y, w * 2, 1, inner); }
    if (style === 'puffer') {                                        // maglia nera con le barre di un equalizzatore
      [['#ff5a5a', 5], ['#ffd400', 9], ['#7cff4f', 6], ['#4fd8ff', 11], ['#ff6fb5', 7]].forEach(([k, h], i) => R(-7 + i * 3, HY + 50 - h, 2, h, k));
      blob(g, HX - 13, HY + 25, 10, 12, '#1a1a2c'); blob(g, HX + 13, HY + 25, 10, 12, '#1a1a2c'); R(-12, HY + 32, 1, 40, l); R(11, HY + 32, 1, 40, d);
    }
    if (style === 'parka') { R(-13, HY + 22, 6, 50, '#5a7ab8'); R(7, HY + 22, 6, 50, '#48659c'); R(-8, HY + 38, 16, 7, '#2a2a34'); R(-5, HY + 40, 3, 3, '#ff5a36'); R(1, HY + 40, 4, 3, '#f4f4f4'); }
    if (style === 'suit') {
      for (let y = 0; y < 48; y++) { const w = Math.max(1, 13 - (y >> 2)); R(-w - 6, HY + 22 + y, 6, 1, l); R(w, HY + 22 + y, 6, 1, l); }
      R(-3, HY + 24, 6, 5, '#7a3ac8'); R(-2, HY + 29, 4, 30, '#6a2eb4'); for (let y = 32; y < 58; y += 6) R(-2, HY + y, 4, 2, '#b98af0');
    }
  }
  function face(g, R, L, hy, p, sk, dark) {
    const x = p.look * 3, c = L.beard === 'none' ? null : L.hairColor, blink = t % 3.3 < 0.12, open = Math.round(p.m * 8);
    if (L.beard === 'short') { g.save(); g.globalCompositeOperation = 'source-atop'; R(-13, hy + 7, 26, 11, c); R(-13, hy + 2, 3, 6, c); R(10, hy + 2, 3, 6, c); g.restore(); }
    // occhi: sgranati al telefono e nel build-up
    const eh = blink ? 1 : p.wide ? 6 : 4;
    for (const s of [-1, 1]) {
      const ex = x + s * 6 - 3;
      R(ex, hy - 1 - (eh >> 1), 6, eh, blink ? dark : '#ffffff');
      if (!blink) { const px = clamp(ex + 2 + p.look, ex, ex + 4); R(px, hy - 1 - (eh >> 1) + (p.wide ? 2 : 1), 2, Math.min(3, eh - 1), '#1a1a2e'); if (!p.wide) R(ex, hy - 4, 6, 1, dark); }
      // sopracciglia: aggrottate, la faccia da duro
      const by = hy - (p.wide ? 8 : 6), bc = shade(L.hairColor, 0.8);
      R(s < 0 ? ex : ex + 3, by, 3, 2, bc); R(s < 0 ? ex + 3 : ex, by + (p.wide ? 0 : 1), 3, 2, bc);
    }
    if (L.glasses === 'aviator') for (const s of [-1, 1]) { const ex = x + s * 6 - 4; for (const [a, b, w, h] of [[0, -5, 8, 1], [0, 3, 8, 1], [-1, -4, 1, 7], [8, -4, 1, 7]]) R(ex + a, hy + b, w, h, '#d8b04a'); g.globalAlpha = 0.25; R(ex, hy - 4, 8, 7, '#ffe08a'); g.globalAlpha = 1; R(ex + 1, hy - 3, 2, 1, '#ffffff'); }
    else if (L.glasses === 'shades') { R(x - 11, hy - 4, 10, 7, '#15151c'); R(x + 1, hy - 4, 10, 7, '#15151c'); R(x - 9, hy - 3, 3, 1, '#7a7a90'); R(x + 3, hy - 3, 3, 1, '#7a7a90'); }
    else if (L.glasses !== 'none') for (const s of [-1, 1]) { const ex = x + s * 6 - 4; for (const [a, b, w, h] of [[0, -5, 8, 1], [0, 3, 8, 1], [-1, -4, 1, 7], [8, -4, 1, 7]]) R(ex + a, hy + b, w, h, '#222230'); }
    if (L.glasses !== 'none') { R(x - 1, hy - 3, 2, 1, L.glasses === 'aviator' ? '#d8b04a' : '#222230'); }
    R(x - 1, hy, 3, 5, shade(sk, 1.1)); R(x + 2, hy + 1, 1, 5, dark); R(x - 2, hy + 5, 5, 1, dark);                              // naso
    // bocca: chiusa è una riga dritta, mai un sorriso
    const mw = open > 5 ? 8 : 10, my = hy + 9;
    if (open < 1) R(x - 4, my, 8, 1, shade(sk, 0.5));
    else { R(x - mw / 2, my - 1, mw, open + 1, '#5a1420'); R(x - mw / 2 + 1, my - 1, mw - 2, 2, '#f8f4ea'); if (open > 4) R(x - 2, my + open - 2, 5, 2, '#d8576a'); }
    if (L.beard === 'mustache') { R(x - 6, hy + 6, 12, 2, c); R(x - 7, hy + 7, 2, 2, c); R(x + 5, hy + 7, 2, 2, c); }
  }
  function hat(g, R, a, otto, hy) {
    if (a.suit) {                                                     // bandana viola
      blob(g, HX, hy - 13, 28, 16, '#6a35c8'); R(-14, hy - 11, 28, 5, '#6a35c8'); R(-14, hy - 7, 28, 1, '#4a2296');
      for (const [x, y] of [[-10, -16], [-4, -19], [3, -16], [8, -12], [-7, -11], [0, -12], [-12, -10]]) { R(x, hy + y, 3, 1, '#f4f0ff'); R(x + 1, hy + y - 1, 1, 3, '#f4f0ff'); }
      R(-19, hy - 9, 6, 4, '#5a2ab0'); R(-21, hy - 5, 4, 6, '#6a35c8'); R(-17, hy - 4, 3, 8, '#5a2ab0'); return;
    }
    const c = otto ? '#6d727e' : '#ff6a1f', d = shade(c, 0.76);
    blob(g, HX, hy - 14, 28, 20, c); if (!otto) blob(g, HX + 2, hy - 25, 8, 5, c);
    if (otto) { g.save(); g.globalCompositeOperation = 'source-atop'; R(-14, hy - 18, 28, 2, '#e8ecf4'); R(-14, hy - 14, 28, 1, '#a8c0e0'); g.restore(); }
    R(-15, hy - 12, 30, 6, c); for (let x = -14; x < 15; x += 3) R(x, hy - 12, 1, 6, d); R(-15, hy - 7, 30, 1, d);
  }

  // ---------------------------------------------------------------- mani
  function sleeve(g, x0, y0, x1, y1, w, [c, d]) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); rect(g, x - w / 2, y - w / 2, w, w, c); } rect(g, x1 - w / 2, y1 - w / 2, w, 2, d); }
  function ear(g, R, style, sk, hy, f) {
    // mano all'orecchio: "non vi sento"
    const x = HX + f * 24; sleeve(g, HX + f * 38, UH, x + f * 3, hy + 18, 15, CLOTH[style]);
    const d = shade(sk, 0.8); blob(g, x, hy + 4, 14, 16, sk); for (let i = 0; i < 4; i++) { const fx = x - 7 + i * 4 - (f < 0 ? 0 : 1); rect(g, fx, hy - 13 + Math.abs(i - 1.5) * 2, 3, 14, sk); rect(g, fx + 3, hy - 9, 1, 10, d); } rect(g, x - f * 9 - 1, hy + 1, 4, 8, sk);
  }
  function phone(g, R, style, sk, hy, f) {
    const cord = [], x = HX + f * 17, k = '#3a3f4c', l = '#6a7284';
    for (let i = 0; i < 46; i++) { const y = hy + 20 + i, cx = x - f * (6 + i * 0.5) + Math.sin(i * 1.1) * 3; cord.push([cx, y, i % 6 < 3 ? '#20242e' : l]); }      // filo a ricciolo
    sleeve(g, HX + f * 40, UH, x + f * 7, hy + 18, 15, CLOTH[style]);
    rect(g, x - 4, hy - 14, 9, 34, k); rect(g, f > 0 ? x + 3 : x - 4, hy - 12, 2, 30, l); blob(g, x - f * 3, hy - 12, 13, 11, k); blob(g, x - f * 5, hy + 18, 14, 11, k); rect(g, x - f * 8 - 1, hy + 16, 2, 4, '#14161c'); for (const [a, b, q] of cord) rect(g, a, b, 3, 1, q);
    for (let i = 0; i < 4; i++) { blob(g, x + f, hy - 3 + i * 4, 13, 4, sk); rect(g, x + f - 5, hy - 1 + i * 4, 11, 1, shade(sk, 0.78)); }
  }
  function point(g, R, style, sk) {
    // dito verso l'obiettivo, in scorcio: pugno grande, polpastrello ancora più vicino
    const b = nod(), x = HX + 24, y = HY + (style === 'suit' ? 25 : 30) - b, d = shade(sk, 0.78);
    sleeve(g, HX + 40, UH, x + 7, y + 13, 18, CLOTH[style]); if (style === 'suit') rect(g, x - 1, y + 9, 17, 4, '#f4f4f4');
    blob(g, x + 3, y, 24, 20, sk); for (let i = 0; i < 3; i++) rect(g, x + 1 + i * 5, y + 1, 1, 8, d); rect(g, x - 5, y + 7, 14, 3, d); rect(g, x - 6, y + 5, 12, 3, sk);
    blob(g, x - 6, y - 5, 13, 13, d); blob(g, x - 7, y - 6, 12, 12, shade(sk, 1.08)); blob(g, x - 8, y - 9, 6, 3, '#ffe6d8');
  }
  function chop(g, R, style, sk, f) {
    // mano di taglio che conta il tempo
    const b = nod(), x = HX - f * 25, y = HY + 34 + b * 2, d = shade(sk, 0.78);
    sleeve(g, HX - f * 38, UH, x - f * 3, y + 13, 16, CLOTH[style]); blob(g, x, y, 15, 16, sk); for (let i = 0; i < 4; i++) { rect(g, x - 1 + (f > 0 ? 0 : -14), y - 7 + i * 4, 15, 3, sk); rect(g, x - 1 + (f > 0 ? 0 : -14), y - 4 + i * 4, 14, 1, d); } rect(g, x - 2, y - 11, 4, 7, sk);
  }
  function up(g, R, style, sk) {
    const s = silent ? 0 : side * 2, x = HX + 34 + s, y = HY - 16; sleeve(g, HX + 34, HY + 42, x, y + 14, 14, CLOTH[style]); blob(g, x, y, 14, 14, sk);
    for (let i = 0; i < 4; i++) { rect(g, x - 7 + i * 4, y - 16 + Math.abs(i - 1.5) * 2, 3, 13, sk); } rect(g, x - 11, y - 3, 5, 4, sk);
  }
  function crossed(R, style) {
    const [c, d, l] = CLOTH[style]; R(-38, HY + 44, 76, 12, c); R(-38, HY + 44, 76, 1, l); R(-38, HY + 56, 76, 2, d); R(-30, HY + 53, 62, 11, c); R(-30, HY + 53, 62, 1, d); R(-30, HY + 64, 62, 1, d);
    R(-34, HY + 46, 10, 6, d); R(24, HY + 58, 8, 5, d);
  }

  // figura intera: i due, schiena contro schiena, con il passo di molleggio
  function couple(g) {
    const n = nod() > 1, arms = [silent ? 'down' : 'hip', silent ? 'down' : felt % 8 < 4 ? 'point' : 'forward'];
    const O = { ...ottoLook(), top: 'parka', topColor: CLOTH.puffer[0], acc: 'beanie', accColor: '#6d727e', bottom: 'pants', bottomColor: '#17171f', sunhat: false };
    const G2 = { ...GINO, glasses: 'round', top: 'parka', topColor: CLOTH.parka[0], acc: 'beanie', accColor: '#ff6a1f' };
    for (const [L, x, f] of [[O, 156, 0], [G2, 244, 1]].reverse()) {
      const far = !!f !== (rapper === 1) ? 0 : 1; bodyG.clearRect(0, 0, 64, 72);
      drawChar(bodyG, 32, 64, { a: arms, l: n ? 'crouch' : side > 0 ? 'wide' : 'stand', h: n ? 'nod' : '', dy: n ? 1 : 0, f: silent && f && quiet > 2.5 ? 1 : f ? 0 : 1, happy: far === 1 && mouth > 0.4 }, L, t);
      rect(g, x - 26, 194, 52, 4, 'rgba(0,0,0,0.35)'); g.drawImage(bodyCv, x - 32 * 5 + (silent ? 0 : side * 2), 196 - 64 * 5, 64 * 5, 72 * 5);
    }
  }

  // ---------------------------------------------------------------- set: disegnati una volta e tenuti da parte
  const sets = {};
  function background(name) { if (!sets[name]) { const [c, g] = mk(BW, BH); SETS[name](g, mulberry32(8)); sets[name] = c; } return sets[name]; }
  const bands = (g, y0, y1, a, b, n = 10) => { for (let i = 0; i < n; i++) rect(g, 0, Math.round(y0 + (y1 - y0) * i / n), BW, Math.ceil((y1 - y0) / n) + 1, mixHex(a, b, i / (n - 1))); };
  const GLY = { 8: ['111', '101', '111', '101', '111'], P: ['111', '101', '111', '100', '100'], M: ['10001', '11011', '10101', '10001', '10001'], B: ['110', '101', '110', '101', '110'], U: ['101', '101', '101', '101', '111'], S: ['111', '100', '111', '001', '111'], I: ['1', '1', '1', '1', '1'], N: ['1001', '1101', '1011', '1001', '1001'], E: ['111', '100', '110', '100', '111'], A: ['111', '101', '111', '101', '101'], R: ['110', '101', '110', '101', '101'], K: ['101', '101', '110', '101', '101'], ' ': ['0', '0', '0', '0', '0'] };
  function sign(g, s, x, y, k, col) { for (const ch of s) { const G = GLY[ch]; G.forEach((r, j) => [...r].forEach((b, i) => { if (b === '1') rect(g, x + i * k, y + j * k, k, k, col); })); x += (G[0].length + 1) * k; } }
  function boxes(g, r, x, y, w, h) { while (w > 14) { const bw = 14 + Math.floor(r() * 18), bh = Math.min(h, 12 + Math.floor(r() * (h - 10))); if (bw > w) break; const c = mixHex('#8a6238', '#c49a62', r()); rect(g, x, y - bh, bw, bh, c); rect(g, x, y - bh, bw, 1, '#e0bc88'); rect(g, x + (bw >> 1) - 2, y - bh, 4, bh, 'rgba(240,220,170,0.45)'); rect(g, x + bw - 1, y - bh, 1, bh, 'rgba(0,0,0,0.3)'); x += bw + 1; w -= bw + 1; } }

  const SETS = {
    // retro del capannone: lamiera blu in fuga verso l'alto, cielo bianco, palo della luce
    lamiera(g) {
      bands(g, 0, BH, '#e6edf4', '#c4d2e0');
      rect(g, 62, 0, 5, 120, '#6b5a4a'); rect(g, 40, 14, 48, 4, '#5a4a3c'); rect(g, 44, 9, 3, 5, '#8a98a8'); rect(g, 80, 9, 3, 5, '#8a98a8'); rect(g, 68, 26, 9, 14, '#7f8c9a');
      for (let x = 0; x < 190; x++) { rect(g, x, 12 + Math.round(8 * Math.sin(Math.PI * x / 190)), 1, 1, '#4a4a55'); rect(g, x, 34 + Math.round(7 * Math.sin(Math.PI * x / 190)), 1, 1, '#4a4a55'); }
      for (let x = 60; x < BW; x++) {                                 // il bordo del tetto scende verso il fondo a sinistra
        const y = Math.round(150 - (x - 60) * 0.5), u = (x - 60) / (BW - 60), p = 5 + u * 13, m = ((x - 60) % p) / p, c = m < 0.18 ? '#1e2f86' : m < 0.32 ? '#5870d8' : m < 0.8 ? '#3a50bc' : '#2c3f9e';
        rect(g, x, y, 1, BH - y, c); rect(g, x, y, 1, 5, '#22348f'); rect(g, x, y + 5, 1, 1, '#7f94ec'); const yy = Math.round(y + 64 + u * 26); rect(g, x, yy, 1, 2, '#1a2870');
      }
      rect(g, 0, 176, 60, 50, '#8a939c'); rect(g, 0, 174, 60, 2, '#a8b0b8');
    },
    // cemento a grana grossa con la targa
    muro(g, r) {
      rect(g, 0, 0, BW, BH, '#b9b4a8'); const C = ['#cfcabe', '#a39d90', '#8f897c', '#dcd8ce', '#c4b8a0'];
      for (let i = 0; i < 5200; i++) rect(g, Math.floor(r() * BW), Math.floor(r() * BH), 1 + (r() < 0.35), 1, C[Math.floor(r() * 5)]);
      rect(g, 0, 118, BW, 5, '#7d776a'); rect(g, 0, 123, BW, 1, '#e4e0d6'); rect(g, 52, 0, 5, 118, '#7d776a'); rect(g, 57, 0, 1, 118, '#e4e0d6'); rect(g, 214, 124, 5, 102, '#7d776a');
      rect(g, 80, 28, 138, 74, '#3a4048'); rect(g, 80, 28, 138, 2, '#6a727c'); rect(g, 87, 35, 124, 60, '#8fd3e4'); rect(g, 87, 35, 124, 13, '#b4e6f0'); rect(g, 87, 91, 124, 4, '#6fb4c8');
      sign(g, '8PM', 98, 42, 6, '#5d9aac'); sign(g, '8PM', 96, 40, 6, '#2c4452'); sign(g, 'BUSINESS PARK', 96, 78, 2, '#2c4452');
    },
    // ingresso degli uffici: porte a vetri aperte, neon, estintore
    porta(g) {
      rect(g, 0, 0, BW, BH, '#7a6a5a'); rect(g, 0, 0, BW, 20, '#5a4030'); for (let x = 0; x < BW; x += 26) rect(g, x, 0, 1, 20, '#43301f');
      rect(g, 96, 24, 208, BH, '#b8bcb4'); rect(g, 96, 24, 208, 44, '#d8dcd4'); for (let i = 0; i < 6; i++) rect(g, 96 + i * 42, 24, 1, 44, '#b4b8b0'); rect(g, 96, 46, 208, 1, '#b4b8b0'); rect(g, 150, 30, 60, 10, '#fbfff4'); rect(g, 236, 32, 40, 7, '#8a8e88'); for (let y = 0; y < 7; y += 2) rect(g, 238, 32 + y, 36, 1, '#5a5e58');
      rect(g, 96, 68, 208, 2, '#9a9e96'); rect(g, 158, 82, 52, 38, '#7f8a92'); rect(g, 161, 85, 46, 32, '#dfe6ea'); rect(g, 96, 180, 208, 46, '#6f7d86');
      rect(g, 276, 104, 10, 26, '#d8262a'); rect(g, 278, 100, 6, 4, '#2a2a30'); rect(g, 284, 101, 5, 2, '#2a2a30'); rect(g, 278, 110, 6, 7, '#f4f4f4');
      for (const [x, s] of [[20, 1], [300, -1]]) { rect(g, x, 20, 80, BH, '#c4ccd2'); rect(g, x + 6, 26, 68, BH, '#5d7480'); rect(g, x + 6, 26, 68, 60, '#7d97a4'); for (let y = 26; y < BH; y++) { const q = x + 14 + ((y * 0.35) | 0) % 50; rect(g, q, y, 6, 1, 'rgba(255,255,255,0.16)'); } rect(g, s > 0 ? x + 66 : x + 10, 112, 4, 40, '#e8eef2'); }
      rect(g, 92, 20, 5, BH, '#e0e6ea'); rect(g, 303, 20, 5, BH, '#e0e6ea'); rect(g, 0, 20, BW, 5, '#dfe5e9');
    },
    // magazzino: scaffali di scatole, rete, lampada
    magazzino(g, r) {
      bands(g, 0, 170, '#1e2028', '#3a3c44'); rect(g, 0, 170, BW, 56, '#6a6a68'); for (let i = 0; i < 5; i++) rect(g, 0, 174 + i * i * 3, BW, 1, '#5c5c5a');
      for (let y = 4; y < 26; y += 4) for (let x = (y >> 2) % 2 * 4; x < BW; x += 8) { rect(g, x, y, 2, 1, '#565a64'); rect(g, x + 4, y + 2, 2, 1, '#565a64'); }
      rect(g, 0, 28, BW, 3, '#70747e');
      for (const [x, w] of [[14, 128], [156, 108], [280, 116]]) { for (const y of [78, 122, 168]) { boxes(g, r, x + 5, y, w - 8, 34); rect(g, x, y, w, 4, '#d8782a'); rect(g, x, y + 4, w, 1, '#8a4612'); } for (const q of [x, x + w - 4]) { rect(g, q, 36, 4, 136, '#2e4f8f'); rect(g, q, 36, 1, 136, '#5a7cc0'); } }
      blob(g, 200, 14, 54, 14, '#5a5e90'); blob(g, 200, 13, 42, 9, '#c8ccff'); blob(g, 200, 13, 28, 5, '#ffffff');
      for (let y = 40; y < 170; y += 12) { rect(g, 268, y, 8, 6, '#ffd400'); rect(g, 268, y + 6, 8, 6, '#1c1c1c'); }
    },
    // scrivania di notte: veneziana, monitor, lampada
    scrivania(g) {
      bands(g, 0, BH, '#14141f', '#262438'); for (let y = 10; y < 120; y += 6) { rect(g, 18, y, 118, 4, '#3c4a6a'); rect(g, 18, y, 118, 1, '#5a6c94'); } rect(g, 14, 6, 126, 3, '#6a7690'); rect(g, 76, 6, 1, 116, '#1a2030');
      rect(g, 296, 84, 84, 62, '#4a4c54'); rect(g, 302, 90, 72, 48, '#0f2a24'); for (let i = 0; i < 7; i++) rect(g, 306, 95 + i * 6, 20 + (i * 17) % 42, 2, '#5fd8a0'); rect(g, 330, 146, 16, 10, '#3a3c44'); rect(g, 0, 156, BW, 70, '#5a4030'); rect(g, 0, 156, BW, 2, '#8a6648');
    },
    // l'altro capo del filo: pannelli di sughero e foglietti
    centralino(g, r) {
      bands(g, 0, BH, '#5a6a5c', '#3e4a42'); rect(g, 24, 16, 190, 118, '#7a5a38'); rect(g, 29, 21, 180, 108, '#b88a58'); for (let i = 0; i < 700; i++) rect(g, 29 + r() * 178, 21 + r() * 106, 1, 1, r() < 0.5 ? '#a0744a' : '#cfa06a');
      for (let i = 0; i < 12; i++) { const x = 36 + (i % 6) * 29, y = 28 + (i / 6 | 0) * 50 + (i * 7) % 11; rect(g, x, y, 20, 24, ['#f4f4ec', '#ffe98a', '#bfe4ff', '#ffc4d8'][i % 4]); for (let k = 0; k < 4; k++) rect(g, x + 3, y + 6 + k * 4, 8 + (i * k) % 7, 1, '#8a8a8a'); rect(g, x + 9, y, 2, 2, '#e53935'); }
      rect(g, 262, 0, 120, BH, '#8c948e'); for (let y = 8; y < BH; y += 44) { rect(g, 266, y, 112, 40, '#a4aca6'); rect(g, 266, y, 112, 1, '#c8d0ca'); rect(g, 310, y + 12, 24, 4, '#5a625c'); }
    },
    // sala riunioni: pannelli marroni, solo per il drop
    riunioni(g) {
      bands(g, 0, BH, '#8a7462', '#66523f'); for (const x of [30, 132, 234, 336]) { rect(g, x, 0, 3, BH, '#3a2c20'); rect(g, x + 3, 0, 1, BH, '#a8907a'); } rect(g, 250, 22, 72, 50, '#e8ecee'); rect(g, 250, 72, 72, 3, '#9aa0a4'); for (let i = 0; i < 5; i++) rect(g, 260 + i * 12, 64 - i * 7, 8, 4 + i * 7, i === 4 ? '#7a3ac8' : '#9ab0c8');
      rect(g, 0, 172, BW, 54, '#4a2e1c'); rect(g, 0, 172, BW, 2, '#8a5c38');
    },
  };
  return { enter, onBeat, update, render, drop, next, show: cut, SHOTS, debug: () => ({ shot, cuts, bars, felt, half, zoom, mouth, silent, dropBars }) };
})();
window.Rap = Rap;

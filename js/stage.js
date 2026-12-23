'use strict';
// ---------------------------------------------------------------- modalità palco: per il maxischermo di un DJ set o di un live
// Niente trama: un personaggio enorme che balla sempre, lo schermo che colpisce sulla cassa,
// la tensione che sale col build-up e un taglio netto di mondo sul drop.
const SCALE = 4;
const bigCv = document.createElement('canvas'); bigCv.width = 64; bigCv.height = 72;
const bigG = bigCv.getContext('2d'); bigG.imageSmoothingEnabled = false;
const PAL = { elettronica: ['#ff2bd6', '#00e5ff', '#7cff4f'], hiphop: ['#ffd700', '#ff5a36', '#ffffff'], rock: ['#ff3b3b', '#ff9f1a', '#ffe14d'], funk: ['#ffd400', '#ff4fa3', '#4fd8ff'], pop: ['#ff6fb5', '#ffe14d', '#6fc3ff'], chill: ['#f59a7a', '#8fbfaf', '#c9a0ff'] };

const Stage = {
  on: true, beat: 0, bar: 0, routine: null, rStart: 0, rBars: 4, pulse: 0, hit: 0, buildBeat: -1, tBeat: 0, count: 0, riseHist: [], tries: 0, countFrom: -1, dropUntil: -1, lastDropT: -99, lastCut: 0,
  flashes: [], scroll: 0, hiHist: [], tension: 0, peakBeats: 0, released: false, jumpT: -99, recent: [], waitMsg: true,

  pal() { return PAL[Ears.S.genre] || PAL.elettronica; },
  inBreak() { return Ears.S.locked && (Ears.S.breakdown || Ears.S.building); },
  // al massimo 3 lampi al secondo (limite per la fotosensibilità)
  flash(a) { const t = performance.now() / 1000; this.flashes = this.flashes.filter(x => t - x < 1); if (this.flashes.length >= 3) return; this.flashes.push(t); Game.flash = Math.max(Game.flash, a); },

  newRoutine(kind) {
    const S = Ears.S, g = kind === 'calm' ? 'chill' : danceGenre();
    const inten = kind === 'drop' ? 1 : kind === 'calm' ? 0.2 : S.intensity;
    this.rBars = 4; this.rGenre = g; this.routine = buildRoutine(g, 4, inten); this.rStart = this.beat; this.rKind = kind;
  },

  onBeat(inBar) {
    this.beat++; this.pulse = 1; this.hit = 1;
    if (inBar === 0) this.onBar();
    const S = Ears.S, dropping = this.bar < this.dropUntil;
    if (dropping) { this.burst(rndi(6, 12)); if (inBar === 0) this.flash(0.22); }
  },
  // tensione e conto alla rovescia: girano a ogni battito in tutte le viste, perché il conto si vede anche in avventura
  track(inBar) {
    this.tBeat++;
    // nel lento niente tensione né conto alla rovescia: il drop non arriva
    if (sober()) { this.tension = 0; this.buildBeat = -1; this.count = 0; this.countFrom = -1; return; }
    const S = Ears.S;
    // tensione: parte quando spariscono i bassi, sale più in fretta se gli acuti crescono (build-up)
    let hi = 0; for (let b = 10; b < 16; b++) hi += S.eq[b]; this.hiHist.push(hi / 6); if (this.hiHist.length > 8) this.hiHist.shift();
    const hh = this.hiHist, rising = hh.length >= 8 && mean(hh.slice(4)) > mean(hh.slice(0, 4)) * 1.04;
    if ((S.breakdown || S.building) && this.buildBeat < 0 && !this.released) this.buildBeat = this.tBeat;
    if (!S.building && !S.breakdown) { this.buildBeat = -1; this.released = false; }
    if (this.buildBeat >= 0) this.tension = clamp(this.tension + (S.building || rising ? 1 / 12 : 1 / 48)); else this.tension = Math.max(0, this.tension - 0.25);
    // se il drop non arriva, la tensione non resta appesa: dopo 8 battiti al massimo si scioglie e si torna a ballare
    this.peakBeats = this.tension > 0.9 ? this.peakBeats + 1 : 0;
    if (this.peakBeats > 8 || (this.buildBeat >= 0 && this.tBeat - this.buildBeat > 96)) { this.released = true; this.buildBeat = -1; this.peakBeats = 0; }
    // conto alla rovescia "previsto": il drop cade quasi sempre alla fine di un blocco di 4 battute contate dall'inizio del break.
    // Si conta sull'ultima battuta del blocco solo se sta salendo qualcosa (acuti in crescita o build-up).
    // Se il drop non arriva si riprova al massimo una volta, e solo su un confine di 8 battute.
    this.riseHist.push(rising ? 1 : 0); if (this.riseHist.length > 8) this.riseHist.shift();
    if (!S.breakdown && !S.building) { this.tries = 0; this.countFrom = -1; }
    const into = S.beat - S.breakStart, pos = wrap(into, 16), blk = Math.floor(into / 16);
    if (S.locked && S.breakdown && S.breakStart >= 0 && into >= 12 && pos === 12 && this.countFrom < 0) {
      const riser = S.building || this.riseHist.reduce((a, b) => a + b, 0) >= 3;
      const okBlock = this.tries === 0 || (this.tries === 1 && blk % 2 === 1);
      if (riser && okBlock) { this.countFrom = S.beat; this.tries++; Ears.LOG.push({ ev: 'countdown', blk, t: +Ears.vtime().toFixed(2) }); }
    }
    if (this.countFrom >= 0) {
      const k = S.beat - this.countFrom;
      this.count = k < 4 ? 4 - k : 0;
      if (k >= 4) this.countFrom = -1;
    } else this.count = 0;
  },
  onBar() {
    this.bar++;
    const kind = this.bar < this.dropUntil ? 'drop' : this.inBreak() ? 'calm' : 'groove';
    if (!this.routine || this.beat - this.rStart >= this.rBars * 4 || kind !== this.rKind) this.newRoutine(kind);
    // senza drop il mondo cambia comunque ogni 32 battute; con un'ondata (ritornello che esplode) dopo 16
    if (this.bar - this.lastCut >= 32 && !this.inBreak()) this.cut(false);
  },
  // dest: se il drop arriva in viaggio, Otto atterra dove stava andando
  drop(src, dest) {
    const t = performance.now() / 1000;
    if (t - this.lastDropT < 4) return;
    this.lastDropT = t; this.dropUntil = this.bar + 8; this.buildBeat = -1; this.count = 0; this.countFrom = -1; this.tension = 0;
    this.cut(true, dest);
    this.flash(0.9); Game.shake = 1.2; this.jumpT = Ears.vtime(); this.burst(70);
    this.newRoutine('drop');
    showBanner('DROP!', WORLDS[Director.world].name, 'count');
    Ears.LOG.push({ ev: 'stageDrop', src, t: +Ears.vtime().toFixed(2) });
  },
  surge() { if (this.bar - this.lastCut >= 16) { this.cut(true); if (!sober()) { this.flash(0.5); this.burst(30); } } },
  cut(silent, dest) {
    const ids = Object.keys(WORLDS).filter(id => id !== Director.world && !this.recent.includes(id));
    const id = dest || pick(ids);
    this.recent.push(id); if (this.recent.length > 4) this.recent.shift();
    Director.enterWorld(id, null);
    Game.wipe = 0; this.lastCut = this.bar;
    if (silent) document.getElementById('banner').className = '';
  },
  burst(n) {
    const P = this.pal();
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(40, 150); Game.parts.push({ x: 160, y: 110, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: rnd(0.5, 1.1), col: pick(P), s: pick([1, 2, 2, 3]), g: 90 }); }
  },

  // ---------------------------------------------------------------- disegno
  render(t, ph) {
    const S = Ears.S, P = this.pal(), dt = 1 / 60;
    this.pulse = Math.max(0, this.pulse - dt * 5); this.hit = Math.max(0, this.hit - dt * 8);
    const build = this.tension;
    const calm = this.inBreak() && build < 0.25 && !this.released;
    const dropping = this.bar < this.dropUntil;
    this.scroll += (dropping ? 3 : calm ? 0.4 : 1.2) * (60 / (S.locked ? S.bpm : 76)) * 0.6;

    // zoom sul battito: tutta la scena "respira" con la cassa
    const z = 1 + 0.035 * this.pulse * (dropping ? 2 : calm || sober() ? 0.3 : 1) + build * 0.08;
    g.save(); g.translate(160, 100); g.scale(z, z); g.translate(-160, -100);
    this.drawWorld(t, ph, calm, build, dropping);
    g.restore();

    // equalizzatore gigante a tutto schermo, dietro al personaggio
    const eq = S.eq, bw = 20;
    for (let b = 0; b < 16; b++) {
      const h = Math.round(eq[b] * (calm ? 30 : 70) / 4) * 4;
      for (let y = 0; y < h; y += 4) { g.fillStyle = P[(b + (y >> 3)) % P.length]; g.globalAlpha = 0.35 + 0.4 * (y / 70); g.fillRect(b * bw + 2, 176 - y - 3, bw - 4, 3); }
    }
    g.globalAlpha = 1;

    // pista: piastrelle che si accendono a tempo
    for (let i = 0; i < 16; i++) { const on = (i + this.beat) % (dropping ? 2 : 4) === 0; g.fillStyle = on ? P[(i + this.bar) % P.length] : '#1a1630'; g.globalAlpha = on ? 0.55 + 0.45 * this.hit : 0.8; g.fillRect(i * 20, 176, 20, 4); }
    g.globalAlpha = 1;

    // fasci di luce
    if (!calm) for (let k = 0; k < 3; k++) { const a = Math.sin(t * (0.6 + k * 0.3) + k * 2) * 0.5; g.fillStyle = P[k % P.length]; g.globalAlpha = 0.07 + 0.08 * this.hit * (dropping ? 1.5 : 1); g.beginPath(); g.moveTo(60 + k * 100, 0); g.lineTo(60 + k * 100 + 10, 0); g.lineTo(160 + a * 220 + 40, 180); g.lineTo(160 + a * 220 - 40, 180); g.closePath(); g.fill(); }
    g.globalAlpha = 1;

    // build-up: righe di velocità che convergono, bande nere che si chiudono, scintille che caricano il personaggio
    if (build > 0) {
      const n = Math.round(10 + build * 40);
      g.fillStyle = '#ffffff';
      for (let i = 0; i < n; i++) { const a = (i * 2.399 + t * 3) % 6.283, r0 = 60 + ((t * 300 * (0.5 + build) + i * 37) % 160); g.globalAlpha = 0.15 + build * 0.4; g.fillRect(160 + Math.cos(a) * r0, 100 + Math.sin(a) * r0 * 0.6, 2, 2); }
      g.globalAlpha = 1;
      const bar = Math.round(build * 34);
      g.fillStyle = '#000'; g.fillRect(0, 0, 320, bar); g.fillRect(0, 180 - bar, 320, bar);
      g.fillStyle = `rgba(255,255,255,${0.1 * build * (Math.sin(ph * 6.283 * 2) * 0.5 + 0.5)})`; g.fillRect(0, 0, 320, 180);
    }

    // ballerini ai lati: nel drop e a metà di ogni giro di 32 battute
    if ((dropping || wrap(this.bar, 32) >= 16 && wrap(this.bar, 32) < 24) && !calm && build < 0.3 && this.routine) Friends.drawStage(t, ph, this.routine, this.rStart, this.rBars, this.beat, dropping);
    this.drawStar(t, ph, build, calm, dropping);
    drawCrowd(t, P, this.hit, this.beat, dropping, calm, build);
    Game.drawParts();

    this.drawCount();
  },
  // conto alla rovescia sul finale del build-up (palco e avventura)
  drawCount() {
    if (this.count <= 0) return;
    const P = this.pal();
    g.font = 'bold 40px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#000'; g.fillText(String(this.count), 163, 43); g.fillStyle = P[this.count % P.length]; g.fillText(String(this.count), 160, 40);
  },
  drawWorld(t, ph, calm, build, dropping) {
    const Wd = WORLDS[Director.world], v = Director.visit; if (!v) return;
    const c = { g, t, ph, beat: this.beat, s: this.scroll, L: v.L, time: v.time = Cielo.time(Wd), arco: Cielo.now().arco, weather: v.weather, pulse: this.pulse, eq: Ears.S.eq, glow: [], night: v.time === 'night', dy: 0 };
    const [a, b] = Cielo.colori(Wd);
    for (let i = 0; i < 12; i++) { g.fillStyle = rgbStr(mixRGB(a, b, i / 11)); g.fillRect(-40, Math.floor(i * GROUND / 12) - 20, W + 80, Math.ceil(GROUND / 12) + 2 + (i === 0 ? 20 : 0)); }
    if (v.time === 'night' || Wd.alwaysStars) stars(g, c);
    if (Wd.body) Wd.body(g, c); else if (!Wd.noBody) defaultBody(g, c);
    for (const fn of [Wd.far, Wd.mid, Wd.near, Wd.ground]) if (fn) fn.call(Wd, g, c);
    g.fillStyle = '#000'; g.fillRect(-40, GROUND + 2, W + 80, 60); // il palco copre il suolo
    // il mondo fa da sfondo: scurito, più scuro nelle pause, più vivo sul drop
    g.fillStyle = `rgba(6,4,18,${dropping ? 0.25 : calm ? 0.65 : 0.45 - 0.1 * this.hit})`; g.fillRect(-40, -40, W + 80, H + 80);
    if (Wd.tint) { g.fillStyle = Wd.tint; g.fillRect(-40, -40, W + 80, H + 80); }
    for (const [x, y, w, h, col] of c.glow) { g.fillStyle = col; g.fillRect(x, y, w, h); }
  },
  drawStar(t, ph, build, calm, dropping) {
    const S = Ears.S, look = Game.dressed();
    let pose;
    if (!S.running && !Game.idle) pose = { a: ['down', 'wave'], l: 'stand', h: ph < 0.2 ? 'nod' : '' };
    else if (Game.idle) pose = { a: ['down', 'down'], l: 'sitFlat', h: 'nod' };
    else if (build > 0.3) pose = { a: build > 0.65 ? ['up', 'up'] : ['out', 'out'], l: 'crouch', dy: 3, h: 'down', sx: Math.round(rnd(-1, 1) * build * 1.5) };
    else { if (!this.routine) this.newRoutine('groove'); pose = dancePose(this.routine, (this.beat - this.rStart) + ph, this.rBars, this.rGenre); }
    const jt = Ears.vtime() - this.jumpT, jump = jt < 0.6 ? Math.sin(jt / 0.6 * Math.PI) * 12 : 0;
    if (jump > 0) pose = { a: ['up', 'up'], l: 'tuck', happy: true };
    bigG.clearRect(0, 0, 64, 72);
    drawChar(bigG, 32, 64 - (pose.y || 0) - jump, pose, look, t);
    const sc = SCALE * (1 + 0.05 * this.pulse * (calm || !dropping && sober() ? 0.3 : 1) + build * 0.12);
    const w = 64 * sc, h = 72 * sc, x = 160 - w / 2, y = 176 - 64 * sc;
    // alone colorato dietro al personaggio
    g.fillStyle = this.pal()[this.bar % 3]; g.globalAlpha = 0.18 + 0.25 * this.hit * (calm ? 0.3 : 1);
    g.fillRect(160 - 34 * sc / 4, 176 - 30 * sc, 68 * sc / 4, 30 * sc); g.globalAlpha = 1;
    g.imageSmoothingEnabled = false; g.drawImage(bigCv, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  },
};
window.Stage = Stage;

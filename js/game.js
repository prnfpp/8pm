'use strict';
// ---------------------------------------------------------------- gioco: stato, disegno, interfaccia
const cv = $('game'), g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
const FLOORS = { rock: ['#ff3b3b', '#ff9f1a', '#ffe14d'], elettronica: ['#ff2bd6', '#00e5ff', '#7cff4f'], hiphop: ['#ffd700', '#ff5a36', '#ffffff'], funk: ['#ffd400', '#ff4fa3', '#4fd8ff', '#7cff4f'], pop: ['#ff6fb5', '#ffe14d', '#6fc3ff'], chill: ['#f59a7a', '#8fbfaf'] };
const GLYPH = { '!': ['1', '1', '1', '0', '1'], '?': ['111', '001', '011', '000', '010'], '♪': ['011', '010', '010', '110', '110'], '♥': ['01010', '11111', '11111', '01110', '00100'], 'Z': ['111', '001', '010', '100', '111'] };

// ---------------------------------------------------------------- orologio: battiti veri o, senza aggancio, un passo tranquillo
const Clock = {
  fP: 60 / 76, fNext: 0, fBeat: 0,
  P() { return Ears.S.locked ? Ears.S.P : this.fP; },
  inBar() { return Ears.S.locked ? Ears.S.inBar : this.fBeat % 4; },
  phase(t) { return Ears.S.locked ? Ears.phase(t) : clamp(1 - (this.fNext - t) / this.fP, 0, 0.999); },
  lastReal: 0,
  update(t) {
    // se l'analisi è agganciata ma i battiti smettono di arrivare (musica che continua), l'orologio libero prende il posto
    const stalled = Ears.S.locked && performance.now() / 1000 - this.lastReal > 3 * Ears.S.P + 1 && Ears.S.quietFor < 1;
    if (Ears.S.locked && !stalled) { this.fNext = 0; return; }
    if (Ears.S.running && Ears.S.quietFor > 2.5) return;
    if (!this.fNext || this.fNext < t - 1) this.fNext = t + this.fP;
    while (t >= this.fNext) { this.fNext += this.fP; this.fBeat++; beatAny(this.fBeat % 4); }
  },
};
const inTeatro = () => typeof Auto !== 'undefined' && Auto.view === 'theatre';
const inClub = () => typeof Auto !== 'undefined' && Auto.view === 'club';
const inRap = () => typeof Auto !== 'undefined' && Auto.view === 'rap';
const scena = () => inClub() ? Club : inRap() ? Rap : null;      // scene con un drop e un cambio propri
function beatAny(inBar) { Stage.track(inBar); if (inTeatro()) return Teatro.onBeat(inBar); if (inClub()) return; if (inRap()) return Rap.onBeat(inBar); if (Stage.on) { Stage.onBeat(inBar); return; } Game.onBeat(inBar); if (inBar === 0) Director.onBar(); Director.onBeat(inBar); }

// ---------------------------------------------------------------- stato del gioco
const Game = {
  look: randomLook(), worldId: 'bologna', visit: null, beat: 0, travel: 0, speedF: 0, ents: [], parts: [], collected: 0,
  jump: null, hop: null, camY: 0, act: null, actT0: 0, dancing: false, dinfo: null, charge: 0, stunt: 0, shake: 0, flash: 0, pulse: 0,
  emo: null, veh: null, hidden: false, wipe: 0, idle: false, nextSpawn: 0, scene: 'world', tinfo: null, lastPos: { x: CX, foot: GROUND },

  t() { return Ears.vtime(); },
  W() { return WORLDS[this.worldId]; },
  dressed() { const Wd = this.W(), v = this.visit || {}; let o = Wd.outfit ? Wd.outfit(v.time, v.weather) : null; if (!o && v.weather === 'rain') o = 'raincoat'; return dressFor(this.look, o); },
  grav() { return this.W().grav || 1; },

  enterWorld(id, visit) {
    this.worldId = id; this.visit = visit; this.ents = []; this.travel = 0; this.camY = 0; this.jump = null;
    this.scene = 'world'; this.tinfo = null; this.wipe = 1; this.emo = null; this.charge = 0;
    Friends.reset();
  },
  addEnt(e) {
    const k = e.kind && KINDS[e.kind]; if (k) { e.draw = e.draw || k.draw; if (k.hazard) e.hazard = true; if (k.item) e.item = true; if (k.vx) e.vx = k.vx; }
    e.layer = e.layer || 'ground'; e.x0 = e.x; e.tr0 = this.travel; e.born = this.t(); e.y = e.y == null ? GROUND : e.y;
    this.ents.push(e); return e;
  },
  ex(e, t) { const p = { ground: 1, fg: 1, mid: 0.35, sky: 0 }[e.layer]; return e.x0 - (this.travel - e.tr0) * PX * p + (e.vx || 0) * (t - e.born); },
  emote(sym) { this.emo = { sym, t0: this.t() }; },
  burst(x, y, cols, n = 8, sp = 40) { for (let i = 0; i < n; i++) this.parts.push({ x, y, vx: rnd(-sp, sp), vy: rnd(-sp * 1.2, -sp * 0.2), life: rnd(0.4, 0.8), col: pick(cols), s: 1, g: 120 }); },

  // ---------------- attività
  startAct(act) {
    const prev = this.act; this.act = act; this.actT0 = this.t(); this.actDone = {};
    if (prev && prev.type === 'vine') this.hop = { t0: this.t(), dur: 0.5, x0: this.lastPos.x, y0: this.lastPos.foot, x1: CX, y1: GROUND };
    if (prev && prev.type === 'climb') this.camY = 0;
    if (act.type === 'climb') showBanner('SCALATA!', this.W().climbName || 'su, sempre più su', 'egg');
    if (act.type === 'flag') showBanner('BANDIERA!', 'un piccolo passo…', 'egg');
    if (act.type === 'rest') this.emote(pick(['♪', '♥']));
    if (act.type === 'ride') showBanner('IN GROPPA!', 'un passaggio in cammello', 'egg');
  },
  speedTarget(t) {
    if (this.scene !== 'world' || this.idle || this.dancing || Director.trans || this.charge > 0) return 0;
    const a = this.act; if (!a) return 1;
    switch (a.type) {
      case 'skate': return 1.5; case 'slide': return 1.8; case 'bounce': return 0.8; case 'ride': return 0.7; case 'vine': return 1.1;
      case 'climb': case 'rest': return 0;
      case 'flag': return t - this.actT0 < 2 * Clock.P() ? 1 : 0;
      default: return 1;
    }
  },
  hazardsOn() { const a = this.act; return this.scene === 'world' && !Director.trans && !this.dancing && !this.idle && (!a || a.type === 'stroll' || a.type === 'skate'); },

  // ---------------- battito
  onBeat(inBar) {
    this.beat++; this.pulse = 1;
    const t = this.t(), P = Clock.P();
    for (const e of this.ents) if (e.onBeat) e.onBeat(e, this.ex(e, t), e.y);
    if (this.charge > 0) this.charge--;
    if (this.stunt > 0) this.stunt = Math.max(0, this.stunt - 0.125);
    if (this.scene !== 'world' || Director.trans) return;
    const a = this.act, grav = this.grav();
    if (this.hazardsOn() && this.speedF > 0.8 && !this.jump) {
      for (const e of this.ents) {
        if (!e.hazard || e.jumped || e.layer !== 'ground') continue;
        const arr = (this.ex(e, t) - CX) / (PX * this.speedF);
        if (arr > 0.1 && arr <= 1.1) { this.jump = { t0: t, dur: P * clamp(arr * 2, 0.8, 1.3), h: 22 / Math.sqrt(grav) }; e.jumped = true; break; }
      }
    }
    if (a && a.type === 'bounce' && !this.dancing && (this.beat - a.startBeat) % 2 === 0) this.jump = { t0: t, dur: P * 2, h: 34 / Math.sqrt(grav) };
    if (a && a.type === 'rest' && a.variant === 'fishing' && !this.actDone.fish && this.beat - a.startBeat >= 8 && inBar === 0) { this.actDone.fish = true; this.collected++; this.emote('♥'); for (let k = 0; k < 6; k++) this.parts.push({ x: CX + 26, y: GROUND, vx: -40 + k * 3, vy: -90, life: 0.9, col: '#ff8a00', s: 2, g: 200 }); }
    if (a && a.type === 'rest' && a.variant === 'campfire') for (let k = 0; k < 3; k++) this.parts.push({ x: CX + 18 + rnd(-2, 2), y: GROUND - 6, vx: rnd(-6, 6), vy: rnd(-40, -20), life: 0.7, col: pick(['#ffd400', '#ff8a00']), s: 1, g: 0 });
    if (a && a.type === 'rest' && a.variant === 'stargaze' && chance(0.5)) { const x = rnd(60, W), y = rnd(5, 50); for (let k = 0; k < 8; k++) this.parts.push({ x: x - k * 3, y: y + k * 1.5, vx: -90, vy: 45, life: 0.3, col: '#fff', s: 1, g: 0 }); }
    if (a && a.type === 'climb' && this.climbPhase === 'top' && Ears.S.intensity > 0.4) this.firework();
    if (a && a.type === 'flag' && !this.actDone.flag && this.beat - a.startBeat >= 3) { this.actDone.flag = true; this.addEnt({ layer: 'ground', x: CX + 10, draw(g2, e, x, y) { rect(g2, x, y - 16, 1, 16, '#ccc'); rect(g2, x + 1, y - 16, 7, 5, '#e53935'); rect(g2, x + 1, y - 14, 7, 1, '#fff'); } }); this.emote('!'); }
    if (this.hazardsOn() && this.speedF > 0.8) this.spawn();
    else if (a && ['slide', 'bounce', 'ride', 'vine'].includes(a.type) && !this.dancing && this.beat >= this.nextSpawn) { this.items(CX + PX * 9.5, GROUND - 12 - rnd(0, 20)); this.nextSpawn = this.beat + 3; }
    if (!this.dancing && Ears.S.locked && chance(0.03)) this.emote(pick(['♪', '♥', '!']));
  },
  spawn() {
    if (this.beat < this.nextSpawn) return;
    const Wd = this.W(), x0 = CX + PX * this.speedF * 9.5, r = Math.random(), h = 22 / Math.sqrt(this.grav());
    if (r < 0.45) {
      this.addEnt({ kind: pick(Wd.hazards), x: x0 });
      if (chance(0.7)) for (let k = -1; k <= 1; k++) { const u = 0.5 + k * 0.3; this.addEnt({ kind: Wd.item, x: x0 + k * 0.3 * PX * this.speedF, y: GROUND - 9 - h * 4 * u * (1 - u) }); }
      this.nextSpawn = this.beat + 2 + rndi(0, 1);
    } else if (r < 0.72) { this.items(x0, GROUND - 9); this.nextSpawn = this.beat + 2; }
    else this.nextSpawn = this.beat + 1;
  },
  items(x0, y) { const Wd = this.W(); for (let k = 0; k < 3; k++) this.addEnt({ kind: Wd.item, x: x0 + k * 10, y }); },
  firework() { const fx = rnd(30, W - 30), fy = rnd(20, 70), col = pick(['#ff4a6a', '#ffd400', '#4fd8ff', '#7cff4f']); for (let k = 0; k < 16; k++) { const a2 = k / 16 * 6.283; this.parts.push({ x: fx, y: fy, vx: Math.cos(a2) * 40, vy: Math.sin(a2) * 40, life: 0.9, col, s: 1, g: 20 }); } },
  onOnset(o) {
    if (this.dancing && o.strength > 0.4) this.parts.push({ x: CX + rnd(-8, 8), y: GROUND - 24, vx: rnd(-15, 15), vy: rnd(-35, -20), life: 1.2, col: pick(FLOORS[this.dinfo.genre] || FLOORS.pop), note: true, g: 0 });
  },

  // ---------------- balli e momenti speciali
  startDance(genre, bars, kind) {
    this.dancing = true; this.jump = null;
    this.dinfo = { genre, bars, kind, startBeat: this.beat, routine: buildRoutine(genre, bars, Ears.S.intensity) };
    if (kind === 'drop') { this.shake = 1; this.flash = 1; } else if (genre !== 'chill') this.flash = 0.4;
    this.charge = 0;
  },
  extendDance(n) { if (!this.dinfo) return; this.dinfo.routine = this.dinfo.routine.concat(buildRoutine(this.dinfo.genre, n, Ears.S.intensity)); this.dinfo.bars += n; },
  endDance() { this.dancing = false; this.dinfo = null; },
  buildup() { if (this.scene === 'world' && !Director.trans) { this.charge = 16; setStatus('Build-up: sta per arrivare qualcosa…'); this.emote('!'); } },
  drop() { this.charge = 0; },
  setIdle(v) { this.idle = v; if (v) { this.emote('Z'); this.dancing = false; } },

  // ---------------- viaggi
  startDepart(via) { const V = VEHICLES[via]; this.veh = { via, mode: V.mode, x: V.mode === 'up' ? CX + 34 : CX + 44, y: GROUND, tIn: this.t(), from: 'right', inside: false }; this.dancing = false; this.jump = null; this.camY = 0; },
  departBeat(k, via) {
    const t = this.t(), P = Clock.P(), v = this.veh; if (!v) return;
    if (k === 2) this.hop = { t0: t, dur: P * 0.9, x0: CX, y0: GROUND, x1: v.x, y1: v.y - 6, into: true };
    if (via === 'rocket' && k >= 3 && k <= 5) showBanner(String(6 - k), 'conto alla rovescia', 'count');
    if (k === 6) { v.tOut = t; if (via === 'rocket') { this.shake = 0.8; showBanner('DECOLLO!', 'destinazione: spazio', 'count'); } }
  },
  startTravel(via, dest) { this.scene = 'travel'; this.tinfo = { via, dest, t0: this.t(), time: Cielo.now().time }; this.veh = null; this.hidden = true; this.wipe = 1; this.parts = []; },
  startArrive(via) { const V = VEHICLES[via]; this.hidden = true; this.veh = { via, mode: V.mode, x: V.mode === 'up' ? CX + 34 : CX, y: GROUND, tIn: this.t(), from: V.mode === 'up' ? 'top' : 'left', inside: true }; },
  arriveBeat(k) {
    const t = this.t(), P = Clock.P(), v = this.veh; if (!v) return;
    if (k === 3) { this.hidden = false; v.inside = false; this.hop = { t0: t, dur: P * 0.9, x0: v.x, y0: v.y - 8, x1: CX, y1: GROUND }; this.emote('!'); }
    if (k === 5) v.tOut = t;
  },
  endArrive() { this.veh = null; this.hidden = false; },

  // ---------------- aggiornamento
  update(t, dt) {
    const P = Clock.P();
    this.speedF += (this.speedTarget(t) - this.speedF) * Math.min(1, dt * 4);
    this.travel += dt / P * this.speedF;
    if (this.jump && t - this.jump.t0 >= this.jump.dur) { this.jump = null; if (this.scene === 'world') this.dust(); }
    if (this.hop && t - this.hop.t0 >= this.hop.dur) { if (this.hop.into) { this.hidden = true; if (this.veh) this.veh.inside = true; } this.hop = null; }
    const cs = this.lastPos, top = cs.foot - 22;
    for (const e of this.ents) {
      if (e.fall) { e.y = Math.min(GROUND - 10, e.y + 50 * dt); }
      if (e.item && !e.dead && !this.hidden) { const x = this.ex(e, t); if (Math.abs(x - cs.x) < 7 && e.y > top && e.y < cs.foot + 2) { e.dead = true; this.collected++; this.burst(x, e.y, ['#ffd23f', '#ffffff'], 5); if (this.collected % 10 === 0) this.emote('♥'); } }
    }
    this.ents = this.ents.filter(e => { if (e.dead) return false; if (e.life && t - e.born > e.life) return false; const x = this.ex(e, t); return e.layer === 'sky' ? (t - e.born < 2 || (x > -90 && x < W + 90)) : x > -80; });
    this.ambient(dt);
    Friends.update(t, dt);
    for (const p of this.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; if (p.sway) p.x += Math.sin(t * 2 + p.y * 0.1) * 0.2; }
    this.parts = this.parts.filter(p => p.life > 0); if (this.parts.length > 700) this.parts.splice(0, this.parts.length - 700);
    this.pulse = Math.max(0, this.pulse - dt * 4); this.shake = Math.max(0, this.shake - dt * 1.5); this.flash = Math.max(0, this.flash - dt * 2.5); this.wipe = Math.max(0, this.wipe - dt * 2.5);
    if (this.charge > 0 && chance(0.6)) { const a2 = rnd(0, 6.28); this.parts.push({ x: cs.x + Math.cos(a2) * 18, y: cs.foot - 10 + Math.sin(a2) * 14, vx: -Math.cos(a2) * 30, vy: -Math.sin(a2) * 24, life: 0.5, col: pick(['#ffffff', '#ffd400', '#7cffff']), s: 1, g: 0 }); }
  },
  ambient(dt) {
    if (this.scene !== 'world' || !this.visit) return;
    const w = this.visit.weather, Wd = this.W(), n = dt * 60;
    if (w === 'rain') for (let i = 0; i < 3 * n; i++) this.parts.push({ x: rnd(0, W + 60), y: -4, vx: -60, vy: 230, life: 0.9, col: 'rgba(180,200,255,0.7)', line: true });
    if (w === 'snow' && chance(0.8 * n)) this.parts.push({ x: rnd(0, W + 30), y: -3, vx: rnd(-12, 4), vy: rnd(14, 28), life: 8, col: '#ffffff', s: 1, sway: true });
    if (w === 'sandstorm') for (let i = 0; i < 2 * n; i++) this.parts.push({ x: W + 4, y: rnd(0, H), vx: -rnd(150, 260), vy: rnd(-5, 5), life: 2.2, col: 'rgba(230,200,140,0.55)', w: 4 });
    if (w === 'meteors' && chance(0.02 * n)) { const x = rnd(60, W + 40), y = rnd(0, 40); for (let k = 0; k < 10; k++) this.parts.push({ x: x - k * 3, y: y + k * 1.5, vx: -100, vy: 50, life: 0.35, col: '#fff', s: 1, g: 0 }); }
    if (Wd.ambient === 'bubbles' && chance(0.3 * n)) this.parts.push({ x: rnd(0, W), y: H, vx: 0, vy: -rnd(15, 30), life: 8, col: 'rgba(200,240,255,0.6)', s: 2, sway: true });
    if (this.worldId === 'giungla' && this.visit.time === 'night' && chance(0.08 * n)) this.parts.push({ x: rnd(0, W), y: rnd(70, GROUND), vx: rnd(-5, 5), vy: rnd(-5, 5), life: 3, col: '#d8ff6a', s: 1, sway: true });
  },
  dust() { for (let i = 0; i < 6; i++) this.parts.push({ x: CX + rnd(-5, 5), y: GROUND - 1, vx: rnd(-20, 20), vy: rnd(-15, -5), life: 0.35, col: '#e8e0d0', s: 1, g: 40 }); },

  // ---------------- posizione e posa del personaggio
  charState(t, ph) {
    const P = Clock.P(), grav = this.grav();
    if (this.hop) { const u = clamp((t - this.hop.t0) / this.hop.dur); return { x: lerp(this.hop.x0, this.hop.x1, u), foot: lerp(this.hop.y0, this.hop.y1, u) - Math.sin(u * Math.PI) * 18, pose: { a: ['up', 'up'], l: 'tuck', happy: true } }; }
    if (this.hidden) return null;
    if (this.idle) return { x: CX, foot: GROUND + 4, pose: { a: ['down', 'down'], l: 'sitFlat', h: 'nod' } };
    if (this.dancing && this.dinfo) { const p = dancePose(this.dinfo.routine, (this.beat - this.dinfo.startBeat) + ph, this.dinfo.bars, this.dinfo.genre); return { x: CX, foot: GROUND - (p.y || 0), pose: p }; }
    if (this.charge > 0 && this.scene === 'world') return { x: CX, foot: GROUND, pose: { a: ['out', 'out'], l: 'crouch', dy: 3, h: 'down' } };
    const a = this.act, jy = this.jumpY(t), step = ph < 0.5;
    const walk = { a: [step ? 'down' : 'swing', step ? 'swing' : 'down'], l: step ? 'wide' : 'stand', h: ph < 0.15 ? 'nod' : '' };
    if (this.speedF < 0.2 && (!a || ['stroll', 'flag'].includes(a.type))) { walk.l = 'stand'; walk.a = ['down', 'down']; }
    if (grav < 1 && this.speedF > 0.2) walk.y = Math.sin(ph * Math.PI) * 3;
    else if (!step && this.speedF > 0.2) walk.y = 1;
    if (jy > 0 && (!a || a.type !== 'bounce')) return { x: CX, foot: GROUND - jy, pose: a && a.type === 'skate' ? { a: ['up', 'out'], l: 'tuck' } : { a: ['out', 'up'], l: 'wide' }, board: a && a.type === 'skate' ? 'skate' : null };
    if (!a) return { x: CX, foot: GROUND - (walk.y || 0), pose: walk };
    switch (a.type) {
      case 'skate': return { x: CX, foot: GROUND - 3, pose: { a: ['out', 'swing'], l: 'wide', h: ph < 0.15 ? 'nod' : '' }, board: 'skate' };
      case 'slide': return a.variant === 'sled' ? { x: CX, foot: GROUND - 3, pose: { a: ['up', 'up'], l: 'sit', happy: true }, board: 'sled' } : { x: CX, foot: GROUND - 3, pose: { a: ['out', 'out'], l: 'wide', happy: true }, board: 'sand' };
      case 'bounce': return { x: CX, foot: GROUND - jy, pose: jy > 2 ? { a: ['up', 'up'], l: 'tuck', happy: true } : { a: ['down', 'down'], l: 'stand' } };
      case 'rest': {
        const prop = { gelato: 'gelato', mug: 'mug', fishing: 'rod' }[a.variant];
        return { x: CX, foot: GROUND + 4, pose: { a: ['down', prop ? 'forward' : 'down'], l: 'sitFlat', h: a.variant === 'stargaze' ? 'up' : (ph < 0.2 ? 'nod' : ''), prop } };
      }
      case 'ride': return { x: CX, foot: GROUND - 15, pose: { a: ['down', this.beat % 4 === 0 ? 'wave' : 'down'], l: 'sit', h: ph < 0.15 ? 'nod' : '' }, mount: 'camel' };
      case 'vine': {
        const b = (this.beat - a.startBeat) + ph, ang = 0.55 * Math.sin(Math.PI * b);
        const hx = CX + Math.sin(ang) * 74, hy = 6 + Math.cos(ang) * 74;
        return { x: hx, foot: hy + 19, pose: { a: ['reach', 'reach'], l: ang > 0 ? 'kick' : 'tuck', happy: true }, vine: [CX, 6, hx, hy] };
      }
      case 'climb': return this.climbState(t, ph, a);
      case 'flag': return this.actDone.flag ? { x: CX, foot: GROUND, pose: { a: ['down', 'wave'], l: 'stand', happy: true } } : { x: CX, foot: GROUND - (walk.y || 0), pose: walk };
      default: return { x: CX, foot: GROUND - (walk.y || 0), pose: walk };
    }
  },
  jumpY(t) { if (!this.jump) return 0; const u = (t - this.jump.t0) / this.jump.dur; return u >= 1 ? 0 : this.jump.h * 4 * u * (1 - u); },
  climbState(t, ph, a) {
    const rise = 100, up = Math.max(1, a.bars - 2);
    const b = (Director.bar - a.startBar) + (Clock.inBar() + ph) / 4;
    if (b < up) {
      const prog = clamp(b / up); this.camY = rise * prog; this.climbPhase = 'up';
      const alt = this.beat % 2;
      return { x: CX, foot: GROUND - 24 * clamp(prog * 6), pose: { a: alt ? ['reach', 'up'] : ['up', 'reach'], l: alt ? 'climbA' : 'climbB' }, tower: true };
    }
    if (b < up + 1) { this.camY = rise; this.climbPhase = 'top'; return { x: CX, foot: GROUND - 24, pose: { a: this.beat % 2 ? ['up', 'up'] : ['down', 'wave'], l: 'wide', happy: true }, tower: true }; }
    const u = clamp(b - up - 1); this.camY = rise * (1 - u); this.climbPhase = 'down';
    return { x: CX, foot: lerp(GROUND - 24, GROUND, u), pose: { a: ['down', 'up'], l: 'tuck', prop: 'umbrella', happy: true }, tower: true };
  },

  // ---------------------------------------------------------------- disegno
  render(t) {
    const ph = Clock.phase(t);
    g.save();
    if (this.shake > 0) g.translate(Math.round(rnd(-2, 2) * this.shake), Math.round(rnd(-2, 2) * this.shake));
    if (Stage.on) Stage.render(t, ph);
    else if (this.scene === 'travel' && this.tinfo) this.renderTravel(t, ph); else this.renderWorld(t, ph);
    g.restore();
    if (!Stage.on) { this.renderHud(ph); Stage.drawCount(); }
    if (this.flash > 0) rect(g, 0, 0, W, H, `rgba(255,255,255,${this.flash * 0.6})`);
    if (this.wipe > 0) rect(g, 0, 0, W, H, `rgba(0,0,0,${this.wipe})`);
  },
  renderTravel(t, ph) {
    const T = Director.trans, ti = this.tinfo;
    const prog = T && T.endBar ? clamp((Director.bar - T.startBar + (Clock.inBar() + ph) / 4) / Math.max(1, T.endBar - T.startBar)) : 0;
    const c = { g, t, ph, beat: this.beat, pulse: this.pulse, u: prog, dest: ti.dest, look: this.dressed(), time: ti.time, eq: Ears.S.eq, stunt: this.stunt > 0, glow: [], dy: 0 };
    VEHICLES[ti.via].scene(g, c);
    for (const [x, y, w, h, col] of c.glow) rect(g, x, y, w, h, col);
    this.drawParts();
  },
  renderWorld(t, ph) {
    const Wd = this.W(), v = this.visit; if (!v) return;
    const c = { g, t, ph, beat: this.beat, s: this.travel * PX, L: v.L, time: v.time = Cielo.time(Wd), arco: Cielo.now().arco, weather: v.weather, pulse: this.pulse, eq: Ears.S.eq, glow: [], night: v.time === 'night', dy: 0 };
    const [a, b] = Cielo.colori(Wd);
    for (let i = 0; i < 12; i++) rect(g, 0, Math.floor(i * GROUND / 12), W, Math.ceil(GROUND / 12) + 1, rgbStr(mixRGB(a, b, i / 11)));
    if (v.time === 'night' || Wd.alwaysStars) stars(g, c);
    if (Wd.body) Wd.body(g, c); else if (!Wd.noBody) defaultBody(g, c);
    if ((v.time === 'day' || v.time === 'dawn') && !['luna', 'marte', 'abisso', 'neon'].includes(this.worldId)) clouds(g, c, v.weather === 'rain' ? 'rgba(150,150,165,0.9)' : undefined);
    const layer = (fn, p) => { if (!fn) return; c.dy = this.camY * p; g.save(); g.translate(0, Math.round(c.dy)); fn.call(Wd, g, c); g.restore(); };
    const ents = (lay, p) => layer(() => { for (const e of this.ents) if (e.layer === lay) { const x = this.ex(e, t); if (x > -90 && x < W + 90) e.draw(g, e, Math.round(x), Math.round(e.y), c); } }, p);
    ents('sky', 0.1);
    layer(Wd.far, 0.15);
    layer(Wd.mid, 0.35);
    ents('mid', 0.35);
    layer(Wd.near, 0.7);
    layer(Wd.ground, 1);
    const cs = this.charState(t, ph);
    if (cs && cs.tower) layer(() => this.drawTower(Wd.climb || 'brick'), 1);
    ents('ground', 1);
    if (this.veh) this.drawVehicle(t, c);
    // ora del giorno, meteo, luci
    if (v.time === 'night') rect(g, 0, 0, W, H, `rgba(8,10,40,${Cielo.now().velo || 0.45})`);
    else if (v.time === 'sunset') rect(g, 0, 0, W, H, 'rgba(255,120,60,0.10)');
    else if (v.time === 'dawn') rect(g, 0, 0, W, H, 'rgba(255,170,200,0.08)');
    if (v.weather === 'rain') rect(g, 0, 0, W, H, 'rgba(40,50,70,0.15)');
    if (v.weather === 'sandstorm') rect(g, 0, 0, W, H, 'rgba(220,180,120,0.18)');
    if (Wd.tint) rect(g, 0, 0, W, H, Wd.tint);
    for (const [x, y, w, h, col] of c.glow) rect(g, x, y, w, h, col);
    c.glow = [];
    this.drawStage(t);
    Friends.draw(t, ph);
    if (cs) this.drawCharFull(t, cs, c);
    this.lastPos = cs ? { x: cs.x, foot: cs.foot } : this.lastPos;
    layer(Wd.front, 1);
    ents('fg', 1);
    for (const [x, y, w, h, col] of c.glow) rect(g, x, y, w, h, col);
    this.drawParts();
  },
  drawTower(style) {
    const top = GROUND - 124, x0 = CX - 15, w = 30;
    if (style === 'glass') {
      rect(g, x0, top, w, GROUND - top, '#5a7aa8');
      for (let y = top; y < GROUND; y += 6) rect(g, x0, y, w, 1, '#3a5a88');
      for (let x = x0; x < x0 + w; x += 7) rect(g, x, top, 1, GROUND - top, '#3a5a88');
      for (let k = 0; k < 6; k++) rect(g, x0 + 3 + k * 4, top + 10 + k * 18, 3, 1, '#a8c8f0');
      rect(g, x0 - 2, top - 2, w + 4, 2, '#3a4a68'); rect(g, CX, top - 14, 1, 12, '#888');
    } else if (style === 'rock') {
      for (let y = top; y < GROUND; y += 3) { const j = Math.round(Math.sin(y * 0.37) * 3); rect(g, x0 + j, y, w - j * 2 + 4, 3, (y >> 2) % 2 ? '#7a7a7a' : '#6a6a6a'); }
      rect(g, x0, top - 2, w, 3, '#5a8a4a');
    } else {
      rect(g, x0, top, w, GROUND - top, '#a86a42');
      for (let y = top; y < GROUND; y += 4) { rect(g, x0, y, w, 1, '#8a5232'); for (let x = x0 + (((y - top) >> 2) % 2) * 4; x < x0 + w; x += 8) rect(g, x, y, 1, 4, '#8a5232'); }
      for (let k = 0; k < 5; k++) rect(g, x0 - 2 + k * 7, top - 4, 4, 4, '#8a5232');
      for (let y = top + 16; y < GROUND - 10; y += 24) rect(g, CX - 1, y, 2, 4, '#3a2010');
    }
  },
  drawVehicle(t, c) {
    const v = this.veh, V = VEHICLES[v.via], P = Clock.P();
    let x = v.x, y = v.y;
    const inT = clamp((t - v.tIn) / (2 * P)), ease = 1 - (1 - inT) * (1 - inT);
    if (v.from === 'right') x = lerp(W + 60, v.x, ease);
    if (v.from === 'left') x = lerp(-60, v.x, ease);
    if (v.from === 'top') y = lerp(-20, v.y, ease);
    const firing = v.via === 'rocket' && (v.tOut || v.from === 'top' && inT < 1);
    if (v.tOut) { const d = t - v.tOut; if (v.mode === 'up') y -= d * d * 90; else { x += d * d * 140; if (v.via === 'plane') y -= Math.max(0, d - 0.3) * d * 60; } }
    V.sprite(g, Math.round(x), Math.round(y), Object.assign({}, c, { onGround: true, firing }), this.dressed(), v.inside, firing);
    if (firing && chance(0.7)) this.parts.push({ x: x + rnd(-6, 6), y: y + 4, vx: rnd(-30, 30), vy: rnd(0, 20), life: 0.8, col: 'rgba(220,220,220,0.8)', s: 2, g: -10 });
  },
  drawStage(t) {
    if (!this.dancing || !this.dinfo) return;
    rect(g, 0, 0, W, H, 'rgba(0,0,0,0.3)');
    g.fillStyle = `rgba(255,250,220,${0.12 + 0.1 * this.pulse})`; g.beginPath(); g.moveTo(CX - 3, 0); g.lineTo(CX + 3, 0); g.lineTo(CX + 26, GROUND + 4); g.lineTo(CX - 26, GROUND + 4); g.closePath(); g.fill();
    const F = FLOORS[this.dinfo.genre] || FLOORS.pop;
    for (let i = -5; i < 5; i++) rect(g, CX + i * 8, GROUND, 7, 3, F[wrap(i + this.beat, F.length)]);
  },
  drawCharFull(t, cs, c) {
    const look = this.dressed();
    if (cs.mount === 'camel') {
      const st = this.beat % 2;
      rect(g, CX - 10, GROUND - 14, 20, 6, '#c8a070'); rect(g, CX - 5, GROUND - 17, 9, 3, '#c8a070'); rect(g, CX + 9, GROUND - 21, 3, 9, '#c8a070'); rect(g, CX + 10, GROUND - 23, 6, 3, '#c8a070'); rect(g, CX + 14, GROUND - 22, 1, 1, '#000');
      for (const [lx, o] of [[-9, st], [-5, 1 - st], [4, st], [8, 1 - st]]) rect(g, CX + lx, GROUND - 8, 2, 8 - o * 2, '#a8804a');
      rect(g, CX - 6, GROUND - 16, 10, 2, '#c0392b');
    }
    if (cs.vine) { const [px, py, hx, hy] = cs.vine; for (let k = 0; k <= 20; k++) rect(g, lerp(px, hx, k / 20), lerp(py, hy, k / 20), 1, 1, '#3a6a2a'); }
    if (this.act && this.act.type === 'rest' && this.act.variant === 'campfire') {
      const e = this.pulse; rect(g, CX + 13, GROUND - 2, 11, 2, '#5a3a1a');
      rect(g, CX + 15, GROUND - 6 - Math.round(e * 4), 7, 4 + Math.round(e * 4), '#ff8a00'); rect(g, CX + 17, GROUND - 9 - Math.round(e * 5), 3, 4, '#ffd400');
      if (this.visit.time === 'night') { g.fillStyle = 'rgba(255,170,80,0.12)'; g.fillRect(CX - 10, GROUND - 30, 50, 34); }
    }
    if (this.act && this.act.type === 'rest' && this.act.variant === 'fishing') {
      const bob = this.pulse > 0.5 ? 1 : 0;
      rect(g, CX + 20, GROUND + 2, 14, 3, '#0a3a6a');
      for (let k = 0; k <= 10; k++) rect(g, lerp(CX + 14, CX + 27, k / 10), lerp(cs.foot - 22, GROUND + 1 + bob, k / 10), 1, 1, '#ddd');
      rect(g, CX + 26, GROUND + bob, 2, 2, '#e53935');
    }
    if (cs.board === 'skate') { rect(g, cs.x - 7, cs.foot, 14, 2, '#c0392b'); rect(g, cs.x - 5, cs.foot + 2, 2, 1, '#222'); rect(g, cs.x + 3, cs.foot + 2, 2, 1, '#222'); }
    if (cs.board === 'sled') { rect(g, cs.x - 9, cs.foot, 18, 2, '#8a5a3a'); rect(g, cs.x - 10, cs.foot + 2, 20, 1, '#555'); rect(g, cs.x + 10, cs.foot - 1, 1, 3, '#555'); if (chance(0.5)) this.parts.push({ x: cs.x - 10, y: cs.foot + 2, vx: rnd(-40, -20), vy: rnd(-25, -5), life: 0.4, col: this.worldId === 'deserto' ? '#e8c890' : '#ffffff', s: 1, g: 60 }); }
    if (cs.board === 'sand') { rect(g, cs.x - 8, cs.foot, 16, 2, '#ffd400'); if (chance(0.5)) this.parts.push({ x: cs.x - 9, y: cs.foot + 2, vx: rnd(-40, -20), vy: rnd(-25, -5), life: 0.4, col: '#e8c890', s: 1, g: 60 }); }
    if (!cs.vine && cs.foot <= GROUND + 2 && !cs.mount) rect(g, cs.x - 5, GROUND, 10, 1, 'rgba(0,0,0,0.25)');
    if (this.charge > 0) { g.fillStyle = `rgba(255,255,200,${0.15 + 0.15 * this.pulse})`; g.fillRect(cs.x - 10, cs.foot - 26, 20, 28); }
    drawChar(g, cs.x, cs.foot, cs.pose, look, t);
    if (cs.pose.clap && this.pulse > 0.8) this.burst(cs.x + 8, cs.foot - 12, ['#ffffff'], 3, 20);
    if (this.emo) { const age = t - this.emo.t0; if (age > 1.6) this.emo = null; else drawEmote(cs.x, cs.foot, this.emo.sym, age); }
  },
  drawParts() {
    for (const p of this.parts) {
      g.globalAlpha = clamp(p.life * 2); g.fillStyle = p.col;
      if (p.note) { const N = GLYPH['♪']; for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (N[r][k] === '1') g.fillRect(Math.round(p.x) + k, Math.round(p.y) + r, 1, 1); }
      else if (p.line) g.fillRect(Math.round(p.x), Math.round(p.y), 1, 3);
      else g.fillRect(Math.round(p.x), Math.round(p.y), p.w || p.s || 1, p.s || 1);
    }
    g.globalAlpha = 1;
  },
  renderHud(ph) {
    const gc = '#7cffff';
    rect(g, 4, 4, 66, 20, 'rgba(0,0,0,0.35)');
    for (let b = 0; b < 16; b++) { const h = Math.round(Ears.S.eq[b] * 8) * 2; rect(g, 6 + b * 4, 22 - h, 3, h, gc); }
    for (let i = 0; i < 4; i++) rect(g, W - 40 + i * 9, 6, 6, 6, Clock.inBar() === i && (Ears.S.locked || !Ears.S.running) ? (Ears.S.locked ? '#ffcc3d' : '#8a85a3') : 'rgba(255,255,255,0.25)');
  },
};
window.Game = Game;

// ---------------------------------------------------------------- collegamenti con l'analisi audio
Ears.on('beat', d => { Clock.lastReal = performance.now() / 1000; beatAny(d.inBar); });
// la regia sta per portare Otto sul palco (la regia vecchia non lo dice)
const sale = () => Auto.goingToStage && Auto.goingToStage();
Ears.on('riff', d => scena() || sale() || Director.requestDance('riff', d.bars));
Ears.on('return', d => inRap() ? Rap.onReturn() : scena() || sale() || Director.requestDance('return', d.bars));
Ears.on('drop', d => { if (inTeatro()) return; Stage.count = 0; Stage.armed = false; Stage.tension = 0; Stage.buildBeat = -1; if (scena()) return scena().drop(); if (Stage.on) return sober() ? Stage.surge() : Stage.drop(d.fast ? 'veloce' : 'analisi'); if (Auto.takesDrop && Auto.takesDrop()) return; Game.drop(); Director.requestDance(sober() ? 'return' : 'drop', d.bars); });
Ears.on('surge', d => inTeatro() || scena() ? null : Stage.on ? Stage.surge() : sale() || Director.requestDance('surge', d.bars));
Ears.on('buildup', () => { if (!sober()) Game.buildup(); });
Ears.on('silence', () => { Stage.count = 0; Stage.armed = false; Director.onSilence(); });
Ears.on('lock', d => { setStatus(`Ritmo agganciato: ${d.bpm} BPM.`); Director.onLock(false); });
Ears.on('tempo', d => { if (inRap()) Rap.onTempo(); setStatus(`Cambio di tempo: ${d.bpm} BPM.`); Director.onLock(true); });
Ears.on('onset', d => Game.onOnset(d));

// ---------------------------------------------------------------- interfaccia
function setStatus(s) { $('status').textContent = s; }
// fumetto con un simbolo sopra la testa di un personaggio
function drawEmote(x, foot, sym, age) {
  const bx = Math.round(x + 4), by = Math.round(foot - 34 - Math.min(3, age * 10));
  rect(g, bx, by, 9, 8, '#ffffff'); rect(g, bx + 1, by + 8, 2, 2, '#ffffff'); rect(g, bx - 1, by + 1, 1, 6, '#120c1f'); rect(g, bx + 9, by + 1, 1, 6, '#120c1f'); rect(g, bx, by - 1, 9, 1, '#120c1f'); rect(g, bx, by + 8, 1, 1, '#120c1f');
  const gl = GLYPH[sym] || GLYPH['!'], gw = gl[0].length, col = sym === '♥' ? '#e53935' : '#120c1f';
  for (let r = 0; r < 5; r++) for (let k = 0; k < gw; k++) if (gl[r][k] === '1') rect(g, bx + Math.floor((9 - gw) / 2) + k, by + 1 + r, 1, 1, col);
}
function showBanner(big, small, cls) {
  // sullo schermo niente scritte: passano solo i conti alla rovescia (numeri)
  if (!/^\d+$/.test(String(big))) return;
  small = '';
  const b = $('banner'); b.className = ''; b.innerHTML = `<b></b><span></span>`;
  b.querySelector('b').textContent = big; b.querySelector('span').textContent = small || '';
  void b.offsetWidth; b.className = 'show ' + (cls || '');
}
let lastHud = 0, dbgOn = /debug/.test(location.search);
function updateDom(t) {
  const now = performance.now() / 1000; if (now - lastHud < 0.1) return; lastHud = now;
  const S = Ears.S;
  $('bpm').textContent = S.locked ? Math.round(S.bpm) : (S.running ? '…' : '--');
  const Wd = WORLDS[Game.worldId], v = Game.visit;
  $('place').textContent = Auto.view === 'theatre' ? (S.waltz ? 'Sala da ballo' : 'Teatro') : Auto.view === 'club' ? 'Club' : inRap() ? 'Video rap' : Director.trans && Director.trans.stage === 'travel' ? `in ${VEHICLES[Director.trans.via].name}` : (Wd ? Wd.name : '--');
  $('coins').textContent = Game.collected;
  $('lvl').style.width = (clamp(1 + Math.log10(S.rms / 0.3 + 1e-9) / 2.5) * 100).toFixed(0) + '%';
  if (S.mode === 'mic' && !S.locked && !Midi.state().receiving && Auto.view === 'clock') setStatus(micStatus(S));
  midiStatus();
  const d = $('dbg'); d.style.display = dbgOn ? 'block' : 'none';
  if (dbgOn) {
    const D = Ears.debug(), F = D.F, sc = S.scores;
    d.textContent = `rms ${S.rms.toFixed(4)}  bpm ${S.bpm.toFixed(1)} ${S.locked ? 'agganciato' : 'libero'} conf ${S.conf.toFixed(2)} rete ${D.net ? D.mq.toFixed(2) : 'spenta'} (cand ${D.cand.toFixed(1)}×${D.candN}, disaccordo ${D.disagree})  battito ${S.beat} battuta ${S.bar} offset ${D.barOffset}\n` +
      `bassi ${F.sub.toFixed(2)} acuti ${F.high.toFixed(3)} ruvidità ${F.flat.toFixed(2)} 4/4 ${F.ff.toFixed(2)} voce/s ${D.rates.voc.toFixed(1)} charleston/battito ${F.hatPB.toFixed(2)} colpi/s ${D.rates.all.toFixed(1)}\n` +
      `riff ${JSON.stringify(S.rep)} serie ${S.repStreak}  intensità ${S.intensity.toFixed(2)}  build ${S.building}\n` +
      `YAMNet ${typeof Mente === 'undefined' || !Mente ? 'assente' : Mente.state + ` (${Mente.ms.toFixed(0)} ms)`}  musica ${S.music == null ? '-' : S.music.toFixed(2)}${S.isMusic ? ' sì' : ''}  scena ${S.scene || '-'}  3/4 ${typeof Mente !== 'undefined' && Mente && Mente.meter != null ? Mente.meter.toFixed(3) : '-'}${S.waltz ? ' valzer' : ''}\n` +
      (sc ? 'generi: ' + Object.entries(sc).map(([k, v2]) => `${k} ${v2.toFixed(2)}`).join('  ') + '\n' : '') +
      `regista: ${Director.world} ${v ? v.time + '/' + v.weather : ''} attività ${Director.act ? Director.act.name : '-'} fino a battuta ${Director.actEndBar}  ballo ${Director.dance ? Director.dance.kind + '→' + Director.dance.endBar : '-'}  viaggio ${Director.trans ? Director.trans.via + '→' + Director.trans.dest + ' (' + Director.trans.stage + ')' : '-'}`;
  }
}

// l'orologio resta finché il ritmo non è agganciato: intanto si dice cosa sente il microfono
function micStatus(S) {
  const name = S.device ? ` “${S.device}”` : '';
  if (S.deadFor > 2) return `Dal microfono${name} arriva silenzio totale: è muto o bloccato. Se ne hai un altro sceglilo qui sopra, oppure controlla il permesso del microfono nelle impostazioni di sistema.`;
  if (S.quietFor > 3) return `Il microfono${name} è acceso ma non sente quasi niente: alza la musica o avvicinati alla cassa. In cuffia il microfono non può sentire.`;
  return `Sento qualcosa dal microfono${name}: cerco il ritmo, di solito servono 10-15 secondi.`;
}

// ---------------------------------------------------------------- scelta del microfono
// i nomi si vedono solo dopo il permesso, quindi il menu compare quando l'ascolto è partito
let micId = ''; try { micId = localStorage.getItem('8pm-mic') || ''; } catch (e) { /* memoria del browser bloccata */ }
async function listMics() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  const list = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === 'audioinput' && d.deviceId);
  $('micBox').hidden = Ears.S.mode !== 'mic' || list.length < 2;
  $('micSel').replaceChildren(...list.map((d, i) => new Option(d.label || `Microfono ${i + 1}`, d.deviceId)));
  const cur = list.find(d => d.label === Ears.S.device); if (cur) $('micSel').value = cur.deviceId;
}
$('micSel').onchange = e => {
  micId = e.target.value; try { localStorage.setItem('8pm-mic', micId); } catch (err) { /* come sopra */ }
  begin('mic');
};
if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', listMics);
document.addEventListener('visibilitychange', () => { if (!document.hidden) Ears.wake(); });
addEventListener('pointerdown', () => Ears.wake());
// telefoni e tablet non sanno catturare l'audio interno: niente pulsante
if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { $('btnPc').hidden = true; $('pcHint').textContent = 'Il telefono sente solo la musica della stanza: falla suonare da una cassa o da un altro dispositivo, non dal telefono stesso.'; }

// i permessi c'entrano solo con NotAllowedError; per il resto si dice cosa è successo e in che riga, così dal telefono basta una foto
function micError(e) {
  if (e.name === 'NotAllowedError') return 'Il microfono è bloccato: consentilo nelle impostazioni del browser e riprova.';
  if (e.name === 'NotFoundError') return 'Non trovo nessun microfono.';
  const at = /([\w-]+\.js)[^:\s]*:(\d+)/.exec(e.stack || '');
  return `Non riesco ad avviare il microfono: ${e.name || 'errore'}, ${e.message || e}${at ? ` [${at[1]}:${at[2]}]` : ''}.`;
}

async function begin(mode, demo) {
  $('err').textContent = '';
  try {
    await Ears.start(mode, mode === 'mic' ? micId : demo);
    listMics();
    $('overlay').style.display = 'none';
    Clock.fNext = 0; Director.init();
    setStatus(mode === 'mic' ? 'In ascolto: fai partire la musica vicino al computer…' : mode === 'screen' ? 'Ascolto l\'audio del computer: fai partire la musica, anche in cuffia.' : `Demo: ${Demo.TRACKS[demo].name} BPM.`);
  } catch (e) {
    if (e.superseded) return;
    if (mode === 'screen') { $('err').textContent = e.noAudio ? 'Non è arrivato audio: nella finestra di Chrome scegli una scheda (o "Schermo intero") e attiva "Condividi audio".' : e.name === 'NotAllowedError' ? 'Condivisione annullata.' : `Non riesco a catturare l'audio del computer (${e.message || e.name || e}).`; setStatus($('err').textContent); return; }
    $('err').textContent = mode === 'mic' ? micError(e) : `Errore audio: ${e.message || e}`;
    setStatus($('err').textContent);   // sul telefono il riquadro è piccolo: l'errore si legge anche sotto
  }
}
$('btnMic').onclick = () => begin('mic');
$('btnPc').onclick = () => begin('screen');
Ears.on('ended', d => { Clock.fNext = 0; Director.init(); $('overlay').style.display = 'flex'; setStatus(d.mic ? 'Il microfono si è scollegato: premi di nuovo “Avvia microfono”.' : 'Condivisione dell\'audio interrotta.'); });
document.querySelectorAll('[data-demo]').forEach(b => b.onclick = () => begin('demo', b.dataset.demo));
$('btnStop').onclick = () => { Ears.stop(); sveglio(); Clock.fNext = 0; Director.init(); $('overlay').style.display = 'flex'; setStatus('Fermato.'); };
$('btnNew').onclick = () => { Game.look = randomLook(); Game.burst(CX, GROUND - 10, ['#ffffff'], 20, 30); Game.emote('!'); };
$('btnDance').onclick = () => scena() ? scena().drop() : Stage.on ? Stage.newRoutine('drop') : Director.requestDance('manual', 4);
$('btnTrip').onclick = () => { if (scena()) scena().next(); else if (Stage.on) Stage.cut(false); else if (!Director.trans) Director.depart(); };
$('btnDrop').onclick = () => scena() ? scena().drop() : Stage.on ? Stage.drop('manuale') : Auto.takesDrop && Auto.pref === 'auto' && Auto.view === 'adventure' ? Auto.onDrop('manuale') : Director.requestDance('drop', 8);
$('btnCount').onclick = () => Stage.startCount();
function setMode(stage) {
  Stage.on = stage; Friends.reset();
  Director.trans = null; Director.dance = null; Director.pending = null; Game.endDance(); Game.endArrive(); Game.scene = 'world'; Game.tinfo = null; Game.charge = 0;
  if (!stage) Director.startAct('stroll');
  document.body.classList.toggle('stage', stage);
}
$('btnMode').onclick = () => Auto.cycle();
$('btnFull').onclick = () => { const w = $('wrap'); if (document.fullscreenElement) document.exitFullscreen(); else (w.requestFullscreen || w.webkitRequestFullscreen).call(w); };
// niente risparmio energetico mentre 8PM ascolta, a schermo intero (anche solo come orologio) e nella cornice
const sveglio = schermoAcceso(() => Ears.S.running || !!(document.fullscreenElement || document.webkitFullscreenElement) || document.body.classList.contains('cornice'));
Ears.on('start', d => { Ears.S.scene = (d.demo && Demo.TRACKS[d.demo].scene) || null; sveglio(); }); Ears.on('ended', sveglio);
setMode(true);
// ritardo dello schermo: le immagini partono in anticipo di tanto quanto lo schermo le mostra in ritardo
function setLead(ms, say) {
  ms = clamp(Math.round(ms / 10) * 10, 0, 300); Ears.S.lead = ms / 1000;
  $('lead').value = ms; $('leadV').textContent = ms + ' ms';
  try { localStorage.setItem('8pm-ritardo', ms); } catch (e) { /* memoria del browser bloccata */ }
  if (say) setStatus(`Ritardo dello schermo: ${ms} ms.`);
}
{ let v = new URLSearchParams(location.search).get('ritardo'); try { v = v ?? localStorage.getItem('8pm-ritardo'); } catch (e) { /* come sopra */ } setLead(+v || 0); }
$('lead').oninput = e => setLead(+e.target.value);

// "questo è l'uno": un tocco sul primo battito della battuta
function tapOne() { setStatus(Ears.tapOne() ? 'Ok, l\'uno è qui: resta fino alla prossima canzone.' : 'Prima devo sentire il ritmo: riprova quando Otto balla.'); }
$('btnOne').onclick = tapOne;

// clock MIDI
if (!navigator.requestMIDIAccess) $('btnMidi').hidden = true;
async function openMidi() {
  try {
    const list = await Midi.open();
    const fill = l => { const was = $('midiSel').value; $('midiSel').replaceChildren(new Option('spento', ''), ...l.map(p => new Option(p.name || p.id, p.id))); $('midiSel').value = l.some(p => p.id === was) ? was : ''; };
    fill(list); $('midiBox').hidden = false; $('btnMidi').hidden = true;
    const choose = async () => { const id = $('midiSel').value, p = (await Midi.open()).find(x => x.id === id) || null; Midi.listen(p); if (p) setStatus(`MIDI da “${p.name}”: aspetto il clock.`); };
    $('midiSel').onchange = choose; Midi.changes(async () => { const was = $('midiSel').value; fill(await Midi.open()); if ($('midiSel').value !== was) choose(); });
    if (list.length === 1) { $('midiSel').value = list[0].id; choose(); }
    else setStatus(list.length ? 'Scegli l\'ingresso MIDI dal menu.' : 'Nessun dispositivo MIDI collegato: collegalo e comparirà nel menu.');
  } catch (e) { setStatus(`Non riesco ad aprire il MIDI (${e.message || e.name}).`); }
}
$('btnMidi').onclick = openMidi;
let midiSaid = '';
function midiStatus() {
  const m = Midi.state(); if (!m.port) { midiSaid = ''; return; }
  const k = !m.receiving ? 'no' : m.aligned ? (m.running ? 'ok' : 'stop') : 'uno';
  if (k === midiSaid) return; midiSaid = k;
  if (k === 'uno') setStatus(`Clock MIDI a ${m.bpm.toFixed(1)} BPM. Premi 1 sul primo battito della battuta, o fai ripartire il clock con Start.`);
  if (k === 'ok') setStatus(`Clock MIDI agganciato: ${m.bpm.toFixed(1)} BPM.${Ears.S.running ? '' : ' Avvia anche l\'audio: serve per sentire se c\'è musica.'}`);
}
$('sens').oninput = e => Ears.setSens(+e.target.value);
addEventListener('keydown', e => {
  if (/^(INPUT|SELECT)$/.test(e.target.tagName)) return;
  if (e.code === 'Space') { e.preventDefault(); $('btnDance').onclick(); }
  if (e.key === 'n' || e.key === 'N') $('btnNew').onclick();
  if (e.key === 'v' || e.key === 'V') $('btnTrip').onclick();
  if (e.key === 'd' || e.key === 'D') dbgOn = !dbgOn;
  if (e.key === 'p' || e.key === 'P') $('btnMode').onclick();
  if (e.key === 'f' || e.key === 'F') $('btnFull').onclick();
  if ((e.key === 'c' || e.key === 'C') && !e.repeat && !e.ctrlKey && !e.metaKey) $('btnCount').onclick();
  if (e.key === '1') tapOne();
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setLead($('lead').value * 1 + (e.key === 'ArrowRight' ? 10 : -10), true); }
  if (e.key === 'Enter') { e.preventDefault(); $('btnDrop').onclick(); }
});

// ---------------------------------------------------------------- ciclo principale
let lastT = Ears.vtime();
Director.init();
function frame() {
  requestAnimationFrame(frame);   // prima di tutto: un errore di disegno non deve fermare il gioco
  const t = Ears.vtime(); const dt = clamp(t - lastT, 0, 0.05); lastT = t;
  if (typeof Auto === 'undefined') return;
  try {
    Ears.tick(); Auto.tick(dt);
    if (Auto.view === 'clock') { Hourglass.update(dt); Hourglass.render(g); }
    else if (Auto.view === 'theatre') { Clock.update(t); Teatro.update(dt); Teatro.render(g); }
    else if (Auto.view === 'club') { Clock.update(t); Club.update(dt); Club.render(g); Stage.drawCount(); }
    else if (Auto.view === 'rap') { Clock.update(t); Rap.update(dt); Rap.render(g); Stage.drawCount(); }
    else { Clock.update(t); Game.update(t, dt); Game.render(t); }
    updateDom(t);
  }
  catch (e) {
    if (!frame.err) { frame.err = true; console.error(e); setStatus(`Errore (${Auto.view}, ${Director.world}): ${e.message}. Mandamelo!`); }
    // per non restare bloccati: si chiude il viaggio o il balletto in corso
    Director.trans = null; Director.dance = null; Game.endDance(); Game.endArrive(); Game.scene = 'world'; Game.tinfo = null;
  }
}
requestAnimationFrame(frame);

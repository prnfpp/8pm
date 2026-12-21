'use strict';
// ---------------------------------------------------------------- regista delle avventure
// Sceglie tappe, attività, eventi e viaggi senza ripetersi; si adatta a tempo ed energia della musica.
const ACT_INFO = {
  stroll: { sec: [10, 16], w: (i, slow) => 1 + i * 0.6 },
  skate: { sec: [8, 12], w: (i, slow) => slow ? 0.2 : 0.4 + i },
  slide: { sec: [7, 10], w: (i, slow) => slow ? 0.3 : 0.5 + i },
  bounce: { sec: [8, 12], w: () => 0.9 },
  climb: { sec: [16, 22], w: (i, slow) => slow ? 1.2 : 0.7 },
  rest: { sec: [9, 14], w: (i, slow) => slow ? 1.4 : i > 0.6 ? 0.1 : 0.4 },
  ride: { sec: [10, 14], w: (i, slow) => slow ? 1.2 : 0.7 },
  vine: { sec: [8, 12], w: (i) => 0.6 + i * 0.5 },
  flag: { sec: [5, 7], w: () => 1, once: true },
};
const DANCE_WORDS = { riff: 'RIFF!', drop: 'DROP!', return: 'RITORNELLO!', surge: 'BOOM!', manual: 'BALLA!' };

const Director = {
  phase: 'world', world: null, visit: null, act: null, actEndBar: 0, chapterStart: 0, chapterLen: 45,
  lastEventT: 0, hist: { worlds: [], acts: [], events: [], vehicles: [] }, trans: null,
  dance: null, pending: null, lastDanceEnd: -99, bar: 0, departAsap: false, visits: 0,

  now() { return Ears.vtime(); },
  slow() { const P = Clock.P(); return P > 60 / 92 || Ears.S.genre === 'chill' || (Ears.S.locked && Ears.S.intensity < 0.35); },
  intensity() { return Ears.S.locked ? Ears.S.intensity : 0.3; },
  barsFor(sec) { return Math.max(2, Math.round(sec / (4 * Clock.P()))); },

  init() { this.enterWorld(pick(['bologna', 'newyork', 'spiaggia', 'montagna', 'deserto']), null); },

  enterWorld(id, via) {
    const Wd = WORLDS[id];
    const slow = this.slow();
    let times = Wd.times.slice(); if (slow && times.includes('sunset')) times.push('sunset', 'night');
    const time = pick(times), weather = pick(Wd.weathers);
    const seed = (Math.random() * 1e9) | 0;
    this.world = id; this.visits++;
    this.visit = { id, time, weather, seed, L: Wd.build(mulberry32(seed)), events: new Set(), flagDone: false };
    this.hist.worlds.push(id); if (this.hist.worlds.length > 6) this.hist.worlds.shift();
    Game.enterWorld(id, this.visit);
    this.chapterStart = this.now(); this.chapterLen = slow ? rnd(32, 45) : rnd(38, 55);
    this.lastEventT = this.now() - 4;
    this.act = null;
    const timeName = { day: 'di giorno', sunset: 'al tramonto', night: 'di notte', dawn: 'all\'alba' }[time];
    const wx = { rain: ', sotto la pioggia', snow: ', con la neve', sandstorm: ', tempesta di sabbia', meteors: ', pioggia di meteore' }[weather] || '';
    showBanner(Wd.name.toUpperCase(), `${pick(Wd.sub)} · ${timeName}${wx}`, 'postcard');
    setStatus(via ? `Arrivo: ${Wd.name}${via ? ' in ' + VEHICLES[via].name : ''}.` : `Si parte da ${Wd.name}!`);
  },

  // ------------------------------------------------ battiti e battute (dal clock)
  onBeat(inBar) {
    // rete di sicurezza: nessuna fase di viaggio può durare più del dovuto
    if (this.trans) {
      const T = this.trans, age = this.now() - (T.tStage || (T.tStage = this.now()));
      if (T.stage === 'travel' && age > 30) { this.arrive(); T.tStage = this.now(); return; }
      if ((T.stage === 'depart' || T.stage === 'arrive') && age > 15) { T.beat0 = Game.beat - 8; }
    }
    if (this.trans) { this.transBeat(); return; }
    if (this.pending && !this.dance) this.startDance();
  },
  onBar() {
    this.bar++;
    Friends.onBar();
    if (this.trans) { if (this.trans.stage === 'travel' && this.bar >= this.trans.endBar) this.arrive(); return; }
    if (Game.idle) return;
    if (this.dance) {
      if (this.bar >= this.dance.endBar) {
        const d = this.dance;
        if ((d.kind === 'riff' || d.kind === 'return') && Ears.S.repStreak > 0 && d.bars < 8 && (d.bars + 4) * 4 * Clock.P() <= 24) { d.endBar += 4; d.bars += 4; Game.extendDance(4); }
        else this.endDance();
      }
      return;
    }
    if (this.departAsap && this.act && this.act.type !== 'climb' && !Ears.S.building) { this.departAsap = false; this.depart(); return; }
    if (this.now() - this.lastEventT > rnd(7, 11)) this.fireEvent();
    if (this.bar >= this.actEndBar) this.nextAct();
  },

  // ------------------------------------------------ attività
  nextAct() {
    if (this.act && this.now() - this.chapterStart > this.chapterLen && !Ears.S.building && Game.charge <= 0) { this.depart(); return; }
    this.startAct(this.pickAct());
  },
  pickAct() {
    const Wd = WORLDS[this.world], i = this.intensity(), slow = this.slow();
    const recent = this.hist.acts.slice(-2);
    const opts = Wd.acts.filter(a => !recent.includes(a) && !(a === 'flag' && this.visit.flagDone));
    const list = opts.length ? opts : ['stroll'];
    return wpick(list, list.map(a => (ACT_INFO[a.split(':')[0]] || ACT_INFO.stroll).w(i, slow)));
  },
  startAct(name) {
    const [type, variant] = name.split(':');
    const info = ACT_INFO[type] || ACT_INFO.stroll;
    const bars = this.barsFor(rnd(info.sec[0], info.sec[1]));
    this.act = { name, type, variant, bars, startBar: this.bar, startBeat: Game.beat, startT: this.now() };
    this.actEndBar = this.bar + bars;
    this.hist.acts.push(name); if (this.hist.acts.length > 6) this.hist.acts.shift();
    if (type === 'flag') this.visit.flagDone = true;
    Game.startAct(this.act);
  },

  // ------------------------------------------------ eventi ed easter egg
  fireEvent() {
    const Wd = WORLDS[this.world];
    const night = this.visit.time === 'night';
    const cands = Wd.events.filter(e => { const E = EVENTS[e]; if (!E) return false; if (E.night && !night) return false; if (E.rare && (this.visit.events.has(e) || !chance(0.35))) return false; return !this.hist.events.slice(-3).includes(e); });
    if (!cands.length) return;
    const ev = pick(cands);
    this.lastEventT = this.now();
    this.visit.events.add(ev); this.hist.events.push(ev); if (this.hist.events.length > 8) this.hist.events.shift();
    EVENTS[ev].spawn(Game);
    if (EVENTS[ev].banner) showBanner(EVENTS[ev].banner[0], EVENTS[ev].banner[1], 'egg');
    Ears.LOG.push({ ev: 'event', name: ev, t: +this.now().toFixed(2) });
  },

  // ------------------------------------------------ balli
  requestDance(kind, bars) {
    if (this.trans) {                      // in viaggio: acrobazia del mezzo invece del balletto
      if (kind === 'riff' && this.now() - (this.trans.lastStunt || -99) < 15) return;
      this.trans.lastStunt = this.now(); Game.stunt = 1;
      if (kind !== 'riff' || this.trans.stage === 'travel') showBanner(DANCE_WORDS[kind] || 'WOW!', 'acrobazia in ' + VEHICLES[this.trans.via].name);
      if (kind === 'drop') { Game.shake = 1; Game.flash = 1; }
      return;
    }
    if (Game.idle) return;
    if (this.dance) { if (kind === 'drop' || kind === 'surge') { const nb = this.bar + bars; if (nb > this.dance.endBar) { Game.extendDance(nb - this.dance.endBar); this.dance.endBar = nb; } } return; }
    const gap = this.bar - this.lastDanceEnd;
    const min = { drop: 1, surge: 3, return: 3, riff: 6, manual: 0 }[kind];
    if (gap < min) return;
    if (this.act && ['climb', 'vine'].includes(this.act.type) && kind !== 'manual' && kind !== 'drop') return;
    this.pending = { kind, bars };
  },
  startDance() {
    const { kind, bars } = this.pending; this.pending = null;
    const genre = Ears.S.genre || 'pop';
    const extra = Clock.inBar() === 0 ? 0 : 1;
    this.dance = { kind, bars, startBar: this.bar, endBar: this.bar + bars + extra };
    const lab = pick(GENRE_LABELS[genre] || GENRE_LABELS.pop);
    showBanner(DANCE_WORDS[kind] || 'BALLA!', lab);
    setStatus({ riff: 'Ho riconosciuto un riff che si ripete: balletto!', drop: 'Drop! Si balla a tutto volume.', return: 'Torna una parte già sentita: balletto!', surge: 'Ondata di energia: balletto!', manual: 'Balletto a comando!' }[kind]);
    Game.startDance(genre, bars + extra, kind);
    Hourglass.Stats.dance();
    Ears.LOG.push({ ev: 'danceStart', kind, bars: bars + extra, bar: this.bar, t: +this.now().toFixed(2) });
  },
  endDance() {
    const d = this.dance; this.dance = null; this.lastDanceEnd = this.bar;
    this.actEndBar += (d ? this.bar - d.startBar : 0);
    Game.endDance();
    Ears.LOG.push({ ev: 'danceEnd', bars: d ? this.bar - d.startBar : 0, t: +this.now().toFixed(2) });
  },

  // ------------------------------------------------ viaggi
  depart(force) {
    if (this.dance) this.endDance();
    const Wd = WORLDS[this.world], i = this.intensity(), slow = this.slow();
    const opts = [];
    for (const ex of Wd.exits) for (const to of ex.to) {
      let w = 1;
      const seen = this.hist.worlds.lastIndexOf(to); if (seen >= 0) w *= 0.15 + 0.15 * (this.hist.worlds.length - seen - 1);
      if (slow && ['balloon', 'ship', 'train'].includes(ex.via)) w *= 1.8;
      if (!slow && i > 0.6 && ['rocket', 'plane'].includes(ex.via)) w *= 1.8;
      if (this.hist.vehicles.slice(-1)[0] === ex.via) w *= 0.4;
      opts.push({ via: ex.via, to, w });
    }
    const ch = force && force.via ? force : wpick(opts, opts.map(o => o.w));
    this.hist.vehicles.push(ch.via); if (this.hist.vehicles.length > 5) this.hist.vehicles.shift();
    this.trans = { via: ch.via, dest: ch.to, stage: 'depart', beat0: Game.beat };
    this.act = null; this.pending = null;
    Game.startDepart(ch.via);
    setStatus(`Si parte in ${VEHICLES[ch.via].name}!`);
    Ears.LOG.push({ ev: 'depart', via: ch.via, to: ch.to, t: +this.now().toFixed(2) });
  },
  transBeat() {
    const T = this.trans, k = Game.beat - T.beat0;
    if (T.stage === 'depart') {
      Game.departBeat(k, T.via);
      if (k >= 8) { T.stage = 'travel'; T.tStage = this.now(); T.startBar = this.bar; T.endBar = this.bar + this.barsFor(this.slow() ? rnd(10, 14) : rnd(7, 10)); T.t0 = this.now(); Game.startTravel(T.via, T.dest); showBanner(VEHICLES[T.via].name.toUpperCase(), `${VEHICLES[T.via].verb} ${WORLDS[T.dest].name}`, 'postcard'); }
    } else if (T.stage === 'arrive') {
      Game.arriveBeat(k, T.via);
      if (k >= 8) { this.trans = null; Game.endArrive(); this.startAct('stroll'); }
    }
  },
  arrive() {
    const T = this.trans;
    this.enterWorld(T.dest, T.via);
    T.stage = 'arrive'; T.tStage = this.now(); T.beat0 = Game.beat;
    Game.startArrive(T.via);
  },

  // ------------------------------------------------ eventi audio
  onSilence() { Game.setIdle(true); setStatus('Silenzio… il personaggio si riposa. Fai partire un\'altra canzone!'); },
  onLock(relock) { Game.setIdle(false); if (!relock && this.visits > 0 && this.now() - this.chapterStart > 12 && !this.trans) { this.departAsap = true; setStatus('Nuova canzone, nuova avventura!'); } },

  // quante tappe diverse esistono (partenza → veicolo → arrivo × ora × meteo)
  countCombos() {
    let legs = 0;
    for (const id in WORLDS) for (const ex of WORLDS[id].exits) for (const to of ex.to) legs += WORLDS[to].times.filter((v, i, a) => a.indexOf(v) === i).length * WORLDS[to].weathers.filter((v, i, a) => a.indexOf(v) === i).length;
    const acts = Object.values(WORLDS).reduce((s, w) => s + new Set(w.acts).size, 0);
    const events = Object.values(WORLDS).reduce((s, w) => s + new Set(w.events).size, 0);
    return { legs, acts, events, worlds: Object.keys(WORLDS).length, vehicles: Object.keys(VEHICLES).length };
  },
  goto(id, via) { this.trans = null; this.dance = null; Game.endDance(); Game.endArrive(); this.enterWorld(id, via || null); this.startAct('stroll'); },
};
window.Director = Director;

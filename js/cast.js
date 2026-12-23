'use strict';
// ---------------------------------------------------------------- amici di Otto (personaggi secondari)
// Ognuno ha un aspetto fisso, un mondo di casa e un passo "firma". Sono disegnati con lo stesso motore di Otto,
// quindi ballano tutti i passi, anche quelli imparati nella scuola di ballo.
// In avventura un amico arriva di corsa da sinistra, cammina accanto a Otto e balla con lui; poi saluta e resta indietro.
// Sul palco gli amici del mondo fanno da ballerini ai lati, e in basso c'è il pubblico.
const CAST_BASE = { pattern: 'none', patternColor: '#ffffff', glasses: 'none', beard: 'none', acc: 'none', accColor: '#e53935' };
const CAST = {
  bruna: { name: 'Nonna Bruna', who: 'sfoglina sotto i portici', worlds: ['bologna'], sig: 'twist', prop: 'pin',
    look: { ...CAST_BASE, skin: '#f1c27d', hairColor: '#d8d8d8', hair: 'bun', top: 'sweater', topColor: '#c04040', bottom: 'skirt', bottomColor: '#3b2f5c', shoes: '#2a1a10', glasses: 'round' } },
  kay: { name: 'Kay', who: 'b-girl del Bronx', worlds: ['newyork'], sig: 'freeze',
    look: { ...CAST_BASE, skin: '#8d5524', hairColor: '#1a1a1a', hair: 'ponytail', top: 'hoodie', topColor: '#7cff4f', bottom: 'pants', bottomColor: '#2a2a2a', shoes: '#f2f2f2', acc: 'capBack', accColor: '#e53935' } },
  zef: { name: 'Zef', who: 'nomade delle dune', worlds: ['deserto'], sig: 'lasso',
    look: { ...CAST_BASE, skin: '#a86b3c', hairColor: '#1a1a1a', hair: 'short', top: 'dress', topColor: '#f4f0e6', bottom: 'pants', bottomColor: '#4a3a2a', shoes: '#8a5a3a', acc: 'turban', accColor: '#2a6ad8', beard: 'short' } },
  pino: { name: 'Pino', who: 'pinguino ballerino', worlds: ['antartide'], sig: 'heeltoe',
    look: { ...CAST_BASE, species: 'penguin', skin: '#1a1a2a', hairColor: '#1a1a2a', hair: 'none', top: 'jacket', topColor: '#1a1a2a', bottom: 'pants', bottomColor: '#1a1a2a', shoes: '#ff8a00' } },
  bip: { name: 'Bip', who: 'turista di Proxima b', worlds: ['luna', 'marte'], sig: 'floss',
    look: { ...CAST_BASE, species: 'alien', skin: '#7cd86a', hairColor: '#7cd86a', hair: 'none', top: 'tee', topColor: '#b85ae8', pattern: 'star', patternColor: '#ffd400', bottom: 'pants', bottomColor: '#3a3a5a', shoes: '#ffd400' } },
  yuri: { name: 'Yuri', who: 'yeti timido', worlds: ['montagna'], sig: 'starjump',
    look: { ...CAST_BASE, species: 'yeti', skin: '#9fc8e8', hairColor: '#f4f8ff', hair: 'none', top: 'sweater', topColor: '#f4f8ff', bottom: 'pants', bottomColor: '#e8eef8', shoes: '#9fc8e8' } },
  mia: { name: 'Mia', who: 'esploratrice di templi', worlds: ['giungla'], sig: 'sprinkler',
    look: { ...CAST_BASE, skin: '#e0ac69', hairColor: '#6b3e1e', hair: 'bob', top: 'jacket', topColor: '#8a7a4a', bottom: 'shorts', bottomColor: '#4a3a2a', shoes: '#2a1a10', acc: 'backpack', accColor: '#3a6a3a', sunhat: true } },
  lola: { name: 'Lola', who: 'surfista', worlds: ['spiaggia'], sig: 'shuffle',
    look: { ...CAST_BASE, skin: '#c68642', hairColor: '#e8c547', hair: 'braids', top: 'tank', topColor: '#3ad0e8', bottom: 'shorts', bottomColor: '#ff6fb5', shoes: '#ffd400', acc: 'flower', accColor: '#ff6fb5' } },
  sirio: { name: 'Sirio', who: 'palombaro', worlds: ['abisso'], sig: 'armwave',
    look: { ...CAST_BASE, skin: '#ffdbac', hairColor: '#a0522d', hair: 'short', top: 'tee', topColor: '#2a6aa8', bottom: 'pants', bottomColor: '#1a3a5a', shoes: '#111111', mask: true, beard: 'mustache' } },
  volt: { name: 'Volt', who: 'robot da discoteca', worlds: ['neon'], sig: 'robot',
    look: { ...CAST_BASE, species: 'robot', skin: '#b8c0cc', hairColor: '#b8c0cc', hair: 'none', top: 'tee', topColor: '#ff2bd6', pattern: 'bolt', patternColor: '#00e5ff', bottom: 'pants', bottomColor: '#3a3a5a', shoes: '#00e5ff' } },
};
const castOf = world => Object.keys(CAST).filter(id => CAST[id].worlds.includes(world));

// i passi del ballo dell'amico: gli stessi di Otto, ma una battuta su due il suo passo firma
function friendRoutine(id, routine, genre) { if (genre === 'chill') return routine; const sig = CAST[id].sig; return routine.map((m, i) => (i % 2 === 1 && MOVES[sig] ? sig : m)); }

const Friends = {
  cur: null, lastT: -99, met: (() => { try { return JSON.parse(localStorage.getItem('otto.amici') || '[]'); } catch (e) { return []; } })(),
  COOL: 35,          // secondi tra un amico e il successivo
  OK_ACTS: ['stroll', 'rest'],

  reset() { this.cur = null; },
  // a ogni battuta: forse arriva qualcuno; chi c'è da tempo saluta
  onBar() {
    const t = Game.t(), f = this.cur;
    if (f) {
      if (f.phase === 'with') {
        const act = Game.act, busy = Director.trans || Game.scene !== 'world' || (act && !this.OK_ACTS.includes(act.type));
        if (!Game.dancing && (busy || Director.bar >= f.endBar)) { f.phase = 'out'; f.tOut = t; Game.emote('♥'); }
      }
      return;
    }
    if (t - this.lastT < this.COOL || Game.idle || Game.dancing || Director.trans || Game.scene !== 'world') return;
    if (!Game.act || Game.act.type !== 'stroll') return;
    const ids = castOf(Game.worldId); if (!ids.length || !chance(0.25)) return;
    this.meet(pick(ids));
  },
  meet(id) {
    const t = Game.t(), first = !this.met.includes(id);
    this.cur = { id, phase: 'in', x: -24, t0: t, endBar: Director.bar + rndi(10, 16), emo: { sym: first ? '!' : '♥', t0: t + 1 } };
    this.lastT = t;
    if (first) { this.met.push(id); try { localStorage.setItem('otto.amici', JSON.stringify(this.met)); } catch (e) {} }
    setStatus(first ? `Nuovo amico: ${CAST[id].name}, ${CAST[id].who}!` : `Ecco di nuovo ${CAST[id].name}!`);
    Ears.LOG.push({ ev: 'friend', id, t: +t.toFixed(2) });
  },

  update(t, dt) {
    const f = this.cur; if (!f) return;
    const spot = CX - 26, scroll = PX * Game.speedF / Clock.P();      // px/s a cui scorre il suolo
    if (f.phase === 'in') { f.x = Math.min(spot, f.x + dt * (scroll + 70)); if (f.x >= spot) f.phase = 'with'; }
    else if (f.phase === 'with') f.x = spot;
    else { if (t - f.tOut > 2 * Clock.P()) f.x -= dt * (scroll + (Director.trans ? 0 : 10)); if (f.x < -40) { this.cur = null; this.lastT = t; } }
  },

  // posa dell'amico: segue quello che fa Otto
  state(t, ph) {
    const f = this.cur; if (!f) return null;
    const G = Game, C = CAST[f.id], step = ph < 0.5;
    let foot = GROUND, pose;
    if (f.phase === 'out' && t - f.tOut < 2 * Clock.P()) pose = { a: ['down', ph < 0.5 ? 'wave' : 'up'], l: 'stand', happy: true };
    else if (f.phase === 'out' && G.speedF < 0.2) pose = { a: ['down', 'wave'], l: 'stand', happy: true };
    else if (G.idle) { pose = { a: ['down', 'down'], l: 'sitFlat', h: 'nod' }; foot = GROUND + 4; }
    else if (G.dancing && G.dinfo && f.phase === 'with') {
      if (f.danceBeat !== G.dinfo.startBeat || f.danceBars !== G.dinfo.bars) { f.danceBeat = G.dinfo.startBeat; f.danceBars = G.dinfo.bars; f.routine = friendRoutine(f.id, G.dinfo.routine, G.dinfo.genre); }
      pose = dancePose(f.routine, (G.beat - G.dinfo.startBeat) + ph, G.dinfo.bars, G.dinfo.genre); foot -= pose.y || 0;
    }
    else if (G.charge > 0) pose = { a: ['out', 'out'], l: 'crouch', dy: 3, h: 'down' };
    else if (G.act && G.act.type === 'rest' && f.phase === 'with') { pose = { a: ['down', 'down'], l: 'sitFlat', h: ph < 0.2 ? 'nod' : '' }; foot = GROUND + 4; }
    else if (f.phase === 'in' || G.speedF > 0.2) pose = { a: [step ? 'down' : 'swing', step ? 'swing' : (C.prop ? 'forward' : 'down')], l: step ? 'wide' : 'stand', h: ph < 0.15 ? 'nod' : '', prop: C.prop };
    else pose = { a: ['down', C.prop ? 'forward' : 'down'], l: 'stand', h: ph < 0.15 ? 'nod' : '', prop: C.prop };
    // salta gli ostacoli che gli passano sotto (arco continuo sopra l'ostacolo)
    let hop = 0;
    if (!G.dancing && !G.idle) for (const e of G.ents) if (e.hazard && e.layer === 'ground') { const d = Math.abs(G.ex(e, t) - f.x); if (d < 16) hop = Math.max(hop, 16 * Math.cos(d / 16 * Math.PI / 2)); }
    if (hop > 1) pose = { a: ['out', 'up'], l: 'tuck', happy: true };
    return { x: f.x, foot: foot - hop, pose, look: C.look };
  },
  draw(t, ph) {
    const s = this.state(t, ph); if (!s) return;
    if (s.foot <= GROUND + 2) rect(g, s.x - 5, GROUND, 10, 1, 'rgba(0,0,0,0.25)');
    drawChar(g, s.x, s.foot, s.pose, s.look, t);
    const e = this.cur.emo, age = t - e.t0;
    if (age >= 0 && age < 1.6) drawEmote(s.x, s.foot, e.sym, age);
  },

  // ---------------- palco: due ballerini ai lati, a metà grandezza di Otto
  stageCv: null,
  drawStage(t, ph, routine, rStart, rBars, beat, dropping) {
    // la coppia resta la stessa per tutta la tappa: l'amico di casa più un ospite
    const v = Director.visit;
    if (!this.pair || this.pairVisit !== v) {
      const home = castOf(Director.world), all = Object.keys(CAST), r = mulberry32(v ? v.seed : 1);
      const a = home.length ? home[Math.floor(r() * home.length)] : all[Math.floor(r() * all.length)];
      const others = all.filter(id => id !== a);
      this.pair = [a, others[Math.floor(r() * others.length)]]; this.pairVisit = v;
    }
    const pair = this.pair;
    if (!this.stageCv) { this.stageCv = document.createElement('canvas'); this.stageCv.width = 40; this.stageCv.height = 48; this.stageG = this.stageCv.getContext('2d'); }
    const sg = this.stageG;
    [[66, pair[0], false], [254, pair[1], true]].forEach(([cx, id, mirror]) => {
      const r = friendRoutine(id, routine, Stage.rGenre);
      let pose = dancePose(r, (beat - rStart) + ph, rBars, Stage.rGenre);
      if (mirror) pose = Object.assign({}, pose, { f: !pose.f, sx: -(pose.sx || 0) });
      sg.clearRect(0, 0, 40, 48);
      drawChar(sg, 20, 40 - (pose.y || 0), pose, CAST[id].look, t);
      g.imageSmoothingEnabled = false;
      // pedana sopra le teste del pubblico
      const top = 146, col = Stage.pal()[mirror ? 1 : 0];
      g.fillStyle = '#1a1630'; g.fillRect(cx - 22, top, 44, 34); g.fillStyle = col; g.globalAlpha = 0.5 + 0.5 * Stage.hit; g.fillRect(cx - 22, top, 44, 2); g.globalAlpha = 1;
      g.drawImage(this.stageCv, cx - 50, top - 100, 100, 120);
    });
  },
};

// pubblico del palco: teste e spalle in controluce ai lati; salta sui battiti, mani su nel drop, lucine nelle pause
function drawCrowd(t, pal, hit, beat, dropping, calm, build) {
  for (let i = 0; i < 20; i++) {
    const side = i < 10 ? 0 : 1, k = i % 10, back = k % 2;
    const x = side ? 212 + k * 11 : -2 + k * 11;
    const lift = ((i * 7) % 3) === 0 ? 1 : 0.6, bob = Math.round((dropping ? 4 : calm ? 0 : 2) * hit * lift);
    const y = 180 - (back ? 24 : 17) - bob;
    const col = back ? '#0d0818' : '#160f26', rim = pal[i % pal.length];
    const handsUp = dropping || build > 0.65 || (!calm && (i + beat) % 6 === 0);
    g.fillStyle = col;
    g.fillRect(x + 2, y, 7, 7); g.fillRect(x, y + 7, 11, 20);                          // testa e spalle
    if (handsUp) { g.fillRect(x - 1, y - 7, 2, 10); g.fillRect(x + 10, y - 7, 2, 10); }
    // controluce: il bordo prende il colore delle luci del palco
    g.fillStyle = rim; g.globalAlpha = 0.45 + 0.45 * hit;
    g.fillRect(x + 2, y, 7, 1); g.fillRect(x + 8, y + 1, 1, 5); g.fillRect(x, y + 7, 2, 1); g.fillRect(x + 9, y + 7, 2, 1);
    if (handsUp) { g.fillRect(x - 1, y - 7, 2, 1); g.fillRect(x + 10, y - 7, 2, 1); }
    g.globalAlpha = 1;
    // nelle pause qualcuno alza una lucina
    if (calm && i % 3 === 1) { g.fillStyle = col; g.fillRect(x + 10, y - 5, 1, 8); g.fillStyle = '#fff6b0'; g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3 + i); g.fillRect(x + 10, y - 7, 1, 2); g.globalAlpha = 1; }
  }
}
window.Friends = Friends;

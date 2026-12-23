'use strict';
// ---------------------------------------------------------------- libreria di passi
// Ogni passo dura una battuta: 8 pose, una per mezzo battito.
// a=[braccio dietro, braccio davanti], l=gambe, dy=busto giù, h=testa, f=girato, y=saltello, sx=spostamento, prop=oggetto
const x4 = a => [...a, ...a, ...a, ...a].slice(0, 8);
const x2 = a => [...a, ...a].slice(0, 8);
const MOVES = {
  fistpump: x2([{ a: ['down', 'fist'], l: 'stand' }, { a: ['down', 'up'], l: 'stand', y: 2 }, { a: ['down', 'fist'], l: 'wide' }, { a: ['down', 'up'], l: 'wide', y: 2 }]),
  handsup: x4([{ a: ['up', 'up'], l: 'stand', y: 3 }, { a: ['up', 'up'], l: 'wide' }]),
  shuffle: x2([{ a: ['out', 'out'], l: 'kick' }, { a: ['out', 'out'], l: 'stand', sx: -1 }, { a: ['out', 'out'], l: 'kick', f: true }, { a: ['out', 'out'], l: 'stand', sx: 1 }]),
  runningman: x2([{ a: ['swing', 'forward'], l: 'kick', y: 1 }, { a: ['down', 'swing'], l: 'stand' }, { a: ['forward', 'swing'], l: 'kick', y: 1 }, { a: ['swing', 'down'], l: 'stand' }]),
  robot: [{ a: ['out', 'down'], l: 'stand', h: 'tilt' }, { a: ['out', 'out'], l: 'stand' }, { a: ['up', 'out'], l: 'stand' }, { a: ['up', 'up'], l: 'stand', h: 'down' },
    { a: ['down', 'out'], l: 'stand' }, { a: ['out', 'out'], l: 'wide' }, { a: ['out', 'up'], l: 'wide' }, { a: ['forward', 'forward'], l: 'stand' }],
  armwave: x4([{ a: ['up', 'out'], l: 'stand', dy: 1 }, { a: ['out', 'up'], l: 'stand' }]),
  pogo: x4([{ a: ['up', 'fist'], l: 'tuck', y: 7 }, { a: ['down', 'down'], l: 'stand' }]),
  headbang: x4([{ a: ['down', 'down'], l: 'wide', h: 'down' }, { a: ['down', 'down'], l: 'wide', h: 'up' }]),
  airguitar: x4([{ a: ['down', 'forward'], l: 'wide', h: 'down', prop: 'guitar' }, { a: ['down', 'forward'], l: 'wide', prop: 'guitar' }]),
  jumpkick: x2([{ a: ['out', 'out'], l: 'crouch', dy: 3 }, { a: ['up', 'point'], l: 'kick', y: 9 }, { a: ['down', 'down'], l: 'stand' }, { a: ['fist', 'up'], l: 'stand' }]),
  kneeslide: [{ a: ['down', 'forward'], l: 'crouch', dy: 3, prop: 'guitar', sx: 0 }, { a: ['down', 'forward'], l: 'crouch', dy: 3, prop: 'guitar', sx: 2 }, { a: ['down', 'forward'], l: 'crouch', dy: 3, prop: 'guitar', sx: 4 }, { a: ['down', 'forward'], l: 'crouch', dy: 3, prop: 'guitar', sx: 5, h: 'up' },
    { a: ['up', 'up'], l: 'crouch', dy: 3, sx: 5, h: 'up' }, { a: ['up', 'up'], l: 'stand', sx: 4 }, { a: ['fist', 'fist'], l: 'stand', sx: 2 }, { a: ['down', 'down'], l: 'stand', sx: 0 }],
  toprock: x2([{ a: ['hip', 'swing'], l: 'cross' }, { a: ['hip', 'out'], l: 'wide' }, { a: ['hip', 'swing'], l: 'cross', f: true }, { a: ['hip', 'out'], l: 'wide', f: true }]),
  shoulderbounce: x4([{ a: ['hip', 'hip'], l: 'wide', dy: 1 }, { a: ['hip', 'hip'], l: 'wide' }]),
  crouchspin: x4([{ a: ['out', 'down'], l: 'crouch', dy: 3 }, { a: ['down', 'out'], l: 'crouch', dy: 3, f: true }]),
  freeze: [{ a: ['out', 'down'], l: 'crouch', dy: 3 }, { a: ['down', 'out'], l: 'crouch', dy: 3, f: true }, { a: ['up', 'out'], l: 'crouch', dy: 3 }, { a: ['up', 'out'], l: 'crouch', dy: 3 },
    { a: ['point', 'hip'], l: 'kick' }, { a: ['point', 'hip'], l: 'kick' }, { a: ['hip', 'hip'], l: 'wide', h: 'tilt' }, { a: ['hip', 'hip'], l: 'wide', h: 'tilt' }],
  raiseroof: x4([{ a: ['fist', 'fist'], l: 'wide', dy: 1 }, { a: ['reach', 'reach'], l: 'wide', y: 1 }]),
  moonslide: [{ l: 'stand', a: ['down', 'down'], sx: 0 }, { l: 'wide', a: ['swing', 'down'], sx: -1 }, { l: 'stand', a: ['down', 'swing'], sx: -2 }, { l: 'wide', a: ['swing', 'down'], sx: -3 },
    { l: 'stand', a: ['down', 'swing'], sx: -4 }, { l: 'wide', a: ['swing', 'down'], sx: -5 }, { l: 'stand', a: ['point', 'hip'], sx: -5, f: true }, { l: 'stand', a: ['down', 'down'], sx: 0 }],
  disco: [{ a: ['hip', 'point'], l: 'wide' }, { a: ['hip', 'pointdown'], l: 'wide' }, { a: ['hip', 'point'], l: 'wide' }, { a: ['hip', 'pointdown'], l: 'wide' },
    { a: ['hip', 'point'], l: 'wide', f: true }, { a: ['hip', 'pointdown'], l: 'wide', f: true }, { a: ['hip', 'point'], l: 'wide', f: true }, { a: ['up', 'up'], l: 'wide', y: 3 }],
  twist: x4([{ a: ['out', 'out'], l: 'cross', dy: 1 }, { a: ['out', 'out'], l: 'wide', f: true }]),
  spin: [{ a: ['out', 'out'], l: 'stand' }, { a: ['out', 'out'], l: 'stand', f: true }, { a: ['out', 'out'], l: 'stand' }, { a: ['out', 'out'], l: 'stand', f: true },
    { a: ['up', 'up'], l: 'cross' }, { a: ['up', 'up'], l: 'cross', f: true }, { a: ['up', 'up'], l: 'cross' }, { a: ['point', 'hip'], l: 'wide' }],
  bodyroll: x2([{ a: ['hip', 'hip'], l: 'wide', dy: 0 }, { a: ['hip', 'hip'], l: 'wide', dy: 1, h: 'nod' }, { a: ['hip', 'hip'], l: 'wide', dy: 2 }, { a: ['hip', 'hip'], l: 'wide', dy: 1 }]),
  heeltoe: x2([{ a: ['out', 'out'], l: 'kick' }, { a: ['out', 'out'], l: 'stand' }, { a: ['out', 'out'], l: 'kick', f: true }, { a: ['out', 'out'], l: 'stand', f: true }]),
  clap: x4([{ a: ['forward', 'forward'], l: 'stand', clap: true }, { a: ['out', 'out'], l: 'wide' }]),
  steptouch: x2([{ l: 'wide', a: ['swing', 'down'], sx: -2 }, { l: 'stand', a: ['forward', 'forward'], sx: -2 }, { l: 'wide', a: ['down', 'swing'], sx: 2 }, { l: 'stand', a: ['forward', 'forward'], sx: 2 }]),
  starjump: x4([{ l: 'stand', a: ['down', 'down'] }, { l: 'wide', a: ['up', 'up'], y: 6 }]),
  sprinkler: [{ a: ['hip', 'out'], l: 'wide', h: 'tilt' }, { a: ['hip', 'out'], l: 'wide', sx: 1 }, { a: ['hip', 'out'], l: 'wide', sx: 2 }, { a: ['hip', 'out'], l: 'wide', sx: 3 },
    { a: ['hip', 'forward'], l: 'wide', sx: 2 }, { a: ['hip', 'forward'], l: 'wide', sx: 1 }, { a: ['hip', 'forward'], l: 'wide', sx: 0 }, { a: ['up', 'up'], l: 'stand', y: 3 }],
  floss: x4([{ a: ['swing', 'swing'], l: 'stand', sx: 1 }, { a: ['forward', 'forward'], l: 'stand', sx: -1 }]),
  sway: [{ l: 'stand', a: ['down', 'down'], sx: -1, h: 'tilt' }, { l: 'stand', a: ['down', 'down'], sx: -1 }, { l: 'stand', a: ['down', 'down'], sx: 0 }, { l: 'stand', a: ['down', 'down'], sx: 1 },
    { l: 'stand', a: ['down', 'down'], sx: 1, h: 'tilt' }, { l: 'stand', a: ['down', 'down'], sx: 1 }, { l: 'stand', a: ['down', 'down'], sx: 0 }, { l: 'stand', a: ['down', 'down'], sx: -1 }],
  nod: x4([{ l: 'stand', a: ['down', 'down'], h: 'nod' }, { l: 'stand', a: ['down', 'down'] }]),
  snap: x4([{ l: 'stand', a: ['down', 'point'], h: 'nod' }, { l: 'stand', a: ['down', 'down'] }]),
  wavehello: x4([{ l: 'stand', a: ['down', 'wave'] }, { l: 'stand', a: ['down', 'up'] }]),
  chicken: x4([{ l: 'wide', a: ['hip', 'hip'], h: 'down', dy: 1 }, { l: 'stand', a: ['out', 'out'], h: 'up' }]),
  lasso: x2([{ l: 'wide', a: ['down', 'reach'] }, { l: 'wide', a: ['down', 'up'], f: true }, { l: 'wide', a: ['down', 'reach'] }, { l: 'kick', a: ['down', 'point'] }]),
};
const FINALE = { a: ['up', 'up'], l: 'wide', y: 4, happy: true };

const POOLS = {
  rock: ['headbang', 'airguitar', 'pogo', 'jumpkick', 'kneeslide', 'fistpump', 'starjump'],
  elettronica: ['fistpump', 'handsup', 'shuffle', 'runningman', 'robot', 'armwave', 'pogo', 'spin'],
  hiphop: ['toprock', 'shoulderbounce', 'crouchspin', 'freeze', 'raiseroof', 'steptouch', 'moonslide', 'armwave'],
  funk: ['disco', 'twist', 'spin', 'bodyroll', 'heeltoe', 'clap', 'moonslide', 'lasso'],
  pop: ['steptouch', 'clap', 'handsup', 'twist', 'starjump', 'sprinkler', 'floss', 'spin', 'chicken'],
  chill: ['sway', 'nod', 'armwave', 'snap', 'steptouch', 'wavehello'],
};
const UNIVERSAL = ['spin', 'clap', 'starjump', 'wavehello', 'lasso', 'chicken', 'robot'];
const GENRE_LABELS = {
  rock: ['HEADBANG!', 'AIR GUITAR!', 'POGO!'], elettronica: ['MANI IN ALTO!', 'SHUFFLE!', 'RAVE!'],
  hiphop: ['TOPROCK!', 'FREEZE!', 'FLOW!'], funk: ['GROOVE!', 'FUNKY!', 'DISCO!'],
  pop: ['POP STAR!', 'RITORNELLO!', 'TUTTI IN PISTA!'], chill: ['RELAX…', 'VIBES…', 'DONDOLO…'],
};

// Con la musica lenta Otto resta sobrio: niente mosse energiche, lampi o drop (il comando manuale vale sempre).
// Nella cornice lo è anche finché il genere non si sa: in salotto un ballo timido stona meno di un salto.
const CORNICE = /[?&]cornice\b/.test(location.search);
function danceGenre() { return Ears.S.genre || (CORNICE ? 'chill' : 'pop'); }
function sober() { return danceGenre() === 'chill'; }

let lastMoves = [];
function buildRoutine(genre, bars, intensity) {
  const pool = POOLS[genre] || POOLS.pop;
  const out = [];
  for (let i = 0; i < bars; i++) {
    let cands = (genre !== 'chill' && chance(0.2) ? UNIVERSAL : pool).filter(m => !out.slice(-2).includes(m) && !lastMoves.slice(-3).includes(m));
    if (!cands.length) cands = pool;
    if (intensity < 0.45 && genre !== 'chill') {
      const soft = cands.filter(m => !['pogo', 'jumpkick', 'starjump', 'handsup'].includes(m));
      if (soft.length) cands = soft;
    }
    out.push(pick(cands));
  }
  lastMoves = lastMoves.concat(out).slice(-6);
  return out;
}
// posa del ballo dopo `beats` battiti dall'inizio (con fase frazionaria); nel chill senza il finale a braccia alzate
function dancePose(routine, beats, totalBars, genre) {
  const bar = Math.floor(beats / 4), half = Math.floor(beats * 2) % 8;
  if (genre !== 'chill' && bar >= totalBars - 1 && half >= 6) return Object.assign({}, FINALE);
  const mv = MOVES[routine[Math.min(bar, routine.length - 1)]] || MOVES.clap;
  const p = Object.assign({ happy: true }, mv[half]);
  if (p.y) p.y = p.y * Math.sin(Math.PI * ((beats * 2) % 1));
  return p;
}

// ---------------------------------------------------------------- passi imparati nella scuola di ballo (scuola.html)
// Si caricano dal browser (localStorage) e, se c'è, dal file balli.json accanto alla pagina:
// così si possono portare sulla cornice copiando il file esportato nella cartella del sito.
function learnMoves(list) {
  let n = 0;
  for (const m of list || []) {
    if (!m || typeof m.id !== 'string' || !Array.isArray(m.poses) || m.poses.length !== 8) continue;
    MOVES[m.id] = m.poses.map(p => Object.assign({}, p));
    const pool = POOLS[m.genre] || POOLS.pop;
    if (!pool.includes(m.id)) pool.push(m.id);
    n++;
  }
  return n;
}
function learnedMoves() { try { return JSON.parse(localStorage.getItem('otto.balli') || '[]'); } catch (e) { return []; } }
learnMoves(learnedMoves());
if (typeof fetch === 'function' && location.protocol !== 'file:') fetch('balli.json').then(r => r.ok ? r.json() : null).then(j => j && learnMoves(j)).catch(() => {});

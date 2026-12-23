'use strict';
// ---------------------------------------------------------------- personaggio
// L'aspetto è casuale e indipendente dal genere musicale: il genere cambia solo i balli.
// I vestiti "di contesto" (tuta spaziale, parka, maschera da sub, cappello da sole, impermeabile)
// dipendono dal luogo e dal meteo.
const LOOK = {
  skin: ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#a86b3c', '#8d5524', '#6b3e26', '#4a2a1a'],
  hairColor: ['#1a1a1a', '#2b1b0e', '#6b3e1e', '#a0522d', '#e8c547', '#d94a2b', '#f2f2f2', '#9a9a9a', '#7a4fd1', '#2fb3a8', '#ff6fb5', '#3a7bd5'],
  hair: ['short', 'spiky', 'mohawk', 'bun', 'long', 'curly', 'ponytail', 'bald', 'braids', 'bob', 'buzz', 'sidecut'],
  top: ['tee', 'hoodie', 'jacket', 'stripes', 'overalls', 'dress', 'tank', 'sweater'],
  color: ['#e85a3a', '#3a6ee8', '#3ab86e', '#b85ae8', '#e8b13a', '#3ad0e8', '#ff6fb5', '#1a1a1a', '#f2f2f2', '#8a5a3a', '#7cff4f', '#ff8a00'],
  pattern: ['none', 'none', 'star', 'heart', 'dot', 'bolt', 'number'],
  bottom: ['pants', 'pants', 'shorts', 'skirt'],
  bottomColor: ['#3b2f5c', '#2f3b5c', '#4a3a2a', '#2a2a2a', '#5b8cff', '#8a8a8a', '#c04040', '#3a6a3a'],
  shoes: ['#2a1a10', '#f2f2f2', '#e53935', '#1e88e5', '#111111', '#ffd400'],
  glasses: ['none', 'none', 'none', 'round', 'square', 'shades'],
  beard: ['none', 'none', 'none', 'none', 'short', 'mustache'],
  acc: ['none', 'none', 'scarf', 'backpack', 'cap', 'capBack', 'beanie', 'headphones', 'bandana', 'bow', 'flower', 'earring'],
};
function randomLook() {
  return {
    skin: pick(LOOK.skin), hairColor: pick(LOOK.hairColor), hair: pick(LOOK.hair), top: pick(LOOK.top), topColor: pick(LOOK.color),
    pattern: pick(LOOK.pattern), patternColor: pick(['#ffffff', '#ffd400', '#1a1a1a', '#ff4a4a']), bottom: pick(LOOK.bottom), bottomColor: pick(LOOK.bottomColor),
    shoes: pick(LOOK.shoes), glasses: pick(LOOK.glasses), beard: pick(LOOK.beard), acc: pick(LOOK.acc), accColor: pick(LOOK.color),
  };
}

// braccio "davanti" con spalla a x=9; quello dietro è lo specchio (x' = 12 - x - w). s=manica, k=pelle
const ARMS = {
  down: [[9, 6, 2, 2, 's'], [9, 8, 2, 3, 'k']],
  swing: [[9, 6, 2, 2, 's'], [10, 8, 2, 3, 'k']],
  up: [[9, 4, 2, 3, 's'], [9, 0, 2, 4, 'k']],
  out: [[9, 6, 2, 2, 's'], [11, 6, 3, 2, 'k']],
  hip: [[9, 6, 2, 2, 's'], [11, 7, 1, 2, 'k'], [10, 9, 1, 1, 'k']],
  point: [[9, 5, 2, 2, 's'], [11, 3, 2, 2, 'k'], [13, 1, 1, 2, 'k']],
  pointdown: [[9, 6, 2, 2, 's'], [11, 8, 2, 2, 'k'], [13, 10, 1, 1, 'k']],
  forward: [[9, 7, 2, 2, 's'], [11, 8, 2, 2, 'k']],
  fist: [[9, 6, 2, 2, 's'], [11, 3, 2, 4, 'k']],
  wave: [[9, 5, 2, 2, 's'], [11, 1, 2, 4, 'k']],
  reach: [[9, 3, 2, 4, 's'], [9, -1, 2, 4, 'k']],
};
const LEGS = {
  stand: [[3, 12, 2, 5, 'p'], [7, 12, 2, 5, 'p'], [3, 17, 3, 1, 'o'], [7, 17, 3, 1, 'o']],
  wide: [[3, 12, 2, 3, 'p'], [2, 15, 2, 2, 'p'], [7, 12, 2, 3, 'p'], [8, 15, 2, 2, 'p'], [1, 17, 3, 1, 'o'], [8, 17, 3, 1, 'o']],
  kick: [[3, 12, 2, 5, 'p'], [3, 17, 3, 1, 'o'], [7, 12, 4, 2, 'p'], [11, 12, 2, 2, 'p'], [13, 11, 1, 3, 'o']],
  crouch: [[2, 14, 3, 2, 'p'], [7, 14, 3, 2, 'p'], [1, 16, 2, 1, 'p'], [9, 16, 2, 1, 'p'], [0, 17, 3, 1, 'o'], [9, 17, 3, 1, 'o']],
  cross: [[4, 12, 2, 3, 'p'], [6, 12, 2, 3, 'p'], [6, 15, 2, 2, 'p'], [4, 15, 2, 2, 'p'], [6, 17, 3, 1, 'o'], [3, 17, 3, 1, 'o']],
  sit: [[3, 12, 7, 2, 'p'], [8, 14, 2, 3, 'p'], [8, 17, 3, 1, 'o']],
  sitFlat: [[3, 12, 9, 2, 'p'], [12, 11, 1, 3, 'o']],
  climbA: [[3, 11, 2, 3, 'p'], [3, 14, 3, 1, 'o'], [7, 12, 2, 5, 'p'], [7, 17, 3, 1, 'o']],
  climbB: [[3, 12, 2, 5, 'p'], [3, 17, 3, 1, 'o'], [7, 11, 2, 3, 'p'], [7, 14, 3, 1, 'o']],
  tuck: [[3, 12, 2, 2, 'p'], [7, 12, 2, 2, 'p'], [4, 14, 2, 2, 'p'], [8, 14, 2, 2, 'p'], [4, 16, 3, 1, 'o'], [8, 16, 3, 1, 'o']],
};
const SPR_W = 44, SPR_H = 48, OX = 16, OY = 16;
const charCv = document.createElement('canvas'); charCv.width = SPR_W; charCv.height = SPR_H;
const charG = charCv.getContext('2d');
const silCv = document.createElement('canvas'); silCv.width = SPR_W; silCv.height = SPR_H;
const silG = silCv.getContext('2d');

// sovrapposizioni di contesto
function dressFor(look, outfit) {
  const L = Object.assign({}, look);
  if (outfit === 'spacesuit') Object.assign(L, { top: 'suit', topColor: '#e8e8f0', bottom: 'pants', bottomColor: '#d0d0dc', shoes: '#7a7a88', pattern: 'none', acc: 'none', helmet: true, pack: '#c8c8d4' });
  if (outfit === 'parka') Object.assign(L, { top: 'parka', bottom: 'pants', hood: true, acc: L.acc === 'scarf' ? 'scarf' : 'none' });
  if (outfit === 'diver') Object.assign(L, { mask: true, acc: 'none' });
  if (outfit === 'sunhat') Object.assign(L, { sunhat: true, acc: ['cap', 'capBack', 'beanie', 'bandana'].includes(L.acc) ? 'none' : L.acc });
  if (outfit === 'frac') Object.assign(L, { top: 'frac', topColor: '#262138', pattern: 'none', bottom: 'pants', bottomColor: '#1c1829', shoes: '#050508', acc: 'none', sunhat: false, mask: false });
  if (outfit === 'raincoat') Object.assign(L, { top: 'raincoat', topColor: '#ffd400', pattern: 'none', rainHood: true, acc: ['cap', 'capBack', 'beanie', 'bandana', 'bow', 'flower'].includes(L.acc) ? 'none' : L.acc });
  return L;
}

function drawCharSprite(p, L, t) {
  const g = charG;
  g.clearRect(0, 0, SPR_W, SPR_H);
  const flip = !!p.f, up = p.dy || 0;
  const R = (x, y, w, h, col) => { const X = flip ? 12 - x - w : x; g.fillStyle = col; g.fillRect(OX + X, OY + y, w, h); };
  const skin = L.skin, top = L.topColor;
  const sleeve = L.top === 'tank' || L.top === 'dress' ? skin : top;
  const legCol = (L.bottom === 'skirt' || L.top === 'dress') ? skin : L.bottomColor;
  const hs = p.h === 'down' ? 1 : 0, hd = (p.h === 'down' || p.h === 'nod') ? 1 : 0, hu = p.h === 'up' ? -1 : 0;
  const hx = 3 + hs, hy = up + hd + hu;

  // dietro: zaino, capelli lunghi, braccio dietro
  if (L.acc === 'backpack' || L.pack) { R(0, 7 + up, 2, 5, L.pack || shade(L.accColor, 0.8)); R(1, 6 + up, 2, 1, '#333'); }
  const c = L.hairColor;
  if (!L.helmet && !L.hood) {
    if (L.hair === 'long') R(hx - 1, hy + 1, 2, 7, c);
    if (L.hair === 'braids') { R(hx - 1, hy + 2, 1, 6, c); R(hx, hy + 2, 1, 5, c); R(hx - 1, hy + 8, 1, 1, L.accColor); }
    if (L.hair === 'ponytail') { const sw = Math.round(Math.sin(t * 6)); R(hx - 2, hy + 1, 2, 2, c); R(hx - 3 + sw, hy + 3, 2, 3, c); }
  }
  arm(p.a ? p.a[0] : 'down', true);
  // gambe
  for (const [x, y, w, h, k] of (LEGS[p.l] || LEGS.stand)) {
    if (k === 'o') { R(x, y, w, h, L.shoes); continue; }
    if (L.bottom === 'shorts' && L.top !== 'dress' && y + h > 14 && y < 14) { R(x, y, w, 14 - y, legCol); R(x, 14, w, y + h - 14, skin); }
    else if (L.bottom === 'shorts' && L.top !== 'dress' && y >= 14) R(x, y, w, h, skin);
    else R(x, y, w, h, legCol);
  }
  // busto
  const tc = top, td = shade(top, 0.75);
  switch (L.top) {
    case 'hoodie': R(3, 6 + up, 6, 6, tc); R(2, 5 + up, 2, 3, td); R(4, 10 + up, 4, 1, td); break;
    case 'jacket': R(3, 6 + up, 6, 6, tc); R(5, 6 + up, 2, 6, '#f2f2f2'); R(4, 6 + up, 1, 1, td); R(7, 6 + up, 1, 1, td); break;
    case 'stripes': R(3, 6 + up, 6, 6, tc); R(3, 7 + up, 6, 1, '#f2f2f2'); R(3, 9 + up, 6, 1, '#f2f2f2'); break;
    case 'overalls': R(3, 6 + up, 6, 6, tc); R(4, 8 + up, 4, 4, L.bottomColor); R(4, 6 + up, 1, 2, L.bottomColor); R(7, 6 + up, 1, 2, L.bottomColor); break;
    case 'dress': R(3, 6 + up, 6, 5, tc); R(2, 11 + up, 8, 2, tc); R(1, 13 + up, 10, 1, tc); break;
    case 'tank': R(3, 6 + up, 6, 6, tc); R(3, 6 + up, 1, 1, skin); R(8, 6 + up, 1, 1, skin); break;
    case 'sweater': R(3, 6 + up, 6, 6, tc); R(4, 6 + up, 4, 1, td); R(4, 9 + up, 1, 1, td); R(7, 9 + up, 1, 1, td); break;
    case 'suit': R(3, 6 + up, 6, 6, tc); R(4, 7 + up, 2, 2, '#e53935'); R(6, 7 + up, 2, 1, '#1e88e5'); break;
    case 'frac': R(3, 6 + up, 6, 6, tc); R(5, 6 + up, 2, 5, '#f2f2f2'); R(5, 6 + up, 2, 1, '#d8a23c'); R(4, 7 + up, 1, 3, '#453d62'); R(7, 7 + up, 1, 3, '#453d62'); R(2, 12 + up, 2, 3, tc); R(8, 12 + up, 2, 3, tc); break;
    case 'parka': R(2, 6 + up, 8, 6, tc); R(2, 8 + up, 8, 1, td); R(2, 10 + up, 8, 1, td); break;
    case 'raincoat': R(3, 6 + up, 6, 7, tc); R(5, 7 + up, 1, 1, '#333'); R(5, 9 + up, 1, 1, '#333'); break;
    default: R(3, 6 + up, 6, 6, tc);
  }
  if (!['dress', 'overalls', 'raincoat', 'parka'].includes(L.top)) R(3, 11 + up, 6, 1, td);
  if (L.bottom === 'skirt' && L.top !== 'dress') { R(2, 11 + up, 8, 2, L.bottomColor); R(2, 13 + up, 8, 1, shade(L.bottomColor, 0.8)); }
  const pc = L.patternColor;
  if (['tee', 'hoodie', 'tank', 'sweater', 'dress'].includes(L.top)) switch (L.pattern) {
    case 'star': R(5, 7 + up, 1, 1, pc); R(4, 8 + up, 3, 1, pc); R(5, 9 + up, 1, 1, pc); break;
    case 'heart': R(4, 7 + up, 1, 1, pc); R(6, 7 + up, 1, 1, pc); R(4, 8 + up, 3, 1, pc); R(5, 9 + up, 1, 1, pc); break;
    case 'dot': R(5, 8 + up, 2, 2, pc); break;
    case 'bolt': R(6, 7 + up, 1, 1, pc); R(5, 8 + up, 2, 1, pc); R(5, 9 + up, 1, 1, pc); break;
    case 'number': R(5, 7 + up, 2, 1, pc); R(6, 8 + up, 1, 1, pc); R(5, 9 + up, 2, 1, pc); break;
  }
  if (L.acc === 'scarf') { R(3, 6 + up, 6, 1, L.accColor); R(2, 7 + up, 1, 3, L.accColor); }

  // testa
  R(hx, hy, 6, 6, skin);
  const blink = (t % 3.7) < 0.12;
  if (!L.helmet && !L.hood && !L.rainHood) hair(R, L, hx, hy, t);
  if (L.hood) { R(hx - 1, hy - 1, 8, 2, L.topColor); R(hx - 1, hy + 1, 2, 5, L.topColor); R(hx, hy, 6, 1, '#f4f0e6'); R(hx, hy + 1, 1, 5, '#f4f0e6'); }
  if (L.rainHood) { R(hx - 1, hy - 1, 8, 2, L.topColor); R(hx - 1, hy + 1, 2, 4, L.topColor); }
  // viso
  const eye = '#1a1a2e';
  if (blink) { R(hx + 2, hy + 3, 1, 1, shade(skin, 0.6)); R(hx + 4, hy + 3, 1, 1, shade(skin, 0.6)); }
  else { R(hx + 2, hy + 3, 1, 1, eye); R(hx + 4, hy + 3, 1, 1, eye); }
  if (L.glasses === 'round' || L.glasses === 'square') { R(hx + 1, hy + 3, 5, 1, '#222'); R(hx + 2, hy + 3, 1, 1, '#9fd3ff'); R(hx + 4, hy + 3, 1, 1, '#9fd3ff'); if (L.glasses === 'square') R(hx + 1, hy + 2, 5, 1, '#222'); }
  if (L.glasses === 'shades') { R(hx + 1, hy + 3, 5, 1, '#111'); R(hx + 2, hy + 3, 1, 1, '#555'); }
  if (L.beard === 'short') { R(hx + 2, hy + 5, 4, 1, c); R(hx + 5, hy + 4, 1, 1, c); }
  else if (L.beard === 'mustache') R(hx + 3, hy + 4, 2, 1, c);
  if (L.beard !== 'short') R(hx + 3, hy + 5, 2, 1, p.happy ? '#7a2020' : shade(skin, 0.72));
  if (L.acc === 'earring') R(hx + 1, hy + 4, 1, 1, '#ffd700');
  if (L.species) species(R, L, hx, hy, blink);
  if (L.mask) { R(hx + 1, hy + 2, 5, 2, '#2a6aa8'); R(hx + 2, hy + 2, 3, 1, '#9fd3ff'); R(hx + 5, hy - 2, 1, 5, '#ff8a00'); }
  if (L.sunhat) { R(hx - 2, hy, 10, 1, '#e8d090'); R(hx, hy - 2, 6, 2, '#e8d090'); R(hx, hy - 1, 6, 1, '#c04040'); }
  if (L.helmet) {
    g.fillStyle = 'rgba(170,225,255,0.35)'; const X = flip ? 12 - (hx - 1) - 8 : hx - 1; g.fillRect(OX + X, OY + hy - 2, 8, 9);
    R(hx - 1, hy - 2, 8, 1, '#dfe6f0'); R(hx - 1, hy + 6, 8, 1, '#9aa4b4'); R(hx - 2, hy - 1, 1, 7, '#dfe6f0'); R(hx + 7, hy - 1, 1, 7, '#dfe6f0'); R(hx + 5, hy - 1, 1, 2, '#ffffff');
  }
  arm(p.a ? p.a[1] : 'down', false);
  // oggetti in mano
  if (p.prop === 'guitar') { R(4, 9 + up, 4, 3, '#b5452a'); R(5, 10 + up, 2, 1, '#3a1a0a'); R(8, 8 + up, 5, 1, '#6b4a2a'); R(13, 7 + up, 1, 2, '#222'); R(5, 9 + up + ((t * 8 | 0) % 2), 2, 1, skin); }
  if (p.prop === 'umbrella') { R(11, -9 + up, 1, 10, '#333'); R(6, -10 + up, 11, 1, L.accColor); R(7, -11 + up, 9, 1, L.accColor); R(9, -12 + up, 5, 1, L.accColor); }
  if (p.prop === 'rod') { R(12, 2 + up, 1, 7, '#8a5a3a'); R(13, 0 + up, 1, 3, '#8a5a3a'); R(14, -1 + up, 1, 1, '#8a5a3a'); }
  if (p.prop === 'gelato') { R(11, 7 + up, 2, 3, '#d9a066'); R(11, 5 + up, 2, 2, '#ff9fc8'); }
  if (p.prop === 'mug') { R(11, 8 + up, 2, 2, '#f2f2f2'); R(11, 6 + up, 1, 1, 'rgba(255,255,255,0.6)'); }
  if (p.prop === 'pin') { R(9, 9 + up, 6, 1, '#d9a066'); R(8, 9 + up, 1, 1, '#a8703a'); R(15, 9 + up, 1, 1, '#a8703a'); }
  if (p.prop === 'flag') { R(12, -6 + up, 1, 14, '#ccc'); R(13, -6 + up, 6, 4, '#e53935'); R(13, -4 + up, 6, 1, '#fff'); }

  if (p.prop === 'baton' && Array.isArray(p.a[1])) { const [bx, by] = p.a[1], k = clamp((bx - 9) / 6); for (let i = 1; i < 8; i++) R(Math.round(bx + 1 + i * lerp(0.45, 0.8, k)), Math.round(by - i * lerp(0.9, 0.55, k)) + up, 1, 1, '#fff8e0'); }

  function arm(name, back) {
    if (Array.isArray(name)) {           // braccio libero: [x, y] della mano, dal lato davanti (direttore d'orchestra)
      const n = 8, S = back ? (L.top === 'frac' ? '#332d4a' : shade(sleeve, 0.7)) : L.top === 'frac' ? '#3d3658' : sleeve;
      for (let i = 0; i <= n; i++) { const x = Math.round(lerp(9, name[0], i / n)), y = Math.round(lerp(6, name[1], i / n) + Math.sin(Math.PI * i / n) * 1.5); R(back ? 10 - x : x, y + up, 2, 2, i === n ? (back ? shade(skin, 0.8) : skin) : i === n - 1 ? '#f2f2f2' : S); }
      return;
    }
    for (const [x, y, w, h, k] of (ARMS[name] || ARMS.down)) {
      const X = back ? 12 - x - w : x;
      const col = k === 's' ? (back ? shade(sleeve, 0.7) : sleeve) : (back ? shade(skin, 0.8) : skin);
      R(X, y + up, w, h, col);
    }
  }
}

function hair(R, L, hx, hy, t) {
  const c = L.hairColor;
  switch (L.hair) {
    case 'short': R(hx, hy, 6, 2, c); R(hx, hy + 2, 1, 2, c); break;
    case 'spiky': R(hx, hy, 6, 2, c); R(hx, hy - 1, 1, 1, c); R(hx + 2, hy - 2, 1, 2, c); R(hx + 4, hy - 1, 1, 1, c); R(hx + 5, hy - 2, 1, 1, c); R(hx, hy + 2, 1, 1, c); break;
    case 'mohawk': R(hx + 2, hy - 3, 2, 3, c); R(hx + 1, hy, 4, 1, c); break;
    case 'bun': R(hx, hy, 6, 2, c); R(hx - 1, hy - 2, 3, 3, c); R(hx, hy + 2, 1, 2, c); break;
    case 'long': R(hx, hy, 6, 2, c); R(hx, hy + 2, 1, 3, c); break;
    case 'curly': R(hx, hy - 3, 6, 1, c); R(hx - 1, hy - 2, 8, 2, c); R(hx - 2, hy, 4, 4, c); R(hx + 2, hy, 4, 1, c); R(hx - 2, hy + 4, 2, 1, c); break;
    case 'ponytail': R(hx, hy, 6, 2, c); break;
    case 'bald': R(hx + 3, hy, 2, 1, shade(L.skin, 1.18)); break;
    case 'braids': R(hx, hy, 6, 2, c); R(hx, hy + 2, 1, 1, c); break;
    case 'bob': R(hx, hy, 6, 2, c); R(hx - 1, hy + 1, 2, 4, c); R(hx + 5, hy + 1, 1, 1, c); break;
    case 'buzz': R(hx, hy, 6, 1, shade(c, 0.9)); R(hx, hy + 1, 1, 1, c); break;
    case 'sidecut': R(hx + 1, hy - 1, 5, 2, c); R(hx + 3, hy + 1, 3, 1, c); R(hx, hy + 1, 1, 1, shade(c, 0.7)); break;
  }
  const a = L.accColor;
  switch (L.acc) {
    case 'cap': R(hx, hy - 1, 6, 2, a); R(hx + 6, hy, 3, 1, a); break;
    case 'capBack': R(hx, hy - 1, 6, 2, a); R(hx - 3, hy, 3, 1, a); break;
    case 'beanie': R(hx, hy - 2, 6, 3, a); R(hx, hy, 6, 1, shade(a, 0.7)); R(hx + 2, hy - 3, 2, 1, '#f2f2f2'); break;
    case 'bandana': R(hx, hy, 6, 1, a); R(hx - 2, hy + 1, 2, 1, a); break;
    case 'bow': R(hx - 1, hy - 1, 3, 2, a); R(hx, hy - 1, 1, 2, shade(a, 0.7)); break;
    case 'flower': R(hx - 1, hy, 2, 2, a); R(hx - 1, hy, 1, 1, '#ffd400'); break;
    case 'headphones': R(hx, hy - 1, 6, 1, '#222'); R(hx, hy + 2, 2, 3, a); break;
    case 'turban': R(hx - 1, hy - 2, 8, 3, a); R(hx, hy - 3, 6, 1, a); R(hx + 1, hy - 1, 4, 1, shade(a, 0.8)); R(hx - 2, hy, 1, 4, a); break;
  }
}

// personaggi non umani (amici di Otto): sopra la testa normale
function species(R, L, hx, hy, blink) {
  const k = L.skin;
  R(hx + 3, hy + 5, 2, 1, k);                       // niente bocca umana
  switch (L.species) {
    case 'robot':
      R(hx + 1, hy + 2, 5, 3, '#2a2a3a'); R(hx + 2, hy + 3, 3, 1, blink ? '#2a2a3a' : '#4fe8ff');   // visiera
      R(hx + 3, hy - 3, 1, 3, '#8a8a9a'); R(hx + 3, hy - 4, 1, 1, '#ff4a4a');                        // antenna
      R(hx, hy + 3, 1, 1, '#6a7080'); R(hx + 2, hy + 5, 3, 1, '#6a7080');
      break;
    case 'alien':
      R(hx + 1, hy + 2, 2, 2, '#111'); R(hx + 4, hy + 2, 2, 2, '#111'); R(hx + 1, hy + 2, 1, 1, '#fff'); R(hx + 4, hy + 2, 1, 1, '#fff');
      R(hx + 1, hy - 3, 1, 3, k); R(hx + 4, hy - 3, 1, 3, k); R(hx + 1, hy - 4, 1, 1, '#ff6fb5'); R(hx + 4, hy - 4, 1, 1, '#ff6fb5');
      R(hx + 3, hy + 5, 1, 1, shade(k, 0.6));
      break;
    case 'penguin':
      R(hx + 2, hy + 2, 3, 2, '#f2f2f2'); R(hx + 4, hy + 3, 1, 1, blink ? '#f2f2f2' : '#111');
      R(hx + 6, hy + 3, 2, 1, '#ff8a00'); R(hx + 6, hy + 4, 1, 1, '#d86a00');
      break;
    case 'yeti':
      R(hx - 1, hy - 1, 8, 2, '#f4f8ff'); R(hx - 1, hy + 1, 1, 4, '#f4f8ff'); R(hx + 2, hy - 2, 1, 1, '#f4f8ff'); R(hx + 4, hy - 2, 1, 1, '#f4f8ff');
      R(hx + 2, hy + 5, 3, 1, '#3a4a6a');
      break;
  }
}

// disegna il personaggio con contorno scuro: (x, piedi) sono coordinate di schermo
function drawChar(g, cx, footY, pose, look, t, alpha = 1) {
  drawCharSprite(pose, look, t);
  silG.globalCompositeOperation = 'source-over'; silG.clearRect(0, 0, SPR_W, SPR_H); silG.drawImage(charCv, 0, 0);
  silG.globalCompositeOperation = 'source-in'; silG.fillStyle = '#120c1f'; silG.fillRect(0, 0, SPR_W, SPR_H);
  silG.globalCompositeOperation = 'source-over';
  const x = Math.round(cx - 6 - OX + (pose.sx || 0)), y = Math.round(footY - 18 - OY);
  g.globalAlpha = alpha;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.drawImage(silCv, x + dx, y + dy);
  g.drawImage(charCv, x, y);
  g.globalAlpha = 1;
}

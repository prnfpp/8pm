'use strict';
// ---------------------------------------------------------------- rap: il video girato in casa
// Otto e la sua spalla, Gino, fanno un video rap con una videocamera a mano: riprese dal basso, facce enormi,
// zoom a scatti e uno stacco ogni 2 o 4 battute. Loro sono serissimi, è questo che fa ridere.
// Ogni canzone ha il suo videoclip: 4 set diversi da quelli del brano prima, vestiti, ora del giorno, protagonista, a volte un ospite.
// - Strofa: set, inquadratura, gesti e posizioni si pescano ogni volta. Ogni 16 battute, o prima se 8PM risente una parte già sentita,
//   il ritornello: 4 battute sempre con la stessa inquadratura, tutti insieme. Da solo il riconoscimento non basta: su 12 brani interi in 3 non scatta mai.
// - Canzone nuova: dopo una pausa della musica, un cambio di tempo o comunque dopo 3 minuti e mezzo (soglie: tools/bench/generi/README.md).
// - Ogni 2-3 minuti qualcosa va storto (GAG). Sul drop: sala riunioni, giacca, cravatta e bandana.
// Il tempo si conta dimezzato sopra i 120 BPM: il rap a 88 viene spesso agganciato a 176 e gli stacchi sarebbero frenetici.
// Quando la musica tace restano lì, in imbarazzo, a fissare l'obiettivo.
// Nessun lampo: gli stacchi cadono a inizio battuta, a tempo dimezzato almeno 2 secondi l'uno dall'altro (tranne il drop e il cambio di canzone).
const Rap = (() => {
  const { blob, mk } = RapSet;
  const BW = 400, BH = 226;                    // il set è più largo dello schermo, così la camera può muoversi
  const UW = 124, UH = 112, HX = 58, HY = 42;  // un busto: 1 pixel = 1 unità, poi ingrandito; HX, HY è il centro della testa
  const [setCv, setG] = mk(BW, BH), [bustCv, bustG] = mk(UW, UH), [silCv2, silG2] = mk(UW, UH), [bodyCv, bodyG] = mk(64, 72);
  const PAUSA = 0.6, CLIP_MIN = 30, TEMPO_MIN = 45, CLIP_MAX = 210, STROFA = 16, RIT = 4;     // secondi, e battute

  // ---------------------------------------------------------------- chi c'è e come si veste
  const GINO = { ...CAST_BASE, skin: '#f1c27d', hairColor: '#b5542a', hair: 'short', beard: 'mustache', glasses: 'aviator', shoes: '#4a2f1c', bottom: 'pants', bottomColor: '#26262e' };
  const lookOf = who => who === 'otto' ? Game.look : who === 'gino' ? GINO : CAST[who].look;
  const tre = c => [c, shade(c, 0.68), shade(c, 1.35)];
  const ARMADIO = {
    otto: [
      { style: 'puffer', c: ['#2f5be0', '#1d3aa0', '#6f94ff'], hat: { k: 'berretto', c: '#6d727e', riga: '#e8ecf4' } },
      { style: 'puffer', c: ['#d8342c', '#971d1c', '#ff7a66'], hat: { k: 'berretto', c: '#24242e', riga: '#d8342c' } },
      { style: 'puffer', c: ['#e8b21c', '#a87a0c', '#ffdc6a'], hat: { k: 'cappellino', c: '#24346a' } },
      { style: 'puffer', c: ['#c4ccd8', '#8490a4', '#f4f8ff'], hat: { k: 'berretto', c: '#7a3ac8', riga: '#e8d8ff' } },
      { style: 'tuta', c: ['#1f7a5c', '#13503c', '#48b08c'], hat: { k: 'cappellino', c: '#e8e8e8' } },
      { style: 'tuta', c: ['#7a2f8c', '#50195e', '#b060c4'], hat: { k: 'berretto', c: '#2a2a34', riga: '#ffd400' } }],
    gino: [
      { style: 'parka', c: ['#5f6b38', '#434c26', '#828f54'], hat: { k: 'berretto', c: '#ff6a1f', pon: '#ff6a1f' } },
      { style: 'parka', c: ['#b08a50', '#7c5e32', '#d4b07a'], hat: { k: 'berretto', c: '#1f8a8a', pon: '#f4f4f4' } },
      { style: 'gilet', c: ['#ff7a1a', '#b84e08', '#ffa85c'], hat: { k: 'berretto', c: '#ffd400', pon: '#ffd400' } },
      { style: 'parka', c: ['#3c4458', '#272d3c', '#66708a'], hat: { k: 'berretto', c: '#e8483a', pon: '#f4f4f4' } }],
    kay: [{ style: 'tuta', c: ['#58b83a', '#357a20', '#8ee070'], hat: { k: 'cappellino', c: '#e53935' } }],
    bruna: [{ style: 'maglia', c: tre('#c04040'), hat: { k: 'crocchia' } }],
  };
  const GIACCA = { otto: { style: 'suit', c: ['#2a2c44', '#1b1c30', '#3e4162'], hat: { k: 'bandana', c: '#6a35c8' } }, gino: { style: 'suit', c: ['#6a5a48', '#463a2c', '#8c7a64'], hat: { k: 'bandana', c: '#d8481f' } } };

  // ---------------------------------------------------------------- inquadrature: valgono per ogni set, anche allo specchio
  // x, y = centro della testa; s = ingrandimento; dal = lato da cui entra; fisso = guarda sempre l'altro
  const INQ = {
    duo: (A, B) => [{ who: A, x: 116, y: 104, s: 2, look: 1, lean: 0.12, dal: -1 }, { who: B, x: 264, y: 92, s: 2, look: -1, lean: -0.1, dal: 1 }],
    gigante: (A, B) => [{ who: A, x: 106, y: 128, s: 2, look: 1, lean: -0.08, dal: -1 }, { who: B, x: 288, y: 100, s: 3, look: -1, lean: -0.14, dal: 1 }],
    dietro: (A, B) => [{ who: A, x: 164, y: 116, s: 3, look: 0, lean: 0.03, dal: 0, arm: 'none' }, { who: B, x: 288, y: 98, s: 2, look: -1, lean: -0.16, dal: 1 }],
    solo: A => [{ who: A, x: 188, y: 96, s: 3, look: 0, lean: 0.08, dal: -1 }],
    sfida: (A, B) => [{ who: A, x: 92, y: 104, s: 3, look: 1, lean: 0.06, dal: -1, fisso: true, arm: 'none' }, { who: B, x: 312, y: 104, s: 3, look: -1, lean: -0.06, dal: 1, fisso: true, arm: 'none' }],
    auto: (A, B) => [{ who: A, x: 122, y: 104, s: 2, look: 1, lean: 0.04, dal: 0 }, { who: B, x: 270, y: 104, s: 2, look: -1, lean: -0.04, dal: 0 }],
    ospite: (A, B, C) => [{ who: C, x: 194, y: 78, s: 2, look: 0, lean: 0, dal: 0, sale: true }, { who: A, x: 100, y: 112, s: 2, look: 1, lean: 0.1, dal: -1 }, { who: B, x: 288, y: 108, s: 2, look: -1, lean: -0.1, dal: 1 }],
    figura: () => [],
  };
  const TELEFONO = ['scrivania', 'centralino'], GAG = ['attacco', 'cade', 'collega'], LEN = [2, 4, 2, 2, 4], ZOOMS = [1, 1.25, 1.1, 1.4], LARGO = [1, 1.1, 1.04, 1.15];
  const layoutsOf = set => set === 'auto' ? ['auto'] : TELEFONO.includes(set) ? ['solo', 'solo', 'duo', 'dietro'] : ['duo', 'gigante', 'dietro', 'solo', 'sfida', ...(RapSet.PIANO.includes(set) ? ['figura'] : [])];
  const altri = who => who === 'otto' ? 'gino' : 'otto';

  function makeShot(set, lay, A, o = {}) {
    const B = altri(A), sh = { set, lay, sync: !!o.sync, full: lay === 'figura', pair: [A, B], tilt: (lay === 'auto' ? 0.02 : 0.03 + Math.random() * 0.07) * (chance(0.5) ? 1 : -1), z: ['sfida', 'figura', 'ospite', 'auto'].includes(lay) ? LARGO : ZOOMS };
    const mirror = lay !== 'auto' && chance(0.5); if (mirror) sh.pair.reverse();
    sh.who = INQ[lay](A, B, o.guest).map(a => {
      if (mirror) Object.assign(a, { x: BW - a.x, look: -a.look, lean: -a.lean, dal: -a.dal });
      if (!a.arm) a.arm = o.arm || (TELEFONO.includes(set) && lay === 'solo' ? 'phone' : pick(['chop', 'cross', 'point', 'ear', 'mic', 'none', ...(a.s === 2 && lay !== 'auto' ? ['up'] : [])]));
      if (lay === 'auto' && ['ear', 'cross'].includes(a.arm)) a.arm = 'chop';
      // le mani stanno verso il bordo; quella all'orecchio verso l'altro, come a dire "non vi sento"
      const left = a.x < BW / 2; a.flip = lay === 'solo' ? mirror : a.arm === 'chop' || a.arm === 'ear' ? !left : left;
      a.fit = o.suit ? GIACCA[a.who] : clip.fits[a.who]; a.wide = a.arm === 'phone';
      return a;
    });
    sh.key = set + lay + A + sh.who.map(a => a.arm).join('');
    return sh;
  }

  // ---------------------------------------------------------------- regia
  let t = 0, clip = null, clips = 0, clipT = 0, lastFits = {}, shot = null, shotT = 0, cuts = 0, left = 2, bars = 0, verse = 0, inHook = false, wantHook = false, wantClip = false, felt = 0, lastBar = 0, half = false, dropBars = 0;
  let zoom = 1, zoomTo = 1, zi = 0, nodT = -9, side = 1, voice = 'otto', adlib = -9, mouth = 0, peak = 0.05, silent = false, quiet = 0, hush = 0, panX = 0, panY = 0, open = 0;
  let gag = null, lastGag = '', gagAt = 0, recent = [], sinceBreak = 0, breakT = 0, breakNow = false;

  const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = rndi(0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  function newClip() {
    const prev = clip, sets = shuffle(RapSet.NOMI.filter(n => !prev || !prev.sets.includes(n))).slice(0, 4), fits = { kay: ARMADIO.kay[0], bruna: ARMADIO.bruna[0] };
    for (const w of ['otto', 'gino']) fits[w] = lastFits[w] = pick(ARMADIO[w].filter(f => f !== lastFits[w]));
    // nel ritornello devono starci tutti e due
    const hi = sets.findIndex(s => !TELEFONO.includes(s)); [sets[0], sets[hi]] = [sets[hi], sets[0]];
    clip = { n: ++clips, sets, fits, ora: pick(['giorno', 'giorno', 'tramonto', 'notte'].filter(o => !prev || o !== prev.ora)), lead: prev ? altri(prev.lead) : 'otto', guest: clips % 3 === 2 ? pick(['kay', 'bruna']) : null, met: 0 };
    RapSet.svuota();
    clip.hook = makeShot(sets[0], sets[0] === 'auto' ? 'auto' : RapSet.PIANO.includes(sets[0]) && chance(0.4) ? 'figura' : 'duo', clip.lead, { sync: true, arm: pick(['up', 'point', 'chop']) });
    clipT = 0; verse = 0; inHook = wantHook = wantClip = false; hush = 0; recent = [];
    if (prev && ++sinceBreak >= 3 && t - breakT > 360) breakNow = true;
    verseShot();
  }
  function cut(sh, n) { shot = sh; shotT = 0; cuts++; left = n; zi = sh.sync ? 0 : cuts % 2; zoom = zoomTo = sh.z[zi]; voice = sh.who.length ? sh.who[0].who : sh.pair[0]; }
  function verseShot() {
    inHook = false; gag = null;
    if (t > gagAt && verse > 0) return gagShot();
    // chi ha appena finito cede il posto; mai due volte la stessa cosa a breve distanza
    let sh; const sets = clip.sets.slice(1).filter(s => !shot || s !== shot.set);
    for (let i = 0; i < 8; i++) {
      const set = pick(sets), A = chance(0.6) ? clip.lead : altri(clip.lead);
      sh = clip.guest && set !== 'auto' && !TELEFONO.includes(set) && cuts - clip.met > 6 && chance(0.5) ? makeShot(set, 'ospite', A, { guest: clip.guest }) : makeShot(set, pick(layoutsOf(set)), A);
      if (!recent.includes(sh.key) && !(shot && sh.lay === shot.lay)) break;
    }
    if (sh.lay === 'ospite') clip.met = cuts;
    recent.push(sh.key); if (recent.length > 12) recent.shift();
    cut(sh, LEN[cuts % LEN.length]);
  }
  function hookShot() { inHook = true; wantHook = false; gag = null; cut(clip.hook, RIT); }
  function gagShot(name) {
    const k = name || pick(GAG.filter(x => x !== lastGag)), set = pick(clip.sets.filter(s => s !== 'auto' && s !== 'ascensore' && !TELEFONO.includes(s)));
    gagAt = t + rnd(110, 170); if (!set) return verseShot();
    cut(makeShot(set, 'duo', 'otto', { arm: k === 'cade' ? 'chop' : null }), 2);
    gag = { k, dal: pick([-1, 1]), look: { ...randomLook(), top: 'sweater', acc: 'none', pattern: 'none' } }; lastGag = k;
    if (k === 'cade') gag.dopo = { ...INQ.solo('gino')[0], x: 200, y: 112, look: 0, lean: 0, dal: 1, arm: 'none', wide: true, fit: clip.fits.gino };
  }
  const verseNext = () => { if (wantClip) newClip(); else if (!inHook && (wantHook || verse >= STROFA)) hookShot(); else { if (inHook) verse = 0; verseShot(); } };
  function enter() { open = 0; bars = 0; felt = 0; lastBar = 0; dropBars = 0; quiet = 0; shot = null; gagAt = t + rnd(70, 120); newClip(); sinceBreak = 0; breakT = t; breakNow = false; }
  function drop() { if (!clip) return; gag = null; inHook = false; dropBars = 4; const both = chance(0.4); cut(makeShot('riunioni', both ? 'duo' : 'solo', both ? pick(['otto', 'gino']) : 'otto', { suit: true, arm: 'point' }), 4); }
  function next() { wantClip = true; dropBars = 0; verseNext(); }       // tasto V: videoclip nuovo
  // la regia chiede se è ora di una pausa dal video (js/auto.js): una volta ogni 3 canzoni circa, al cambio di brano
  function pausa() { const b = breakNow; breakNow = false; return b; }

  function onBeat(inBar) {
    const bpm = Ears.S.locked ? Ears.S.bpm : 0;
    if (bpm > 120) half = true; else if (bpm < 110) half = false;
    if (half && inBar % 2) return;
    felt++; nodT = t + 0.05; side = -side;                           // il rap sta un po' indietro sul battito
    if (felt % 4 === 3) adlib = t;                                   // la spalla fa eco alla fine della frase
    if (inBar === 0 && felt - lastBar >= 4) { lastBar = felt; onBar(); }
  }
  function onBar() {
    bars++; if (!inHook) verse++;
    if (dropBars > 0) { if (--dropBars === 0) return verseNext(); zoomTo = shot.z[++zi % 4]; return; }
    if (Stage.tension > 0.3) return;                                 // build-up: nessuno stacco, la camera si avvicina piano
    if (--left <= 0 || wantClip || (wantHook && !inHook)) return verseNext();
    zoomTo = shot.z[++zi % (shot.sync ? 2 : 4)]; const w = shot.who.length ? shot.who.map(a => a.who) : shot.pair; voice = w[(w.indexOf(voice) + 1) % w.length];
  }
  // una parte già sentita: probabilmente il ritornello, se la strofa è durata abbastanza
  function onReturn() { if (verse >= STROFA / 2) wantHook = true; }
  function onTempo() { if (clipT > TEMPO_MIN) wantClip = true; }

  function update(dt) {
    const S = Ears.S, k = r => Math.min(1, dt * r); t += dt; shotT += dt; open = Math.min(1, open + dt / 0.6);
    silent = !S.running || S.quietFor > 1.2; quiet = silent ? quiet + dt : 0; if (!silent) clipT += dt;
    // musica che riparte dopo una pausa: è un'altra canzone
    if (S.quietFor > 0) hush = Math.max(hush, S.quietFor); else { if (hush >= PAUSA && clipT > CLIP_MIN && !dropBars) newClip(); hush = 0; }
    if (clipT > CLIP_MAX) wantClip = true;
    // la bocca segue le bande della voce, rispetto al più forte sentito da poco
    let v = 0; for (let i = 5; i <= 10; i++) v += S.eq[i] / 6;
    peak = Math.max(v, peak * (1 - dt * 0.15), 0.05);
    mouth += ((silent ? 0 : clamp((v / peak - 0.35) * 1.8)) - mouth) * k(18);
    const goal = silent ? 1 : zoomTo + 0.45 * Stage.tension;
    zoom += (goal - zoom) * k(silent || Stage.tension > 0.1 ? 1.2 : 22);   // lo zoom scatta; nel build-up e nel silenzio scivola
    const hand = silent ? 0.4 : 1;                                   // mano che trema, ma piano
    panX = hand * (3 * Math.sin(t * 1.3) + 1.6 * Math.sin(t * 3.7)); panY = hand * (2.4 * Math.sin(t * 1.7 + 1) + 1.2 * Math.sin(t * 4.3));
    if (gag && gag.k === 'cade' && shotT > 1.2) panY += (shotT - 1.2) * 140;      // la videocamera scivola di mano
  }
  const nod = () => { const a = t - nodT; return silent || (gag && gag.k === 'attacco') || a < 0 || a > 0.34 ? 0 : Math.round(3 * Math.sin(Math.PI * a / 0.34)); };

  // ---------------------------------------------------------------- disegno
  function render(g) {
    if (!shot) return;
    const sh = shot, giu = gag && gag.k === 'cade' && shotT > 1.55;
    setG.globalAlpha = 1; setG.drawImage(RapSet.background(sh.set, RapSet.FUORI.includes(sh.set) ? clip.ora : 'giorno'), 0, 0);
    if (RapSet.LIVE[sh.set]) RapSet.LIVE[sh.set](setG, t, felt, clip.ora);
    if (giu) { actor(setG, gag.dopo, Math.max(0, shotT - 2.3)); sideways(g); }
    else {
      if (gag && gag.k === 'collega') passerby(setG);
      if (sh.full) couple(setG, sh); else for (const a of [...sh.who].sort((p, q) => p.s - q.s)) actor(setG, a, shotT);
      if (RapSet.DAVANTI[sh.set]) RapSet.DAVANTI[sh.set](setG, t);
      camera(g, sh.tilt);
    }
    finder(g);
    if (open < 1) rect(g, 0, 0, W, H, `rgba(0,0,0,${(1 - open).toFixed(3)})`);
  }
  // la videocamera è caduta: la scena è coricata su un fianco, e Gino si affaccia a vedere se funziona ancora
  function sideways(g) { const sw = BH * H / W; g.save(); g.imageSmoothingEnabled = false; g.translate(0, H); g.rotate(-Math.PI / 2); g.drawImage(setCv, 200 - sw / 2, 0, sw, BH, 0, 0, H, W); g.restore(); }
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

  // cosa fa ognuno in questo momento: bocca, sguardo, occhi sgranati
  function acting(a) {
    const lead = shot.sync || shot.who.length < 2 || voice === a.who, echo = t - adlib < 0.28 && t > adlib && !silent;
    let m = lead ? mouth : echo ? 0.9 : 0, look = lead ? 0 : a.look, wide = a.wide || Stage.tension > 0.5;
    if (a.fisso) look = a.look;
    if (silent) { m = 0; look = quiet > 2.5 && a.who === 'gino' ? a.look : 0; }      // prima fissano la camera, poi Gino guarda Otto
    else if (gag && gag.k === 'attacco') {                                        // Gino parte nel momento sbagliato, Otto lo guarda
      m = a.who === 'gino' && shotT > 0.5 && shotT < 1.2 ? 0.95 : a.who === 'otto' && shotT > 3.6 ? mouth : 0; wide = a.who === 'gino' && shotT > 1.2;
      look = a.who === 'otto' && shotT > 1.4 && shotT < 3.6 ? a.look : a.who === 'gino' && shotT > 2.2 ? a.look : 0;
    } else if (gag && gag.k === 'collega' && shotT > 1.4 && shotT < 3.4) { m = 0; look = a.look; }
    else if (gag && gag.dopo === a) { m = 0; look = Math.round(Math.sin(shotT * 2)); }
    return { m, look: a.flip ? -look : look, wide, nod: nod() };
  }
  function actor(g, a, since) {
    const e = a.dal || a.sale ? 1 - Math.pow(1 - clamp(since / 0.35), 3) : 1, p = acting(a); bust(a, p);
    const still = silent || (gag && gag.k !== 'collega'), sway = still ? 0 : side * (voice === a.who ? 2 : 1), x = Math.round(a.x + a.dal * (1 - e) * 190 + sway), y0 = a.y + (a.sale ? Math.round((1 - e) * 120) : 0), lean = a.lean * (silent ? 0.3 : 1);
    // si piega solo quello che sta sopra le spalle; chi è girato si disegna allo specchio
    g.imageSmoothingEnabled = false; g.save(); g.translate(x, y0); if (a.flip) g.scale(-1, 1);
    for (let y = 0; y < UH; y += 2) { const dx = Math.round((HY + 26 - Math.min(y, HY + 26)) * lean) * (a.flip ? -1 : 1); g.drawImage(bustCv, 0, y, UW, 2, (dx - HX) * a.s, (y - HY) * a.s, UW * a.s, 2 * a.s); }
    g.restore();
  }

  // ---------------------------------------------------------------- busti
  function bust(a, p) {
    const g = bustG, L = lookOf(a.who), fit = a.fit, sk = L.skin, dark = shade(sk, 0.78), hy = HY + p.nod;
    g.clearRect(0, 0, UW, UH);
    const R = (x, y, w, h, c) => rect(g, HX + x, y, w, h, c);
    torso(g, R, fit);
    if (a.arm === 'cross') crossed(R, fit.c);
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
    hat(g, R, L, fit.hat, hy);
    if (MANI[a.arm]) MANI[a.arm](g, fit, sk, hy, p.m);
    // contorno scuro, come per gli altri personaggi
    silG2.globalCompositeOperation = 'source-over'; silG2.clearRect(0, 0, UW, UH);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) silG2.drawImage(bustCv, dx, dy);
    silG2.globalCompositeOperation = 'source-in'; silG2.fillStyle = '#120c1f'; silG2.fillRect(0, 0, UW, UH);
    g.globalCompositeOperation = 'destination-over'; g.drawImage(silCv2, 0, 0); g.globalCompositeOperation = 'source-over';
  }
  function torso(g, R, fit) {
    const style = fit.style, [c, d, l] = fit.c;
    if (style === 'parka') blob(g, HX, HY + 25, 44, 20, d);           // cappuccio sulle spalle
    for (let y = 0; y < UH - HY - 22; y++) { const w = Math.min(43, Math.round(13 + 30 * Math.sqrt(y / 22))); R(-w, HY + 22 + y, w * 2, 1, c); }
    if (style === 'puffer') for (const y of [36, 47, 58]) { R(-41, HY + y, 82, 1, d); R(-38, HY + y + 2, 76, 1, l); }
    if (style === 'parka') { R(-34, HY + 46, 16, 2, d); R(18, HY + 46, 16, 2, d); R(-30, HY + 30, 2, 40, l); R(28, HY + 30, 2, 40, d); }
    // apertura davanti
    const inner = style === 'puffer' ? '#17171f' : style === 'maglia' ? c : '#f4f4f4';
    for (let y = 0; y < 52; y++) { const w = Math.max(5, 11 - (y >> 3)); R(-w, HY + 20 + y, w * 2, 1, inner); }
    if (style === 'puffer') {                                        // maglia nera con le barre di un equalizzatore
      [['#ff5a5a', 5], ['#ffd400', 9], ['#7cff4f', 6], ['#4fd8ff', 11], ['#ff6fb5', 7]].forEach(([k, h], i) => R(-7 + i * 3, HY + 50 - h, 2, h, k));
      blob(g, HX - 13, HY + 25, 10, 12, '#1a1a2c'); blob(g, HX + 13, HY + 25, 10, 12, '#1a1a2c'); R(-12, HY + 32, 1, 40, l); R(11, HY + 32, 1, 40, d);
    }
    if (style === 'parka') { R(-13, HY + 22, 6, 50, '#5a7ab8'); R(7, HY + 22, 6, 50, '#48659c'); R(-8, HY + 38, 16, 7, '#2a2a34'); R(-5, HY + 40, 3, 3, '#ff5a36'); R(1, HY + 40, 4, 3, '#f4f4f4'); }
    if (style === 'tuta') { for (const x of [-34, -30, 30, 34]) R(x, HY + 34, 2, 40, '#f4f4f4'); R(-1, HY + 30, 2, 42, '#f4f4f4'); R(-13, HY + 21, 6, 12, d); R(7, HY + 21, 6, 12, d); for (let y = 30; y < 72; y++) { R(-11, HY + y, 10, 1, c); R(1, HY + y, 10, 1, c); } blob(g, HX, HY + 42, 24, 24, '#ffd400'); blob(g, HX, HY + 42, 16, 16, c); }
    if (style === 'gilet') { R(-13, HY + 22, 3, 50, d); R(10, HY + 22, 3, 50, d); for (const s of [-1, 1]) R(s < 0 ? -29 : 22, HY + 26, 7, 46, '#e8f0f0'); R(-41, HY + 54, 30, 6, '#e8f0f0'); R(11, HY + 54, 30, 6, '#e8f0f0'); }
    if (style === 'maglia') { R(-12, HY + 21, 24, 4, d); for (let y = 34; y < 70; y += 9) R(-40, HY + y, 80, 1, d); }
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
  function hat(g, R, L, h, hy) {
    const c = h.c, d = shade(c || '#000000', 0.76);
    if (h.k === 'bandana') {
      blob(g, HX, hy - 13, 28, 16, c); R(-14, hy - 11, 28, 5, c); R(-14, hy - 7, 28, 1, d);
      for (const [x, y] of [[-10, -16], [-4, -19], [3, -16], [8, -12], [-7, -11], [0, -12], [-12, -10]]) { R(x, hy + y, 3, 1, '#f4f0ff'); R(x + 1, hy + y - 1, 1, 3, '#f4f0ff'); }
      R(-19, hy - 9, 6, 4, d); R(-21, hy - 5, 4, 6, c); R(-17, hy - 4, 3, 8, d);
    } else if (h.k === 'cappellino') {                                // con la visiera all'indietro
      blob(g, HX, hy - 13, 28, 18, c); R(-14, hy - 11, 28, 5, c); blob(g, HX, hy - 7, 14, 5, L.skin); R(-14, hy - 7, 28, 1, d); R(-20, hy - 9, 7, 3, d); R(-1, hy - 22, 2, 2, d);
    } else if (h.k === 'crocchia') {
      const k = L.hairColor; blob(g, HX, hy - 24, 16, 13, k); blob(g, HX, hy - 12, 29, 17, k); R(-14, hy - 11, 3, 12, k); R(11, hy - 11, 3, 12, k); R(-6, hy - 19, 12, 1, shade(k, 0.75));
    } else {
      blob(g, HX, hy - 14, 28, 20, c); if (h.pon) blob(g, HX + 2, hy - 25, 8, 5, h.pon);
      if (h.riga) { g.save(); g.globalCompositeOperation = 'source-atop'; R(-14, hy - 18, 28, 2, h.riga); R(-14, hy - 14, 28, 1, shade(h.riga, 0.85)); g.restore(); }
      R(-15, hy - 12, 30, 6, c); for (let x = -14; x < 15; x += 3) R(x, hy - 12, 1, 6, d); R(-15, hy - 7, 30, 1, d);
    }
  }

  // ---------------------------------------------------------------- mani
  const MANI = {};
  function sleeve(g, x0, y0, x1, y1, w, [c, d]) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); rect(g, x - w / 2, y - w / 2, w, w, c); } rect(g, x1 - w / 2, y1 - w / 2, w, 2, d); }
  MANI.ear = (g, fit, sk, hy) => { const f = 1;
    // mano all'orecchio: "non vi sento"
    const x = HX + f * 24; sleeve(g, HX + f * 38, UH, x + f * 3, hy + 18, 15, fit.c);
    const d = shade(sk, 0.8); blob(g, x, hy + 4, 14, 16, sk); for (let i = 0; i < 4; i++) { const fx = x - 7 + i * 4 - (f < 0 ? 0 : 1); rect(g, fx, hy - 13 + Math.abs(i - 1.5) * 2, 3, 14, sk); rect(g, fx + 3, hy - 9, 1, 10, d); } rect(g, x - f * 9 - 1, hy + 1, 4, 8, sk);
  };
  MANI.phone = (g, fit, sk, hy) => { const f = 1;
    const cord = [], x = HX + f * 17, k = '#3a3f4c', l = '#6a7284';
    for (let i = 0; i < 46; i++) { const y = hy + 20 + i, cx = x - f * (6 + i * 0.5) + Math.sin(i * 1.1) * 3; cord.push([cx, y, i % 6 < 3 ? '#20242e' : l]); }      // filo a ricciolo
    sleeve(g, HX + f * 40, UH, x + f * 7, hy + 18, 15, fit.c);
    rect(g, x - 4, hy - 14, 9, 34, k); rect(g, f > 0 ? x + 3 : x - 4, hy - 12, 2, 30, l); blob(g, x - f * 3, hy - 12, 13, 11, k); blob(g, x - f * 5, hy + 18, 14, 11, k); rect(g, x - f * 8 - 1, hy + 16, 2, 4, '#14161c'); for (const [a, b, q] of cord) rect(g, a, b, 3, 1, q);
    for (let i = 0; i < 4; i++) { blob(g, x + f, hy - 3 + i * 4, 13, 4, sk); rect(g, x + f - 5, hy - 1 + i * 4, 11, 1, shade(sk, 0.78)); }
  };
  MANI.point = (g, fit, sk, hy) => {
    // dito verso l'obiettivo, in scorcio: pugno grande, polpastrello ancora più vicino
    const b = nod(), x = HX + 24, y = HY + (fit.style === 'suit' ? 25 : 30) - b, d = shade(sk, 0.78);
    sleeve(g, HX + 40, UH, x + 7, y + 13, 18, fit.c); if (fit.style === 'suit') rect(g, x - 1, y + 9, 17, 4, '#f4f4f4');
    blob(g, x + 3, y, 24, 20, sk); for (let i = 0; i < 3; i++) rect(g, x + 1 + i * 5, y + 1, 1, 8, d); rect(g, x - 5, y + 7, 14, 3, d); rect(g, x - 6, y + 5, 12, 3, sk);
    blob(g, x - 6, y - 5, 13, 13, d); blob(g, x - 7, y - 6, 12, 12, shade(sk, 1.08)); blob(g, x - 8, y - 9, 6, 3, '#ffe6d8');
  };
  MANI.chop = (g, fit, sk, hy) => { const f = 1;
    // mano di taglio che conta il tempo
    const b = nod(), x = HX - f * 25, y = HY + 34 + b * 2, d = shade(sk, 0.78);
    sleeve(g, HX - f * 38, UH, x - f * 3, y + 13, 16, fit.c); blob(g, x, y, 15, 16, sk); for (let i = 0; i < 4; i++) { rect(g, x - 1 + (f > 0 ? 0 : -14), y - 7 + i * 4, 15, 3, sk); rect(g, x - 1 + (f > 0 ? 0 : -14), y - 4 + i * 4, 14, 1, d); } rect(g, x - 2, y - 11, 4, 7, sk);
  };
  MANI.up = (g, fit, sk, hy) => {
    const s = silent ? 0 : side * 2, x = HX + 34 + s, y = HY - 16; sleeve(g, HX + 34, HY + 42, x, y + 14, 14, fit.c); blob(g, x, y, 14, 14, sk);
    for (let i = 0; i < 4; i++) { rect(g, x - 7 + i * 4, y - 16 + Math.abs(i - 1.5) * 2, 3, 13, sk); } rect(g, x - 11, y - 3, 5, 4, sk);
  };
  // la banana fa da microfono
  MANI.mic = (g, fit, sk, hy, m) => {
    const x = HX + 14, y = hy + 21 - Math.round((m || 0) * 2); sleeve(g, HX + 38, UH, x + 5, y + 12, 15, fit.c);
    for (let i = 0; i < 24; i++) { const u = i / 23, bx = x - 7 + Math.sin(u * 2.4) * 7; rect(g, bx - 2, y - 11 + i, i < 2 || i > 21 ? 3 : 6, 1, i < 2 || i > 21 ? '#6a4a1c' : '#ffd93a'); rect(g, bx + 2, y - 11 + i, 2, 1, i < 2 || i > 21 ? '#6a4a1c' : '#d8a81c'); }
    blob(g, x, y + 5, 15, 14, sk); for (let i = 0; i < 3; i++) rect(g, x - 7, y + 2 + i * 4, 10, 1, shade(sk, 0.78));
  };
  function crossed(R, [c, d, l]) {
    R(-38, HY + 44, 76, 12, c); R(-38, HY + 44, 76, 1, l); R(-38, HY + 56, 76, 2, d); R(-30, HY + 53, 62, 11, c); R(-30, HY + 53, 62, 1, d); R(-30, HY + 64, 62, 1, d);
    R(-34, HY + 46, 10, 6, d); R(24, HY + 58, 8, 5, d);
  }

  // figura intera: i due, uno accanto all'altro, con il passo di molleggio
  function couple(g, sh) {
    const n = nod() > 1, hook = sh.sync, arms = who => silent ? ['down', 'down'] : hook ? (felt % 4 < 2 ? ['up', 'up'] : ['out', 'out']) : who === voice ? ['hip', felt % 8 < 4 ? 'point' : 'forward'] : ['hip', 'hip'];
    sh.pair.forEach((who, i) => {
      const L = lookOf(who), f = clip.fits[who], x = i ? 246 : 154, beanie = f.hat.k !== 'crocchia';
      const D = { ...L, glasses: L.glasses === 'aviator' ? 'round' : L.glasses, top: f.style === 'puffer' || f.style === 'parka' ? 'parka' : f.style === 'maglia' ? 'sweater' : 'jacket', topColor: f.c[0], pattern: 'none', acc: !beanie ? 'none' : f.hat.k === 'cappellino' ? 'capBack' : 'beanie', accColor: f.hat.c || '#ffffff', bottom: 'pants', bottomColor: who === 'gino' ? '#26262e' : '#17171f', sunhat: false };
      bodyG.clearRect(0, 0, 64, 72);
      drawChar(bodyG, 32, 64, { a: arms(who), l: n ? 'crouch' : side > 0 ? 'wide' : 'stand', h: n ? 'nod' : '', dy: n ? 1 : 0, f: silent && who === 'gino' && quiet > 2.5 ? !!i : !i, happy: (hook || who === voice) && mouth > 0.4 }, D, t);
      rect(g, x - 26, 194, 52, 4, 'rgba(0,0,0,0.35)'); g.drawImage(bodyCv, x - 32 * 5 + (silent ? 0 : side * 2), 196 - 64 * 5, 64 * 5, 72 * 5);
    });
  }
  // il collega che passa dietro con la tazza e rovina l'inquadratura
  function passerby(g) {
    const u = shotT / 4.5; if (u > 1) return; const step = Math.floor(shotT * 3) % 2, x = gag.dal > 0 ? lerp(420, -20, u) : lerp(-20, 420, u);
    bodyG.clearRect(0, 0, 64, 72); drawChar(bodyG, 32, 64, { a: ['down', 'forward'], l: step ? 'wide' : 'stand', dy: step, prop: 'mug', f: gag.dal > 0 }, gag.look, t);
    g.drawImage(bodyCv, Math.round(x) - 32 * 7, 214 - 64 * 7, 64 * 7, 72 * 7);
  }
  const show = (set, lay, A = 'otto', o) => { gag = null; cut(makeShot(set, lay, A, o), 4); };
  return { enter, onBeat, onReturn, onTempo, update, render, drop, next, pausa, show, gag: n => gagShot(n), debug: () => ({ clip: clip && { n: clip.n, sets: clip.sets, ora: clip.ora, guest: clip.guest }, set: shot && shot.set, lay: shot && shot.lay, key: shot && shot.key, inHook, gag: gag && gag.k, cuts, bars, felt, half, zoom, mouth, silent, dropBars }) };
})();
window.Rap = Rap;

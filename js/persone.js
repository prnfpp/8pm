'use strict';
// ---------------------------------------------------------------- chi c'è davanti alla camera
// MediaPipe restituisce le persone in ordine sparso, a ogni fotogramma. Qui ognuna viene riconosciuta da un
// fotogramma all'altro, così il personaggio resta lo stesso: posto 0 = Otto, gli altri posti = i suoi amici.
// Con più persone MediaPipe non attenua il tremolio dei punti: lo si fa qui.
const Persone = (() => {
  const CONFIRM = 3;      // fotogrammi prima di credere a una persona nuova
  const NEWCOMER = 0.3;   // secondi prima di far entrare qualcun altro quando in scena c'è già una persona
  const VISIBLE = 0.6;    // secondi senza vederla prima di toglierla dalla scena
  const FORGET = 5;       // secondi prima di liberare il suo posto
  const REACH = 1.6;      // quanto può spostarsi tra due fotogrammi, in lunghezze del busto

  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  // posizione e grandezza si leggono dalle spalle, che si vedono anche da vicino; il busto conta solo se i fianchi si vedono
  // (di profilo le spalle si accorciano)
  function body(L) {
    const sh = mid(L[11], L[12]), hip = mid(L[23], L[24]), hips = L[23].v > 0.4 && L[24].v > 0.4;
    return { x: sh.x, y: sh.y, size: Math.max(0.02, hips ? Math.hypot(sh.x - hip.x, sh.y - hip.y) : 0, 1.3 * Math.hypot(L[11].x - L[12].x, L[11].y - L[12].y)) };
  }
  // dai punti di MediaPipe (0..1 su entrambi gli assi) a unità uguali in x e y (altezza = 1), nel verso in cui si vede il video
  function normalize(L, aspect, mirror) { return L.map(p => ({ x: (mirror ? 1 - p.x : p.x) * aspect, y: p.y, v: p.visibility === undefined ? 1 : p.visibility })); }

  function create(max = 4) {
    let tracks = [];
    // in quanti si balla: chi è di troppo esce subito
    function limit(n) { max = n; tracks = tracks.filter(k => k.slot < n); }
    const slotted = () => tracks.filter(k => k.slot >= 0);
    function update(list, t, locked = false) {
      // la stessa persona trovata due volte conta una volta
      // MediaPipe, da vicino e a mezzo busto, trova la stessa persona fino a quattro volte: spalle diverse ma stesso naso.
      // Tra i doppioni vale quello che somiglia di più a com'era la persona un attimo fa, altrimenti il più grande e più visibile.
      const all = list.map(L => {
        const b = body(L), near = tracks.filter(k => k.slot >= 0 && t - k.seen < 0.5).map(k => Math.hypot(k.b.x - b.x, k.b.y - b.y) / k.b.size + Math.abs(Math.log(k.b.size / b.size)));
        return { L, b, near: Math.min(9, ...near), big: b.size * L.slice(0, 17).reduce((s, p) => s + p.v, 0) };
      }).sort((a, b) => a.near - b.near || b.big - a.big);
      const one = max === 1, dets = [], gap = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
      for (const d of one ? all.slice(0, 1) : all) if (!dets.some(o => gap(o.b, d.b) < 0.35 * Math.min(o.b.size, d.b.size) || gap(o.L[0], d.L[0]) < 0.3 * Math.max(o.b.size, d.b.size))) dets.push(d);

      const pairs = [];
      for (const k of tracks) for (const d of dets) {
        const size = (k.b.size + d.b.size) / 2, dist = Math.hypot(k.b.x - d.b.x, k.b.y - d.b.y) / size;
        if (dist < REACH + Math.min(1, t - k.seen)) pairs.push({ k, d, cost: dist + Math.abs(Math.log(k.b.size / d.b.size)) + (k.slot < 0 ? 0.5 : 0) });
      }
      pairs.sort((a, b) => a.cost - b.cost);
      const usedK = new Set(), usedD = new Set();
      for (const { k, d } of pairs) {
        if (usedK.has(k) || usedD.has(d)) continue;
        usedK.add(k); usedD.add(d);
        const dt = Math.max(0.01, t - k.seen);
        // chi è fermo non trema, chi si muove in fretta non resta indietro
        k.L = dt > 0.4 ? d.L : d.L.map((p, i) => {
          const q = k.L[i], a = clamp(0.35 + 0.2 * Math.hypot(p.x - q.x, p.y - q.y) / k.b.size / dt, 0.35, 1);
          return { x: lerp(q.x, p.x, a), y: lerp(q.y, p.y, a), v: p.v };
        });
        // energia: quanto si muovono spalle e mani, in busti al secondo. Serve a far ballare le gambe che non si vedono.
        const b = body(k.L), hand = i => d.L[i].v > 0.4 ? Math.hypot(k.L[i].x - k.was[i].x, k.L[i].y - k.was[i].y) : 0;
        const e = (Math.hypot(b.x - k.b.x, b.y - k.b.y) * 2 + Math.max(hand(15), hand(16))) / b.size / dt;
        k.energy += (Math.min(e, 6) - k.energy) * (1 - Math.exp(-dt * 3)); k.was = k.L;
        k.b = b; k.seen = t; k.hits++;
      }
      for (const d of dets) if (!usedD.has(d)) tracks.push({ slot: -1, L: d.L, b: d.b, seen: t, born: t, hits: 1, hist: [], was: d.L, energy: 0 });

      for (const k of [...tracks]) {
        if (k.slot >= 0 || k.hits < CONFIRM) continue;
        // chi è uscito e rientra da un'altra parte ritrova il suo personaggio
        const lost = slotted().filter(o => t - o.seen > 0.3).sort((a, b) => Math.abs(Math.log(a.b.size / k.b.size)) - Math.abs(Math.log(b.b.size / k.b.size)))[0];
        if (lost) { k.slot = lost.slot; tracks = tracks.filter(o => o !== lost); continue; }
        if (t - k.born < NEWCOMER && visible(t).length) continue;
        for (let s = 0; s < max; s++) if (!tracks.some(o => o.slot === s)) { k.slot = s; break; }
      }
      tracks = tracks.filter(k => t - k.seen < (k.slot >= 0 ? FORGET : 0.3));
      // Otto non resta fuori: se il suo posto è libero passa a chi c'è (mai a metà di una registrazione)
      const left = slotted().sort((a, b) => a.slot - b.slot);
      if (!locked && left.length && left[0].slot !== 0) left[0].slot = 0;
      for (const k of left) if (k.seen === t) { k.hist.push(k.L); if (k.hist.length > 90) k.hist.shift(); }
      return visible(t);
    }
    function visible(t) { return slotted().filter(k => t - k.seen < VISIBLE).sort((a, b) => a.slot - b.slot); }
    return { update, visible, limit, reset() { tracks = []; } };
  }
  return { create, normalize, body };
})();
if (typeof module !== 'undefined') module.exports = Persone;

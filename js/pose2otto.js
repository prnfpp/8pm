'use strict';
// ---------------------------------------------------------------- dai punti del corpo alle pose di Otto
// Riceve i 33 punti di MediaPipe Pose passati da Persone.normalize (stessa unità in x e y, y verso il basso, v = visibilità)
// e restituisce la posa di Otto più vicina: braccia, gambe, busto, testa, spostamento.
// Le braccia si confrontano con le pose disegnate in ARMS (character.js), ricavandone gomito e mano:
// se si aggiunge una posa nuova in ARMS, qui viene riconosciuta senza toccare nulla.
const PoseMap = (() => {
  const LM = { nose: 0, lEar: 7, rEar: 8, lSh: 11, rSh: 12, lEl: 13, rEl: 14, lWr: 15, rWr: 16, lHip: 23, rHip: 24, lKnee: 25, rKnee: 26, lAnk: 27, rAnk: 28 };
  const SH = [10, 6];           // spalla del braccio "davanti" nel disegno di Otto
  const TORSO_PX = 6;           // lunghezza del busto di Otto in pixel

  // gomito e mano di ogni posa disegnata, x verso l'esterno e y verso l'alto
  function templates() {
    const out = {};
    for (const [name, rects] of Object.entries(ARMS)) {
      const far = (k) => {
        let best = null, bd = -1;
        for (const [x, y, w, h, c] of rects) if (c === k) for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
          const d = Math.hypot(px - SH[0], py - SH[1]); if (d > bd) { bd = d; best = [px, py]; }
        }
        return best;
      };
      const el = far('s') || SH, hand = far('k') || el;
      // tutto in unità di lunghezza del braccio: le braccia di Otto sono corte rispetto alle nostre
      const len = Math.max(1, Math.hypot(el[0] - SH[0], el[1] - SH[1]) + Math.hypot(hand[0] - el[0], hand[1] - el[1]));
      const v = p => [(p[0] - SH[0]) / len, -(p[1] - SH[1]) / len];
      out[name] = { el: v(el), hand: v(hand) };
    }
    return out;
  }
  let T = null;

  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  const seen = p => p.v === undefined || p.v > 0.4;     // fuori dall'inquadratura MediaPipe tira a indovinare
  const KEEP = 0.12;            // una posa nuova deve somigliare di più di così a quella di prima: evita lo sfarfallio

  function arm(sh, el, wr, outSign, prev) {
    if (!seen(el)) return { name: 'down', dist: 1 };
    if (!seen(wr)) wr = { x: 2 * el.x - sh.x, y: 2 * el.y - sh.y };      // mano fuori dal bordo: si allunga il braccio
    const len = Math.max(1e-3, Math.hypot(el.x - sh.x, el.y - sh.y) + Math.hypot(wr.x - el.x, wr.y - el.y));
    const v = p => [outSign * (p.x - sh.x) / len, -(p.y - sh.y) / len];
    const e = v(el), h = v(wr);
    let best = 'down', bd = 1e9;
    for (const [name, t] of Object.entries(T)) {
      const d = Math.hypot(h[0] - t.hand[0], h[1] - t.hand[1]) + 0.5 * Math.hypot(e[0] - t.el[0], e[1] - t.el[1]) - (name === prev ? KEEP : 0);
      if (d < bd) { bd = d; best = name; }
    }
    return { name: best, dist: Math.max(0, bd + (best === prev ? KEEP : 0)) };
  }

  // calib: misure "da fermo", stimate sulla registrazione (mediana): altezza dei fianchi, lunghezza delle gambe, centro
  function calibrate(frames) {
    const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] || 0; };
    const hipY = [], leg = [], cx = [], torso = [], shX = [], shY = [], shW = [], noY = [];
    for (const L of frames) {
      const hip = mid(L[LM.lHip], L[LM.rHip]), sh = mid(L[LM.lSh], L[LM.rSh]), ank = mid(L[LM.lAnk], L[LM.rAnk]);
      hipY.push(hip.y); leg.push(Math.max(1e-3, ank.y - hip.y)); cx.push(hip.x); torso.push(Math.max(1e-3, hip.y - sh.y));
      shX.push(sh.x); shY.push(sh.y); noY.push(L[LM.nose].y); shW.push(Math.max(1e-3, Math.hypot(L[LM.lSh].x - L[LM.rSh].x, L[LM.lSh].y - L[LM.rSh].y)));
    }
    return { hipY: med(hipY), leg: med(leg), cx: med(cx), torso: med(torso), shX: med(shX), shY: med(shY), shW: med(shW), noY: med(noY) };
  }

  // prev: la posa precedente, dal vivo; per le battute registrate non serve
  // groove = { half, energy }: a che mezzo battito siamo e quanto ci si muove; se i piedi non si vedono, le gambe vanno a tempo
  function toOtto(L, calib, prev, groove) {
    if (!T) T = templates();
    const lSh = L[LM.lSh], rSh = L[LM.rSh], lHip = L[LM.lHip], rHip = L[LM.rHip];
    const feet = seen(L[LM.lAnk]) && seen(L[LM.rAnk]) && seen(lHip) && seen(rHip);
    const torso = (!feet && calib.shW * 1.3) || calib.torso || Math.max(1e-3, mid(lHip, rHip).y - mid(lSh, rSh).y);
    // braccio "davanti" di Otto = quello a destra sullo schermo, "dietro" = quello a sinistra
    const left = lSh.x < rSh.x ? 'l' : 'r', right = left === 'l' ? 'r' : 'l';
    const P = s => ({ sh: L[LM[s + 'Sh']], el: L[LM[s + 'El']], wr: L[LM[s + 'Wr']] });
    const A = P(left), B = P(right);
    const back = arm(A.sh, A.el, A.wr, -1, prev && prev.a[0]), front = arm(B.sh, B.el, B.wr, 1, prev && prev.a[1]);

    // gambe
    const hip = mid(lHip, rHip), lA = L[LM.lAnk], rA = L[LM.rAnk], leg = calib.leg || 0.4;
    const hipW = Math.max(1e-3, Math.abs(lHip.x - rHip.x));
    // a mezzo busto su e giù si leggono da spalle e testa insieme: alzando le braccia salgono le spalle, ma non è un salto
    const dSh = mid(lSh, rSh).y - calib.shY, dNo = L[LM.nose].y - calib.noY, both = dSh * dNo <= 0 ? 0 : Math.abs(dSh) < Math.abs(dNo) ? dSh : dNo;
    const drop = feet ? (hip.y - calib.hipY) / leg : both / torso * 0.6;          // >0: fianchi più bassi del solito
    const lift = Math.abs(lA.y - rA.y) / leg;          // un piede alzato
    const width = Math.abs(lA.x - rA.x) / hipW;
    const crossed = (lA.x - rA.x) * (lHip.x - rHip.x) < 0;
    let l = 'stand';
    if (drop > 0.22) l = 'crouch';
    else if (drop < -0.12 && (!feet || lift < 0.12)) l = 'tuck';
    else if (!feet) l = !groove || groove.energy < 0.5 ? 'stand' : (groove.energy < 2 ? ['stand', 'wide'] : ['stand', 'kick', 'stand', 'wide'])[groove.half % (groove.energy < 2 ? 2 : 4)];
    else if (lift > 0.15) l = 'kick';
    else if (crossed) l = 'cross';
    else if (width > 1.9) l = 'wide';

    const pose = { a: [back.name, front.name], l };
    const dy = Math.round(clamp(drop * 10, 0, 3)); if (dy && l !== 'crouch') pose.dy = dy;
    if (l === 'tuck') pose.y = Math.round(clamp(-drop * 25, 2, 9));
    if (l === 'crouch') pose.dy = 3;
    // testa: inclinata se la linea delle orecchie è storta, giù se il naso scende verso le spalle
    const ears = [L[LM.lEar], L[LM.rEar]], roll = Math.atan2(ears[1].y - ears[0].y, Math.abs(ears[1].x - ears[0].x) + 1e-6);
    const nose = L[LM.nose], neck = (mid(lSh, rSh).y - nose.y) / torso;
    if (Math.abs(roll) > 0.3) pose.h = 'tilt'; else if (neck < 0.25) pose.h = 'down'; else if (neck > 0.6) pose.h = 'up';
    // spostamento laterale, in pixel di Otto (±5)
    const sx = Math.round(clamp((feet ? hip.x - calib.cx : mid(lSh, rSh).x - calib.shX) / torso * TORSO_PX, -5, 5));
    if (sx) pose.sx = sx;
    pose.conf = +(1 / (1 + back.dist + front.dist)).toFixed(2);
    return pose;
  }

  // un salto dura poco: chi resta più in alto si è alzato o avvicinato, e Otto torna con i piedi per terra
  function land(k, t) {
    if (!k.pose.y) { k.airT = 0; return; }
    k.airT = k.airT || t;
    if (t - k.airT > 0.6) { delete k.pose.y; k.pose.l = 'stand'; }
  }

  return { LM, toOtto, land, calibrate, templates: () => (T = T || templates()) };
})();
if (typeof module !== 'undefined') module.exports = PoseMap;

'use strict';
// ---------------------------------------------------------------- "che genere è?"
// Chi guarda corregge Otto (o gli dà ragione): la scena cambia subito e la scelta resta fino alla prossima canzone.
// Ogni scelta diventa un esempio per allenare i pesi: genere sentito, genere giusto e i 1.024 valori di YAMNet.
// Niente audio, e niente esce dal browser finché non si scarica il file. Lo legge tools/bench/generi/correzioni.js.
const Correzioni = (() => {
  const GENERI = [['elettronica', 'ELETTRONICA'], ['funk', 'FUNK / DISCO'], ['hiphop', 'RAP'], ['rock', 'ROCK'], ['pop', 'POP'], ['chill', 'LENTA'], ['classica', 'CLASSICA']];
  const KEY = '8pm-correzioni', STEP = 10, EACH = 12, MAX = 1000;      // un esempio ogni 10 s, 12 per scelta, 1000 in tutto (circa 1,6 MB)
  const HOLD = 360, SURE = 30, CLOSE = 12;                             // secondi: durata massima della scelta; prima di SURE un cambio di tempo non conta; il riquadro si chiude da solo
  const Q = 0.022328350692987442;                                      // il passo dei valori di YAMNet: un byte ciascuno
  const box = $('genere'), now = () => performance.now() / 1000;
  let list = [], cur = null, closeT = 0;
  try { list = JSON.parse(localStorage.getItem(KEY)) || []; if (!Array.isArray(list)) list = []; } catch (e) { list = []; }

  const name = g => (GENERI.find(x => x[0] === g) || [0, '?'])[1];
  // cosa direbbe Otto da solo, anche mentre vale una scelta a mano
  function heard() {
    const S = Ears.S; if (S.scene === 'teatro' && !Ears.forced()) return 'classica';
    if (!Ears.forced() && S.genre) return S.genre;
    const s = S.scores; return S.music != null && s ? Object.keys(s).reduce((a, b) => s[b] > s[a] ? b : a) : null;
  }
  function save() {
    if (list.length > MAX) list = list.slice(-MAX);
    try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; }   // memoria piena o bloccata
  }
  function sample() {
    const m = typeof Mente !== 'undefined' && Mente && Mente.last;
    if (!m || !m.mean || m.n < 8 || !/^(mic|screen)$/.test(Ears.S.mode)) return false;      // nei demo YAMNet non ascolta
    const prob = {}; for (const k in m.fine) prob[k] = +m.fine[k].toFixed(3);
    list.push({ canzone: cur.id, ora: new Date().toISOString(), scelto: cur.g, sentito: cur.was, prob, v: btoa(String.fromCharCode(...Array.from(m.mean, x => clamp(Math.round(x / Q), 0, 255)))) });
    cur.n++; cur.next = now() + STEP;
    return save();
  }
  function choose(g) {
    close();
    const was = heard(), ripensa = Ears.forced();
    if (!Ears.force(g)) return setStatus('Prima avvia l\'ascolto, poi dimmi che genere è.');
    if (Auto.pref !== 'auto') Auto.setPref('auto');      // con una vista fissa la scelta non si vedrebbe
    if (cur && ripensa) list = list.filter(x => x.canzone !== cur.id);      // ci ha ripensato, o ha toccato il tasto sbagliato: la scelta di prima non è un esempio
    cur = { id: Date.now(), g, was, at: now(), n: 0, next: 0 };
    const ok = sample();
    setStatus((was === g ? `Giusto: ${name(g)}.` : `Ok, è ${name(g)}.`) + (ok ? ' Me lo segno.' : cur.n ? ' Non riesco a salvarlo: la memoria del browser è piena o bloccata.' : ''));
  }
  function release(why) { cur = null; Ears.force(null); if (why) setStatus(why); }

  function button(label, cls, f) { const b = document.createElement('button'); b.textContent = label; b.className = cls; b.onclick = e => { e.stopPropagation(); f(); }; return b; }
  function open() {
    if (!Ears.S.running) return setStatus('Prima avvia l\'ascolto, poi dimmi che genere è.');
    const was = heard(), p = document.createElement('p'), grid = document.createElement('div'), row = document.createElement('div');
    p.textContent = Ears.forced() ? `Hai scelto ${name(Ears.forced())}.` : was ? `Otto sente ${name(was)}. Che genere è?` : 'Otto non ha ancora deciso. Che genere è?';
    grid.className = 'griglia'; row.className = 'row';
    grid.append(...GENERI.map(([g, l]) => button(l, g === (Ears.forced() || was) ? 'ora' : 'secondary', () => choose(g))));
    if (Ears.forced()) row.append(button('DECIDE OTTO', 'secondary', () => { close(); release('Ok, torno a decidere io.'); }));
    if (list.length) row.append(button(`SCARICA LE CORREZIONI (${new Set(list.map(x => x.canzone)).size})`, 'secondary', () => { close(); download(); }));
    row.append(button('CHIUDI', 'secondary', close));
    box.replaceChildren(p, grid, row); box.hidden = false; document.body.style.cursor = 'default'; closeT = now() + CLOSE;
  }
  function close() { box.hidden = true; document.body.style.cursor = ''; }
  function download() {
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify({ versione: 1, passo: Q, esempi: list })], { type: 'application/json' }));
    a.href = u; a.download = `8pm-correzioni-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000);
  }
  function tick() {
    if (!box.hidden && now() > closeT) close();
    if (!cur) return;
    if (!Ears.forced()) { cur = null; return; }          // silenzio, o ascolto riavviato: la canzone è finita
    if (now() - cur.at > HOLD) return release('Torno a decidere io il genere.');
    if (cur.n < EACH && now() >= cur.next && Ears.S.quietFor === 0) sample();
  }
  Ears.on('tempo', () => { if (cur && now() - cur.at > SURE) release('Nuova canzone: torno a decidere io il genere.'); });
  setInterval(tick, 500);
  $('btnGenre').onclick = open;
  $('game').addEventListener('click', open);
  box.onclick = e => { if (e.target === box) close(); };
  addEventListener('keydown', e => {
    if (/^(INPUT|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return;
    if (e.key === 'g' || e.key === 'G') box.hidden ? open() : close(); else if (e.key === 'Escape') close();
  });
  return { open, close, choose, release, tick, list: () => list };
})();

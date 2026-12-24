'use strict';
// ---------------------------------------------------------------- clock MIDI dalla console o dal programma del DJ
// 24 impulsi per battito danno il tempo esatto; Start (o Song Position) dice dov'è l'"uno".
// Senza Start l'aggancio aspetta il tasto 1 premuto sul primo battito della battuta.
// L'audio resta collegato: serve per sapere se c'è musica, per bassi, drop e intensità.
const Midi = (() => {
  const PPQ = 24, WIN = 48;
  let ticks = [], count = -1, running = true, aligned = false, last = -1e9, per = 0, at = 0, access = null, port = null;
  const now = () => performance.now();
  const receiving = () => now() - last < 500 && ticks.length >= PPQ;
  const on = () => receiving() && aligned && running;
  // ms dell'orologio della pagina <-> secondi dell'orologio audio
  const toAudio = ms => Ears.now() + (ms - now()) / 1000;

  // retta che passa meglio per gli ultimi 2 battiti di impulsi: toglie il tremolio del singolo messaggio
  function fit() {
    const n = ticks.length; let mx = (n - 1) / 2, my = 0, sxy = 0, sxx = 0;
    for (const t of ticks) my += t / n;
    for (let i = 0; i < n; i++) { sxy += (i - mx) * (ticks[i] - my); sxx += (i - mx) * (i - mx); }
    per = sxy / sxx; at = my + per * (n - 1 - mx);
  }
  function message(data, ms) {
    const st = data[0];
    if (st === 0xF8) {
      const gap = ms - last; last = ms; count++;
      // buco o cambio di tempo netto: si ricomincia a misurare
      if (ticks.length && (gap > 250 || (ticks.length > 6 && per && Math.abs((ms - ticks[0]) / (ticks.length * per) - 1) > 0.1))) ticks = [];
      ticks.push(ms); if (ticks.length > WIN) ticks.shift();
      if (ticks.length > 2) fit(); else at = ms;
    } else if (st === 0xFA) { count = -1; aligned = true; running = true; }
    else if (st === 0xFB) running = true;
    else if (st === 0xFC) running = false;
    else if (st === 0xF2) { count = (data[1] | data[2] << 7) * 6 - 1; aligned = true; }
  }
  // indice del battito più vicino a un istante audio, e istante di un battito
  const P = () => per * PPQ / 1000;
  const index = t => Math.round((t - toAudio(at)) / P() + count / PPQ);
  const time = i => toAudio(at) + (i - count / PPQ) * P();
  const src = {
    on, receiving, P, index,
    near: t => time(index(t)),
    beatAfter: t => { const i = index(t); return time(i) > t ? time(i) : time(i + 1); },
    // il battito toccato diventa l'"uno": si sposta il conteggio, non il tempo
    align(t) {
      // se i battiti sono già al loro posto ci si sposta di battiti interi: il dito non è preciso come il clock
      const k = aligned ? index(t) * PPQ : Math.round((t - toAudio(at)) * 1000 / per + count);
      count -= k; while (count < 0) count += 4 * PPQ; aligned = true;
    },
  };
  async function open() {
    if (!navigator.requestMIDIAccess) throw new Error('questo browser non supporta il MIDI: usa Chrome, Edge o Firefox su computer');
    access = access || await navigator.requestMIDIAccess();
    return [...access.inputs.values()];
  }
  function listen(p) {
    if (port) port.onmidimessage = null;
    port = p; ticks = []; count = -1; aligned = false; running = true; last = -1e9; per = 0;
    if (p) p.onmidimessage = e => message(e.data, e.timeStamp || now());
    Ears.sync(p ? src : null);
  }
  return { open, listen, message, src, state: () => ({ port: port && port.name, receiving: receiving(), aligned, running, bpm: per ? 60 / P() : 0 }), changes: f => { if (access) access.onstatechange = f; } };
})();

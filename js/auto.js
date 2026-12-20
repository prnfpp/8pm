'use strict';
// ---------------------------------------------------------------- regia automatica della cornice
// Tre viste: orologio (standby), avventura, palco.
// - Niente musica: orologio a sabbia.
// - Avventura quando Otto "sta capendo": la musica è appena partita, è cambiata canzone o tempo,
//   c'è una pausa, sta cercando il riff, c'è un build-up o un break e aspetta il drop.
// - Palco nel resto del tempo, al massimo 60 secondi di fila; poi un giro di avventura e si torna sul palco.
const Auto = {
  pref: 'auto',                 // auto | stage | adventure | clock (gli ultimi tre sono manuali)
  view: 'clock', since: 0, reason: 'standby',
  loudAcc: 0, lockedT: 0, hold: false, lockT: 0, foundRiff: false, searchUntil: 0, coolUntil: 0,

  // soglie, in secondi
  WAKE: 3,          // suono quasi continuo per svegliarsi dall'orologio
  STANDBY: 20,      // silenzio prima di tornare all'orologio
  NOT_MUSIC: 30,    // 30 s senza un ritmo agganciato: era voce o rumore, si torna all'orologio
  PAUSE: 1,         // un buco di silenzio più lungo di così è una pausa
  STAGE_MAX: 60,    // palco al massimo 60 s di fila
  COOL: 20,         // poi almeno 20 s di avventura
  DWELL: 6,         // ogni vista resta almeno 6 s, per non sfarfallare
  RIFF_BARS: 24,    // se in 24 battute non trova un riff, va sul palco lo stesso

  now() { return performance.now() / 1000; },
  P() { return Ears.S.locked ? Ears.S.P : 0.5; },

  show(view, reason) {
    if (view === this.view) { this.reason = reason; return; }
    const was = this.view;
    this.view = view; this.since = this.now(); this.reason = reason;
    if (view === 'clock') Hourglass.reset();
    else if (was === 'clock' || (view === 'stage') !== Stage.on) setMode(view === 'stage');
    this.label();
    Ears.LOG.push({ ev: 'view', view, reason, t: +Ears.vtime().toFixed(2) });
  },

  setPref(p) {
    this.pref = p;
    if (p === 'auto') { this.coolUntil = 0; this.searchUntil = 0; }
    else this.show(p, 'manuale');
    this.label();
  },
  cycle() { const o = ['auto', 'stage', 'adventure', 'clock']; this.setPref(o[(o.indexOf(this.pref) + 1) % o.length]); },
  label() {
    const n = { stage: 'PALCO', adventure: 'AVVENTURA', clock: 'OROLOGIO' };
    $('btnMode').textContent = this.pref === 'auto' ? `AUTO: ${n[this.view]}` : `MODALITÀ: ${n[this.pref]}`;
  },

  tick(dt) {
    if (this.pref !== 'auto') return;
    const S = Ears.S, t = this.now();
    if (!S.running) return this.show('clock', 'microfono spento');

    if (this.view === 'clock') {
      this.loudAcc = S.quietFor === 0 ? this.loudAcc + dt : Math.max(0, this.loudAcc - 2 * dt);
      // dopo un "non è musica" il solo rumore non basta più: serve un ritmo agganciato (o prima un silenzio)
      if (this.loudAcc > this.WAKE && (!this.hold || S.locked)) {
        this.loudAcc = 0; this.lockedT = t; this.hold = false; this.foundRiff = false;
        this.show('adventure', 'inizio musica');
      }
      return;
    }
    if (S.quietFor > this.STANDBY) return this.show('clock', 'silenzio');
    if (S.locked) this.lockedT = t;
    if (t - this.lockedT > this.NOT_MUSIC) { this.hold = true; return this.show('clock', 'non è musica'); }

    // palco al massimo 60 s di fila
    // (se è appena arrivato un drop si aspetta che finisca: tagliarlo a metà è il momento peggiore)
    if (this.view === 'stage' && t - this.since > this.STAGE_MAX && Stage.bar >= Stage.dropUntil) { this.coolUntil = t + this.COOL; return this.show('adventure', 'pausa dal palco'); }

    let want = 'stage', why = 'groove';
    if (!S.locked) { want = 'adventure'; why = 'cerca il tempo'; }
    else if (S.quietFor > this.PAUSE) { want = 'adventure'; why = 'pausa'; }
    else if (t < this.searchUntil) { want = 'adventure'; why = 'cambio canzone/tempo'; }
    else if (S.building || S.breakdown) { want = 'adventure'; why = 'aspetta il drop'; }
    else if (!this.foundRiff && t - this.lockT < this.RIFF_BARS * 4 * this.P()) { want = 'adventure'; why = 'cerca il riff'; }
    else if (t < this.coolUntil) { want = 'adventure'; why = 'pausa dal palco'; }

    if (want !== this.view && t - this.since < this.DWELL) return;
    this.show(want, why);
  },

  // eventi dell'analisi
  onLock() { this.lockT = this.now(); this.foundRiff = false; },
  onTempo() { const t = this.now(); this.lockT = t; this.foundRiff = false; this.searchUntil = t + 8 * 4 * this.P(); },
  onGenre(first) { if (first) return; const t = this.now(); this.foundRiff = false; this.lockT = t; this.searchUntil = t + 15; },
  onRiff() { this.foundRiff = true; },
  onSilence() { this.foundRiff = false; this.hold = false; },
  onDrop(src) {
    // il drop è il momento del palco: si entra subito, senza aspettare
    this.foundRiff = true; this.searchUntil = 0; this.coolUntil = 0;
    if (this.pref !== 'auto' || this.view === 'clock') return;
    if (this.view !== 'stage') { this.show('stage', 'drop'); Stage.drop(src); }
  },
};

{
  let genreSeen = false;
  Ears.on('lock', () => Auto.onLock());
  Ears.on('tempo', () => Auto.onTempo());
  Ears.on('genre', () => { Auto.onGenre(!genreSeen); genreSeen = true; });
  Ears.on('riff', () => Auto.onRiff());
  Ears.on('return', () => Auto.onRiff());
  Ears.on('surge', () => Auto.onRiff());
  Ears.on('silence', () => { Auto.onSilence(); genreSeen = false; });
  Ears.on('drop', d => Auto.onDrop(d.fast ? 'veloce' : 'analisi'));
}
Auto.label();

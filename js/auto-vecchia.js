'use strict';
// ---------------------------------------------------------------- regia automatica della cornice
// Quattro viste: orologio (standby), avventura, palco, teatro (la classica: Otto dirige, js/teatro.js).
// - Niente musica: orologio. Si sveglia quando YAMNet riconosce la musica (anche senza cassa) o quando l'analisi
//   aggancia un ritmo che per YAMNet può essere musica: voce e brusio non bastano. Senza YAMNet conta solo il ritmo.
// - Avventura quando Otto "sta capendo": la musica è appena partita, è cambiata canzone o tempo,
//   c'è una pausa, sta cercando il riff, c'è un build-up o un break e aspetta il drop.
// - Palco nel resto del tempo, al massimo 60 secondi di fila; poi un giro di avventura e si torna sul palco.
const Auto = {
  pref: 'auto',                 // auto | stage | adventure | theatre | clock (gli ultimi quattro sono manuali)
  view: 'clock', since: 0, reason: 'standby',
  lockedT: 0, lockT: 0, foundRiff: false, searchUntil: 0, coolUntil: 0,

  // soglie, in secondi
  STANDBY: 20,      // silenzio prima di tornare all'orologio
  NOT_MUSIC: 30,    // 30 s senza un ritmo che si ripete: era voce o rumore, si torna all'orologio
  PAUSE: 1,         // un buco di silenzio più lungo di così è una pausa
  STAGE_MAX: 60,    // palco al massimo 60 s di fila
  COOL: 20,         // poi almeno 20 s di avventura
  DWELL: 6,         // ogni vista resta almeno 6 s, per non sfarfallare
  RIFF_BARS: 24,    // se in 24 battute non trova un riff, va sul palco lo stesso

  now() { return performance.now() / 1000; },
  // un ritmo agganciato non vale se YAMNet è sicuro che non sia musica (una voce con pause regolari)
  heard() { const S = Ears.S; return !!S.isMusic || (S.locked && S.musical && (S.music == null || S.music > 0.2)); },
  P() { return Ears.S.locked ? Ears.S.P : 0.5; },

  show(view, reason) {
    if (view === this.view) { this.reason = reason; return; }
    const was = this.view;
    this.view = view; this.since = this.now(); this.reason = reason;
    if (view === 'clock') Hourglass.reset();
    else if (view === 'theatre') { Stage.on = false; Teatro.enter(); }
    else if (was === 'clock' || was === 'theatre' || (view === 'stage') !== Stage.on) setMode(view === 'stage');
    this.label();
    Ears.LOG.push({ ev: 'view', view, reason, t: +Ears.vtime().toFixed(2) });
  },

  setPref(p) {
    this.pref = p;
    if (p === 'auto') { this.coolUntil = 0; this.searchUntil = 0; }
    else this.show(p, 'manuale');
    this.label();
  },
  cycle() { const o = ['auto', 'stage', 'adventure', 'theatre', 'clock']; this.setPref(o[(o.indexOf(this.pref) + 1) % o.length]); },
  label() {
    $('clockLogo').hidden = this.view !== 'clock';
    const n = { stage: 'PALCO', adventure: 'AVVENTURA', theatre: 'TEATRO', clock: 'OROLOGIO' };
    $('btnMode').textContent = this.pref === 'auto' ? `AUTO: ${n[this.view]}` : `MODALITÀ: ${n[this.pref]}`;
  },

  tick(dt) {
    if (this.pref !== 'auto') return;
    const S = Ears.S, t = this.now();
    if (!S.running) return this.show('clock', 'microfono spento');

    if (this.view === 'clock') {
      // YAMNet ci mette circa 8 s; il ritmo 6-12 s, di più con poca cassa. Chi parla non lo sveglia
      if (this.heard() && S.quietFor === 0) {
        this.lockedT = t; this.foundRiff = false;
        this.show('adventure', 'inizio musica');
      }
      return;
    }
    if (S.quietFor > this.STANDBY) return this.show('clock', 'silenzio');
    // l'aggancio da solo non basta: se era una voce, dopo un po' il ritmo non si ripete più
    if (this.heard()) this.lockedT = t;
    if (t - this.lockedT > this.NOT_MUSIC) return this.show('clock', 'non è musica');

    // teatro: ci si entra quando YAMNet è sicuro che sia classica. Tra un pezzo e l'altro si resta (inchino e applausi);
    // si esce quando la musica che suona è di sicuro un'altra cosa
    if (S.scene === 'teatro') return this.show('theatre', 'classica');
    if (this.view === 'theatre' && (S.quietFor > 0 || !S.genre || !this.heard())) return;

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
  onSilence() { this.foundRiff = false; },
  onDrop(src) {
    // il drop è il momento del palco: si entra subito, senza aspettare
    this.foundRiff = true;
    if (sober()) return;          // un lento non ha drop: è un contrabbasso che rientra
    this.searchUntil = 0; this.coolUntil = 0;
    if (this.pref !== 'auto' || this.view === 'clock' || this.view === 'theatre') return;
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

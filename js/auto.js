'use strict';
// ---------------------------------------------------------------- regia automatica della cornice
// Sei viste: orologio (standby), avventura, palco, teatro (la classica: Otto dirige, js/teatro.js), club (l'elettronica, js/club.js), rap (js/rap.js).
// - Niente musica: orologio. Si sveglia quando YAMNet riconosce la musica (anche senza cassa) o quando l'analisi
//   aggancia un ritmo che per YAMNet può essere musica: voce e brusio non bastano. Senza YAMNet conta solo il ritmo.
// - Avventura all'inizio, mentre cerca tempo e riff. Poi il palco: build-up, break e drop si vedono tutti lì.
// - Dopo 60 secondi di palco, o quando cambia canzone, un'uscita intera: un viaggio che arriva o una passeggiata con un amico.
// - Un drop durante l'uscita non aspetta: Otto atterra subito sul palco, nel mondo dove stava andando.
// La regia di prima è in js/auto-vecchia.js e si prova con ?regia=vecchia: si può cancellare quando non serve più il confronto.
const Auto = {
  pref: 'auto',                 // auto | stage | adventure | theatre | club | rap | clock (tutti tranne auto sono manuali)
  view: 'clock', since: 0, reason: 'standby',
  lockedT: 0, lockT: 0, foundRiff: false, changeUntil: 0, coolUntil: 0, waitT: 0, friend: false, outings: 0, rapUntil: 0,
  fullTrips: true,              // i viaggi li decide la regia (js/director.js)

  // soglie, in secondi
  STANDBY: 20,      // silenzio prima di tornare all'orologio
  NOT_MUSIC: 30,    // 30 s senza un ritmo che si ripete: era voce o rumore, si torna all'orologio
  STAGE_MAX: 60,    // palco al massimo 60 s di fila
  STAGE_MIN: 20,    // e almeno 20 s prima di uscire per un cambio di canzone: i generi incerti non devono far ballare le viste
  COOL: 14,         // un'uscita dura almeno 14 s; il viaggio di più, finché arriva
  WAIT_MAX: 45,     // rete di sicurezza: oltre, si torna sul palco comunque
  DWELL: 6,         // ogni vista resta almeno 6 s, per non sfarfallare
  RAP_BREAK: 60,    // quanto dura la pausa dal video rap
  RIFF_BARS: 24,    // se in 24 battute non trova un riff, va sul palco lo stesso

  now() { return performance.now() / 1000; },
  // un ritmo agganciato non vale se YAMNet è sicuro che non sia musica (una voce con pause regolari)
  heard() { const S = Ears.S; return !!S.isMusic || (S.locked && S.musical && (S.music == null || S.music > 0.2)); },
  P() { return Ears.S.locked ? Ears.S.P : 0.5; },

  show(view, reason) {
    if (view === this.view) { this.reason = reason; return; }
    const was = this.view;
    this.view = view; this.since = this.now(); this.reason = reason; this.waitT = 0; this.friend = false;
    if (view === 'clock') Hourglass.reset();
    else if (view === 'theatre') { Stage.on = false; Teatro.enter(); }
    else if (view === 'club') { setMode(false); Club.enter(); }
    else if (view === 'rap') { setMode(false); Rap.enter(); }
    else if (was === 'clock' || was === 'theatre' || was === 'club' || was === 'rap' || (view === 'stage') !== Stage.on) setMode(view === 'stage');
    this.label();
    Ears.LOG.push({ ev: 'view', view, reason, t: +Ears.vtime().toFixed(2) });
  },

  setPref(p) {
    this.pref = p;
    if (p === 'auto') { this.coolUntil = 0; this.changeUntil = 0; }
    else this.show(p, 'manuale');
    this.label();
  },
  cycle() { const o = ['auto', 'stage', 'adventure', 'theatre', 'club', 'rap', 'clock']; this.setPref(o[(o.indexOf(this.pref) + 1) % o.length]); },
  label() {
    $('clockLogo').hidden = this.view !== 'clock';
    const n = { stage: 'PALCO', adventure: 'AVVENTURA', theatre: 'TEATRO', club: 'CLUB', rap: 'RAP', clock: 'OROLOGIO' };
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

    // rap: decide YAMNet, perché il genere dedotto dal solo ritmo scambia spesso la techno per rap (nei demo YAMNet non c'è: la scena è scritta nel brano, js/demo.js).
    // Come nel club, si resta tra un brano e l'altro e si esce quando il genere diventa un altro
    if (S.scene === 'rap' && this.heard()) {
      // un album intero nel video stanca: ogni 3 canzoni circa un minuto di palco a New York, dove balla Kay
      if (this.view === 'rap' && Rap.pausa()) { this.rapUntil = t + this.RAP_BREAK; this.show('stage', 'pausa dal video'); Stage.cut(true, 'newyork'); return; }
      if (this.view === 'stage' && this.rapUntil && (t < this.rapUntil || Stage.bar < Stage.dropUntil)) return;
      this.rapUntil = 0; return this.show('rap', 'rap');
    }
    if (this.view === 'rap' && (S.quietFor > 0 || !S.genre || S.genre === 'hiphop' || !this.heard())) return;

    // club: l'elettronica sta tutta qui, anche senza un tempo sicuro, perché la scena non balla sul battito.
    // Si esce quando il genere diventa un altro; tra un brano e l'altro il genere manca per qualche secondo, e si resta
    if (S.genre === 'elettronica' && this.heard()) return this.show('club', 'elettronica');
    if (this.view === 'club' && (S.quietFor > 0 || !S.genre || S.genre === 'elettronica' || !this.heard())) return;

    const age = t - this.since;
    if (this.view === 'stage') {
      if (!S.locked) { if (age > this.DWELL) this.show('adventure', 'cerca il tempo'); return; }
      // drop, build-up e break si vivono qui: niente li interrompe
      if (Stage.bar < Stage.dropUntil || S.building || S.breakdown) return;
      if (age > this.STAGE_MAX) this.outing('pausa dal palco');
      else if (t < this.changeUntil && age > this.STAGE_MIN) this.outing('cambio canzone/tempo');
      return;
    }
    let why = null;
    if (!S.locked) why = 'cerca il tempo';
    else if (!this.foundRiff && t - this.lockT < this.RIFF_BARS * 4 * this.P()) why = 'cerca il riff';
    // agganciato il tempo il palco è vicino: non è il momento di partire per un viaggio
    if (S.locked && why) Director.chapterStart = Director.now();
    if (why) { this.waitT = 0; this.show('adventure', why); return; }
    if (this.view === 'adventure') {
      // Otto sa già cosa suona, ma prima finisce quello che sta facendo
      if (!this.waitT) this.waitT = t;
      if ((this.busy() || t < this.coolUntil) && t - this.waitT < this.WAIT_MAX) return;
      if (age < this.DWELL) return;
    }
    this.show('stage', 'groove');
  },

  // viaggio, balletto o passeggiata con un amico in corso: chi parte, arriva
  busy() { return !!(Director.trans || Director.dance || Director.pending || (this.friend && Friends.cur)); },
  // uscita dal palco: una volta un viaggio intero, una volta una passeggiata con l'amico del posto
  outing(reason) {
    this.show('adventure', reason);
    this.coolUntil = this.now() + this.COOL; this.changeUntil = 0;
    Director.chapterStart = Director.now();      // la passeggiata non deve trasformarsi in un viaggio
    this.friend = this.outings++ % 2 === 1;
    if (this.friend) { Friends.meet(pick(castOf(Director.world))); Friends.cur.endBar = Director.bar + Director.barsFor(this.COOL); }
    else Director.depart();
  },
  // un evento, un solo effetto: se sta per salire sul palco, il riff non fa partire anche un balletto
  goingToStage() { return this.pref === 'auto' && this.view === 'adventure' && Ears.S.locked && !this.busy() && this.now() >= this.coolUntil; },
  takesDrop() { return this.pref === 'auto' && this.view === 'adventure' && !sober(); },

  // eventi dell'analisi
  onLock() { this.lockT = this.now(); this.foundRiff = false; },
  onTempo() { this.changeUntil = this.now() + 15; },
  onGenre(first) { if (!first) this.changeUntil = this.now() + 15; },
  onRiff() { this.foundRiff = true; },
  onSilence() { this.foundRiff = false; },
  onDrop(src) {
    // il drop è il momento del palco: si entra subito, senza aspettare
    this.foundRiff = true;
    if (sober() && src !== 'manuale') return;          // un lento non ha drop: è un contrabbasso che rientra
    this.changeUntil = 0; this.coolUntil = 0;
    if (this.pref !== 'auto' || this.view === 'clock' || this.view === 'theatre' || this.view === 'club' || this.view === 'rap') return;
    if (this.view !== 'stage') { const dest = Director.trans && Director.trans.dest; this.show('stage', 'drop'); Stage.drop(src, dest); }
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

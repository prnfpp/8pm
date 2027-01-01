'use strict';
// ---------------------------------------------------------------- "orecchie": analisi audio
// Un AudioWorklet misura l'energia di 5 bande ogni 10 ms con l'orologio audio (non dipende dai frame).
// Da lì: tempo (autocorrelazione su cassa/rullante/charleston, senza la banda della voce),
// fase del battito, battute, drop, riff/ritornelli e genere.
const WORKLET_SRC = `
class PGBands extends AudioWorkletProcessor {
  constructor(o){ super(); this.pcm=o&&o.processorOptions&&o.processorOptions.pcm?new Float32Array(4096):null; this.pn=0; this.hop=Math.round(sampleRate*0.01); this.n=0; this.acc=new Float64Array(5); this.x=new Float32Array(this.hop); }
  process(inputs){
    const chs=[]; let len=128;
    for(let b=0;b<5;b++){ const inp=inputs[b]; chs[b]=inp&&inp[0]; if(chs[b]) len=chs[b].length; }
    // suono grezzo per YAMNet (js/mente.js), solo se qualcuno lo ascolta
    if(this.pcm&&chs[0]) for(let i=0;i<len;i++){ this.pcm[this.pn++]=chs[0][i]; if(this.pn===4096){ this.port.postMessage({pcm:this.pcm.slice()}); this.pn=0; } }
    for(let i=0;i<len;i++){
      this.x[this.n]=chs[0]?chs[0][i]:0;
      for(let b=0;b<5;b++){ const c=chs[b]; if(c){ const v=c[i]; this.acc[b]+=v*v; } }
      if(++this.n>=this.hop){ const e=new Array(5); for(let b=0;b<5;b++) e[b]=Math.sqrt(this.acc[b]/this.n); this.port.postMessage({t:currentTime+(i+1)/sampleRate, e, x:this.x.slice()}); this.acc.fill(0); this.n=0; }
    }
    return true;
  }
}
registerProcessor('pg-bands', PGBands);`;

const Ears = (() => {
  const N = 1400;              // 14 s di inviluppo a 100 Hz
  const GATE = 0.004;          // sotto questo livello (dopo la sensibilità) è sempre silenzio
  const QUIET = 0.15;          // ...e anche sotto il 15% (-16 dB) del livello della musica: il brusio della stanza non è musica
  // quanto deve ripetersi il suono (periodicità generale, o quella di rullante e charleston) perché sia musica.
  // Tarate con tools/bench/brusio.js e GTZAN: alzare MUSICAL lascia fuori più voci ma anche più blues e rock.
  const MUSICAL = 0.13;        // per agganciare
  // la musica coperta dal brusio si ripete meno ma tiene il tempo, le voci no: con lo stesso BPM per STEADY stime
  // di fila (una al secondo) basta STEADY_MUSICAL (tools/bench/festa.js e brusio.js)
  const STEADY = 9, STEADY_MUSICAL = 0.09;
  // volume automatico del microfono: senza, un Mac o un telefono che sentono piano restano sotto GATE.
  // Alza solo mentre cerca il ritmo: agganciato, il livello resta fermo e pause e finali si riconoscono come prima.
  const AUTO_MAX = 8;          // al massimo +18 dB, per non svegliarsi con il fruscio della stanza
  const AUTO_LEVEL = 0.03;     // livello a cui portare il suono, prima della sensibilità
  const STILL_MUSICAL = 0.08;  // per restare "musica" dopo l'aggancio: sotto, per la regia era un falso aggancio
  const S = {
    running: false, mode: null, sens: 2, bpm: 0, locked: false, musical: false, conf: 0, beat: 0, inBar: 0, bar: 0,
    genre: null, rms: 0, intensity: 0.5, eq: new Float32Array(16), repStreak: 0, rep: null, quietFor: 0,
    scores: null, feat: null, lastBeatT: 0, nextBeatT: 0, P: 0.5, building: false, breakdown: false, breakBeats: 0, breakStart: -1, refBass: 0,
    lead: 0,                     // anticipo delle immagini in secondi, per schermi e proiettori in ritardo
    deadFor: 0, device: '',      // secondi di silenzio digitale (microfono muto o bloccato), nome del microfono in uso
    music: null, isMusic: false, // da YAMNet (js/mente.js): quanto sembra musica (null: non disponibile), e se lo è di sicuro
    scene: null, waltz: false,   // sempre da YAMNet: 'teatro' per la classica, 'rap' per il rap; e se il ritmo è in 3/4
  };
  // parametri tarati sul banco di prova (tools/bench)
  const TUNE = { neural: true, learned: true, center: 108, width: 0.9, h2: 0.5, h4: 0, hh: 0, decay: 0.9, margin: 0.5, voiceGate: true, hit: 0.6, clap: 1.5, half: 1.15 };   // voiceGate: false dove si sa già che c'è musica (scuola)
  const LOG = [];
  const handlers = {};
  const on = (ev, fn) => (handlers[ev] = handlers[ev] || []).push(fn);
  function emit(ev, data) {
    if (ev !== 'onset' && ev !== 'beat' && ev !== 'bar' && ev !== 'rec' && ev !== 'ac' && ev !== 'est' && ev !== 'pcm') LOG.push(Object.assign({ ev, t: ctx ? +ctx.currentTime.toFixed(2) : 0, beat: S.beat, bar: S.bar }, data || {}));
    if (LOG.length > 400) LOG.shift();
    (handlers[ev] || []).forEach(f => f(data || {}));
  }

  let ctx = null, input = null, analyser = null, node = null, stream = null, srcNode = null, demo = null;
  let fd = null, binHz = 0, chMap = null, chLo = 0, chHi = 0, eqMap = null, flLo = 0, flHi = 0;
  // anelli dell'inviluppo
  const tnov = new Float32Array(N), lowN = new Float32Array(N), snN = new Float32Array(N), midN = new Float32Array(N), hiN = new Float32Array(N), punch = new Float32Array(N);
  const eR = [0, 1, 2, 3, 4].map(() => new Float32Array(N)); const tR = new Float64Array(N);
  let w = 0, filled = 0, hops = 0, ref = 0, lvl = 0;   // ref: livello medio della musica (media lenta, ~20 s)
  let neuro = null, track = null, slow = 0, hopT = 0;   // rete neurale: calcolo, inseguitore del tempo, livello medio
  let pend = [], mq = 0, dis = 0, qH = 0, nq = 0, classic = false;                // battiti da confrontare con la rete, qualità media, disaccordo
  let ext = null, hand = false, todo = [];              // clock MIDI, "uno" dato a mano, battiti da analizzare
  let auto = 1, env = 0;       // volume automatico e picco recente del livello
  const prevC = new Float32Array(5), prevE = [0, 0];
  const od = [0, 1, 2, 3, 4].map(() => ({ m: 0, v: 0.01, last: -1, hit: false }));
  const counts = { voc: 0, hat: 0, all: 0 }; const rates = { voc: 0, hat: 0, all: 0 };
  // tempo e orologio
  let cand = 0, candN = 0, mConf = 0, mBeat = 0, disagree = 0, lastB = 0, steady = 0, lastEst = 0, P = 0.5, next = 0, bigErr = 0, prevBeatT = 0;
  // battiti, battute
  let beats = [], bars = [], curChroma = new Float32Array(12), barOffset = 0;
  let simM = 0.5, simV = 0.03, lastChangeBar = -99, lastDropBeat = -999, lastSurgeBar = -99, lastReturnBar = -99, lastBuildBar = -99, bassBack = 0;
  // caratteristiche per il genere
  const F = {};
  let pendDrop = null;
  let loudTime = 0, musicRun = 0, songActive = false, genreLead = null, genreLeadSince = 0;
  let heardAt = -99;           // ultimo giudizio di YAMNet

  function resetFeatures() { Object.assign(F, { sub: 0.35, high: 0.03, ff: 0.5, voc: 0.8, hatPB: 1, flat: 0.2, rate: 2, kickMax: 0.05, hitE: 0 }); }
  resetFeatures();

  let manual = null;      // genere scelto a mano (js/correzioni.js): vale fino al silenzio o finché non lo si toglie
  const SCENE_OF = { hiphop: 'rap', classica: 'teatro' };
  function resetSong() {
    manual = null;
    S.bpm = 0; S.locked = false; S.musical = false; S.conf = 0; S.repStreak = 0; S.genre = null; S.music = null; S.isMusic = false; S.scene = null; S.waltz = false; heardAt = -99; S.building = false; S.breakdown = false; S.breakBeats = 0; S.refBass = 0; pendDrop = null;
    cand = 0; candN = 0; mConf = 0; mBeat = 0; disagree = 0; lastB = 0; steady = 0; beats = []; bars = []; filled = 0; loudTime = 0; genreLead = null;
    simM = 0.5; simV = 0.03; barOffset = 0; downAcc = [0, 0, 0, 0]; prevBeatT = 0; resetFeatures();
    pend = []; todo = []; mq = 0; nq = 0; qH = 0; dis = 0; classic = false; hand = false; if (track) track.reset();
    rates.voc = 0; rates.hat = 0; rates.all = 0;
  }

  // microfono senza filtri per la voce; se il browser rifiuta queste richieste (non il permesso), va bene il microfono com'è
  async function openMic(id) {
    if (!navigator.mediaDevices) throw new Error('questo browser non dà accesso al microfono: serve https e un browser aggiornato');
    const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    if (id) audio.deviceId = { ideal: id };
    try { return await navigator.mediaDevices.getUserMedia({ audio }); }
    catch (e) {
      if (e.name === 'NotAllowedError' || e.name === 'NotFoundError') throw e;
      console.warn('microfono senza filtri rifiutato, si prova quello normale:', e);
      return navigator.mediaDevices.getUserMedia({ audio: true });
    }
  }

  async function start(mode, demoName) {
    stop();
    const c = ctx = new (window.AudioContext || window.webkitAudioContext)();
    // se nel frattempo è partito un altro avvio (es. la cornice riprova dopo un tocco), questo si ferma qui
    const live = () => { if (ctx !== c) { const e = new Error('avvio sostituito'); e.superseded = true; throw e; } };
    try {
      input = ctx.createGain(); input.gain.value = mode === 'mic' ? S.sens : 1;
      input.channelCount = 1; input.channelCountMode = 'explicit';   // mono: se il suono arriva solo sul canale destro si sente lo stesso
      analyser = ctx.createAnalyser(); analyser.fftSize = 4096; analyser.smoothingTimeConstant = 0.25;
      input.connect(analyser);
      // rete neurale (js/neuro.js): se il file dei pesi non arriva in 4 s si usa l'analisi senza rete
      if (TUNE.neural && typeof Neuro !== 'undefined') await Promise.race([Neuro.load(), new Promise(r => setTimeout(r, 4000))]).catch(e => console.warn('senza rete neurale:', e));
      live();
      const net = TUNE.neural && typeof Neuro !== 'undefined' && Neuro.ready();
      neuro = net ? Neuro.create(ctx.sampleRate, onAct) : null; track = net ? Neuro.tracker() : null; slow = 0;
      const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'application/javascript' }));
      await ctx.audioWorklet.addModule(url); live();
      node = new AudioWorkletNode(ctx, 'pg-bands', { numberOfInputs: 5, numberOfOutputs: 1, outputChannelCount: [1],
        processorOptions: { pcm: !!handlers.pcm && (mode === 'mic' || mode === 'screen') } });   // i demo sintetici restano alle regole tarate su di loro
      const mute = ctx.createGain(); mute.gain.value = 0; node.connect(mute).connect(ctx.destination);
      const mk = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
      const chains = [[], [mk('lowpass', 150, 0.7), mk('lowpass', 150, 0.7)], [mk('bandpass', 250, 0.9)], [mk('bandpass', 1400, 0.7)], [mk('highpass', 5000, 0.7)]];
      chains.forEach((ch, b) => { let prev = input; for (const f of ch) { prev.connect(f); prev = f; } prev.connect(node, 0, b); });
      node.port.onmessage = ev => { if (ev.data.pcm) emit('pcm', { x: ev.data.pcm, sr: c.sampleRate }); else onHop(ev.data.t, ev.data.e, ev.data.x); };
      fd = new Float32Array(analyser.frequencyBinCount); binHz = ctx.sampleRate / analyser.fftSize;
      chLo = Math.ceil(110 / binHz); chHi = Math.floor(2000 / binHz); chMap = new Int8Array(chHi + 1);
      for (let i = chLo; i <= chHi; i++) { const midi = 69 + 12 * Math.log2(i * binHz / 440); chMap[i] = ((Math.round(midi) % 12) + 12) % 12; }
      eqMap = new Int8Array(fd.length);
      for (let i = 0; i < fd.length; i++) { const f = i * binHz; eqMap[i] = (f < 40 || f > 12000) ? -1 : clamp(Math.floor(Math.log(f / 40) / Math.log(300) * 16), 0, 15); }
      flLo = Math.ceil(1000 / binHz); flHi = Math.floor(6000 / binHz);
      if (mode === 'mic') {
        const st = await openMic(demoName);
        if (ctx !== c) st.getTracks().forEach(t => t.stop());
        live(); stream = st;
        const tr = st.getAudioTracks()[0]; S.device = tr.label || '';
        // microfono staccato o preso da un'altra app
        tr.addEventListener('ended', () => { if (stream === st) { stop(); emit('ended', { mic: true }); } });
        srcNode = ctx.createMediaStreamSource(stream); srcNode.connect(input);     // mai verso le casse: niente larsen
      } else if (mode === 'screen') {
        // l'audio che suona sul computer (scheda di Chrome, o tutto il sistema su Windows e ChromeOS):
        // funziona anche con le cuffie. Il browser vuole anche il video, che si butta subito.
        if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) throw new Error('questo browser non sa catturare l\'audio del computer');
        const st = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, systemAudio: 'include', selfBrowserSurface: 'exclude' });
        st.getVideoTracks().forEach(t => t.stop());
        if (ctx !== c || !st.getAudioTracks().length) {
          st.getTracks().forEach(t => t.stop()); live();
          const e = new Error('nessun audio condiviso'); e.noAudio = true; throw e;
        }
        stream = st;
        // se si interrompe la condivisione dal browser, si ferma l'ascolto
        st.getAudioTracks()[0].addEventListener('ended', () => { if (stream === st) { stop(); emit('ended', {}); } });
        ctx.createMediaStreamSource(stream).connect(input);
      } else if (mode === 'element') {
        // un <video> o <audio> della pagina (scuola di ballo): si analizza e si sente dalle casse
        srcNode = ctx.createMediaElementSource(demoName);
        srcNode.connect(input); srcNode.connect(ctx.destination);
      } else demo = Demo.start(ctx, input, demoName);
      if (ctx.state === 'suspended') { await ctx.resume(); live(); }
      S.running = true; S.mode = mode; resetSong(); LOG.length = 0;
      emit('start', { mode, demo: mode === 'demo' ? demoName : null });   // col microfono demoName è l'id del dispositivo
    } catch (e) { if (ctx === c) stop(); throw e; }
  }

  function stop() {
    if (demo) { demo.stop(); demo = null; }
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    if (ctx) { ctx.close().catch(() => {}); }
    ctx = null; srcNode = null; node = null; analyser = null; neuro = null; track = null; S.running = false; S.mode = null; ref = 0; lvl = 0; auto = 1; env = 0; S.deadFor = 0; S.device = ''; resetSong();
  }

  const TAP_LEVEL = 0.05;      // livello a cui portare il microfono prima del compressore
  // il suono da mettere in una clip video (scuola di ballo): dal microfono si alza e si comprime, da un file passa com'è
  function tap() {
    if (!ctx || !srcNode) return null;
    const dest = ctx.createMediaStreamDestination(), from = srcNode, nodes = []; let timer = 0;
    if (S.mode === 'mic') {
      // il microfono sente piano la musica di una stanza: il volume segue il livello vero, piano piano, fino a +30 dB
      const c = ctx, g = c.createGain(), level = () => clamp(TAP_LEVEL * S.sens * auto / Math.max(env, 1e-6), 1, 32);
      g.gain.value = level(); timer = setInterval(() => g.gain.setTargetAtTime(level(), c.currentTime, 1.5), 500);
      nodes.push(g, c.createDynamicsCompressor());
    }
    let prev = from; for (const n of nodes) { prev.connect(n); prev = n; } prev.connect(dest);
    return { stream: dest.stream, close() { clearInterval(timer); try { from.disconnect(nodes[0] || dest); } catch (e) {} } };
  }

  function setSens(v) { S.sens = v; if (S.mode === 'mic' && input) input.gain.value = v * auto; }
  // telefono bloccato, chiamata o cambio di app: il browser sospende l'audio e non sempre lo riprende da solo
  function wake() { if (ctx && S.running && ctx.state !== 'running') ctx.resume().catch(() => {}); }

  function autoGain() {
    env = Math.max(lvl, env * 0.9977);       // scende in ~4 s: le pause tra le note non fanno salire il volume
    const l = env / S.sens;
    let k = 1;
    if (l < AUTO_LEVEL && auto < AUTO_MAX && !S.locked) k = 1.0116;    // ~10 dB al secondo
    else if (l > 3 * AUTO_LEVEL && auto > 1) k = 1 / 1.0116;
    if (k === 1) return;
    k = clamp(auto * k, 1, AUTO_MAX) / auto; auto *= k;
    ref *= k; lvl *= k; env *= k;            // le soglie relative non devono accorgersene
    input.gain.value = S.sens * auto;
  }

  // ------------------------------------------------ ogni 10 ms
  function onHop(t, e, x) {
    hops++;
    S.rms = e[0]; S.deadFor = e[0] < 1e-6 ? S.deadFor + 0.01 : 0;
    const loud = e[0] > GATE;
    // "c'è musica": livello smussato (~0,2 s) sopra la soglia fissa e sopra il 15% del livello della musica.
    // Il riferimento segue la musica mentre suona; nel silenzio scende piano (dimezza in ~3 minuti),
    // così una canzone molto più bassa della precedente prima o poi torna a contare.
    lvl += (e[0] - lvl) * 0.05;
    const music = lvl > Math.max(GATE, QUIET * ref);
    ref = music ? ref + (e[0] - ref) * 0.001 : ref * 0.99996;
    if (S.music != null && t - heardAt > 6) { S.music = null; S.isMusic = false; if (!manual) S.scene = null; S.waltz = false; genreLead = null; }   // YAMNet si è fermato: si torna al solo ritmo
    if (S.mode === 'mic') autoGain();
    const nv = [0, 0, 0, 0, 0];
    for (let b = 0; b < 5; b++) { const c = Math.log1p(800 * e[b]); nv[b] = Math.max(0, c - prevC[b]); prevC[b] = c; }
    tnov[w] = nv[1] + 0.6 * nv[2] + 0.5 * nv[4];     // cassa + rullante + charleston, niente voce
    punch[w] = Math.max(0, e[1] - prevE[0]) + TUNE.clap * Math.max(0, e[3] - prevE[1]); prevE[0] = e[1]; prevE[1] = e[3];   // forza vera del colpo, senza compressione
    lowN[w] = nv[1]; snN[w] = nv[2] + nv[4]; midN[w] = nv[3]; hiN[w] = nv[4];
    for (let b = 0; b < 5; b++) eR[b][w] = e[b] * e[b];
    tR[w] = t; w = (w + 1) % N; if (filled < N) filled++;
    onsets(t, nv, loud);
    if (hops % 100 === 0) for (const k in counts) { rates[k] = lerp(rates[k], counts[k], 0.15); counts[k] = 0; }

    if (music) { loudTime += 0.01; S.quietFor = 0; if (++musicRun > 100) songActive = true; }   // 1 s di fila: è partita
    else {
      S.quietFor += 0.01; musicRun = 0;
      // silenzio vero: 2,5 s; solo brusio sotto la musica: 8 s, 30 se il tempo è agganciato (un break molto piano non deve chiudere la canzone)
      if (S.quietFor > (loud ? (S.locked ? 30 : 8) : 2.5) && songActive) { songActive = false; resetSong(); emit('silence'); }
    }
    if (music && songActive && filled >= 400 && !(ext && ext.on()) && t - lastEst > 1) { lastEst = t; estimateTempo(t); }
    if (neuro && x) {
      // la rete è allenata su brani a volume pieno: le si porta il suono a quel livello (media lenta, ~10 s)
      slow += (e[0] * e[0] - slow) * Math.max(0.001, 1 / (1 + 100 * loudTime));
      hopT = t; neuro.push(x, 0.1 / Math.max(Math.sqrt(slow), GATE));
    }
    if (ext && ext.on()) follow(t);
    if (S.locked) { if (!netLeads() && !(ext && ext.on()) && hops % 5 === 0) trackPhase(t, false); clock(t); }
  }

  function onsets(t, nv, loud) {
    for (let b = 0; b < 5; b++) {
      const d = od[b], x = nv[b];
      d.hit = loud && x > d.m + 2.2 * Math.sqrt(d.v) + 0.03 && t - d.last > 0.07;
      if (d.hit) d.last = t;
      const a = 0.0067; d.m += (x - d.m) * a; d.v += ((x - d.m) * (x - d.m) - d.v) * a;
    }
    const near = b => t - od[b].last < 0.035;
    if (od[3].hit && !near(1) && !near(2)) counts.voc++;
    if (od[4].hit && !near(1) && !near(2) && !near(3)) counts.hat++;
    if (od[0].hit) { counts.all++; emit('onset', { strength: nv[0], kick: od[1].hit }); }
    // drop veloce: in piena pausa dei bassi, il primo colpo di cassa seguito da bassi pieni e sostenuti
    if (pendDrop) {
      pendDrop.n++; pendDrop.acc += eR[1][(w - 1 + N) % N];
      if (pendDrop.n >= 6) {
        if (pendDrop.acc / pendDrop.n > Math.max(0.35 * S.refBass, TUNE.hit * F.hitE) && S.beat - lastDropBeat > 24) { lastDropBeat = S.beat; S.breakdown = false; S.breakBeats = 0; S.building = false; emit('drop', { bars: 8, fast: true, lat: +(t - pendDrop.t).toFixed(3) }); }
        pendDrop = null;
      }
    } else if (S.breakBeats >= 6 && S.locked && od[1].hit && nv[1] > 0.45 * F.kickMax && S.beat - lastDropBeat > 24) pendDrop = { t, n: 0, acc: 0 };
  }

  // ------------------------------------------------ tempo
  const prior = b => Math.exp(-0.5 * Math.pow(Math.log2(b / TUNE.center) / TUNE.width, 2));
  let lastAc = null;
  function estimateTempo(t) {
    const n = Math.min(filled, N);
    const x = new Float32Array(n); let m = 0;
    for (let i = 0; i < n; i++) { const v = tnov[(w - n + i + N) % N]; x[i] = v; m += v; } m /= n;
    let a0 = 0; for (let i = 0; i < n; i++) { x[i] -= m; a0 += x[i] * x[i]; } a0 /= n;
    const maxL = 260, ac = new Float32Array(maxL + 2);
    for (let L = 18; L <= maxL; L++) { let s = 0; for (let i = L; i < n; i++) s += x[i] * x[i - L]; ac[L] = s / (n - L); }
    lastAc = ac;
    if (handlers.ac) emit('ac', { ac, t, a0 });   // solo per il banco di prova
    const old = b => { const l = 6000 / b; return (aci(ac, l) + TUNE.h2 * aci(ac, 2 * l) + TUNE.h4 * aci(ac, 4 * l) + TUNE.hh * aci(ac, l / 2)) * prior(b); };
    // scelta del tempo appresa sui brani pari di GTZAN e GiantSteps, senza drum and bass, dubstep e simili (tools/bench/train_tempo.js): guarda l'autocorrelazione
    // al periodo e ai suoi multipli e frazioni, così distingue il tempo vero da metà, doppio, 2/3 e 3/2
    const learned = b => { const l = 6000 / b, d = Math.log2(b / 108), k = a0 > 0 ? 1 / a0 : 0;
      const f = [aci(ac, l), aci(ac, 2 * l), aci(ac, 3 * l), aci(ac, 4 * l), aci(ac, l / 2), aci(ac, 1.5 * l), aci(ac, 2 * l / 3)];
      let z = TEMPO_W[7] * d + TEMPO_W[8] * d * d; for (let i = 0; i < 7; i++) z += TEMPO_W[i] * f[i] * k;
      return Math.exp(40 * z); };
    const score = TUNE.learned ? learned : old;
    let best = 0, bs = -1e9;
    for (let b = 58; b <= 190; b += 0.5) { const s = score(b); if (s > bs) { bs = s; best = b; } }
    const sl = score(best - 0.5), sr = score(best + 0.5), den = sl - 2 * bs + sr;
    if (den < 0) best += 0.25 * (sl - sr) / den;
    const conf = a0 > 0 ? old(best) / a0 : 0; S.conf = conf;
    const beatP = beatPeriodicity(snN, n, 6000 / best);
    if (handlers.est) emit('est', { t, b: best, conf, beatP });   // solo per il banco di prova (tools/bench/brusio.js)
    decide(t, best, bs, score, conf, beatP);
  }
  // quanto si ripetono rullante e charleston al periodo del battito (e al doppio): la voce non li ha regolari
  function beatPeriodicity(R, n, l) {
    l = Math.round(l); if (n <= 2 * l) return 0;
    let m = 0; for (let i = 0; i < n; i++) m += R[(w - n + i + N) % N]; m /= n;
    let z = 0, s1 = 0, s2 = 0;
    for (let i = 0; i < n; i++) {
      const y = R[(w - n + i + N) % N] - m; z += y * y;
      if (i >= l) s1 += y * (R[(w - n + i - l + N) % N] - m);
      if (i >= 2 * l) s2 += y * (R[(w - n + i - 2 * l + N) % N] - m);
    }
    return z > 0 ? (s1 / (n - l) + 0.5 * s2 / (n - 2 * l)) / (z / n) : 0;
  }
  function aci(ac, l) { const i = Math.floor(l), f = l - i; return i >= 18 && i + 1 < ac.length ? ac[i] * (1 - f) + ac[i + 1] * f : 0; }
  const TEMPO_W = [3.492,4.253,2.322,3.584,0.341,2.177,-3.747,0.025,-1.119];

  const RATIOS = [1, 2, 0.5];   // solo le ottave contano come 'stesso tempo': 3/2 e 4/3 spostano i battiti
  function decide(t, b, sB, score, conf, beatP) {
    // la voce ha qualche lampo di periodicità (sillabe, frasi), la musica la tiene: conta la media degli ultimi ~10 s.
    // Le medie partono da zero: un ritmo netto passa la soglia in pochi secondi, un inizio di frase regolare no
    mConf += (conf - mConf) * 0.1; mBeat += (beatP - mBeat) * 0.1;
    const m = Math.max(mConf, mBeat);
    steady = lastB && Math.abs(b / lastB - 1) < 0.03 ? steady + 1 : 0; lastB = b;
    classic = (steady >= STEADY && m >= STEADY_MUSICAL) || m >= (S.locked ? STILL_MUSICAL : MUSICAL);
    S.musical = !TUNE.voiceGate || classic || (S.locked && mq >= KEEP_Q);
    if (netLeads()) {
      // sotto i 72 BPM la rete di solito sta contando un battito su due: se l'analisi classica vede il doppio
      // per 8 stime di fila, si raddoppia (tarato sulla metà pari di GTZAN e su un sesto di GiantSteps)
      disagree = 0;
      if (steady >= 8 && S.bpm < 72 && Math.abs(b / S.bpm / 2 - 1) < 0.04) { const half = next - P / 2; lock(2 * S.bpm, t, true, half > t ? half : next); }
      return;
    }
    if (!S.locked) {
      if (conf < 0.06) return;
      if (cand && Math.abs(b / cand - 1) < 0.03) candN++; else { cand = b; candN = 1; }
      if (candN >= 3 && filled >= 600 && S.musical) lock(b, t, false);
      return;
    }
    for (const r of RATIOS) {               // stessa famiglia: conferma, non cambia
      const eq = b / r;
      if (Math.abs(eq / S.bpm - 1) < 0.035) { S.bpm = lerp(S.bpm, eq, r === 1 ? 0.2 : 0.05); P = 60 / S.bpm; S.P = P; disagree = Math.max(0, disagree - 2); return; }
    }
    const sCur = score(S.bpm);
    if (sB > 1.3 * sCur && conf > 0.06) {
      disagree++;
      if (cand && Math.abs(b / cand - 1) < 0.03) candN++; else { cand = b; candN = 1; }
    } else disagree = Math.max(0, disagree - 1);
    if (disagree >= 9 && candN >= 7) lock(b, t, true);   // ~9 s di disaccordo coerente
  }
  function lock(b, t, relock, at) {
    S.bpm = b; S.locked = true; P = 60 / b; S.P = P; candN = 0; disagree = 0;
    if (at == null) trackPhase(t, true); else { next = at; while (next < t) next += P; }
    pend = []; hand = false;
    if (relock) { beats = []; bars = []; downAcc = [0, 0, 0, 0]; }
    if (track) downAcc = [0, 0, 0, 0];
    emit(relock ? 'tempo' : 'lock', { bpm: Math.round(b) });
  }

  // ------------------------------------------------ tempo e "uno" dalla rete neurale, ogni 20 ms
  const LOCK_Q = 0.4;        // quanto devono cadere a tempo le attivazioni per agganciare: 0 voci su 40 prove
  const KEEP_Q = 0.15;       // per restare "musica" dopo
  const LEAD_Q = 0.25;       // per guidare fase e tempo
  // chi guida: la rete dove le sue attivazioni cadono a tempo (pop, rock, hip hop, funk...), altrimenti l'analisi
  // classica su cassa e charleston (house e techno, dove questa rete è debole)
  const netLeads = () => !!track && S.locked && mq >= LEAD_Q;
  function onAct(b, u, delay) {
    const t = hopT - delay / ctx.sampleRate, T = track, st = Neuro.STEP; T.push(b, u);
    if (ext && ext.on()) return;
    const hp = T.tau * st, hn = t + (T.tau - T.pos) * st;     // periodo e prossimo battito secondo l'inseguitore
    if (T.n % 10 === 0 && T.n >= 150) {
      qH = T.quality(T.tau, T.tau - T.pos);
      const q = nq = S.locked ? T.quality(P / st, (next - t) / st) : qH;
      mq += (q - mq) * 0.03;                                  // ~7 s
      S.musical = !TUNE.voiceGate || classic || (S.locked && mq >= KEEP_Q);
      if (!S.locked && T.n >= 200 && songActive && S.quietFor === 0 && q >= (TUNE.voiceGate ? LOCK_Q : 0.1)) { mq = q; dis = 0; lock(60 / hp, hopT, false, hn); return; }
    }
    if (!S.locked) return;
    // ogni battito passato si confronta con quello che ha sentito la rete: corregge fase e periodo, e vota per l'"uno"
    if (pend.length && t >= pend[0].t + 0.08) {
      const p = pend.shift(), a = T.around((t - p.t) / st);
      if (netLeads()) { next += a.err * 0.4 * a.w; P = clamp(P + a.err * 0.08 * a.w, 0.27, 1.15); S.P = P; S.bpm = lerp(S.bpm, 60 / P, 0.2); }
      for (let o = 0; o < 4; o++) downAcc[o] *= 0.97; downAcc[wrap(p.idx, 4)] += a.one;
      let o1 = barOffset; for (let o = 0; o < 4; o++) if (downAcc[o] > downAcc[o1]) o1 = o;
      if (!hand && downAcc[o1] > downAcc[barOffset] + 1) barOffset = o1;
    }
    // l'inseguitore vede un altro tempo o un'altra fase, e per 3 s ha ragione lui
    const off = Math.abs(wrap(hn - next + P / 2, P) - P / 2), other = Math.abs(hp / P - 1) > 0.06 && Math.abs(hp / P / 2 - 1) > 0.06;
    dis = (other || off > 0.2 * P) && qH > Math.max(LOCK_Q, nq + 0.1) ? dis + st : Math.max(0, dis - 2 * st);
    // da qui guida lei: con la qualità media ancora bassa l'analisi classica rimetterebbe subito il battito dov'era, e così via
    if (dis > 3) { dis = 0; mq = Math.max(mq, qH); if (other) lock(60 / hp, hopT, true, hn); else { next = hn; while (next < hopT) next += P; pend = []; downAcc = [0, 0, 0, 0]; emit('resync'); } }
  }

  // clock MIDI (js/midi.js): tempo, fase e "uno" arrivano dalla console, l'audio serve solo a sapere se c'è musica
  function follow(t) {
    P = ext.P(); S.P = P; S.bpm = 60 / P; S.musical = true; S.conf = 1;
    if (!S.locked) { if (songActive && S.quietFor === 0) lock(60 / P, t, false, ext.beatAfter(t)); return; }
    next = ext.near(next);
  }
  // "questo è l'uno": il battito più vicino al tocco diventa il primo della battuta, fino alla prossima canzone
  function tapOne() {
    if (!ctx) return false;
    let t = ctx.currentTime;
    if (S.locked) t = S.lastBeatT + Math.round((t - S.lastBeatT) / P) * P;     // sul battito, non sul dito
    if (ext && ext.receiving()) { ext.align(t); return true; }
    if (!S.locked) return false;
    barOffset = wrap(S.beat + Math.round((t - S.lastBeatT) / P), 4); hand = true; return true;
  }

  // fase: il pettine di battiti che raccoglie più energia negli ultimi ~6 battiti
  function trackPhase(t, hard) {
    const Ls = P * 100;
    const get = i => tnov[((w - 1 - i) % N + N) % N];
    let best = -1, bo = 0;
    for (let o = 0; o < Ls; o++) {
      let s = 0;
      for (let k = 0; k < 6; k++) {
        const pos = Math.round(o + k * Ls); if (pos + 2 >= filled) break;
        s += Math.max(get(pos), 0.8 * get(pos + 1), pos > 0 ? 0.8 * get(pos - 1) : 0) * (1 - k * 0.1);
      }
      if (s > best) { best = s; bo = o; }
    }
    // battito o levare? Basso e charleston in levare, compressi, pesano quanto la cassa: decide la forza vera dei colpi su 8 battiti
    if (TUNE.half) {
      const force = o => { let s = 0; for (let k = 0; k < 8; k++) { const p = Math.round(o + k * Ls); if (p + 3 >= filled) break; for (let j = -3; j <= 3; j++) if (p + j >= 0) s += punch[((w - 1 - p - j) % N + N) % N]; } return s; };
      const o2 = bo >= Ls / 2 ? bo - Ls / 2 : bo + Ls / 2;
      if (force(o2) > TUNE.half * force(bo)) bo = o2;
    }
    const lastBeat = tR[(w - 1 + N) % N] - bo * 0.01;
    if (hard) { next = lastBeat + P; while (next < t) next += P; return; }
    let err = lastBeat - next; err = wrap(err + P / 2, P) - P / 2;
    if (Math.abs(err) < 0.2 * P) { next += err * 0.18; bigErr = 0; }
    else { bigErr += 0.05; if (bigErr > 1.6) { next += err; bigErr = 0; emit('resync'); } }
  }

  function clock(t) {
    if (next < t - 2 * P) next = t + P * 0.5;
    // con uno schermo in ritardo i battiti partono in anticipo; l'analisi aspetta comunque che il battito sia passato
    while (t + Math.min(S.lead, 0.8 * P) >= next) { const bt = next; next += P; fireBeat(bt); }
    while (todo.length && t >= todo[0].t1) { const b = todo.shift(); analyzeBeat(b.t0, b.t1, b.idx); }
  }

  function fireBeat(bt) {
    if (prevBeatT) { if (S.lead > 0) todo.push({ t0: prevBeatT, t1: bt, idx: S.beat }); else analyzeBeat(prevBeatT, bt, S.beat); }
    prevBeatT = bt;
    S.beat++; S.lastBeatT = bt; S.nextBeatT = next;
    if (ext && ext.on()) barOffset = wrap(S.beat - ext.index(bt), 4);
    else if (track) pend.push({ t: bt, idx: S.beat });
    S.inBar = wrap(S.beat - barOffset, 4);
    if (S.inBar === 0) S.bar++;
    emit('beat', { inBar: S.inBar });
    if (S.inBar === 0) emit('bar', { bar: S.bar });
  }

  // ------------------------------------------------ analisi del battito appena concluso
  function analyzeBeat(t0, t1, idx) {
    const rec = { idx, t: t0, kick: 0, snare: 0, E: [0, 0, 0, 0, 0], fp: new Float32Array(16), chroma: curChroma };
    curChroma = new Float32Array(12);
    let n = 0, he = 0, hn = 0;
    for (let k = 1; k < Math.min(filled, 300); k++) {
      const i = ((w - k) % N + N) % N, ti = tR[i];
      if (ti < t0 - 0.05) break;
      if (ti <= t0 + 0.07) { rec.kick = Math.max(rec.kick, lowN[i]); rec.snare = Math.max(rec.snare, snN[i]); if (ti >= t0) { he += eR[1][i]; hn++; } }
      if (ti >= t0 && ti < t1) {
        for (let b = 0; b < 5; b++) rec.E[b] += eR[b][i];
        const q = Math.min(3, Math.floor((ti - t0) / (t1 - t0) * 4));
        rec.fp[q] += lowN[i]; rec.fp[4 + q] += snN[i]; rec.fp[8 + q] += midN[i]; rec.fp[12 + q] += hiN[i];
        n++;
      }
    }
    if (n) for (let b = 0; b < 5; b++) rec.E[b] /= n;
    rec.inBar = wrap(rec.idx - barOffset, 4);
    beats.push(rec); if (beats.length > 160) beats.shift();
    if (handlers.rec) emit('rec', rec);     // solo per il banco di prova (tools/bench)
    // pausa dei bassi, battito per battito: gli ultimi 4 battiti hanno pochi bassi rispetto alle parti piene
    if (S.refBass > 0 && beats.length >= 4) {
      const l4 = beats.slice(-4), low = mean(l4.map(r => r.E[1])) < 0.35 * S.refBass;
      S.breakBeats = low ? S.breakBeats + 1 : 0; S.breakdown = low;
      // inizio del break: il primo battito povero di bassi. Le frasi (e quindi il drop) si contano da qui,
      // non dall'aggancio del tempo. Non si arrotonda alla battuta stimata: con la cassa in 4/4 la stima
      // dell'"uno" sbaglia spesso di mezza battuta, mentre l'attacco del break è un "uno" quasi sempre.
      if (S.breakBeats === 1) {
        let k = beats.length - 1; const lim = Math.max(1, beats.length - 8);
        while (k > lim && beats[k - 1].E[1] < 0.35 * S.refBass) k--;
        S.breakStart = beats[k].idx;
      }
      if (S.breakBeats > 100) { S.refBass = mean(l4.map(r => r.E[1])) * 1.2; S.breakBeats = 0; S.breakdown = false; }   // 25 battute di "pausa": è il nuovo normale
    }
    // un build-up senza drop finisce quando i bassi sono tornati da 8 battiti (o, comunque, dopo 32 battute)
    if (S.building) {
      bassBack = mean(beats.slice(-4).map(r => r.E[1])) > 0.55 * S.refBass ? bassBack + 1 : 0;
      if (bassBack >= 8 || S.bar - lastBuildBar > 32) { S.building = false; emit('buildoff'); }
    }
    // quanto pesa un colpo di cassa nelle parti piene: un drop deve arrivare almeno lì vicino, un colpo isolato nel break no
    if (hn && !S.breakdown) F.hitE = F.hitE ? lerp(F.hitE, he / hn, 0.05) : he / hn;
    // falso drop: i bassi sono spariti di nuovo subito dopo. Non deve impedire di cogliere quello vero
    if (S.breakBeats === 4 && S.beat - lastDropBeat <= 24) lastDropBeat = -999;
    F.kickMax = Math.max(F.kickMax * 0.995, rec.kick);
    F.ff += ((rec.kick > 0.35 * F.kickMax ? 1 : 0) - F.ff) * 0.04;
    checkDrop(rec);
    if (!track && wrap(rec.idx, 4) === 0) estimateDownbeat();
    if (rec.inBar === 3 && beats.length >= 4) finishBar(beats.slice(-4));
  }

  // ------------------------------------------------ "uno" della battuta
  // Modello lineare appreso su circa 900 brani di GTZAN in 4/4 con l'"uno" annotato a mano (tools/bench).
  // Per ognuno dei 4 modi di dividere in battute gli ultimi 16 battiti dà un punteggio guardando
  // i 4 battiti di ogni battuta: cassa, rullante, energia per banda, cambi di accordo, attacchi dentro il battito.
  // Prima si guardava solo la cassa sull'1 e sul 3, e con la cassa uguale su tutti i battiti era una moneta.
  // I punteggi si accumulano battuta dopo battuta (con un po' di memoria corta): più ascolta, più è sicuro.
  const DW = [0.19,-0.29,0.41,-0.05,-0.41,-0.3,-0.23,0.07,0.82,0.08,-0.17,0.25,0.21,-0.02,-0.13,0.07,0,-0.14,-0.06,-0.13,0.13,-0.12,-0.06,0.28,0.06,-0.05,-0.14,0.15,-0.2,-0.05,-0.11,-0.13,0.32,0.27,0.2,-0.55,0.49,-0.32,-0.03,-0.31,-0.03,0,0.13,-0.02,0.03,0.07,0.01,0.22,-0.07,0.03,-0.04,-0.15,-0.12,-0.12,-0.07,-0.17,0.02,-0.08,-0.05,0.18,-0.12,0.14,-0.41,0.07,-0.35,-0.22,0.05,0.12,-0.06,-0.08,-0.16,-0.07,0.04,0.05,0,-0.06,0.11,0.06,-0.07,0.03,0.16,0.15,0.13,0.29,-0.02,0.13,-0.24,-0.02,0.19,-0.08,0.53,0.73,-0.71,-0.49,0.15,-0.07,-0.07,0.17,0.06,0.05,0,0,-0.06,-0.06,-0.17,0.01,0.07,-0.05,0.01,0.08,0.09,-0.18];
  const DNF = 28, DK = 16;
  let downAcc = [0, 0, 0, 0];
  const lg = v => Math.log(1e-6 + v);
  function ccos(a, b) { let s = 0, x = 0, y = 0; for (let i = 0; i < 12; i++) { s += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return x > 0 && y > 0 ? s / Math.sqrt(x * y) : 1; }
  function beatFeat(B, i) {
    const r = B[i], p = B[i - 1], pp = B[i - 2], nx = B[i + 1], p2 = new Float32Array(12);
    for (let k = 0; k < 12; k++) p2[k] = p.chroma[k] + pp.chroma[k];
    const f = [lg(r.kick), lg(r.snare), lg(r.E[0]), lg(r.E[1]), lg(r.E[2]), lg(r.E[3]), lg(r.E[4]),
      1 - ccos(r.chroma, p.chroma), 1 - ccos(r.chroma, p2), ccos(r.chroma, nx.chroma) - ccos(p.chroma, r.chroma),
      lg(r.E[1]) - lg(p.E[1]), lg(r.E[0]) - lg(p.E[0])];
    for (let k = 0; k < 16; k++) f.push(lg(r.fp[k]));
    return f;
  }
  function estimateDownbeat() {
    const n = beats.length; if (n < DK + 3) return;
    const a = n - 1 - DK;                       // battiti a..n-2: l'ultimo serve solo come "dopo"
    const X = []; for (let i = a; i < n - 1; i++) X.push(beatFeat(beats, i));
    const m = new Float64Array(DNF), sd = new Float64Array(DNF);
    for (const x of X) for (let k = 0; k < DNF; k++) m[k] += x[k] / X.length;
    for (const x of X) for (let k = 0; k < DNF; k++) sd[k] += (x[k] - m[k]) ** 2 / X.length;
    for (const x of X) for (let k = 0; k < DNF; k++) x[k] = (x[k] - m[k]) / (Math.sqrt(sd[k]) || 1);
    for (let o = 0; o < 4; o++) {
      let z = 0, nb = 0;
      for (let i = 0; i + 3 < X.length; i++) if (wrap(beats[a + i].idx - o, 4) === 0) {
        nb++; for (let j = 0; j < 4; j++) for (let k = 0; k < DNF; k++) z += DW[j * DNF + k] * X[i + j][k];
      }
      downAcc[o] = downAcc[o] * TUNE.decay + (nb ? z / nb : 0);
    }
    let best = 0; for (let o = 1; o < 4; o++) if (downAcc[o] > downAcc[best]) best = o;
    if (best !== barOffset && downAcc[best] - downAcc[barOffset] > TUNE.margin) barOffset = best;
  }

  // drop: dopo almeno 2 battute povere di bassi, i bassi tornano di colpo
  function checkDrop(rec) {
    const n = beats.length; if (n < 36) return;
    for (const band of [1, 0]) {
      const brk = mean(beats.slice(n - 9, n - 1).map(r => r.E[band]));
      const ref = median(beats.slice(Math.max(0, n - 48), n - 12).map(r => r.E[band]));
      const cur = rec.E[band];
      if (ref > 0 && brk < 0.4 * ref && cur > 3 * brk && cur > 0.55 * ref && S.beat - lastDropBeat > 24) {
        lastDropBeat = S.beat; S.building = false; emit('drop', { bars: 8, band }); return;
      }
    }
  }

  // ------------------------------------------------ battuta completa: riff, ritornelli, ondate, build-up, genere
  function zs(v) { const m = mean(v); let s = 0; for (const x of v) s += (x - m) * (x - m); s = Math.sqrt(s / v.length) || 1; return v.map(x => (x - m) / s); }
  function finishBar(B4) {
    const chroma = [], fp = [];
    for (const r of B4) { let mx = 0; for (const v of r.chroma) mx = Math.max(mx, v); for (const v of r.chroma) chroma.push(mx > 0 ? v / mx : 0); for (const v of r.fp) fp.push(v); }
    const bar = { idx: S.bar, t: B4[0].t, bass: mean(B4.map(r => r.E[1])), full: mean(B4.map(r => r.E[0])), high: mean(B4.map(r => r.E[4])), desc: zs(chroma).concat(zs(fp)) };
    bars.push(bar); if (bars.length > 64) bars.shift();
    const maxFull = Math.max(...bars.slice(-32).map(b => b.full)) || 1;
    S.intensity = lerp(S.intensity, clamp(bar.full / maxFull), 0.5);
    features(bar);
    const n = bars.length, i = n - 1;
    if (n < 3) { genre(); return; }
    const sim = (a, b) => corr(bars[a].desc, bars[b].desc);
    for (const L of [1, 2, 4]) if (i - L >= 0) { const v = sim(i, i - L); simM += (v - simM) * 0.06; simV += ((v - simM) * (v - simM) - simV) * 0.06; }
    const sd = Math.sqrt(simV);
    const thr = clamp(simM, 0.35, 0.8);
    let rep = -1;
    for (const L of [1, 2, 4]) if (i - 1 - L >= 0) rep = Math.max(rep, (sim(i, i - L) + sim(i - 1, i - 1 - L)) / 2);
    const loudBar = bar.full > GATE * GATE * 4;
    const repeating = loudBar && rep > thr;
    S.repStreak = repeating ? S.repStreak + 1 : 0;
    const s1 = sim(i, i - 1);
    S.rep = { rep: +rep.toFixed(2), thr: +thr.toFixed(2), s1: +s1.toFixed(2) };
    if (s1 < simM - 1.2 * sd && s1 < 0.55) { lastChangeBar = S.bar; emit('section'); }
    if (S.repStreak === 2) emit('riff', { bars: 4 });
    else if (S.repStreak > 2 && (S.repStreak - 2) % 8 === 0) emit('riff', { bars: 4, again: true });
    // ritorno di una parte già sentita (ritornello, riff principale)
    if (S.bar - lastChangeBar <= 1 && n >= 12 && S.bar - lastReturnBar > 8) {
      let ret = -1; for (let j = 1; j <= i - 8; j++) ret = Math.max(ret, (sim(i, j) + sim(i - 1, j - 1)) / 2);
      if (ret > Math.max(thr + 0.1, 0.55)) { lastReturnBar = S.bar; emit('return', { bars: 4, sim: +ret.toFixed(2) }); }
    }
    // ondata di energia (ritornello rock/pop che "esplode")
    if (n >= 6 && S.bar - lastSurgeBar > 8) {
      const pm = mean(bars.slice(-5, -1).map(b => b.full));
      if (bar.full > 1.8 * pm && bars[i - 1].full < 1.3 * pm) { lastSurgeBar = S.bar; emit('surge', { bars: 4 }); }
    }
    // pausa dei bassi (breakdown): riferimento = bassi "pieni" delle ultime 32 battute
    if (n >= 8) {
      const sorted = bars.slice(-32).map(b => b.bass).sort((a, b) => a - b);
      S.refBass = sorted[Math.floor(sorted.length * 0.7)];
    }
    // build-up: acuti in salita e bassi spariti
    if (n >= 8 && S.bar - lastBuildBar > 6) {
      const h = bars.slice(-3).map(b => b.high), bs = bars.slice(-2).map(b => b.bass);
      const refB = median(bars.slice(-12, -3).map(b => b.bass));
      if (h[2] > h[1] * 1.08 && h[1] > h[0] * 1.08 && Math.max(...bs) < 0.45 * refB) { lastBuildBar = S.bar; S.building = true; bassBack = 0; emit('buildup'); }
    }
    genre();
  }

  // ------------------------------------------------ genere
  function features(bar) {
    if (bar.full <= 0) return;
    const a = 0.12;
    F.sub += (bar.bass / bar.full - F.sub) * a;
    F.high += (bar.high / bar.full - F.high) * a;
    F.voc = rates.voc; F.hatPB = rates.hat * P; F.rate = rates.all;
    S.feat = F;
  }
  const fold = b => { if (!b) return 100; while (b >= 140) b /= 2; while (b < 70) b *= 2; return b; };
  function scores() {
    const n = (v, a, b) => clamp((v - a) / (b - a));
    const sb = n(F.sub, 0.25, 0.75), hi = n(F.high, 0.004, 0.05), voc = n(F.voc, 0.7, 3), hat = n(F.hatPB, 0.6, 2.5),
      flat = n(F.flat, 0.12, 0.4), rate = n(F.rate, 1, 6), ff = F.ff, bf = fold(S.bpm);
    const near = (x, m, s) => Math.exp(-0.5 * ((x - m) / s) * ((x - m) / s));
    return {
      elettronica: 1.3 * ff + 0.5 * sb + 0.3 * hat - 0.9 * voc - 0.7 * flat + 0.1,
      hiphop: 1.4 * voc + 0.6 * sb + 0.5 * (1 - ff) + 0.25 * hat + 0.2 * near(bf, 88, 12) + 0.4 * sb * hat * (1 - ff),   // ultimo termine: trap (808 + charleston a raffica)
      rock: 1.5 * flat * (1 - 0.5 * sb) + 0.5 * hi + 0.3 * (1 - sb) + 0.2 * rate,
      funk: 0.6 * ff * near(bf, 112, 10) + 0.4 * near(bf, 108, 14) + 0.4 * hi * (1 - flat) + 0.3 * (1 - voc) * (1 - sb),
      pop: 0.75 + 0.25 * near(bf, 116, 16),
      chill: 1.2 * (1 - rate) + 0.5 * (1 - hi) + 0.3 * near(bf, 80, 12) - 0.5 * ff - 0.6 * hat,
    };
  }
  function genre() {
    if (manual || S.music != null || loudTime < 10 || !S.locked) return;    // con YAMNet il genere arriva da hear()
    const s = scores(); S.scores = s;
    let best = null; for (const k in s) if (best == null || s[k] > s[best]) best = k;
    const tn = ctx.currentTime;
    if (best !== genreLead) { genreLead = best; genreLeadSince = tn; }
    if (S.genre == null) { if (tn - genreLeadSince >= 4) setGenre(best); return; }
    if (best !== S.genre && s[best] - s[S.genre] > 0.25 && tn - genreLeadSince >= 20) setGenre(best);
  }
  // giudizio di YAMNet, circa uno al secondo: { music, isMusic, genres, n } (js/mente.js).
  // Non serve il ritmo: vale anche per la classica o un brano senza cassa.
  function hear(d) {
    if (!ctx) return;
    const tn = ctx.currentTime, s = d.genres;
    heardAt = tn; S.music = d.music; S.isMusic = d.isMusic; S.scene = manual ? SCENE_OF[manual] || null : d.scene || null; S.scores = s;
    if (manual) return;
    if (!d.isMusic || d.n < 8) return;
    let best = null; for (const k in s) if (best == null || s[k] > s[best]) best = k;
    if (best !== genreLead) { genreLead = best; genreLeadSince = tn; }
    if (S.genre == null) { if (s[best] > 0.3 && tn - genreLeadSince >= 2) setGenre(best); return; }
    // italo e nu-disco partono spesso come elettronica: per uscire dal club verso il funk basta un vantaggio più piccolo
    const gap = S.genre === 'elettronica' && best === 'funk' ? 0.1 : 0.25;
    if (best !== S.genre && s[best] - s[S.genre] > gap && tn - genreLeadSince >= 8) setGenre(best);
  }
  // genere scelto da chi guarda: uno dei 6, o 'classica' (ballo lento, in teatro); null torna al giudizio di Otto
  function force(g) {
    if (!S.running) return false;
    manual = g || null; S.scene = SCENE_OF[g] || null; genreLead = null;
    if (g) setGenre(g === 'classica' ? 'chill' : g); else S.genre = null;
    return true;
  }
  function setGenre(g) { S.genre = g; emit('genre', { genre: g }); }

  // ------------------------------------------------ ogni frame: equalizzatore, note, "ruvidità"
  function tick() {
    if (!analyser || !fd || !S.running) return;
    analyser.getFloatFrequencyData(fd);
    const eqNow = new Float32Array(16).fill(-200);
    for (let i = 1; i < fd.length; i++) { const b = eqMap[i]; if (b >= 0 && fd[i] > eqNow[b]) eqNow[b] = fd[i]; }
    for (let b = 0; b < 16; b++) S.eq[b] = Math.max(S.eq[b] * 0.86, clamp((eqNow[b] + 90) / 60));
    if (S.rms > GATE) {
      for (let i = chLo; i <= chHi; i++) { const db = fd[i]; if (db > -140) curChroma[chMap[i]] += Math.pow(10, db / 20); }
      let sl = 0, sp = 0, n = 0;
      for (let i = flLo; i <= flHi; i++) { const p = Math.pow(10, fd[i] / 10) + 1e-14; sl += Math.log(p); sp += p; n++; }
      const flat = Math.exp(sl / n) / (sp / n);
      F.flat += (flat - F.flat) * 0.01;
    }
  }

  // ------------------------------------------------ tempo per la grafica
  function vtime() {
    if (!ctx) return performance.now() / 1000;
    const lat = S.mode === 'mic' || S.mode === 'screen' ? 0.05 : -((ctx.outputLatency || 0.02) - 0.01);
    return ctx.currentTime + lat + S.lead;
  }
  function phase(t) { return S.locked ? clamp(1 - (next - t) / P, 0, 0.999) : 0; }

  return { S, LOG, TUNE, on, hear, force, forced: () => manual, start, stop, tap, setSens, wake, tapOne, sync: x => { ext = x; }, now: () => ctx ? ctx.currentTime : 0, tick, vtime, phase, scores, debug: () => ({ auto, net: !!track, mq, downAcc, cand, candN, disagree, barOffset, simM, simV, F, rates, lastAc }) };
})();
window.Ears = Ears;

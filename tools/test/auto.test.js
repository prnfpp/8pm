'use strict';
// Test della regia automatica (js/auto.js): orologio, avventura, palco.
// Uso: node --test tools/test/
// auto.js gira com'è, dentro una sandbox con un finto Ears (lo stato che l'analisi audio esporrebbe),
// un finto Stage e un orologio che avanza a comando.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', '..', 'js', 'auto.js'), 'utf8');

function setup() {
  const handlers = {};
  const env = {
    now: 0,
    Ears: {
      S: { running: true, locked: false, musical: false, quietFor: 1, P: 0.5, building: false, breakdown: false },
      LOG: [], vtime: () => env.now,
      on: (ev, f) => { (handlers[ev] = handlers[ev] || []).push(f); },
    },
    Stage: { on: false, bar: 0, dropUntil: 0, drop(src, dest) { env.dest = dest; }, cut(silent, dest) { env.dest = dest; } },
    Director: { trans: null, dance: null, pending: null, world: 'bologna', bar: 0, chapterStart: 0, now: () => env.now, barsFor: s => s / 2, depart() { env.trips++; this.trans = { dest: 'marte' }; } },
    Friends: { cur: null, meet(id) { this.cur = { id }; } }, trips: 0,
    Hourglass: { reset() {} }, Teatro: { enter() {} }, Club: { enter() {} }, Rap: { enter() {}, pausa() { const b = env.pausa; env.pausa = false; return b; } },
    btn: { textContent: '' },
  };
  const sb = {
    Ears: env.Ears, Stage: env.Stage, Hourglass: env.Hourglass, Teatro: env.Teatro, Club: env.Club, Rap: env.Rap, Director: env.Director, Friends: env.Friends, castOf: () => ['bruna'], pick: a => a[0], Math,
    performance: { now: () => env.now * 1000 },
    $: () => env.btn,
    sober: () => env.Ears.S.genre === 'chill',
    setMode: stage => { env.Stage.on = stage; env.Friends.cur = null; Object.assign(env.Director, { trans: null, dance: null, pending: null }); },
  };
  vm.createContext(sb);
  vm.runInContext(SRC + '\nglobalThis.Auto = Auto;', sb);
  const A = sb.Auto;
  const S = env.Ears.S;
  // fa passare `secs` secondi a 10 tick al secondo; `each` aggiorna lo stato dell'analisi a ogni tick
  const run = (secs, each) => { for (let i = 0; i < secs * 10; i++) { env.now += 0.1; if (each) each(); A.tick(0.1); } };
  const emit = (ev, d) => (handlers[ev] || []).forEach(f => f(d));
  const music = () => { S.quietFor = 0; S.locked = S.musical = true; };
  const noise = () => { S.quietFor = 0; S.locked = S.musical = false; };   // c'è suono, ma nessun ritmo agganciato
  const quiet = () => { S.quietFor += 0.1; S.locked = S.musical = false; };
  return { A, S, env, run, emit, music, noise, quiet };
}

test('in silenzio resta sull\'orologio', () => {
  const { A, run, quiet } = setup();
  run(120, quiet);
  assert.strictEqual(A.view, 'clock');
});

test('la musica sveglia Otto in avventura, poi va sul palco', () => {
  const { A, run, music, emit } = setup();
  run(4, music);
  assert.strictEqual(A.view, 'adventure');
  emit('lock'); emit('riff');
  run(10, music);
  assert.strictEqual(A.view, 'stage');
});

test('il palco dura al massimo 60 s di fila', () => {
  const { A, run, music, emit } = setup();
  run(4, music); emit('lock'); emit('riff');
  run(10, music);
  assert.strictEqual(A.view, 'stage');
  run(62, music);
  assert.strictEqual(A.view, 'adventure');
  assert.strictEqual(A.reason, 'pausa dal palco');
});

test('quando la musica finisce si torna all\'orologio', () => {
  const { A, run, music, quiet, emit } = setup();
  run(4, music); emit('lock'); emit('riff'); run(20, music);
  emit('silence');
  run(22, quiet);
  assert.strictEqual(A.view, 'clock');
});

test('senza un ritmo agganciato resta sull\'orologio', () => {   // che le voci non aggancino lo prova ears.test.js
  const { A, run, noise } = setup();
  run(300, noise);
  assert.strictEqual(A.view, 'clock');
});

test('finita la musica, il brusio della stanza riporta all\'orologio e non lo risveglia', () => {
  const { A, run, music, noise, emit } = setup();
  run(4, music); emit('lock'); emit('riff'); run(20, music);
  emit('silence');                    // l'analisi chiude la canzone, ma la stanza non è muta
  run(32, noise);
  assert.strictEqual(A.view, 'clock');
  assert.strictEqual(A.reason, 'non è musica');
  run(120, noise);                    // il rumore continua: niente risvegli a vuoto
  assert.strictEqual(A.view, 'clock');
  run(1, music);                      // riparte la musica e il ritmo si aggancia: si sveglia
  assert.strictEqual(A.view, 'adventure');
});

test('se il ritmo agganciato non si ripete più (era una voce) si torna all\'orologio', () => {
  const { A, S, run, music, emit } = setup();
  run(4, music); emit('lock');
  const voice = () => { S.quietFor = 0; S.locked = true; S.musical = false; };   // agganciato, ma non è musica
  run(28, voice);                     // un break può durare tanto: fino a 30 s si aspetta
  assert.notStrictEqual(A.view, 'clock');
  run(4, voice);
  assert.strictEqual(A.view, 'clock');
  assert.strictEqual(A.reason, 'non è musica');
  run(120, voice);
  assert.strictEqual(A.view, 'clock');
});

test('il drop porta subito sul palco', () => {
  const { A, run, music, emit } = setup();
  run(4, music);
  assert.strictEqual(A.view, 'adventure');
  emit('drop', {});
  assert.strictEqual(A.view, 'stage');
});

test('con YAMNet la musica senza ritmo (classica) sveglia Otto e lo tiene sveglio', () => {
  const { A, S, run } = setup();
  run(3, () => { S.quietFor = 0; S.music = 0.9; S.isMusic = true; });
  assert.strictEqual(A.view, 'adventure');
  run(120);
  assert.strictEqual(A.view, 'adventure');
});

test('se per YAMNet non è musica, un ritmo agganciato per sbaglio non sveglia Otto', () => {
  const { A, S, run, music } = setup();
  run(60, () => { music(); S.music = 0.02; S.isMusic = false; });
  assert.strictEqual(A.view, 'clock');
  run(1, () => { music(); S.music = 0.35; });   // YAMNet è incerto (musica sotto le voci): decide il ritmo
  assert.strictEqual(A.view, 'adventure');
});

test('la classica porta in teatro, ci resta tra un pezzo e l\'altro e ignora i drop', () => {
  const { A, S, run, music, quiet, emit } = setup();
  const classic = () => { S.quietFor = 0; S.isMusic = true; S.music = 0.9; S.genre = 'chill'; S.scene = 'teatro'; };
  run(8, classic); assert.strictEqual(A.view, 'theatre');
  run(90, classic); assert.strictEqual(A.view, 'theatre');
  emit('drop', {}); assert.strictEqual(A.view, 'theatre');
  const pause = () => { quiet(); S.isMusic = false; S.scene = null; S.genre = null; };
  run(10, pause); assert.strictEqual(A.view, 'theatre', 'durante gli applausi si resta');
  run(5, classic); assert.strictEqual(A.view, 'theatre');
  run(3, () => { music(); S.isMusic = true; S.scene = null; S.genre = 'elettronica'; });
  assert.notStrictEqual(A.view, 'theatre', 'con un altro genere si esce');
  run(8, classic); run(25, pause); assert.strictEqual(A.view, 'clock');
});

test('nel chill un drop non porta sul palco, con gli altri generi sì', () => {
  for (const [genre, view] of [['chill', 'adventure'], ['funk', 'stage']]) {
    const { A, S, run, music, emit } = setup();
    S.genre = genre;
    run(4, music);
    emit('lock'); emit('drop', {});
    assert.strictEqual(A.view, view, genre);
  }
});

// sul palco, pronto per l'uscita
function onStage() {
  const x = setup();
  x.run(4, x.music); x.emit('lock'); x.emit('riff'); x.run(10, x.music);
  assert.strictEqual(x.A.view, 'stage');
  return x;
}

test('build-up, break e drop restano sul palco anche oltre i 60 s', () => {
  const { A, S, env, run, music } = onStage();
  S.breakdown = true; run(70, music); assert.strictEqual(A.view, 'stage');
  S.breakdown = false; S.building = true; run(10, music); assert.strictEqual(A.view, 'stage');
  S.building = false; env.Stage.dropUntil = 8; run(10, music); assert.strictEqual(A.view, 'stage');
  env.Stage.bar = 8; run(1, music); assert.strictEqual(A.view, 'adventure');
});

test('chi parte, arriva: il palco aspetta la fine del viaggio, poi tocca a un amico', () => {
  const { A, env, run, music } = onStage();
  run(62, music);
  assert.strictEqual(env.trips, 1);
  run(25, music); assert.strictEqual(A.view, 'adventure', 'in viaggio non si torna sul palco');
  env.Director.trans = null; run(1, music); assert.strictEqual(A.view, 'stage');
  run(62, music); assert.strictEqual(A.view, 'adventure');
  assert.strictEqual(env.trips, 1); assert.ok(env.Friends.cur);
  run(20, music); assert.strictEqual(A.view, 'adventure');
  env.Friends.cur = null; run(1, music); assert.strictEqual(A.view, 'stage');
});

test('un viaggio che non finisce mai non blocca la regia', () => {
  const { A, run, music } = onStage();
  run(62, music); run(46, music);
  assert.strictEqual(A.view, 'stage');
});

test('il drop in viaggio porta sul palco nel mondo di arrivo; nel lento il viaggio continua', () => {
  for (const [genre, view, dest] of [['funk', 'stage', 'marte'], ['chill', 'adventure', undefined]]) {
    const { A, S, env, run, music, emit } = onStage();
    S.genre = genre; run(62, music); emit('drop', {});
    assert.strictEqual(A.view, view); assert.strictEqual(env.dest, dest);
  }
});

test('il riff che porta sul palco non fa partire anche un balletto; durante un\'uscita sì', () => {
  const { A, run, music, emit } = setup();
  run(4, music); emit('lock');
  assert.ok(A.goingToStage());
  emit('riff'); run(10, music); run(62, music);
  assert.ok(!A.goingToStage());
});

test('i cambi di genere non fanno ballare le viste e non azzerano il riff', () => {
  const { A, S, env, run, music, emit } = onStage();
  emit('genre');                              // il primo giudizio non è un cambio
  emit('genre'); run(4, music); assert.strictEqual(A.view, 'stage', 'appena salito sul palco ci resta');
  run(20, music); emit('genre'); run(1, music);
  assert.strictEqual(A.reason, 'cambio canzone/tempo');
  env.Director.trans = null; run(15, music);
  assert.strictEqual(A.view, 'stage', 'finita l\'uscita torna subito, senza cercare di nuovo il riff');
});

test('l\'elettronica porta al club anche senza un tempo sicuro, ci resta sui drop e tra un brano e l\'altro', () => {
  const { A, S, run, music, quiet, emit } = setup();
  const techno = () => { S.quietFor = 0; S.isMusic = true; S.music = 0.9; S.genre = 'elettronica'; S.locked = S.musical = false; };
  run(8, techno); assert.strictEqual(A.view, 'club');
  emit('drop', {}); run(120, techno); assert.strictEqual(A.view, 'club');
  const pause = () => { quiet(); S.isMusic = false; S.genre = null; };
  run(8, pause); assert.strictEqual(A.view, 'club');
  run(3, () => { music(); S.isMusic = true; S.genre = 'funk'; }); assert.notStrictEqual(A.view, 'club', 'con un altro genere si esce');
  run(8, techno); run(25, pause); assert.strictEqual(A.view, 'clock');
});

test('il rap porta alla sua scena solo se lo dice YAMNet, ci resta sui drop e tra un brano e l\'altro', () => {
  const { A, S, run, music, quiet, emit } = setup();
  const rap = scene => () => { music(); S.isMusic = true; S.music = 0.9; S.genre = 'hiphop'; S.scene = scene; };
  run(8, rap(null)); assert.notStrictEqual(A.view, 'rap', 'il genere da solo non basta');
  run(2, rap('rap')); assert.strictEqual(A.view, 'rap');
  emit('drop', {}); run(120, rap('rap')); assert.strictEqual(A.view, 'rap');
  run(8, () => { quiet(); S.isMusic = false; S.genre = null; S.scene = null; }); assert.strictEqual(A.view, 'rap');
  run(3, () => { rap(null)(); S.genre = 'funk'; }); assert.notStrictEqual(A.view, 'rap', 'con un altro genere si esce');
});

test('ogni tanto il video rap fa una pausa di un minuto sul palco, poi riprende', () => {
  const { A, S, env, run, music } = setup();
  const rap = () => { music(); S.isMusic = true; S.music = 0.9; S.genre = 'hiphop'; S.scene = 'rap'; };
  run(5, rap); assert.strictEqual(A.view, 'rap');
  env.pausa = true; run(1, rap); assert.strictEqual(A.view, 'stage'); assert.strictEqual(env.dest, 'newyork');
  run(50, rap); assert.strictEqual(A.view, 'stage'); run(12, rap); assert.strictEqual(A.view, 'rap');
});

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
    Stage: { on: false, bar: 0, dropUntil: 0, drop() {} },
    Hourglass: { reset() {} }, Teatro: { enter() {} },
    btn: { textContent: '' },
  };
  const sb = {
    Ears: env.Ears, Stage: env.Stage, Hourglass: env.Hourglass, Teatro: env.Teatro, Math,
    performance: { now: () => env.now * 1000 },
    $: () => env.btn,
    sober: () => env.Ears.S.genre === 'chill',
    setMode: stage => { env.Stage.on = stage; },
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
  for (const [genre, view] of [['chill', 'adventure'], ['elettronica', 'stage']]) {
    const { A, S, run, music, emit } = setup();
    S.genre = genre;
    run(4, music);
    emit('lock'); emit('drop', {});
    assert.strictEqual(A.view, view, genre);
  }
});

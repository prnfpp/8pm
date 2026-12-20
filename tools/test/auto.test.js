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
      S: { running: true, locked: false, quietFor: 1, P: 0.5, building: false, breakdown: false },
      LOG: [], vtime: () => env.now,
      on: (ev, f) => { (handlers[ev] = handlers[ev] || []).push(f); },
    },
    Stage: { on: false, bar: 0, dropUntil: 0, drop() {} },
    Hourglass: { reset() {} },
    btn: { textContent: '' },
  };
  const sb = {
    Ears: env.Ears, Stage: env.Stage, Hourglass: env.Hourglass, Math,
    performance: { now: () => env.now * 1000 },
    $: () => env.btn,
    setMode: stage => { env.Stage.on = stage; },
  };
  vm.createContext(sb);
  vm.runInContext(SRC + '\nglobalThis.Auto = Auto;', sb);
  const A = sb.Auto;
  const S = env.Ears.S;
  // fa passare `secs` secondi a 10 tick al secondo; `each` aggiorna lo stato dell'analisi a ogni tick
  const run = (secs, each) => { for (let i = 0; i < secs * 10; i++) { env.now += 0.1; if (each) each(); A.tick(0.1); } };
  const emit = (ev, d) => (handlers[ev] || []).forEach(f => f(d));
  const music = () => { S.quietFor = 0; S.locked = true; };
  const noise = () => { S.quietFor = 0; S.locked = false; };   // c'è suono, ma nessun ritmo agganciato
  const quiet = () => { S.quietFor += 0.1; S.locked = false; };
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

test('finita la musica, il brusio della stanza riporta all\'orologio e non lo risveglia', () => {
  const { A, run, music, noise, emit } = setup();
  run(4, music); emit('lock'); emit('riff'); run(20, music);
  emit('silence');                    // l'analisi chiude la canzone, ma la stanza non è muta
  run(32, noise);
  assert.strictEqual(A.view, 'clock');
  run(120, noise);                    // il rumore continua: niente risvegli a vuoto
  assert.strictEqual(A.view, 'clock');
  run(4, music);                      // riparte la musica e il ritmo si aggancia: si sveglia
  assert.strictEqual(A.view, 'adventure');
});

test('voce o rumore senza ritmo dopo un risveglio: orologio entro 30 s', () => {
  const { A, run, noise } = setup();
  run(4, noise);
  assert.strictEqual(A.view, 'adventure');
  run(30, noise);
  assert.strictEqual(A.view, 'clock');
  assert.strictEqual(A.reason, 'non è musica');
});

test('il drop porta subito sul palco', () => {
  const { A, run, music, emit } = setup();
  run(4, music);
  assert.strictEqual(A.view, 'adventure');
  emit('drop', {});
  assert.strictEqual(A.view, 'stage');
});

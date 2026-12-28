'use strict';
// Simulatore: fa girare js/ears.js (senza modifiche) su un file WAV, più veloce del tempo reale.
// Riproduce in Node le parti di Web Audio che usa: guadagno, filtri biquad (formule della specifica),
// AnalyserNode (finestra di Blackman, smussatura, dB) e l'AudioWorklet delle bande.
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');

function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12, fmt = null, data = null;
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === 'data') { data = b.subarray(p + 8, p + 8 + sz); break; }
    p += 8 + sz + (sz & 1);
  }
  if (!fmt || !data || fmt.bits !== 16) throw new Error('WAV non supportato: ' + file);
  const n = Math.floor(data.length / 2 / fmt.ch), x = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < fmt.ch; c++) s += data.readInt16LE((i * fmt.ch + c) * 2); x[i] = s / fmt.ch / 32768; }
  return { sr: fmt.sr, x };
}

// ---------------------------------------------------------------- Web Audio finto
const TW = {};   // coseni e seni già pronti, per lunghezza
function fft(re, im) {
  const n = re.length;
  const T = TW[n] || (TW[n] = { c: Float64Array.from({ length: n / 2 }, (_, i) => Math.cos(2 * Math.PI * i / n)), s: Float64Array.from({ length: n / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / n)) });
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, st = n / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) {
      const c = T.c[k * st], d = T.s[k * st], a = i + k, b = a + h;
      const vr = re[b] * c - im[b] * d, vi = re[b] * d + im[b] * c;
      re[b] = re[a] - vr; im[b] = im[a] - vi; re[a] += vr; im[a] += vi;
    }
  }
}

function makeCtxClass(sr, blockHook) {
  class Node { constructor(ctx) { this.ctx = ctx; this.outs = []; ctx.nodes.push(this); this.inputs = []; }
    connect(dst, o = 0, i = 0) { this.outs.push([dst, i]); (dst.inputs[i] = dst.inputs[i] || []).push(this); return dst; }
    out() { if (this._t !== this.ctx.frame) { this._t = this.ctx.frame; this._o = this.render(); } return this._o; }
    sum(i = 0) { const L = this.inputs[i] || []; const r = new Float32Array(128); for (const s of L) { const o = s.out(); for (let k = 0; k < 128; k++) r[k] += o[k]; } return r; }
    render() { return this.sum(); } }
  class Gain extends Node { constructor(c) { super(c); this.gain = { value: 1 }; } render() { const r = this.sum(); for (let k = 0; k < 128; k++) r[k] *= this.gain.value; return r; } }
  class Biquad extends Node {
    constructor(c) { super(c); this.type = 'lowpass'; this.frequency = { value: 350 }; this.Q = { value: 1 }; this.z = [0, 0, 0, 0]; this.k = null; }
    coef() {
      const w0 = 2 * Math.PI * this.frequency.value / sr, cw = Math.cos(w0), sw = Math.sin(w0);
      let b0, b1, b2, a0, a1, a2;
      if (this.type === 'bandpass') { const al = sw / (2 * this.Q.value); b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; }
      else { const al = sw / (2 * Math.pow(10, this.Q.value / 20)); a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al;
        if (this.type === 'lowpass') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; } else { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; } }
      this.k = [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
    }
    render() {
      if (!this.k) this.coef();
      const x = this.sum(), [b0, b1, b2, a1, a2] = this.k, z = this.z, r = new Float32Array(128);
      for (let k = 0; k < 128; k++) { const y = b0 * x[k] + b1 * z[0] + b2 * z[1] - a1 * z[2] - a2 * z[3]; z[1] = z[0]; z[0] = x[k]; z[3] = z[2]; z[2] = y; r[k] = y; }
      return r;
    }
  }
  class Analyser extends Node {
    constructor(c) { super(c); this.fftSize = 2048; this.smoothingTimeConstant = 0.8; this.buf = null; this.pos = 0; this.mag = null; }
    get frequencyBinCount() { return this.fftSize / 2; }
    render() { const x = this.sum(); if (!this.buf) this.buf = new Float32Array(this.fftSize); for (let k = 0; k < 128; k++) { this.buf[this.pos] = x[k]; this.pos = (this.pos + 1) % this.fftSize; } return x; }
    getFloatFrequencyData(out) {
      const n = this.fftSize, re = new Float64Array(n), im = new Float64Array(n);
      if (!this.buf) this.buf = new Float32Array(n);
      for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; re[i] = this.buf[(this.pos + i) % n] * (0.42 - 0.5 * Math.cos(a) + 0.08 * Math.cos(2 * a)); }
      fft(re, im);
      if (!this.mag) this.mag = new Float64Array(n / 2);
      const tau = this.smoothingTimeConstant;
      for (let i = 0; i < n / 2; i++) { const m = Math.hypot(re[i], im[i]) / n; this.mag[i] = tau * this.mag[i] + (1 - tau) * m; out[i] = this.mag[i] > 0 ? 20 * Math.log10(this.mag[i]) : -Infinity; }
    }
  }
  class Ctx {
    constructor() { this.nodes = []; this.frame = 0; this.sampleRate = sr; this.state = 'running'; this.destination = new Node(this); this.outputLatency = 0;
      this.audioWorklet = { addModule: async () => {} }; Ctx.last = this; }
    get currentTime() { return this.frame * 128 / sr; }
    createGain() { return new Gain(this); } createAnalyser() { return new Analyser(this); } createBiquadFilter() { return new Biquad(this); }
    resume() { return Promise.resolve(); } close() { return Promise.resolve(); }
  }
  return { Ctx, Node };
}

// ---------------------------------------------------------------- carica ears.js in una sandbox
function loadEars(sr) {
  const { Ctx, Node } = makeCtxClass(sr);
  const sandbox = { console, Math, Float32Array, Float64Array, Int8Array, Array, Object, JSON, Promise, DataView, setTimeout: () => 0, Blob, Date, Number, String, Error };
  sandbox.window = sandbox;
  sandbox.performance = { now: () => (Ctx.last ? Ctx.last.currentTime * 1000 : 0) };
  sandbox.URL = { createObjectURL: () => 'blob:x' };
  sandbox.AudioContext = Ctx;
  // la classe del worklet gira qui dentro, con lo stesso codice della pagina
  sandbox.AudioWorkletNode = class extends Node {
    constructor(ctx) { super(ctx); const S = sandbox.__proc; this.proc = new S(); this.proc.port = this.port = { postMessage: m => this.port.onmessage && this.port.onmessage({ data: m }) }; }
    render() { const ins = [0, 1, 2, 3, 4].map(i => [this.sum(i)]); sandbox.currentTime = this.ctx.currentTime; this.proc.process(ins); return new Float32Array(128); }
  };
  sandbox.Demo = { start: (ctx, input) => { sandbox.__input = input; return { stop() {} }; } };
  vm.createContext(sandbox);
  const src = ['js/util.js', 'js/neuro.js'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n') + '\n' + fs.readFileSync(path.join(ROOT, 'js/ears.js'), 'utf8');
  vm.runInContext(src + `
    ;globalThis.sampleRate = ${sr};
    globalThis.AudioWorkletProcessor = class { };
    globalThis.registerProcessor = (n, c) => { globalThis.__proc = c; };
    (new Function('registerProcessor','AudioWorkletProcessor','sampleRate', 'return (function(){' + WORKLET_SRC + '})()'))(globalThis.registerProcessor, globalThis.AudioWorkletProcessor, ${sr});
    globalThis.Ears = Ears; globalThis.Neuro = Neuro;`, sandbox);
  const bin = fs.readFileSync(path.join(ROOT, 'js/neuro.bin'));
  sandbox.Neuro.load = async () => { if (!sandbox.Neuro.ready()) sandbox.Neuro.parse(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)); };
  return { sandbox, Ctx, Node };
}

// Fa girare un file (o un segnale già pronto, { sr, x }); ritorna i battiti emessi: { t, inBar, locked }
// opts.mic: passa dal percorso del microfono; opts.noTick: salta lo spettro (note e genere), che non serve al tempo
async function run(file, opts = {}) {
  const { sr, x } = typeof file === 'string' ? readWav(file) : file;
  const { sandbox, Ctx, Node } = loadEars(sr);
  const E = sandbox.Ears;
  const beats = [], events = [];
  E.on('beat', d => beats.push({ t: E.S.lastBeatT, inBar: d.inBar, bpm: E.S.bpm }));
  for (const ev of ['lock', 'tempo', 'resync', 'drop', 'riff', 'section', 'genre']) E.on(ev, d => events.push({ ev, t: Ctx.last.currentTime, ...d }));
  if (opts.hook) opts.hook(E);
  if (opts.setup) opts.setup(sandbox);
  if (process.env.TUNE) Object.assign(E.TUNE, JSON.parse(process.env.TUNE));
  if (opts.mic) {
    const track = { label: 'finto', addEventListener() {}, stop() {} };
    sandbox.navigator = { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }) } };
    Ctx.prototype.createMediaStreamSource = function () { return sandbox.__input = new Node(this); };
  }
  await E.start(opts.mic ? 'mic' : 'demo', 'file');
  const ctx = Ctx.last, input = sandbox.__input, node = ctx.nodes.find(n => n.proc), an = ctx.nodes.find(n => n.getFloatFrequencyData);
  const tickEvery = Math.round(sr / 60 / 128) || 1;   // un "frame" ogni ~1/60 s
  input.render = () => { const r = new Float32Array(128), o = ctx.frame * 128; for (let k = 0; k < 128; k++) r[k] = o + k < x.length ? x[o + k] : 0; return r; };
  const blocks = Math.floor(x.length / 128);
  for (let f = 0; f < blocks; f++) {
    ctx.frame = f;
    if (opts.each) opts.each(ctx.currentTime, sandbox);
    an.out(); node.out();
    if (!opts.noTick && f % tickEvery === 0) E.tick();
  }
  return { beats, events, dur: x.length / sr, S: E.S };
}

module.exports = { run, readWav };

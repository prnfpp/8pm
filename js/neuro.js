'use strict';
// ---------------------------------------------------------------- rete neurale per battito e "uno"
// BeatNet (Mojtaba Heydari, Frank Cwitkowitz, Zhiyao Duan, ISMIR 2021), licenza CC BY 4.0:
// https://github.com/mjhydri/BeatNet. Pesi del modello 1 (allenato senza GTZAN), ridotti a 8 bit in js/neuro.bin
// da tools/bench/pesi_neuro.py. Qui solo il calcolo, riscritto in JavaScript senza librerie.
// Ogni 20 ms guarda uno spettro di 64 ms e dice quanto è probabile che lì cada un battito o un "uno".
const Neuro = (() => {
  const H = 150, BANDS = 136;
  const SHAPES = [[2, 10], [2, 1], [150, 262], [150, 1], [600, 150], [600, 150], [600, 1], [600, 1], [600, 150], [600, 150], [600, 1], [600, 1], [3, 150], [3, 1]];
  let W = null, loading = null;

  // ogni riga ha la sua scala (float32) seguita dai pesi a 8 bit; i vettori colonna sono float32
  function parse(buf) {
    const v = new DataView(buf); let p = 0;
    W = SHAPES.map(([r, c]) => {
      const a = new Float32Array(r * c);
      for (let i = 0; i < r; i++) {
        const k = v.getFloat32(p, true); p += 4;
        if (c === 1) { a[i] = k; continue; }
        for (let j = 0; j < c; j++) a[i * c + j] = v.getInt8(p++) * k;
      }
      return a;
    });
    if (p !== buf.byteLength) { W = null; throw new Error('neuro.bin non è quello atteso'); }
  }
  function load(url) {
    return loading || (loading = fetch(url || 'js/neuro.bin').then(r => { if (!r.ok) throw new Error('neuro.bin: ' + r.status); return r.arrayBuffer(); }).then(parse)
      .catch(e => { loading = null; throw e; }));
  }

  function fft(re, im, T) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) {
      const h = len >> 1, st = n / len;
      for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) {
        const c = T.c[k * st], d = T.s[k * st], a = i + k, b = a + h;
        const vr = re[b] * c - im[b] * d, vi = re[b] * d + im[b] * c;
        re[b] = re[a] - vr; im[b] = im[a] - vi; re[a] += vr; im[a] += vi;
      }
    }
  }

  // le bande del modello (24 per ottava da 30 Hz), sui passi da ~15,6 Hz con cui è stato allenato
  function bands() {
    const nb = 705, f = k => k * 22050 / 1410, bins = [];
    const lo = Math.floor(Math.log2(30 / 440) * 24), hi = Math.ceil(Math.log2(17000 / 440) * 24);
    for (let i = lo; i < hi; i++) {
      const x = 440 * Math.pow(2, i / 24); if (x < 30 || x > 17000) continue;
      let k = Math.min(nb - 1, Math.max(1, Math.ceil(x / f(1)))); if (x - f(k - 1) < f(k) - x) k--;
      if (bins[bins.length - 1] !== k) bins.push(k);
    }
    const out = [];
    for (let i = 0; i + 2 < bins.length; i++) {
      let [a, c, b] = bins.slice(i, i + 3); if (b - a < 2) { c = a; b = a + 1; }
      const w = []; for (let k = a; k < b; k++) w.push(k < c ? (k - a) / (c - a) : 1 - (k - c) / (b - c));
      const s = w.reduce((x, y) => x + y, 0); out.push([a, w.map(x => x / s)]);
    }
    return out;
  }

  // un ascoltatore: push(campioni) chiama on(battito, uno, ritardo) per ogni passo da 20 ms;
  // il ritardo è la distanza in campioni fra il centro della finestra e l'ultimo campione ricevuto
  function create(sr, on) {
    const N = Math.round(sr * 1411 / 22050), hop = sr * 441 / 22050;
    let M = 1; while (M < 2 * N) M <<= 1;
    const T = { c: new Float64Array(M / 2), s: new Float64Array(M / 2) };
    for (let i = 0; i < M / 2; i++) { T.c[i] = Math.cos(2 * Math.PI * i / M); T.s[i] = -Math.sin(2 * Math.PI * i / M); }
    // trasformata di lunghezza qualunque (Bluestein): così i passi in Hz sono gli stessi a ogni frequenza di campionamento
    const cr = new Float64Array(N), ci = new Float64Array(N), br = new Float64Array(M), bi = new Float64Array(M), win = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const a = Math.PI * ((i * i) % (2 * N)) / N; cr[i] = Math.cos(a); ci[i] = -Math.sin(a);
      br[i] = cr[i]; bi[i] = -ci[i]; if (i) { br[M - i] = cr[i]; bi[M - i] = -ci[i]; }
      win[i] = (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1))) * 1411 / N;
    }
    fft(br, bi, T);
    const F = bands(), re = new Float64Array(M), im = new Float64Array(M), mag = new Float64Array(705);
    const ring = new Float32Array(N); let w = 0, n = 0, nextAt = N - Math.floor(N / 2);   // il primo passo è centrato sul campione 0
    const x = new Float32Array(2 * BANDS), prev = new Float32Array(BANDS); let first = true;
    const cv = new Float32Array(262), l0 = new Float32Array(H), g = new Float32Array(4 * H);
    const st = [0, 1].map(() => ({ h: new Float32Array(H), c: new Float32Array(H) }));
    const sig = v => 1 / (1 + Math.exp(-v));

    // prodotto riga per vettore, a gruppi di 4: è il grosso del lavoro
    function dot(m, o, v, n) {
      let a = 0, b = 0, c = 0, d = 0, j = 0;
      for (; j + 3 < n; j += 4) { a += m[o + j] * v[j]; b += m[o + j + 1] * v[j + 1]; c += m[o + j + 2] * v[j + 2]; d += m[o + j + 3] * v[j + 3]; }
      for (; j < n; j++) a += m[o + j] * v[j];
      return a + b + c + d;
    }
    function lstm(inp, s, wi, wh, bi_, bh) {
      const h = s.h, c = s.c;
      for (let r = 0; r < 4 * H; r++) g[r] = bi_[r] + bh[r] + dot(wi, r * H, inp, H) + dot(wh, r * H, h, H);
      for (let j = 0; j < H; j++) { c[j] = sig(g[H + j]) * c[j] + sig(g[j]) * Math.tanh(g[2 * H + j]); h[j] = sig(g[3 * H + j]) * Math.tanh(c[j]); }
      return h;
    }
    function step(gain) {
      re.fill(0); im.fill(0);
      for (let i = 0; i < N; i++) { const v = ring[(w + i) % N] * win[i] * gain; re[i] = v * cr[i]; im[i] = v * ci[i]; }
      fft(re, im, T);
      for (let i = 0; i < M; i++) { const a = re[i] * br[i] - im[i] * bi[i], b = re[i] * bi[i] + im[i] * br[i]; re[i] = a; im[i] = -b; }   // coniugato: fft diretta al posto dell'inversa
      fft(re, im, T);
      for (let k = 0; k < 705; k++) mag[k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]) / M;
      for (let b = 0; b < BANDS; b++) {
        const [a, f] = F[b]; let s = 0; for (let i = 0; i < f.length; i++) s += mag[a + i] * f[i];
        s = Math.log10(s + 1); x[b] = s; x[BANDS + b] = first ? 0 : Math.max(0, s - prev[b]); prev[b] = s;
      }
      first = false;
      for (let c = 0; c < 2; c++) for (let i = 0; i < 131; i++) {
        let m = 0; for (let q = 0; q < 2; q++) { let z = W[1][c]; for (let k = 0; k < 10; k++) z += W[0][c * 10 + k] * x[2 * i + q + k]; if (z > m) m = z; }
        cv[c * 131 + i] = m;
      }
      for (let r = 0; r < H; r++) l0[r] = W[3][r] + dot(W[2], r * 262, cv, 262);
      const h = lstm(lstm(l0, st[0], W[4], W[5], W[6], W[7]), st[1], W[8], W[9], W[10], W[11]);
      const o = [0, 0, 0]; for (let r = 0; r < 3; r++) o[r] = Math.exp(W[13][r] + dot(W[12], r * H, h, H));
      const s = o[0] + o[1] + o[2]; return [o[0] / s, o[1] / s];
    }
    return {
      push(buf, gain = 1) {
        for (let i = 0; i < buf.length; i++) {
          ring[w] = buf[i]; w = (w + 1) % N; n++;
          if (n >= nextAt) { nextAt += hop; const [b, d] = step(gain); on(b, d, buf.length - 1 - i + N / 2); }
        }
      },
    };
  }
  // ---------------------------------------------------------------- dal segnale della rete al tempo
  // Modello a stati nascosti "bar pointer": ogni stato è un tempo (14-55 passi per battito, 55-214 BPM) e un punto
  // dentro il battito. A ogni passo tiene la probabilità di tutti: niente finestre, il tempo può cambiare da solo.
  const T0 = 14, T1 = 55, STEP = 0.02, LEN = 512;
  const OFF = []; let NS = 0; for (let t = T0; t <= T1; t++) { OFF.push(NS); NS += t; }
  const TR = OFF.map((_, a) => { const r = OFF.map((_, b) => Math.exp(-200 * Math.abs((b + T0) / (a + T0) - 1))), s = r.reduce((x, y) => x + y, 0); return r.map(v => v / s); });

  function tracker() {
    let p = new Float64Array(NS), q = new Float64Array(NS);
    const end = new Float64Array(OFF.length), A = new Float32Array(LEN), B = new Float32Array(LEN), U = new Float32Array(LEN);
    const T = { n: 0, tau: 25, pos: 0 };
    T.reset = () => {
      T.n = 0; let s = 0;
      OFF.forEach((o, i) => { const t = T0 + i, w = Math.exp(-0.5 * (Math.log2(50 * 60 / t / 115) / 0.9) ** 2) / t; for (let k = 0; k < t; k++) { p[o + k] = w; s += w; } });
      for (let i = 0; i < NS; i++) p[i] /= s;
    };
    T.push = (b, u) => {
      const a = Math.min(1, b + u), i0 = T.n % LEN; A[i0] = a; B[i0] = b; U[i0] = u; T.n++;
      const yes = Math.max(a, 0.02), no = Math.max(1 - a, 0.02) / 15, n = OFF.length;
      for (let i = 0; i < n; i++) end[i] = p[OFF[i] + T0 + i - 1];
      let sum = 0, best = 0, bm = -1;
      for (let j = 0; j < n; j++) {
        const o = OFF[j], t = T0 + j; let s = 0; for (let i = 0; i < n; i++) s += end[i] * TR[i][j];
        let z = q[o] = s * yes; for (let k = 1; k < t; k++) z += q[o + k] = p[o + k - 1] * (k < t / 16 ? yes : no);
        sum += z; if (z > bm) { bm = z; best = j; }
      }
      for (let i = 0; i < NS; i++) q[i] /= sum;
      [p, q] = [q, p];
      const o = OFF[best]; let k = 0; for (let i = 1; i < T0 + best; i++) if (p[o + i] > p[o + k]) k = i;
      T.tau = T0 + best; T.pos = k;
    };
    // quanto le attivazioni degli ultimi 8 s cadono su una griglia di battiti (periodo e distanza dal prossimo, in passi):
    // musica 0,3-1,2, voci quasi sempre sotto 0,25
    T.quality = (L, ahead) => {
      const W = Math.min(T.n, 400); let on = 0, no = 0, off = 0, nf = 0;
      for (let k = 0; k < W; k++) { const x = (((k + ahead) % L) + L) % L, a = A[(T.n - 1 - k) % LEN]; if (Math.min(x, L - x) <= 2.2) { on += a; no++; } else { off += a; nf++; } }
      return no && nf ? (on / no - off / nf) / (0.3 + 2 * (on + off) / W) : 0;
    };
    // battito previsto c passi fa: di quanto è spostato davvero, quanto è netto, e quanto somiglia a un "uno"
    T.around = c => {
      let sw = 0, sx = 0, b = 0, u = 0;
      for (let k = Math.max(0, Math.ceil(c - 4)); k <= c + 4 && k < Math.min(T.n, LEN); k++) { const i = (T.n - 1 - k) % LEN, w = A[i] * A[i]; sw += w; sx += w * (c - k); b = Math.max(b, B[i]); u = Math.max(u, U[i]); }
      return { err: sw > 0.02 ? sx / sw * STEP : 0, w: Math.min(1, sw), one: Math.log((u + 0.03) / (b + 0.03)) };
    };
    T.reset(); return T;
  }
  return { load, parse, create, tracker, STEP, ready: () => !!W, bands };
})();

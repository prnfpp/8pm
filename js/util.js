'use strict';
// ---------------------------------------------------------------- utilità comuni
const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const chance = p => Math.random() < p;
const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgbStr = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const mixRGB = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mixHex = (a, b, t) => rgbStr(mixRGB(hexRGB(a), hexRGB(b), t));
const shade = (h, f) => { const c = hexRGB(h); return rgbStr([clamp(c[0] * f, 0, 255), clamp(c[1] * f, 0, 255), clamp(c[2] * f, 0, 255)]); };
const wrap = (x, p) => ((x % p) + p) % p;
function mean(a) { let s = 0; for (const v of a) s += v; return a.length ? s / a.length : 0; }
function median(a) { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; }
function corr(a, b) {
  const n = Math.min(a.length, b.length); let ma = 0, mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; } ma /= n; mb /= n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { const x = a[i] - ma, y = b[i] - mb; sab += x * y; saa += x * x; sbb += y * y; }
  return (saa > 0 && sbb > 0) ? sab / Math.sqrt(saa * sbb) : 0;
}
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function wpick(items, weights) {
  let s = 0; for (const w of weights) s += Math.max(0, w);
  let r = Math.random() * s;
  for (let i = 0; i < items.length; i++) { r -= Math.max(0, weights[i]); if (r <= 0) return items[i]; }
  return items[items.length - 1];
}
// lo schermo resta acceso finché serve() dice di sì, come durante un video. Il browser toglie il blocco ogni volta che la pagina
// va in secondo piano (e a volte con poca batteria): si richiede appena torna visibile, a ogni tocco e comunque ogni 10 s
function schermoAcceso(serve) {
  if (!navigator.wakeLock) return () => {};      // serve https; su iPhone e iPad da iOS 16.4
  let lock = null, asking = false;
  const check = async () => {
    if (asking) return;
    if (!serve()) { if (lock) lock.release().catch(() => {}); lock = null; return; }
    if (document.hidden || (lock && !lock.released)) return;
    asking = true;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => setTimeout(check, 1000)); } catch (e) { lock = null; }
    asking = false;
    if (!serve()) check();
  };
  for (const ev of ['visibilitychange', 'fullscreenchange', 'webkitfullscreenchange', 'pointerdown']) document.addEventListener(ev, check);
  setInterval(check, 10000); check();
  return check;
}
const W = 320, H = 180, GROUND = 148, CX = 96, PX = 28;

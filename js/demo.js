'use strict';
// ---------------------------------------------------------------- brani demo sintetici
// Passano dalla stessa analisi del microfono: servono a provare tempo, genere, riff e drop.
const Demo = (() => {
  const TRACKS = {
    edm:     { name: 'Elettronica 124', bpm: 124 },
    boombap: { name: 'Rap boom bap 88', bpm: 88, scene: 'rap' },
    trap:    { name: 'Trap 140', bpm: 140, scene: 'rap' },
    ballad:  { name: 'Ballata lenta 68', bpm: 68 },
  };

  function start(ctx, dest, name) {
    const tr = TRACKS[name] || TRACKS.edm;
    const out = ctx.createGain(); out.gain.value = 0.5;
    out.connect(ctx.destination); out.connect(dest);
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

    const env = (g, t, v, a, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + a + d); };
    function kick(t, v, f0 = 150, d = 0.35) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      env(g, t, v, 0.002, d); o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.05);
    }
    function nz(t, v, d, type, f, q = 0.7) {
      const s = ctx.createBufferSource(); s.buffer = noise; const fl = ctx.createBiquadFilter();
      fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain();
      env(g, t, v, 0.002, d); s.connect(fl).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05);
    }
    function snare(t, v) { nz(t, v, 0.18, 'highpass', 1400); tone(t, 50, 0.08, 'triangle', v * 0.5); }
    function hat(t, v, open) { nz(t, v, open ? 0.22 : 0.045, 'highpass', 7000); }
    function tone(t, m, d, type, v, lp, glideTo) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(mtof(m), t);
      if (glideTo) o.frequency.exponentialRampToValueAtTime(mtof(glideTo), t + d * 0.6);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006);
      g.gain.setValueAtTime(v, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
      let node = o; if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); node = f; }
      node.connect(g).connect(out); o.start(t); o.stop(t + d + 0.05);
    }
    // "voce rappata" finta: sillabe brevi con formanti, nella banda media
    function syl(t, v, pitch) {
      const d = rnd(0.07, 0.13);
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch, t);
      o.frequency.linearRampToValueAtTime(pitch * rnd(0.85, 1.1), t + d);
      const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = rnd(600, 1300); f1.Q.value = 4;
      const g = ctx.createGain(); env(g, t, v, 0.008, d);
      o.connect(f1).connect(g).connect(out); o.start(t); o.stop(t + d + 0.05);
      nz(t, v * 0.5, d * 0.6, 'bandpass', rnd(1500, 3000), 3);
    }

    const s16 = 60 / tr.bpm / 4;
    let step = 0, next = ctx.currentTime + 0.12;
    const edmBass = [45, 45, 57, 45, 48, 45, 43, 45, 45, 45, 57, 45, 52, 50, 48, 43];
    const edmLead = [69, 72, 76, 72, 74, 72, 69, 67];
    const bbChords = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]];
    const hookPat = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 0, 1, 0];
    const balChords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
    const balMel = [72, 71, 69, 67, 69, 71, 72, 74];

    function edm(t, bar, s) {
      const b = bar % 32;
      const sec = b < 4 ? 'intro' : b < 12 ? 'groove' : b < 20 ? 'riff' : b < 24 ? 'build' : 'drop';
      const full = sec === 'drop';
      if (sec !== 'build' || s % 2 === 0) hat(t, (s % 4 === 2 ? 0.22 : 0.1), s % 4 === 2 && sec !== 'intro');
      if ((sec === 'groove' || sec === 'riff' || full) && s % 4 === 0) kick(t, full ? 1 : 0.85);
      if ((sec === 'groove' || sec === 'riff' || full) && (s === 4 || s === 12)) snare(t, 0.45);
      if (sec === 'build') { const roll = (b - 20) < 2 ? 4 : (b - 20) < 3 ? 2 : 1; if (s % roll === 0) snare(t, 0.12 + (b - 20) * 0.06 + s * 0.005); if (s === 0) nz(t, 0.05 + (b - 20) * 0.03, 4 * s16 * 4, 'bandpass', 800 + (b - 20) * 1500, 2); }
      if (sec !== 'intro' && sec !== 'build' && s % 2 === 0) tone(t, edmBass[s / 2 + (b % 2) * 8], s16 * 1.8, 'sawtooth', full ? 0.32 : 0.24, 700);
      if ((sec === 'riff' || full) && s % 2 === 0) tone(t, edmLead[s / 2], s16 * 1.6, 'square', full ? 0.12 : 0.09, 3000);
      if ((sec === 'intro' || sec === 'build') && s === 0) [57, 60, 64].forEach(m => tone(t, m, s16 * 16, 'triangle', 0.06));
    }
    function boombap(t, bar, s, sw) {
      const b = bar % 28;
      const sec = b < 4 ? 'intro' : b < 20 ? 'verse' : 'hook';
      const tt = t + (s % 2 === 1 ? sw : 0);
      if (sec !== 'intro') {
        if (s === 0 || s === 7 || s === 10) kick(tt, 0.9, 120, 0.4);
        if (s === 4 || s === 12) snare(tt, 0.5);
      }
      if (s % 2 === 0) hat(tt, s % 4 === 0 ? 0.12 : 0.08);
      if (s === 0) { const ch = bbChords[b % 4]; ch.forEach(m => tone(t, m, s16 * 15, 'triangle', 0.05, 2200)); tone(t, ch[0] - 24, s16 * 6, 'sine', 0.35); }
      if (s === 10 && sec !== 'intro') tone(tt, bbChords[b % 4][0] - 24, s16 * 4, 'sine', 0.3);
      if (sec === 'verse' && s < 14 && Math.random() < 0.7) syl(tt, 0.22, rnd(140, 190));
      if (sec === 'hook' && hookPat[s]) syl(tt, 0.25, s < 8 ? 170 : 150);
    }
    function trap(t, bar, s) {
      const b = bar % 28;
      const sec = b < 4 ? 'intro' : b < 20 ? 'verse' : 'hook';
      if (s % 4 === 0) tone(t, [76, 79, 74, 72][(s / 4) | 0], s16 * 3, 'sine', 0.05);
      if (sec === 'intro') return;
      if (s === 0 || s === 11) { kick(t, 0.6, 90, 0.2); tone(t, [36, 36, 39, 34][b % 4], s16 * (s === 0 ? 10 : 5), 'sine', 0.5, 0, s === 11 ? 34 : 0); }
      if (s === 8) { snare(t, 0.5); nz(t, 0.3, 0.12, 'bandpass', 1500, 1); }
      const roll = (b % 4 === 3 && s >= 12);
      if (roll) { hat(t, 0.08); hat(t + s16 / 3, 0.07); hat(t + 2 * s16 / 3, 0.07); } else hat(t, s % 2 ? 0.06 : 0.1);
      if (sec === 'verse' && Math.random() < 0.75) syl(t, 0.2, rnd(150, 200));
      if (sec === 'hook' && hookPat[(s + 2) % 16]) syl(t, 0.24, s < 8 ? 180 : 160);
    }
    function ballad(t, bar, s) {
      const b = bar % 24;
      const drums = b >= 4;
      if (s === 0) balChords[b % 4].forEach(m => tone(t, m, s16 * 15.5, 'triangle', 0.08, 1800));
      if (s === 0) tone(t, balChords[b % 4][0] - 24, s16 * 8, 'sine', 0.25);
      if (s === 8) tone(t, balChords[b % 4][0] - 24, s16 * 8, 'sine', 0.2);
      if (s % 4 === 0 && drums) { if (s === 0 || s === 8) kick(t, 0.55, 110, 0.4); else nz(t, 0.18, 0.12, 'bandpass', 1800, 1); }
      if (s % 2 === 0 && b >= 8) tone(t, balMel[(s / 2) | 0], s16 * 1.9, 'sine', 0.07);
    }

    function schedule() {
      while (next < ctx.currentTime + 0.15) {
        const bar = Math.floor(step / 16), s = step % 16, t = next;
        if (name === 'boombap') boombap(t, bar, s, s16 * 0.16);
        else if (name === 'trap') trap(t, bar, s);
        else if (name === 'ballad') ballad(t, bar, s);
        else edm(t, bar, s);
        next += s16; step++;
      }
    }
    const t0 = next;
    const id = setInterval(schedule, 25); schedule();
    return { name, bpm: tr.bpm, t0, stop() { clearInterval(id); try { out.disconnect(); } catch (e) { /* già scollegato */ } } };
  }
  return { start, TRACKS };
})();

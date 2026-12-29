'use strict';
// ---------------------------------------------------------------- i set del video rap (js/rap.js)
// Ogni set si disegna una volta sola e resta da parte finché serve al videoclip in corso.
const RapSet = (() => {
  const BW = 400, BH = 226;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
  // macchia tondeggiante fatta di righe: q alto = più squadrata
  function blob(g, cx, cy, w, h, col, q = 2.4) {
    g.fillStyle = col;
    for (let y = 0; y < h; y++) { const u = Math.abs((y + 0.5) / h * 2 - 1), r = Math.max(1, Math.round(w / 2 * Math.pow(1 - Math.pow(u, q), 1 / q))); g.fillRect(Math.round(cx) - r, Math.round(cy - h / 2) + y, r * 2, 1); }
  }
  const bands = (g, y0, y1, a, b, n = 10) => { for (let i = 0; i < n; i++) rect(g, 0, Math.round(y0 + (y1 - y0) * i / n), BW, Math.ceil((y1 - y0) / n) + 1, mixHex(a, b, i / (n - 1))); };
  const GLY = { 1: ['1', '1', '1', '1', '1'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '011', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '001', '001', '001'], 8: ['111', '101', '111', '101', '111'], P: ['111', '101', '111', '100', '100'], M: ['10001', '11011', '10101', '10001', '10001'], B: ['110', '101', '110', '101', '110'], U: ['101', '101', '101', '101', '111'], S: ['111', '100', '111', '001', '111'], I: ['1', '1', '1', '1', '1'], N: ['1001', '1101', '1011', '1001', '1001'], E: ['111', '100', '110', '100', '111'], A: ['111', '101', '111', '101', '101'], R: ['110', '101', '110', '101', '101'], K: ['101', '101', '110', '101', '101'], ' ': ['0', '0', '0', '0', '0'] };
  function sign(g, s, x, y, k, col) { for (const ch of s) { const G = GLY[ch]; G.forEach((r, j) => [...r].forEach((b, i) => { if (b === '1') rect(g, x + i * k, y + j * k, k, k, col); })); x += (G[0].length + 1) * k; } }
  function boxes(g, r, x, y, w, h) { while (w > 14) { const bw = 14 + Math.floor(r() * 18), bh = Math.min(h, 12 + Math.floor(r() * (h - 10))); if (bw > w) break; const c = mixHex('#8a6238', '#c49a62', r()); rect(g, x, y - bh, bw, bh, c); rect(g, x, y - bh, bw, 1, '#e0bc88'); rect(g, x + (bw >> 1) - 2, y - bh, 4, bh, 'rgba(240,220,170,0.45)'); rect(g, x + bw - 1, y - bh, 1, bh, 'rgba(0,0,0,0.3)'); x += bw + 1; w -= bw + 1; } }

  const SETS = {
    // retro del capannone: lamiera blu in fuga verso l'alto, cielo bianco, palo della luce
    lamiera(g) {
      bands(g, 0, BH, '#e6edf4', '#c4d2e0');
      rect(g, 62, 0, 5, 120, '#6b5a4a'); rect(g, 40, 14, 48, 4, '#5a4a3c'); rect(g, 44, 9, 3, 5, '#8a98a8'); rect(g, 80, 9, 3, 5, '#8a98a8'); rect(g, 68, 26, 9, 14, '#7f8c9a');
      for (let x = 0; x < 190; x++) { rect(g, x, 12 + Math.round(8 * Math.sin(Math.PI * x / 190)), 1, 1, '#4a4a55'); rect(g, x, 34 + Math.round(7 * Math.sin(Math.PI * x / 190)), 1, 1, '#4a4a55'); }
      for (let x = 60; x < BW; x++) {                                 // il bordo del tetto scende verso il fondo a sinistra
        const y = Math.round(150 - (x - 60) * 0.5), u = (x - 60) / (BW - 60), p = 5 + u * 13, m = ((x - 60) % p) / p, c = m < 0.18 ? '#1e2f86' : m < 0.32 ? '#5870d8' : m < 0.8 ? '#3a50bc' : '#2c3f9e';
        rect(g, x, y, 1, BH - y, c); rect(g, x, y, 1, 5, '#22348f'); rect(g, x, y + 5, 1, 1, '#7f94ec'); const yy = Math.round(y + 64 + u * 26); rect(g, x, yy, 1, 2, '#1a2870');
      }
      rect(g, 0, 176, 60, 50, '#8a939c'); rect(g, 0, 174, 60, 2, '#a8b0b8');
    },
    // cemento a grana grossa con la targa
    muro(g, r) {
      rect(g, 0, 0, BW, BH, '#b9b4a8'); const C = ['#cfcabe', '#a39d90', '#8f897c', '#dcd8ce', '#c4b8a0'];
      for (let i = 0; i < 5200; i++) rect(g, Math.floor(r() * BW), Math.floor(r() * BH), 1 + (r() < 0.35), 1, C[Math.floor(r() * 5)]);
      rect(g, 0, 118, BW, 5, '#7d776a'); rect(g, 0, 123, BW, 1, '#e4e0d6'); rect(g, 52, 0, 5, 118, '#7d776a'); rect(g, 57, 0, 1, 118, '#e4e0d6'); rect(g, 214, 124, 5, 102, '#7d776a');
      rect(g, 80, 28, 138, 74, '#3a4048'); rect(g, 80, 28, 138, 2, '#6a727c'); rect(g, 87, 35, 124, 60, '#8fd3e4'); rect(g, 87, 35, 124, 13, '#b4e6f0'); rect(g, 87, 91, 124, 4, '#6fb4c8');
      sign(g, '8PM', 98, 42, 6, '#5d9aac'); sign(g, '8PM', 96, 40, 6, '#2c4452'); sign(g, 'BUSINESS PARK', 96, 78, 2, '#2c4452');
    },
    // ingresso degli uffici: porte a vetri aperte, neon, estintore
    porta(g) {
      rect(g, 0, 0, BW, BH, '#7a6a5a'); rect(g, 0, 0, BW, 20, '#5a4030'); for (let x = 0; x < BW; x += 26) rect(g, x, 0, 1, 20, '#43301f');
      rect(g, 96, 24, 208, BH, '#b8bcb4'); rect(g, 96, 24, 208, 44, '#d8dcd4'); for (let i = 0; i < 6; i++) rect(g, 96 + i * 42, 24, 1, 44, '#b4b8b0'); rect(g, 96, 46, 208, 1, '#b4b8b0'); rect(g, 150, 30, 60, 10, '#fbfff4'); rect(g, 236, 32, 40, 7, '#8a8e88'); for (let y = 0; y < 7; y += 2) rect(g, 238, 32 + y, 36, 1, '#5a5e58');
      rect(g, 96, 68, 208, 2, '#9a9e96'); rect(g, 158, 82, 52, 38, '#7f8a92'); rect(g, 161, 85, 46, 32, '#dfe6ea'); rect(g, 96, 180, 208, 46, '#6f7d86');
      rect(g, 276, 104, 10, 26, '#d8262a'); rect(g, 278, 100, 6, 4, '#2a2a30'); rect(g, 284, 101, 5, 2, '#2a2a30'); rect(g, 278, 110, 6, 7, '#f4f4f4');
      for (const [x, s] of [[20, 1], [300, -1]]) { rect(g, x, 20, 80, BH, '#c4ccd2'); rect(g, x + 6, 26, 68, BH, '#5d7480'); rect(g, x + 6, 26, 68, 60, '#7d97a4'); for (let y = 26; y < BH; y++) { const q = x + 14 + ((y * 0.35) | 0) % 50; rect(g, q, y, 6, 1, 'rgba(255,255,255,0.16)'); } rect(g, s > 0 ? x + 66 : x + 10, 112, 4, 40, '#e8eef2'); }
      rect(g, 92, 20, 5, BH, '#e0e6ea'); rect(g, 303, 20, 5, BH, '#e0e6ea'); rect(g, 0, 20, BW, 5, '#dfe5e9');
    },
    // magazzino: scaffali di scatole, rete, lampada
    magazzino(g, r) {
      bands(g, 0, 170, '#1e2028', '#3a3c44'); rect(g, 0, 170, BW, 56, '#6a6a68'); for (let i = 0; i < 5; i++) rect(g, 0, 174 + i * i * 3, BW, 1, '#5c5c5a');
      for (let y = 4; y < 26; y += 4) for (let x = (y >> 2) % 2 * 4; x < BW; x += 8) { rect(g, x, y, 2, 1, '#565a64'); rect(g, x + 4, y + 2, 2, 1, '#565a64'); }
      rect(g, 0, 28, BW, 3, '#70747e');
      for (const [x, w] of [[14, 128], [156, 108], [280, 116]]) { for (const y of [78, 122, 168]) { boxes(g, r, x + 5, y, w - 8, 34); rect(g, x, y, w, 4, '#d8782a'); rect(g, x, y + 4, w, 1, '#8a4612'); } for (const q of [x, x + w - 4]) { rect(g, q, 36, 4, 136, '#2e4f8f'); rect(g, q, 36, 1, 136, '#5a7cc0'); } }
      blob(g, 200, 14, 54, 14, '#5a5e90'); blob(g, 200, 13, 42, 9, '#c8ccff'); blob(g, 200, 13, 28, 5, '#ffffff');
      for (let y = 40; y < 170; y += 12) { rect(g, 268, y, 8, 6, '#ffd400'); rect(g, 268, y + 6, 8, 6, '#1c1c1c'); }
    },
    // scrivania di notte: veneziana, monitor, lampada
    scrivania(g) {
      bands(g, 0, BH, '#14141f', '#262438'); for (let y = 10; y < 120; y += 6) { rect(g, 18, y, 118, 4, '#3c4a6a'); rect(g, 18, y, 118, 1, '#5a6c94'); } rect(g, 14, 6, 126, 3, '#6a7690'); rect(g, 76, 6, 1, 116, '#1a2030');
      rect(g, 296, 84, 84, 62, '#4a4c54'); rect(g, 302, 90, 72, 48, '#0f2a24'); for (let i = 0; i < 7; i++) rect(g, 306, 95 + i * 6, 20 + (i * 17) % 42, 2, '#5fd8a0'); rect(g, 330, 146, 16, 10, '#3a3c44'); rect(g, 0, 156, BW, 70, '#5a4030'); rect(g, 0, 156, BW, 2, '#8a6648');
    },
    // l'altro capo del filo: pannelli di sughero e foglietti
    centralino(g, r) {
      bands(g, 0, BH, '#5a6a5c', '#3e4a42'); rect(g, 24, 16, 190, 118, '#7a5a38'); rect(g, 29, 21, 180, 108, '#b88a58'); for (let i = 0; i < 700; i++) rect(g, 29 + r() * 178, 21 + r() * 106, 1, 1, r() < 0.5 ? '#a0744a' : '#cfa06a');
      for (let i = 0; i < 12; i++) { const x = 36 + (i % 6) * 29, y = 28 + (i / 6 | 0) * 50 + (i * 7) % 11; rect(g, x, y, 20, 24, ['#f4f4ec', '#ffe98a', '#bfe4ff', '#ffc4d8'][i % 4]); for (let k = 0; k < 4; k++) rect(g, x + 3, y + 6 + k * 4, 8 + (i * k) % 7, 1, '#8a8a8a'); rect(g, x + 9, y, 2, 2, '#e53935'); }
      rect(g, 262, 0, 120, BH, '#8c948e'); for (let y = 8; y < BH; y += 44) { rect(g, 266, y, 112, 40, '#a4aca6'); rect(g, 266, y, 112, 1, '#c8d0ca'); rect(g, 310, y + 12, 24, 4, '#5a625c'); }
    },
    // sala riunioni: pannelli marroni, solo per il drop
    riunioni(g) {
      bands(g, 0, BH, '#8a7462', '#66523f'); for (const x of [30, 132, 234, 336]) { rect(g, x, 0, 3, BH, '#3a2c20'); rect(g, x + 3, 0, 1, BH, '#a8907a'); } rect(g, 250, 22, 72, 50, '#e8ecee'); rect(g, 250, 72, 72, 3, '#9aa0a4'); for (let i = 0; i < 5; i++) rect(g, 260 + i * 12, 64 - i * 7, 8, 4 + i * 7, i === 4 ? '#7a3ac8' : '#9ab0c8');
      rect(g, 0, 172, BW, 54, '#4a2e1c'); rect(g, 0, 172, BW, 2, '#8a5c38');
    },
    // parcheggio sotterraneo: colonne a strisce, neon, un'auto parcheggiata
    parcheggio(g) {
      bands(g, 0, 150, '#23262c', '#3c4046'); rect(g, 0, 150, BW, 76, '#5c6066'); for (let i = 0; i < 5; i++) rect(g, 0, 154 + i * i * 4, BW, 1, '#53575c');
      for (let k = -3; k < 5; k++) for (let y = 152; y < BH; y++) rect(g, 200 + (k - 0.5) * (40 + (y - 150) * 0.9), y, 3, 1, '#c8ccc8');
      rect(g, 0, 34, BW, 5, '#a83a30'); rect(g, 0, 34, BW, 1, '#d8685a'); rect(g, 0, 44, BW, 3, '#6a7078');
      for (const x of [30, 164, 298]) { rect(g, x, 24, 72, 5, '#8a9298'); rect(g, x + 3, 27, 66, 3, '#f2fff4'); rect(g, x - 4, 30, 80, 2, 'rgba(220,255,230,0.2)'); }
      rect(g, 148, 118, 108, 32, '#7a2a3a'); blob(g, 202, 108, 82, 34, '#7a2a3a', 3); blob(g, 202, 109, 70, 24, '#2a3440', 3); rect(g, 200, 97, 3, 22, '#7a2a3a'); rect(g, 148, 122, 108, 2, '#b04a5c'); rect(g, 152, 128, 16, 8, '#ffeeb0'); rect(g, 236, 128, 16, 8, '#ffeeb0'); rect(g, 178, 130, 48, 8, '#2a1418'); rect(g, 188, 140, 28, 6, '#e8e8e8'); rect(g, 154, 148, 16, 8, '#15151a'); rect(g, 234, 148, 16, 8, '#15151a');
      for (const x of [58, 304]) { rect(g, x, 0, 36, 172, '#a4a69e'); rect(g, x, 0, 4, 172, '#c4c6be'); rect(g, x + 30, 0, 6, 172, '#7c7e78'); for (let y = 108; y < 172; y += 16) { rect(g, x, y, 36, 8, '#ffd400'); rect(g, x, y + 8, 36, 8, '#1c1c1c'); } blob(g, x + 18, 72, 26, 26, '#2c5fb0'); sign(g, 'P', x + 13, 64, 4, '#ffffff'); }
    },
    // ascensore: acciaio, corrimano, pulsanti. Il numero del piano cambia a ogni battuta
    ascensore(g, r) {
      rect(g, 0, 0, BW, BH, '#8d969e'); for (let x = 0; x < BW; x += 2) rect(g, x, 0, 1, BH, mixHex('#828b93', '#a2abb3', r()));
      for (const x of [72, 136, 262, 326]) { rect(g, x, 0, 2, BH, '#5c656d'); rect(g, x + 2, 0, 1, BH, '#c4ccd4'); }
      rect(g, 138, 60, 124, BH, '#a8b1b9'); for (let x = 140; x < 260; x += 3) rect(g, x, 60, 1, BH, '#9ea7af'); rect(g, 199, 60, 2, BH, '#3c444c'); rect(g, 134, 56, 132, 4, '#5c656d');
      rect(g, 168, 28, 64, 22, '#1a1c22'); rect(g, 166, 26, 68, 2, '#c4ccd4');
      rect(g, 0, 138, 138, 6, '#dfe6ec'); rect(g, 0, 144, 138, 2, '#5c656d'); rect(g, 262, 138, 138, 6, '#dfe6ec'); rect(g, 262, 144, 138, 2, '#5c656d');
      rect(g, 280, 66, 34, 62, '#6a737b'); for (let i = 0; i < 8; i++) { blob(g, 290 + (i % 2) * 14, 76 + (i >> 1) * 14, 8, 8, i === 5 ? '#ffd86a' : '#e8eef2'); }
      rect(g, 0, 0, BW, 8, '#e8f0f4');
    },
    // sala fotocopie: scaffale di risme, la fotocopiatrice che lavora, una pianta triste
    fotocopie(g, r) {
      rect(g, 0, 0, BW, 176, '#c4c8b8'); rect(g, 0, 0, BW, 22, '#dcdfd2'); rect(g, 0, 176, BW, 50, '#7c7468'); rect(g, 0, 172, BW, 4, '#9a917f');
      for (const y of [58, 96, 134]) { rect(g, 40, y, 92, 4, '#8a8f94'); for (let x = 44; x < 118; x += 24) { rect(g, x, y - 18, 21, 18, '#f4f6f4'); rect(g, x, y - 12, 21, 6, ['#3a7bd5', '#3ab86e', '#e8913a'][(x + y) % 3]); } } rect(g, 38, 36, 3, 136, '#5f656a'); rect(g, 131, 36, 3, 136, '#5f656a');
      rect(g, 160, 100, 122, 100, '#dde0de'); rect(g, 160, 100, 122, 3, '#f8faf8'); rect(g, 154, 84, 118, 14, '#b4b9b8'); rect(g, 154, 84, 118, 2, '#d4d9d8'); rect(g, 160, 98, 112, 3, '#2a2e30'); rect(g, 246, 104, 32, 12, '#3a4044'); rect(g, 249, 106, 14, 8, '#7fd8c0'); rect(g, 268, 107, 6, 6, '#3ab86e'); for (const y of [126, 146, 166]) { rect(g, 166, y, 110, 16, '#ccd0ce'); rect(g, 208, y + 5, 26, 3, '#7c8284'); }
      rect(g, 272, 120, 34, 4, '#b4b9b8'); for (let i = 0; i < 4; i++) rect(g, 276 - i, 118 - i * 2, 30, 1, '#ffffff');
      rect(g, 322, 34, 50, 60, '#f4efe0'); rect(g, 326, 38, 42, 34, '#7ab0d8'); blob(g, 347, 60, 20, 16, '#e8913a'); rect(g, 330, 78, 34, 2, '#8a8a8a'); rect(g, 334, 84, 26, 2, '#8a8a8a');
      rect(g, 330, 150, 26, 26, '#a8573a'); for (let i = 0; i < 7; i++) { const x = 343 + (i - 3) * 6; for (let k = 0; k < 24 - Math.abs(i - 3) * 4; k++) rect(g, x + (i - 3) * k * 0.12, 150 - k, 3, 1, i % 2 ? '#4a7a3a' : '#5f8f48'); }
    },
    // dentro l'auto, ripresa dal cruscotto: sedili, finestrini; la strada scorre nel lunotto (LIVE)
    auto(g) {
      rect(g, 0, 0, BW, BH, '#2a2c34'); rect(g, 0, 0, BW, 32, '#8a8478'); rect(g, 0, 32, BW, 3, '#5c574e'); rect(g, 180, 22, 40, 8, '#c4beb0');
      rect(g, 86, 40, 228, 62, '#15171c'); rect(g, 0, 46, 62, 70, '#15171c'); rect(g, 338, 46, 62, 70, '#15171c'); rect(g, 0, 50, 58, 62, '#a8c4d8'); rect(g, 342, 50, 58, 62, '#a8c4d8');
      rect(g, 0, 116, BW, 110, '#3a3d48'); for (const x of [118, 270]) { blob(g, x, 78, 62, 44, '#4a4e5c', 4); blob(g, x, 172, 118, 150, '#444856', 5); rect(g, x - 40, 140, 80, 2, '#363a46'); }
    },
    // tetto: città all'orizzonte, parapetto, condizionatore
    tetto(g, r, ora) {
      const [a, b] = { giorno: ['#7fb4e8', '#dcecf4'], tramonto: ['#5a4a9a', '#ff9a5a'], notte: ['#0a0e24', '#2c3466'] }[ora]; bands(g, 0, 152, a, b, 14);
      if (ora === 'tramonto') blob(g, 296, 116, 44, 44, '#ffe08a'); if (ora === 'notte') { for (let i = 0; i < 50; i++) rect(g, r() * BW, r() * 90, 1, 1, '#c8d0ff'); blob(g, 300, 44, 22, 22, '#f4f0d8'); }
      const C = { giorno: ['#8fa4ba', '#6f869e'], tramonto: ['#8a4a78', '#5a3464'], notte: ['#1c2246', '#141834'] }[ora];
      for (let q = 0; q < 2; q++) for (let x = -6; x < BW;) { const w = 18 + Math.floor(r() * 26), h = 30 + Math.floor(r() * (q ? 34 : 64)); rect(g, x, 152 - h, w, h, C[q]); for (let y = 152 - h + 5; y < 148; y += 7) for (let k = x + 3; k < x + w - 4; k += 6) if (r() < (ora === 'notte' ? 0.4 : 0.6)) rect(g, k, y, 3, 3, ora === 'notte' ? '#ffd86a' : ora === 'tramonto' ? '#ffb070' : '#b4c8da'); x += w + Math.floor(r() * 5); }
      const f = ora === 'notte' ? 0.5 : ora === 'tramonto' ? 0.8 : 1, k = c => shade(c, f);
      rect(g, 0, 140, BW, 26, k('#a89a8c')); rect(g, 0, 138, BW, 4, k('#d0c4b4')); rect(g, 0, 166, BW, 60, k('#7c7670')); for (let i = 0; i < 260; i++) rect(g, r() * BW, 168 + r() * 58, 2, 1, k('#8f8982'));
      rect(g, 312, 104, 62, 66, k('#b8bec4')); rect(g, 312, 104, 62, 2, k('#e0e6ea')); blob(g, 343, 134, 40, 40, k('#4a5058')); for (let i = -2; i < 3; i++) rect(g, 325, 133 + i * 7, 36, 1, k('#8a9098')); rect(g, 60, 40, 3, 100, k('#5a5e66')); for (const y of [46, 58, 70]) rect(g, 44 + (y - 46) / 3, y, 35 - (y - 46) * 0.6, 2, k('#5a5e66'));
    },
  };
  // chi sta all'aperto cambia luce con l'ora; gli attori no: li illumina il faretto della videocamera
  const FUORI = ['lamiera', 'muro', 'tetto', 'auto'], PIANO = ['magazzino', 'parcheggio', 'tetto', 'fotocopie'], TINTA = { tramonto: 'rgb(255,190,140)', notte: 'rgb(96,108,176)' };
  let cache = {};
  function background(name, ora) {
    const key = name + ora;
    if (!cache[key]) {
      const [c, g] = mk(BW, BH); SETS[name](g, mulberry32(8), ora);
      if (FUORI.includes(name) && name !== 'tetto' && TINTA[ora]) { g.globalCompositeOperation = 'multiply'; g.fillStyle = TINTA[ora]; g.fillRect(0, 0, BW, BH); }
      cache[key] = c;
    }
    return cache[key];
  }
  // quello che nel set si muove: LIVE dietro gli attori, DAVANTI sopra di loro
  const LIVE = {
    ascensore(g, t, felt) { const n = Math.floor(felt / 4) % 8 + 1; sign(g, String(n), n === 1 ? 199 : 195, 32, 3, '#ff5a3a'); const up = n > 4; for (let i = 0; i < 5; i++) rect(g, 214 - (up ? i : 4 - i), 36 + i, (up ? i : 4 - i) * 2 + 1, 1, '#ff5a3a'); },
    fotocopie(g, t) { const x = 164 + (0.5 - 0.5 * Math.cos(t * 1.4)) * 92; rect(g, x - 5, 98, 22, 3, '#3a9a6a'); rect(g, x, 98, 12, 3, '#9affc8'); },
    auto(g, t, felt, ora) {
      const [sky, land, road] = { giorno: ['#a8d0ec', '#8fae6a', '#6c7076'], tramonto: ['#f0a070', '#7a5a5a', '#54505c'], notte: ['#141a38', '#0e1226', '#262a38'] }[ora];
      rect(g, 90, 44, 220, 54, sky); rect(g, 90, 66, 220, 32, land); for (let y = 66; y < 98; y++) { const w = 6 + (y - 66) * 5; rect(g, 200 - w / 2, y, w, 1, road); }
      for (let k = 0; k < 4; k++) { const p = (t * 0.6 + k / 4) % 1, q = (1 - p) * (1 - p), y = 66 + 30 * q; rect(g, 199, y, 1 + 2 * q, 1 + 4 * q, '#f0e8c0'); for (const s of [-1, 1]) { const h = 4 + 34 * q; rect(g, 200 + s * (8 + 100 * q), y - h, 1 + 2 * q, h, ora === 'notte' ? '#4a5070' : '#5a5048'); if (ora === 'notte') rect(g, 199 + s * (8 + 100 * q), y - h, 3 + 2 * q, 2, '#ffd86a'); } }
    },
  };
  const DAVANTI = {
    auto(g, t) {
      const w = Math.round(Math.sin(t * 1.1) * 3); g.strokeStyle = '#15161c'; g.lineWidth = 7; g.beginPath(); g.ellipse(118 + w, 232, 52, 40, 0, Math.PI, 0); g.stroke(); g.strokeStyle = '#3c3f4a'; g.lineWidth = 2; g.beginPath(); g.ellipse(118 + w, 230, 52, 40, 0, Math.PI, 0); g.stroke();
      rect(g, 0, 210, BW, 16, '#1c1e26'); rect(g, 0, 210, BW, 2, '#4a4e5c'); rect(g, 236, 204, 60, 6, '#15161c');
    },
  };
  return { NOMI: Object.keys(SETS).filter(n => n !== 'riunioni'), PIANO, FUORI, LIVE, DAVANTI, background, svuota() { cache = {}; }, blob, mk };
})();

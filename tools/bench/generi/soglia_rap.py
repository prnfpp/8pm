"""Quando entrare e uscire dalla scena rap (js/mente.js): probabilità di hip hop secondo per secondo, verifica incrociata, ascolto mic.
python soglia_rap.py <cartella npz> <mappa classi>   (bastano pulito, mic, fma_pulito, fma_mic; Ballroom, se c'è, entra da sola)"""
import numpy as np
from allena import *
CON = ('pulito', 'mic'); D = {n: carica(n) for n in CON}; _, y, g, d, c, b = D['pulito']; rng = np.random.RandomState(1)
def primo(v, h):
    q = 0
    for i, x in enumerate(v):
        q = q + 1 if x else 0
        if q >= h: return i
R, resta, cambio = [], [], []
for k in range(5):
    tr = g != k; m = impara(np.concatenate([D[n][0][tr] for n in CON]), np.tile(y[tr], 2))
    f = lambda L: sei(m.predict_proba(np.array([L[max(0, i - 9):i + 1].mean(0) for i in range(7, len(L))])), m.classes_)
    H, N = [], []
    for r in ('', 'fma_'):
        z = C(r + 'mic')
        for j, s in enumerate(z.S):
            if int(z.gr[j]) % 5 != k or len(s) < 14 or z.cl[j] in ('parlato', 'continuo', 'pause', 'brusio4', 'brusio8', 'rumore'): continue
            L = lg(s); P = f(L); R.append((z.dati[j], z.cl[j], P)); (H if z.cl[j] == 'hiphop' else N).append((L, P))
    for L, P in H:
        i = primo(P[:, 1] > .4, 4)
        if i is None: continue
        resta.append(P[i + 1:, 1])
        for q in rng.choice(len(N), 4): cambio.append(f(np.concatenate([L, N[q][0]]))[len(L) - 7:, 1])
for q in sorted({r[0] for r in R}):
    H = [P for a, k, P in R if a == q and k == 'hiphop']; N = [(k, P) for a, k, P in R if a == q and k != 'hiphop']
    if not H: continue
    rap = lambda P: P.mean(0).argmax() == 1
    print(f'{q}: rap riconosciuto {np.mean([rap(P) for P in H]):.0%} di {len(H)}; altri presi per rap {sum(rap(P) for _, P in N)} su {len(N)}')
    for t in (.4, .5, .6, .7, .8):
        e = [primo(P[:, 1] > t, 4) is not None for _, P in N]
        print(f'  entra sopra {t}: trova {np.mean([primo(P[:, 1] > t, 4) is not None for P in H]):.0%}, falsi {sum(e)} su {len(N)}')
for t in (.1, .15, .2, .25, .3):
    o = [primo(v < t, 6) for v in cambio]
    print(f'esce sotto {t}: per sbaglio {np.mean([primo(v < t, 6) is not None for v in resta]):.0%}; dopo un cambio di genere {np.median([x + 1 for x in o if x is not None]):.0f} s (mediana), non esce {np.mean([x is None for x in o]):.0%}')

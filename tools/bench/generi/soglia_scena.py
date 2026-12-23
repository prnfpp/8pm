"""Quando mandare in scena l'orchestra: probabilità di "classica" sugli ultimi 10 s, sopra soglia per HOLD secondi di fila.
Verifica incrociata (artisti/album separati), secondo per secondo. python soglia_scena.py <npz> <mappa>"""
import numpy as np
from allena import *
CONS = ('pulito', 'mic', 'brusio6'); A = {n: carica(n) for n in CONS}
Mo = []
for k in range(5): tr = A['pulito'][2] != k; Mo.append(impara(np.concatenate([A[n][0][tr] for n in CONS]), np.tile(A['pulito'][1][tr], 3)))
GR = ['classical', 'VienneseWaltz', 'Waltz', 'valzer', 'Tango', 'ambient', 'folk', 'jazz', 'blues', 'country', 'latino', 'reggae', 'pop', 'rock', 'metal', 'disco', 'hiphop', 'techno', 'house', 'dnb']
for n in ('mic', 'brusio6'):
    R = {}
    for r in ('', 'fma_'):
        z = C(r + n)
        for j, s in enumerate(z.S):
            if z.cl[j] not in FINI or len(s) < 20: continue
            L = np.cumsum(np.r_[np.zeros((1, 521)), lg(s)], 0); X = np.array([(L[t + 1] - L[max(0, t - 9)]) / min(10, t + 1) for t in range(7, len(s))]); m = Mo[int(z.gr[j]) % 5]
            R.setdefault((z.dati[j], z.cl[j]), []).append(m.predict_proba(X)[:, list(m.classes_).index('classica')])
    for so in (.4, .5, .6, .7):
        for hold in (4,):
            o = {k: 100 * np.mean([any((p[i:i + hold] > so).all() for i in range(len(p) - hold + 1)) for p in v]) for k, v in R.items()}
            print(n, so, hold, ' '.join(f"{d[0]}:{c} {o[(d, c)]:.0f}" for c in GR for d in ('gtzan', 'ball', 'fma') if (d, c) in o))
# Uscita: chi è entrato (0.4 per 4 s) quanto spesso esce prima della fine, e in quanti secondi esce se dopo la classica parte altro
z = C('fma_mic'); ck = [j for j in range(len(z.S)) if z.cl[j] in ('classical', 'valzer') and len(z.S[j]) >= 25]; al = [j for j in range(len(z.S)) if z.cl[j] in ('techno', 'rock', 'pop', 'hiphop', 'jazz', 'folk') and len(z.S[j]) >= 25]
b = C('mic'); wz = [(b.S[j], int(b.gr[j]) % 5) for j in range(len(b.S)) if b.cl[j] in ('Waltz', 'VienneseWaltz', 'classical') and len(b.S[j]) >= 25]
def corso(s, m):
    L = np.cumsum(np.r_[np.zeros((1, 521)), lg(s)], 0); return m.predict_proba(np.array([(L[t + 1] - L[max(0, t - 9)]) / min(10, t + 1) for t in range(7, len(s))]))[:, list(m.classes_).index('classica')]
def vita(p, stay, hold):
    on = None; n = 0
    for i, v in enumerate(p):
        n = n + 1 if (v < stay if on is not None else v > .4) else 0
        if on is None and n >= 4: on = i; n = 0
        elif on is not None and n >= hold: return on, i
    return on, None
CC = [corso(s, Mo[k]) for s, k in wz + [(z.S[j], int(z.gr[j]) % 5) for j in ck]]; J = [corso(np.concatenate([z.S[ck[i % len(ck)]][:25], z.S[j][:25]]), Mo[int(z.gr[j]) % 5]) for i, j in enumerate(al)]
for stay in (.2, .1, .05):
    for hold in (6, 8):
        a = [vita(p, stay, hold) for p in CC]; a = [x for x in a if x[0] is not None]; q = [vita(p, stay, hold) for p in J]; q = [x[1] - 18 if x[1] is not None else 99 for x in q if x[0] is not None and x[0] < 18 and (x[1] is None or x[1] >= 18)]
        print('esci sotto', stay, 'per', hold, '| uscite sbagliate %.0f%% di %d' % (100 * np.mean([x[1] is not None for x in a]), len(a)), '| dopo il cambio: mediana %.0f s, mai entro 25 s %.0f%% di %d' % (np.median(q), 100 * np.mean(np.array(q) == 99), len(q)))

"""Regia simulata: punteggi finestra per finestra -> quale scena, quando, quanti sbagli e sfarfallii.
python regia.py <cartella npz> <mappa classi>"""
import sys, itertools
import numpy as np
from analizza import C, FAM, IX, lg, media, modello
rng = np.random.RandomState(1)
SCENE = ['classica', 'jazz', 'valzer', 'latino', 'reggae']
def pezzi(c, k):   # medie di k secondi: il modello impara su ciò che vedrà dal vivo
    X, i = [], []
    for j, s in enumerate(c.S):
        L = lg(s)
        for p in range(0, max(1, len(L) - k + 1), k): X.append(L[p:p + k].mean(0)); i.append(j)
    return np.array(X), np.array(i)
def allena(cc, k=10):
    A = [pezzi(c, k) for c in cc]; out = []
    for g in range(5):
        XX = np.concatenate([x[c.gr[i] != g] for c, (x, i) in zip(cc, A)]); y = np.concatenate([c.fam[i][c.gr[i] != g] for c, (x, i) in zip(cc, A)])
        out.append(modello().fit(XX, y))
    return out
def prob(M, c, j, k=10):
    """probabilità per famiglia a ogni secondo, sulla media degli ultimi k secondi"""
    L = lg(c.S[j]); cs = np.cumsum(np.r_[np.zeros((1, L.shape[1])), L], 0); n = len(L)
    X = np.array([(cs[t + 1] - cs[max(0, t + 1 - k)]) / min(k, t + 1) for t in range(n)])
    m = M[c.gr[j] % 5]; o = [list(m.classes_).index(f) for f in FAM]
    return m.predict_proba(X)[:, o]
def regia(P, soglia, stabile):
    """scena corrente a ogni secondo: serve prob>soglia per `stabile` secondi di fila; altrimenti resta com'è"""
    cur, cand, n, out = None, None, 0, []
    for p in P:
        f = FAM[p.argmax()] if p.max() > soglia else None
        n = n + 1 if f == cand and f else 1; cand = f
        if f and f != cur and n >= stabile: cur = f
        out.append(cur)
    return out
if __name__ == '__main__':
    al = [C(n) for n in ('pulito', 'mic', 'brusio6', 'brusio0')]
    M = allena(al); D = dict(zip(('pulito', 'mic', 'brusio6', 'brusio0'), al))
    print('condizione soglia stab | scena giusta% (classica jazz valzer latino reggae) | palco->scena% | voce->scena% rumore->scena% | secondi alla scena | cambi scena inutili%')
    for n, c in D.items():
        J = [j for j in range(len(c.S)) if c.dati[j] != 'esc' or j % 4 == 0]; PP = {j: prob(M, c, j) for j in J}
        for so, st in ((.5, 4), (.7, 5), (.85, 6)):
            R = {j: regia(PP[j], so, st) for j in J}
            ok = [np.mean([R[j][-1] == f for j in J if c.fam[j] == f]) * 100 for f in SCENE]
            pal = np.mean([any(x in SCENE for x in R[j]) for j in J if c.fam[j] == 'palco']) * 100
            vo = np.mean([any(x in SCENE for x in R[j]) for j in J if c.dati[j] == 'voce']) * 100; ru = np.mean([any(x in SCENE for x in R[j]) for j in J if c.dati[j] == 'esc']) * 100
            t = [next(i for i, x in enumerate(R[j]) if x == c.fam[j]) + 1 for j in J if c.fam[j] in SCENE and c.fam[j] in R[j]]
            fl = np.mean([len([1 for a, b in itertools.pairwise([x for x in R[j] if x]) if a != b]) > 0 for j in J if c.dati[j] in ('gtzan', 'ball')]) * 100
            print(f'{n:<9} {so} {st} | ' + ' '.join(f'{x:4.0f}' for x in ok) + f' | {pal:4.0f} | {vo:4.0f} {ru:4.0f} | {np.median(t):4.0f} | {fl:4.0f}')
    print('\nPassaggio da una scena all\'altra (30 s + 30 s, mic, soglia .7/5): secondi per cambiare')
    c = D['mic']
    for a, b in (('classica', 'palco'), ('palco', 'classica'), ('jazz', 'palco'), ('valzer', 'latino'), ('palco', 'reggae')):
        T = []
        for g in range(5):
            A = [j for j in range(len(c.fam)) if c.fam[j] == a and int(c.gr[j]) % 5 == g]; B = [j for j in range(len(c.fam)) if c.fam[j] == b and int(c.gr[j]) % 5 == g]
            for _ in range(12):
                i, j = rng.choice(A), rng.choice(B); c.S.append(np.r_[c.S[i], c.S[j]]); c.gr = np.r_[c.gr, g]
                r = regia(prob(M, c, len(c.S) - 1), .7, 5); k = len(c.S[i]); T.append(next((q - k for q in range(k, len(r)) if r[q] == b), None))
        v = [x for x in T if x is not None]; print(f'  {a}->{b}: mediana {np.median(v):.0f} s, mai entro 30 s {100 * (1 - len(v) / len(T)):.0f}%')

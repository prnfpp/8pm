"""Allena i pesi di js/generi-pesi.js: dai 1.024 valori di YAMNet (media su 10 s) al genere.
python allena.py <cartella npz> <mappa classi> [uscita.js]      (nella cartella npz serve anche fma/artisti.json di scarica_fma.py)
Prima misura con verifica incrociata (artisti/album separati), poi, se c'è l'uscita, allena su tutto e scrive i pesi."""
import sys, json, os
import numpy as np
from analizza import C, tab, make_pipeline, LogisticRegression, StandardScaler
# generi fini -> uno dei 6 modi di ballare di Otto
FINI = dict(techno='elettronica', house='elettronica', dnb='elettronica', hiphop='hiphop', rock='rock', metal='rock', disco='funk', funk='funk', funk_el='funk', pop='pop', country='country', reggae='reggae',
            latino='latino', Tango='latino', Samba='latino', ChaChaCha='latino', Jive='swing', Quickstep='swing', swing='swing', jazz='jazz', blues='jazz',
            classical='classica', Waltz='classica', VienneseWaltz='classica', valzer='classica', ambient='ambient', folk='folk')
FINI.update({'Rumba-American': 'latino', 'Rumba-International': 'latino', 'Rumba-Misc': 'latino'})
BALLO = dict(elettronica='elettronica', hiphop='hiphop', rock='rock', funk='funk', pop='pop', country='pop', reggae='funk', latino='funk', swing='funk', jazz='chill', classica='chill', ambient='chill', folk='chill')
G6 = ['elettronica', 'hiphop', 'rock', 'funk', 'pop', 'chill']; CL = list(BALLO); CON = ('pulito', 'mic', 'brusio6'); K = 10
# Otto sta soprattutto ai DJ set: i generi da palco contano di più, se no i molti generi minori si prendono la techno
PESO = dict(dict.fromkeys(CL, .5), elettronica=2.5, hiphop=1.5, rock=1.5, funk=1.5, pop=1.5)
FERMO = .05      # un valore quasi sempre a zero non deve prendere un peso enorme: dal vivo, acceso per caso, ribalterebbe il genere
def impara(X, y):
    s = StandardScaler().fit(X); s.scale_ = np.maximum(s.scale_, FERMO); w = np.vectorize({k: PESO[k] / np.mean(y == k) for k in set(y)}.get)(y)
    return make_pipeline(s, LogisticRegression(C=.0005, max_iter=400).fit(s.transform(X), y, sample_weight=w / w.mean()))
def carica(n):
    X, y, g, d, c, b = [], [], [], [], [], []
    for r in ('', 'fma_', 'funk_', 'piu_'):
        z = C(r + n)
        for j, L in enumerate(z.E):
            if z.cl[j] not in FINI: continue
            for p in range(0, max(1, len(L) - K + 1), K): X.append(L[p:p + K].mean(0)); y.append(FINI[z.cl[j]]); g.append(int(z.gr[j]) % 5); d.append(z.dati[j]); c.append(z.cl[j]); b.append(f'{r}{j}')
    return np.array(X, np.float32), np.array(y), np.array(g), np.array(d), np.array(c), np.array(b)
def sei(P, cl): return np.stack([P[:, [i for i, c in enumerate(cl) if BALLO[c] == g]].sum(1) for g in G6], 1)
if __name__ == '__main__':
    A = {n: carica(n) for n in CON}; _, y, g, d, c, b = A['pulito']; y6 = np.array([BALLO[k] for k in y])
    P = {n: np.zeros((len(y), 6)) for n in CON}
    for k in range(5):
        tr = g != k; m = impara(np.concatenate([A[n][0][tr] for n in CON]), np.tile(y[tr], 3))
        for n in CON: P[n][~tr] = sei(m.predict_proba(A[n][0][~tr]), m.classes_)
    pal = np.isin(c, ['techno', 'house', 'hiphop', 'rock', 'metal', 'disco', 'pop'])
    for n in CON:
        pr = np.array(G6)[P[n].argmax(1)]; print(n, 'pezzi da 10 s:', ', '.join(f"{q} tutti {100 * np.mean((pr == y6)[d == q]):.0f}%" + (f", 7 generi da palco {100 * np.mean((pr == y6)[(d == q) & pal]):.0f}%" if q != 'ball' else '') for q in ('gtzan', 'ball', 'fma', 'piu')))
    pr = np.array(G6)[P['mic'].argmax(1)]
    for q in ('gtzan', 'fma', 'funk', 'piu'): print(q, '(mic)'); tab(c[d == q], pr[d == q], sorted(set(c[d == q])), G6)
    if len(sys.argv) > 3:
        m = impara(np.concatenate([A[n][0] for n in CON]), np.tile(y, 3)); sc, lr = m[0], m[-1]
        W = lr.coef_ / sc.scale_; B = lr.intercept_ - (lr.coef_ * sc.mean_ / sc.scale_).sum(1)
        from modello import ultimo
        mw, mb = ultimo(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'yamnet.tflite'))
        with open(sys.argv[3], 'w') as f:
            f.write("'use strict';\n// Generato da tools/bench/generi/allena.py: non modificare a mano.\n// Modello lineare sui 1.024 valori di YAMNet (media degli ultimi 10 s); `ballo` dice in quale dei 6 modi di ballare finisce ogni genere, `music` rifà il punteggio \"Music\".\n")
            f.write('const GENERI_PESI = ' + json.dumps(dict(classi=list(m.classes_), ballo=[BALLO[k] for k in m.classes_], b=[round(float(v), 4) for v in B], w=[[float(f'{v:.3g}') for v in r] for r in W], music=dict(b=round(mb, 4), w=[float(f'{v:.3g}') for v in mw])), separators=(',', ':')) + ';\n')
            f.write("if (typeof module !== 'undefined') module.exports = GENERI_PESI;\n")

"""Verifica indipendente: si impara su GTZAN+Ballroom+voci+rumori, si prova su FMA (mai visto, altri artisti e altra codifica).
python esterna.py <cartella npz> <mappa classi>"""
import numpy as np
from analizza import C, FAM, IX, media, modello, tab
CON = ('pulito', 'mic', 'brusio6')
A = {n: C(n) for n in CON}; E = {n: C('fma_' + n) for n in CON}
XA = {n: media(c) for n, c in A.items()}; XE = {n: media(c) for n, c in E.items()}
f0, e0 = A['pulito'], E['pulito']; ge = sorted(set(e0.cl))
sol = {'spoken': 0}
print('== A. Si distingue la RACCOLTA invece del genere? (GTZAN contro Ballroom)')
m = np.isin(f0.dati, ['gtzan', 'ball']); g = f0.gr % 5; p = np.empty(m.sum(), 'U5')
for k in range(5): tr = g[m] != k; p[~tr] = modello().fit(XA['pulito'][m][tr], f0.dati[m][tr]).predict(XA['pulito'][m][~tr])
print('  raccolta indovinata:', f"{100 * np.mean(p == f0.dati[m]):.0f}%")
M = modello().fit(np.concatenate([XA[n] for n in CON]), np.concatenate([f0.fam] * 3)); cl = M.classes_
for n in CON:
    P = M.predict_proba(XE[n]); pr = cl[P.argmax(1)]
    print(f'\n== B. FMA, ascolto {n}: imparato su altre raccolte'); tab(e0.cl, pr, ge, FAM)
    for s in (.5, .7, .85, .95):
        ok = P.max(1) > s; r = []
        for f in FAM[:5]:
            q = ok & (pr == f); r.append(f"{f}: trova {100 * np.mean(q[e0.fam == f]):.0f}% precisione {100 * np.mean(e0.fam[q] == f) if q.any() else 0:.0f}%")
        print(f'  soglia {s}:', ' | '.join(r))
print('\n== C. Regole semplici sulle classi YAMNet (nessun allenamento), FMA, frazione di finestre sopra soglia')
R = {'classica': ['Classical music', 'Opera'], 'jazz': ['Jazz', 'Swing music'], 'reggae': ['Reggae'], 'latino': ['Salsa music', 'Music of Latin America']}
for n in CON:
    for k, v in R.items():
        s = np.array([x[:, [IX[c] for c in v]].max(1).mean() for x in E[n].S]); y = e0.fam == k; o = []
        for t in (.02, .05, .1, .2, .3): q = s > t; o.append(f'>{t}: trova {100 * np.mean(q[y]):.0f}% prec {100 * np.mean(y[q]) if q.any() else 0:.0f}%')
        print(f'  {n:<8} {k:<9}', ' | '.join(o))
    s = np.array([x[:, IX['Music']].mean() for x in E[n].S]); print(f'  {n:<8} Music>.5:', ', '.join(f'{c} {100 * np.mean(s[e0.cl == c] > .5):.0f}%' for c in ge))
print('\n== D. Imparando anche da FMA (verifica incrociata su tutto, ascolto mic)')
Y = np.r_[f0.fam, e0.fam]; G = np.r_[f0.gr % 5, e0.gr]; d = np.r_[f0.dati, e0.dati]; X = {n: np.r_[XA[n], XE[n]] for n in CON}; P = np.zeros((len(Y), len(cl)))
for k in range(5): tr = G != k; P[~tr] = modello().fit(np.concatenate([X[n][tr] for n in CON]), np.concatenate([Y[tr]] * 3)).predict_proba(X['mic'][~tr])
pr = cl[P.argmax(1)]; tab(e0.cl, pr[d == 'fma'], ge, FAM)
for r in ('gtzan', 'ball', 'fma'):
    for s in (0, .7, .85):
        q = (P.max(1) > s) & (d == r); print(f'  {r:<6} soglia {s}:', ' | '.join(f"{f}: trova {100 * np.mean((pr == f)[(d == r) & (Y == f)] & q[(d == r) & (Y == f)]):.0f}% prec {100 * np.mean(Y[q & (pr == f)] == f) if (q & (pr == f)).any() else 0:.0f}%" for f in FAM[:5] if ((d == r) & (Y == f)).any()))

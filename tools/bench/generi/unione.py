"""Cosa fa Otto oggi, e cosa si guadagna unendo YAMNet alle misure ritmiche di ears.js e allargando le famiglie.
python unione.py <cartella npz e json> <mappa classi>"""
import sys, json
import numpy as np
from analizza import C, FAM, media, modello, tab
O = sys.argv[1]; J = {}
for f in ('oggi', 'oggi_fma'):
    for r in json.load(open(f'{O}/{f}.json')):
        if 'err' not in r: J[r['f'].rsplit('.', 1)[0]] = r
def lista(d): return [J.get(n.rsplit('.', 1)[0]) for n in d.nome]
print('== A. Otto oggi: si sveglia? quando? che genere sceglie?')
print(f"{'':21} sveglia% mediana(s) agganciato% | genere scelto (% dei brani)")
righe = {}
for r in J.values(): righe.setdefault(r['c'], []).append(r)
for c, R in sorted(righe.items()):
    v = [r['sveglia'] for r in R if r['sveglia']]; g = [r['genere'] or 'nessuno' for r in R]
    print(f"{c:<20} {100 * len(v) / len(R):6.0f} {np.median(v) if v else 0:9.0f} {100 * np.mean([r['on'] for r in R]):10.0f}   | " + ', '.join(f'{k} {100 * g.count(k) / len(g):.0f}' for k in sorted(set(g), key=lambda k: -g.count(k))[:5]) + f'  (n {len(R)})')
def extra(rr):
    F = ['sub', 'high', 'ff', 'voc', 'hatPB', 'flat', 'rate']; out = []
    for r in rr: out.append([0] * 10 if r is None else [r['F'][k] or 0 for k in F] + [r['on'], r['musicale'], min(r['bpm'], 200) / 100])
    return np.nan_to_num(np.array(out, float))
CON = ('pulito', 'mic'); T = {}
for n in CON:
    a, e = C(n), C('fma_' + n); T[n] = (np.r_[media(a), media(e)], np.r_[a.fam, e.fam], np.r_[a.gr % 5, e.gr], np.r_[a.dati, e.dati], np.r_[a.cl, e.cl]); r = lista(a) + lista(e)
X0, Y, G, D, K = T['pulito']; ha = np.array([x is not None for x in r]); R = extra(r)
LARGHE = dict(classica='orchestra', valzer='orchestra', jazz='club', latino='caldo', reggae='caldo', palco='palco')
W = np.array([LARGHE.get(y, y) for y in Y])
def prova(nome, usaR, y, fams):
    s = ha; A = {n: np.c_[T[n][0], np.repeat(R, 3, 1) * 2] if usaR else T[n][0] for n in CON}; P = None
    for k in range(5):
        tr, te = s & (G != k), s & (G == k); m = modello().fit(np.concatenate([A[n][tr] for n in CON]), np.concatenate([y[tr]] * 2)); 
        if P is None: P = np.zeros((len(y), len(m.classes_)))
        P[te] = m.predict_proba(A['mic'][te])
    pr = m.classes_[P.argmax(1)]; print(f'\n-- {nome}')
    for q in ('gtzan', 'ball', 'fma'):
        for so in (0, .7, .85):
            M = s & (D == q); z = P.max(1) > so
            print(f'  {q:<6}{so:<5}', ' | '.join(f"{f}: trova {100 * np.mean(((pr == f) & z)[M & (y == f)]):.0f}% prec {100 * np.mean(y[M & z & (pr == f)] == f) if (M & z & (pr == f)).any() else 0:.0f}%" for f in fams if (M & (y == f)).any()), f"| palco->scena {100 * np.mean((z & (pr != 'palco'))[M & (y == 'palco')]):.0f}%" if (M & (y == 'palco')).any() else '')
    return pr
print('\n== B. Unione, ascolto mic, verifica incrociata con artisti/album separati')
prova('famiglie strette, solo YAMNet', 0, Y, FAM[:5]); p = prova('famiglie strette, YAMNet + ritmo', 1, Y, FAM[:5]); m = ha & (D == 'fma'); tab(K[m], p[m], sorted(set(K[m])), FAM)
prova('famiglie larghe, solo YAMNet', 0, W, ['orchestra', 'club', 'caldo']); p = prova('famiglie larghe, YAMNet + ritmo', 1, W, ['orchestra', 'club', 'caldo']); tab(K[m], p[m], sorted(set(K[m])), ['orchestra', 'club', 'caldo', 'palco'])

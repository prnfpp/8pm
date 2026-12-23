"""I 6 generi di oggi (ears.js) contro YAMNet, sugli stessi brani; e perché ears.js sbaglia. python seigeneri.py <cartella> <mappa>"""
import json, sys
import numpy as np
from analizza import C, media, modello, tab
O = sys.argv[1]; J = {}
for f in ('oggi', 'oggi_fma'):
    for r in json.load(open(f'{O}/{f}.json')):
        if 'err' not in r: J[r['f'].rsplit('.', 1)[0]] = r
V = dict(techno='elettronica', house='elettronica', hiphop='hiphop', rock='rock', metal='rock', disco='funk', pop='pop'); G6 = ['elettronica', 'hiphop', 'rock', 'funk', 'pop', 'chill']
al = [C('pulito'), C('mic')]; es = [C('fma_pulito'), C('fma_mic')]; X = [np.r_[media(a), media(e)] for a, e in zip(al, es)]
cl = np.r_[al[0].cl, es[0].cl]; D = np.r_[al[0].dati, es[0].dati]; G = np.r_[al[0].gr % 5, es[0].gr]; N = [n.rsplit('.', 1)[0] for n in np.r_[al[0].nome, es[0].nome]]
s = np.array([c in V and n in J for c, n in zip(cl, N)]); y = np.array([V.get(c, '') for c in cl]); oggi = np.array([(J[n]['genere'] or 'nessuno') if n in J else '' for n in N]); pr = np.empty(len(y), 'U12')
for k in range(5):
    tr = s & (G != k); te = s & (G == k); m = modello().fit(np.r_[X[0][tr], X[1][tr]], np.r_[y[tr], y[tr]]); pr[te] = m.predict(X[1][te])
for q in ('gtzan', 'fma'):
    m = s & (D == q)
    print(f'== {q}: Otto oggi (pulito)'); tab(cl[m], oggi[m], sorted(set(cl[m])), G6 + ['nessuno']); print(f'== {q}: YAMNet + modello lineare (mic, verifica incrociata)'); tab(cl[m], pr[m], sorted(set(cl[m])), G6)
    d = m & (oggi != 'nessuno'); print(f"giusti: oggi {100 * np.mean(oggi[m] == y[m]):.0f}% (solo quando decide: {100 * np.mean(oggi[d] == y[d]):.0f}%), YAMNet {100 * np.mean(pr[m] == y[m]):.0f}% (sugli stessi: {100 * np.mean(pr[d] == y[d]):.0f}%)\n")
print('== misure medie di ears.js (sub ff voc hat/battito flat rate) e punteggi che ne escono')
n = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
for c in ('techno', 'house', 'dnb', 'hiphop', 'disco', 'pop', 'rock', 'metal'):
    R = [r for r in J.values() if r['c'] == c and r['genere']]; F = {k: np.array([r['F'][k] for r in R]) for k in ('sub', 'ff', 'voc', 'hatPB', 'flat', 'rate', 'high')}
    sb, voc, hat, fl, ff = n(F['sub'], .25, .75), n(F['voc'], .7, 3), n(F['hatPB'], .6, 2.5), n(F['flat'], .12, .4), F['ff']
    print(f'{c:<8}', ' '.join(f'{k} {np.mean(v):.2f}' for k, v in F.items()), '| elettronica %.2f = 1.3ff %.2f -.9voc %.2f -.7flat %.2f; hiphop~%.2f di cui voc %.2f' % (np.mean(1.3 * ff + .5 * sb + .3 * hat - .9 * voc - .7 * fl + .1), 1.3 * ff.mean(), -.9 * voc.mean(), -.7 * fl.mean(), np.mean(1.4 * voc + .6 * sb + .5 * (1 - ff) + .25 * hat), 1.4 * voc.mean()))

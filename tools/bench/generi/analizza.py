"""Analisi dei punteggi di estrai.py: python analizza.py <cartella npz>"""
import sys, os, re, csv, json, warnings
warnings.filterwarnings('ignore')
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
OUT, MAP = sys.argv[1], sys.argv[2]
NOMI = [r['display_name'] for r in csv.DictReader(open(MAP))]; IX = {n: i for i, n in enumerate(NOMI)}
FAM = ['classica', 'jazz', 'valzer', 'latino', 'reggae', 'palco', 'altro']
F_DI = dict(classical='classica', jazz='jazz', blues='jazz', reggae='reggae', Waltz='valzer', VienneseWaltz='valzer', Tango='latino', Samba='latino', ChaChaCha='latino', Jive='jazz', Quickstep='jazz',
            hiphop='palco', disco='palco', pop='palco', rock='palco', metal='palco', country='palco', continuo='altro', pause='altro', brusio4='altro', brusio8='altro', rumore='altro')
F_DI.update(dict(swing='jazz', latino='latino', valzer='valzer', techno='palco', house='palco', dnb='palco', funk='palco', funk_el='palco', folk='palco', ambient='palco', parlato='altro'))
F_DI.update({'Rumba-American': 'latino', 'Rumba-International': 'latino', 'Rumba-Misc': 'latino'})
ART = json.load(open(f'{OUT}/artisti.json')) if os.path.exists(f'{OUT}/artisti.json') else {}      # da scarica_fma.py: mai lo stesso artista FMA in allenamento e in verifica
class C:
    def __init__(s, nome):
        z = np.load(f'{OUT}/{nome}.npz'); s.dati, s.cl, s.nome, s.n = z['dati'], z['classe'], z['nome'], z['n']; o = np.r_[0, np.cumsum(s.n)]
        X = z['S']; s.S = [X[o[i]:o[i + 1]] for i in range(len(s.n))]
        if 'E' in z: E = z['E']; s.E = [(E[o[i]:o[i + 1]].astype(np.float32) + 128) * 0.022328350692987442 for i in range(len(s.n))]
        s.fam = np.array([F_DI[c] for c in s.cl]); s.gr = np.array([gruppo(d, n, k) for k, (d, n) in enumerate(zip(s.dati, s.nome))])
def gruppo(d, n, k):
    # mai lo stesso artista/album in allenamento e in verifica: GTZAN a blocchi di 20 numeri vicini, Ballroom per album, voci per metà delle frasi
    if d == 'gtzan': return int(n.split('.')[1]) // 20
    if d == 'ball': return sum(map(ord, re.sub(r'[-_]?\d+\.wav$', '', n))) % 5
    if d == 'voce': return int(n.split('.')[1]) % 2
    if d == 'fma': return ART.get(n[:6], k) % 5
    if d in ('funk', 'piu'): return int(n.split('-')[0]) % 5      # per artista: ce ne sono fino a 3 brani
    return int(n.split('-')[0]) - 1       # ESC-50: fold ufficiale
lg = lambda S: np.log(np.clip(S, 1e-4, 1) / (1 - np.clip(S, 1e-4, .9999)))
def media(c): return np.array([lg(s).mean(0) for s in c.S])
def modello(): return make_pipeline(StandardScaler(), LogisticRegression(C=.003, max_iter=400, class_weight='balanced'))
def tab(vero, pred, righe, col):
    print(' ' * 21 + ' '.join(f'{c[:8]:>8}' for c in col) + '    n')
    for r in righe:
        m = vero == r
        if m.any(): print(f'{r:<20} ' + ' '.join(f'{100 * np.mean(pred[m] == c):8.0f}' for c in col) + f'  {m.sum():4d}')
if __name__ == '__main__':
    P = C('pulito'); muse = np.isin(P.dati, ['gtzan', 'ball'])
    print('== 1. YAMNet così com\'è: punteggio medio "Music" e "Speech"')
    CON = ['pulito', 'mic', 'brusio6', 'brusio0', 'brusio-6', 'piano', 'pianissimo']; D = {c: C(c) for c in CON}
    for n, d in D.items():
        M = np.array([s[:, IX['Music']].mean() for s in d.S]); V = np.array([s[:, IX['Speech']].mean() for s in d.S])
        print(f'{n:<11}', ' '.join(f'{e}: M {np.median(M[m]):.2f} V {np.median(V[m]):.2f} M>.5 {100 * np.mean(M[m] > .5):.0f}% |' for e, m in [('gtzan', d.dati == 'gtzan'), ('classica', d.cl == 'classical'), ('ball', d.dati == 'ball'), ('parlato', d.cl == 'continuo'), ('brusio8', d.cl == 'brusio8'), ('rumori', d.dati == 'esc')]))
    print('\n== 2. Classi YAMNet più distintive per genere (differenza media in logit, pulito)')
    X = {n: media(d) for n, d in D.items()}
    for c in sorted(set(P.cl[muse])):
        m = P.cl == c; d = X['pulito'][m].mean(0) - X['pulito'][muse & ~m].mean(0); t = np.argsort(-d)[:6]
        print(f'{c:<20}', ', '.join(f'{NOMI[i]} +{d[i]:.1f}' for i in t))
    print('\n== 3. Famiglia, senza allenamento (somma di classi YAMNet, media 30 s)')
    Z = {'classica': ['Classical music', 'Opera', 'Orchestra', 'String section', 'Violin, fiddle', 'Cello'], 'jazz': ['Jazz', 'Swing music', 'Blues', 'Saxophone', 'Double bass'], 'reggae': ['Reggae'], 'latino': ['Salsa music', 'Music of Latin America', 'Flamenco'], 'palco': ['Pop music', 'Hip hop music', 'Rock music', 'Heavy metal', 'Electronic music', 'Disco', 'Funk', 'Dance music']}
    z = np.stack([np.array([s[:, [IX[k] for k in v]].max(1).mean() for s in P.S]) for v in Z.values()], 1); zp = np.array(list(Z))[z.argmax(1)]
    tab(P.cl[muse], zp[muse], sorted(set(P.cl[muse])), list(Z))
    print('\n== 4. Con piccolo modello lineare sopra YAMNet (verifica incrociata, artisti/album separati)')
    for alle in (['pulito'], ['pulito', 'mic', 'brusio6', 'brusio0']):
        pr = {n: np.empty(len(P.cl), 'U9') for n in CON}
        for g in range(5):
            tr = P.gr != g
            m = modello().fit(np.concatenate([X[a][tr] for a in alle]), np.concatenate([P.fam[tr]] * len(alle)))
            for n in CON: pr[n][~tr] = m.predict(X[n][~tr])
        print('\nallenato su', alle)
        for n in CON:
            print(f'  {n:<11}', ' '.join(f'{f} {100 * np.mean(pr[n][P.fam == f] == f):.0f}%' for f in FAM), '| palco->scena', f"{100 * np.mean(~np.isin(pr[n][P.fam == 'palco'], ['palco', 'altro'])):.0f}%")
        for n in (['pulito'] if len(alle) == 1 else ['mic']): print(f'  dettaglio, ascolto {n}'); tab(P.cl, pr[n], sorted(set(P.cl)), FAM)

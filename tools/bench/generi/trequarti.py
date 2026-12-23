"""Il 3/4 si riconosce dal ritmo? python trequarti.py <cartella dati>
Autocorrelazione degli attacchi: per ogni battito possibile (75-210 BPM) confronta i multipli di 3 con quelli di 2 e 4."""
import sys, glob, os, re, warnings
warnings.filterwarnings('ignore')
import numpy as np, soundfile as sf
from multiprocessing import Pool
from scipy.signal import resample_poly, stft
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import roc_auc_score
D = sys.argv[1]
def car(f):
    x, sr = sf.read(f, dtype='float32', always_2d=True); x = x.mean(1); g = np.gcd(sr, 11025); x = resample_poly(x, 11025 // g, sr // g)
    fr, _, Z = stft(x, 11025, nperseg=512, noverlap=512 - 110); M = np.log1p(100 * np.abs(Z)); hz = 11025 / 110; out = []; reg = []
    for lo, hi in ((0, 180), (180, 1500), (1500, 5500)):
        o = np.maximum(0, np.diff(M[(fr >= lo) & (fr < hi)], axis=1)).sum(0); o = o - np.convolve(o, np.ones(100) / 100, 'same'); n = len(o)
        a = np.fft.irfft(np.abs(np.fft.rfft(o, 2 * n)) ** 2)[:n]; a = a / (a[0] + 1e-9) * n / (n - np.arange(n)); out.append(a)
    A = np.mean(out, 0); P = 60 / np.arange(75, 211, 1.0)
    at = lambda a, t: np.interp(t * hz, np.arange(len(a)), a)
    s = np.array([at(A, P) + at(A, 3 * P) + at(A, 6 * P) + at(A, 2 * P) + at(A, 4 * P)]).ravel(); 
    tre = [at(a, 3 * P) + at(a, 6 * P) - at(a, 2 * P) - at(a, 4 * P) for a in out + [A]]
    b = np.argsort(-s)[:3]; k3 = (at(A, P) + at(A, 3 * P) + at(A, 6 * P)).max(); k4 = (at(A, P) + at(A, 2 * P) + at(A, 4 * P)).max()
    r = np.concatenate([[t[b[0]] for t in tre], [t.max() for t in tre], [t.min() for t in tre], [k3 - k4, k3, k4, A[30:].max()]])
    return np.nan_to_num(r)
if __name__ == '__main__':
    B = sorted(glob.glob(f'{D}/ball/BallroomData/*/*.wav')); y = np.array(['altz' in f for f in B]); alb = np.array([sum(map(ord, re.sub(r'[-_]?\d+\.wav$', '', os.path.basename(f)))) % 5 for f in B])
    G = [f for f in sorted(glob.glob(f'{D}/gtzan/genres/*/*.wav')) if 'jazz.00054' not in f and '/._' not in f]
    with Pool(2) as p: X = np.array(p.map(car, B, 16)); XG = np.array(p.map(car, G, 16))
    print('Ballroom,', y.sum(), 'valzer su', len(y)); print('  regola secca k3>k4: trova', f"{100 * np.mean(X[y][:, 12] > 0):.0f}%, falsi {100 * np.mean(X[~y][:, 12] > 0):.0f}%")
    mk = lambda: make_pipeline(StandardScaler(), LogisticRegression(class_weight='balanced', max_iter=500)); p = np.zeros(len(y))
    for k in range(5): p[alb == k] = mk().fit(X[alb != k], y[alb != k]).predict_proba(X[alb == k])[:, 1]
    print('  modello, album separati: AUC', round(roc_auc_score(y, p), 3)); M = mk().fit(X, y); pg = M.predict_proba(XG)[:, 1]; cg = np.array([f.split('/')[-2] for f in G])
    for s in (.5, .7, .85, .95): print(f'  soglia {s}: valzer trovati {100 * np.mean(p[y] > s):.0f}% (viennesi {100 * np.mean(p[["Vienn" in f for f in B]] > s):.0f}%), falsi balli in 4/4 {100 * np.mean(p[~y] > s):.0f}% | GTZAN sopra soglia:', ', '.join(f'{c} {100 * np.mean(pg[cg == c] > s):.0f}%' for c in sorted(set(cg))))
    W = sorted(glob.glob(f'{D}/fma/audio/*/*.mp3')); 
    def ok(f):
        try: return car(f)
        except Exception: return None
    R = [(f.split('/')[-2], r) for f in W for r in [ok(f)] if r is not None]; pf = M.predict_proba(np.array([r for _, r in R]))[:, 1]; cf = np.array([c for c, _ in R])
    for s in (.5, .85): print(f'  FMA soglia {s}:', ', '.join(f'{c} {100 * np.mean(pf[cf == c] > s):.0f}%' for c in sorted(set(cf))))

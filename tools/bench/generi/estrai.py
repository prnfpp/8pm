"""Punteggi YAMNet (S: 521 classi; E: i 1.024 valori che li precedono, interi da -128; una finestra ogni 0,975 s) per ogni brano, in una condizione d'ascolto.
Uso: python estrai.py <cartella dati> <yamnet.tflite> <condizione> <uscita.npz> [gruppo]
  dati/gtzan/genres/<genere>/*.wav   GTZAN
  dati/ball/BallroomData/<ballo>/*.wav  Ballroom (ISMIR 2004)
  dati/fleurs/dev/*.wav              frasi italiane, per parlato e brusio
  dati/fma/audio/<genere>/*.mp3      FMA, verifica indipendente (gruppo 'fma', vedi scarica_fma.py)
  dati/fma_funk/<artista>-<brano>.mp3, dati/fma_funk_el/...  funk vero e funk elettronico da FMA, per l'allenamento (gruppo 'funk')
  dati/fma_piu/<genere>/<artista>-<brano>.mp3  altri brani FMA, per l'allenamento (gruppo 'piu')
  dati/esc/ESC-50-master/audio/*.wav rumori d'ambiente
Condizioni: pulito | piano (-40 dB) | pianissimo (-60 dB) | mic (stanza + cassa piccola + fruscio)
            | brusio6 | brusio0 | brusio-6 (stanza, con 8 voci: musica sopra le voci di tot dB)"""
import sys, os, glob, random
import numpy as np, soundfile as sf
from multiprocessing import Pool
from scipy.signal import resample_poly, butter, sosfilt, fftconvolve
SR, WIN = 16000, 15600; EMB = 'tower0/network/layer28/reduce_mean'
dati, modello, cond, uscita = sys.argv[1:5]
solo = sys.argv[5].split(',') if len(sys.argv) > 5 else ['gtzan', 'ball', 'voce', 'esc']
rms = lambda x: float(np.sqrt(np.mean(x ** 2))) or 1.0

def leggi(f):
    x, sr = sf.read(f, dtype='float32', always_2d=True); x = x.mean(1)
    g = np.gcd(sr, SR)
    return resample_poly(x, SR // g, sr // g).astype(np.float32) if sr != SR else x

FRASI = sorted(glob.glob(f'{dati}/fleurs/dev/*.wav'))
def parlato(n, voci, pausa, seed, frasi):
    r = random.Random(seed); out = np.zeros(n, np.float32)
    for _ in range(voci):
        p = -int(r.random() * 5 * SR) if voci > 1 else 0
        while p < n:
            w = leggi(r.choice(frasi)); w = w / rms(w); a = max(0, -p); b = min(len(w), n - p)
            if b > a: out[p + a:p + b] += w[a:b]
            p += len(w) + int(pausa * SR)
    return out

def stanza(x, seed):
    """riverbero sintetico (RT60 0,3-0,8 s), cassa piccola/microfono (120 Hz-7 kHz), fruscio rosa a -25 dB"""
    R = np.random.RandomState(seed); rt = R.uniform(.3, .8); n = int(rt * SR)
    ir = R.randn(n) * np.exp(-6.9 * np.arange(n) / n); ir *= .6 / np.sqrt((ir ** 2).sum()); ir[0] = 1
    y = fftconvolve(x, ir)[:len(x)]
    y = sosfilt(butter(2, [120, 7000], 'band', fs=SR, output='sos'), y); y = y / rms(y)
    f = np.fft.rfft(R.randn(len(y))); f /= np.sqrt(np.arange(len(f)) + 1); p = np.fft.irfft(f, len(y))
    return (y + p / rms(p) * 10 ** (-25 / 20)).astype(np.float32)

def lavori():
    L = []
    if 'gtzan' in solo: L += [('gtzan', os.path.basename(os.path.dirname(f)), f) for f in sorted(glob.glob(f'{dati}/gtzan/genres/*/*.wav')) if not os.path.basename(f).startswith('.')]
    if 'ball' in solo: L += [('ball', os.path.basename(os.path.dirname(f)), f) for f in sorted(glob.glob(f'{dati}/ball/BallroomData/*/*.wav'))]
    if 'fma' in solo: L += [('fma', os.path.basename(os.path.dirname(f)), f) for f in sorted(glob.glob(f'{dati}/fma/audio/*/*.mp3'))]
    if 'funk' in solo: L += [('funk', c, f) for c in ('funk', 'funk_el') for f in sorted(glob.glob(f'{dati}/fma_{c}/*.mp3'))]
    if 'piu' in solo: L += [('piu', os.path.basename(os.path.dirname(f)), f) for f in sorted(glob.glob(f'{dati}/fma_piu/*/*.mp3'))]
    if 'voce' in solo:
        # 120 prove per tipo; le pari usano la prima metà delle frasi, le dispari la seconda
        for tipo in ('continuo', 'pause', 'brusio4', 'brusio8'): L += [('voce', tipo, i) for i in range(120)]
    if 'esc' in solo: L += [('esc', 'rumore', f) for f in sorted(glob.glob(f'{dati}/esc/ESC-50-master/audio/*.wav'))]
    return L

def init():
    global I, ii, oo, ee
    from ai_edge_litert.interpreter import Interpreter
    I = Interpreter(modello, num_threads=1, experimental_preserve_all_tensors=True); I.allocate_tensors(); ee = next(d['index'] for d in I.get_tensor_details() if d['name'] == EMB); ii = I.get_input_details()[0]['index']; oo = I.get_output_details()[0]['index']

def fai(a):
    k, (d, c, f) = a
    try:
        if d == 'voce':
            meta = len(FRASI) // 2; fr = FRASI[:meta] if f % 2 == 0 else FRASI[meta:]
            v, p = {'continuo': (1, .3), 'pause': (1, 3.5), 'brusio4': (4, .3), 'brusio8': (8, .3)}[c]
            x = parlato(30 * SR, v, p, 7919 * f + 13, fr); nome = f'{c}.{f:03d}'
        else: x = leggi(f); nome = os.path.basename(f)
    except Exception as e: return k, str(f), None
    x = x / rms(x)
    if cond.startswith('brusio') and d in ('gtzan', 'ball', 'fma', 'funk', 'piu'):
        b = parlato(len(x), 8, .3, k, FRASI); x = x + b / rms(b) * 10 ** (-float(cond[6:]) / 20)
    if cond == 'mic' or cond.startswith('brusio'): x = stanza(x, k)
    x = x / rms(x) * {'piano': .001, 'pianissimo': .0001}.get(cond, .1)
    x = np.clip(x, -1, 1); S = []; E = []
    for p in range(0, max(1, len(x) - WIN + 1), WIN):
        w = x[p:p + WIN]; w = np.pad(w, (0, WIN - len(w)))
        I.set_tensor(ii, w.astype(np.float32).reshape(I.get_input_details()[0]['shape'])); I.invoke(); S.append(I.get_tensor(oo)[0].copy()); E.append(I.get_tensor(ee).reshape(-1).copy())
    return k, nome, (np.array(S, np.float32), np.array(E, np.int8))

if __name__ == '__main__':
    L = lavori(); R = [None] * len(L); persi = []
    with Pool(4, init) as P:
        for k, nome, S in P.imap_unordered(fai, list(enumerate(L)), chunksize=8):
            if S is None: persi.append(nome)
            else: R[k] = (nome, S)
    ok = [i for i in range(len(L)) if R[i]]
    np.savez(uscita, dati=[L[i][0] for i in ok], classe=[L[i][1] for i in ok], nome=[R[i][0] for i in ok], n=[len(R[i][1][0]) for i in ok], S=np.concatenate([R[i][1][0] for i in ok]), E=np.concatenate([R[i][1][1] for i in ok]))
    print(cond, len(ok), 'brani, illeggibili:', persi)

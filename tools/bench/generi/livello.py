"""YAMNet e il volume: da che livello in giù smette di capire, e basta portare il segnale a -20 dBFS? python livello.py <dati> <yamnet.tflite>"""
import sys, glob, numpy as np, soundfile as sf
from scipy.signal import resample_poly
from ai_edge_litert.interpreter import Interpreter
D, M = sys.argv[1:3]; I = Interpreter(M, num_threads=1); I.allocate_tensors(); i, o = I.get_input_details()[0], I.get_output_details()[0]['index']
F = [f for g in sorted(glob.glob(f'{D}/gtzan/genres/*')) for f in sorted(glob.glob(g + '/[a-z]*.wav'))[:8]]
def pun(w): I.set_tensor(i['index'], np.clip(w, -1, 1).astype(np.float32).reshape(i['shape'])); I.invoke(); return I.get_tensor(o)[0].copy()
X = []
for f in F:
    x, sr = sf.read(f, dtype='float32'); g = np.gcd(sr, 16000); x = resample_poly(x, 16000 // g, sr // g); x /= np.sqrt(np.mean(x ** 2)); X += [x[p:p + 15600] for p in range(80000, 300000, 47000)]
rif = np.array([pun(.1 * w) for w in X]); musica = 132
print('livello(dBFS) Music medio  Music>.5  stessa classe-genere del riferimento')
G = list(range(211, 270))
for db in (0, -10, -20, -30, -40, -50, -60, -70):
    s = np.array([pun(10 ** (db / 20) * w) for w in X]); print(f'{db:8d} {s[:, musica].mean():12.2f} {100 * np.mean(s[:, musica] > .5):9.0f}% {100 * np.mean(s[:, G].argmax(1) == rif[:, G].argmax(1)):9.0f}%')
q = np.random.RandomState(0); print('Silenzio con fruscio, portato a -20 dBFS dal volume automatico: Music', np.mean([pun(.1 * q.randn(15600))[musica] for _ in range(40)]).round(3))

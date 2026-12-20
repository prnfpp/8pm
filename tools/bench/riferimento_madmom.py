"""Riferimento automatico di battiti e "uno" per i brani EDM di GiantSteps, con madmom.

GiantSteps ha il BPM annotato a mano ma non i battiti: questo script li calcola con il tracker
di madmom (RNN + DBN, 4 battiti per battuta) e tiene solo i brani in cui il BPM di madmom
coincide entro il 4% con quello annotato a mano. È un riferimento, non una verità: sull'"uno"
madmom stesso sbaglia una parte delle volte.

Uso: python riferimento_madmom.py <cartella giantsteps-tempo-dataset> <cartella wav> <cartella dati uscita>
I wav sono gli mp3 di GiantSteps convertiti a 22050 Hz mono 16 bit (ffmpeg -ac 1 -ar 22050 -sample_fmt s16).
"""
import os, sys
from multiprocessing import Pool

GRUPPI = {'house': ['house', 'deep-house', 'tech-house', 'electro-house', 'progressive-house', 'indie-dance-nu-disco', 'minimal'],
          'techno': ['techno', 'hardcore-hard-techno'], 'trance': ['trance', 'psy-trance']}
GENERE = {s: g for g, l in GRUPPI.items() for s in l}


def calcola(args):
    wav, = args
    from madmom.features.downbeats import RNNDownBeatProcessor, DBNDownBeatTrackingProcessor
    return DBNDownBeatTrackingProcessor(beats_per_bar=[4], fps=100)(RNNDownBeatProcessor()(wav))


def main(gs, wavdir, out):
    lavori = []
    for f in sorted(os.listdir(os.path.join(gs, 'annotations', 'genre'))):
        nome = f.replace('.genre', '')
        g = GENERE.get(open(os.path.join(gs, 'annotations', 'genre', f)).read().strip())
        if g: lavori.append((nome, g))
    os.makedirs(os.path.join(out, 'ann'), exist_ok=True)
    with Pool(os.cpu_count()) as p:
        risultati = p.map(calcola, [(os.path.join(wavdir, n + '.wav'),) for n, _ in lavori])
    tenuti = 0
    for (nome, g), b in zip(lavori, risultati):
        t = [x[0] for x in b]
        if len(t) < 20: continue
        ib = sorted(t[i] - t[i - 1] for i in range(1, len(t)))
        vero = float(open(os.path.join(gs, 'annotations_v2', 'tempo', nome + '.bpm')).read().split()[0])
        if abs(60 / ib[len(ib) // 2] / vero - 1) > 0.04: continue
        idn = nome.split('.')[0]
        os.makedirs(os.path.join(out, 'genres', g), exist_ok=True)
        dst = os.path.join(out, 'genres', g, '%s.%s.wav' % (g, idn))
        if not os.path.exists(dst): os.symlink(os.path.abspath(os.path.join(wavdir, nome + '.wav')), dst)
        with open(os.path.join(out, 'ann', '%s.%s.beats' % (g, idn)), 'w') as fh:
            for tt, pos in b: fh.write('%.3f\t%d\n' % (tt, int(pos)))
        tenuti += 1
    print('tenuti', tenuti, 'su', len(lavori))


if __name__ == '__main__':
    main(*sys.argv[1:4])

"""Svegliarsi con YAMNet invece che col ritmo: media di "Music" su 5 s sopra soglia per 3 s di fila. python risveglio.py <npz> <mappa>"""
import numpy as np
from analizza import C, IX
def quando(s, so, k=5, st=3):
    m = s[:, IX['Music']]; n = 0
    for t in range(k - 1, len(m)):
        n = n + 1 if m[t - k + 1:t + 1].mean() > so else 0
        if n >= st: return t + 1
    return None
for n in ('pulito', 'mic', 'brusio6', 'brusio0', 'brusio-6'):
    c = C(n); L = [c]
    if n in ('pulito', 'mic', 'brusio6'): L.append(C('fma_' + n))
    for so in (.3, .5, .7):
        r = {}
        for d in L:
            for j, s in enumerate(d.S):
                if d.dati[j] == 'esc': continue
                k = 'classica' if d.cl[j] == 'classical' else 'ambient' if d.cl[j] == 'ambient' else 'FMA parlato' if d.cl[j] == 'parlato' else d.cl[j] if d.dati[j] == 'voce' else 'altra musica'
                r.setdefault(k, []).append(quando(s, so))
        print(f'{n:<8} >{so}', ' | '.join(f"{k}: {100 * np.mean([x is not None for x in v]):.0f}%" + (f" in {np.median([x for x in v if x]):.0f} s" if any(v) else '') for k, v in r.items()))
c = C('mic'); e = c.dati == 'esc'; import csv, sys, os, collections
u = collections.Counter(n.split('-')[-1][:-4] for n, s, z in zip(c.nome, c.S, e) if z and s[:, IX['Music']].mean() > .3); print('rumori ESC-50 scambiati per musica (codice classe):', dict(u), 'su', e.sum())

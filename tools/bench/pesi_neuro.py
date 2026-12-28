"""Riduce i pesi di BeatNet a 8 bit per js/neuro.js.
Uso: python pesi_neuro.py model_1_weights.pt js/neuro.bin
Il file .pt è nel pacchetto PyPI BeatNet (licenza CC BY 4.0): il modello 1 è quello allenato senza GTZAN.
Ogni riga: scala in float32 e pesi in int8; i vettori restano in float32.
"""
import struct
import sys

import torch

pesi = torch.load(sys.argv[1], map_location="cpu", weights_only=True)
with open(sys.argv[2], "wb") as out:
    for nome in ["conv1.weight", "conv1.bias", "linear0.weight", "linear0.bias",
                 "lstm.weight_ih_l0", "lstm.weight_hh_l0", "lstm.bias_ih_l0", "lstm.bias_hh_l0",
                 "lstm.weight_ih_l1", "lstm.weight_hh_l1", "lstm.bias_ih_l1", "lstm.bias_hh_l1",
                 "linear.weight", "linear.bias"]:
        m = pesi[nome].float()
        for riga in m.reshape(m.shape[0], -1).tolist():
            if len(riga) == 1:
                out.write(struct.pack("<f", riga[0]))
                continue
            k = max(abs(v) for v in riga) / 127 or 1.0
            out.write(struct.pack("<f", k) + struct.pack(f"<{len(riga)}b", *(round(v / k) for v in riga)))

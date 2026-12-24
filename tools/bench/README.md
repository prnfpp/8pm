# Banco di prova dell'analisi audio

Fa girare `js/ears.js` (lo stesso file della pagina, senza modifiche) su brani veri con battiti e "uno" annotati a mano, molto più veloce del tempo reale (circa 1 s per un brano da 30 s).

## Dati

- **Audio**: GTZAN, 1000 brani da 30 s in 10 generi (blues, classica, country, disco, hip hop, jazz, metal, pop, reggae, rock). Su Hugging Face: `marsyas/gtzan`, file `data/genres.tar.gz`.
- **Annotazioni**: battiti e posizione nella battuta, dal repository GitHub `TempoBeatDownbeat/gtzan_tempo_beat` (cartella `beats/`, file `gtzan_<genere>_000NN.beats`).

- **House, techno, trance**: GiantSteps Tempo, 664 estratti da 2 minuti di Beatport con il BPM annotato a mano (repository GitHub `GiantSteps/giantsteps-tempo-dataset`; gli mp3 si scaricano con il suo `audio_dl.sh`). I battiti e l'"uno" **non** sono annotati a mano: `riferimento_madmom.py` li calcola con madmom e tiene solo i brani dove il suo BPM coincide con quello umano (202 su 216). È un riferimento automatico: per l'"uno" sulla house i numeri vanno presi con cautela.

I dati non sono nel repository: vanno scaricati in una cartella con questa forma.

```
dati/
  genres/<genere>/<genere>.000NN.wav
  ann/<genere>.000NN.beats
```

Le annotazioni vanno rinominate da `gtzan_rock_00012.beats` a `rock.00012.beats`.

## Uso

```bash
node tools/bench/eval.js /percorso/dati
```

```bash
SPLIT=dispari node tools/bench/eval.js /percorso/dati
```

`SPLIT=dispari` usa solo i brani con numero dispari, che il modello dell'"uno" non ha visto in allenamento: è il numero onesto. `SPLIT=pari` usa solo quelli pari. `TUNE='{"center":120}'` cambia al volo i parametri di `Ears.TUNE`.

## Cosa misura

- **battiti-F**: battiti trovati che cadono entro 70 ms da quelli annotati (F-measure), dal secondo 15.
- **uno-giusto**: tra i battiti giusti, quelli con la posizione nella battuta giusta. A caso sarebbe il 25%.
- **mezza-battuta**: battiti con l'"uno" scambiato con il "tre".
- **uno-dopo-22s**: come sopra, ma solo dal secondo 22, quando il modello ha ascoltato più battute.
- **bpm-giusto / doppio / metà**: BPM finale entro il 4% di quello annotato, il doppio o la metà.

Con brani da 30 s l'"uno" ha pochi secondi per assestarsi: in una canzone intera di 3-4 minuti va meglio di quanto misurato qui.

## Musica con le voci sopra

`festa.js` mescola ai brani un brusio di 8 voci a vari livelli e misura quante volte aggancia. `brusio.js` prova solo le voci: ogni modifica alle soglie va controllata con tutti e due.

```bash
node tools/bench/festa.js /percorso/dati/genres /percorso/voci 10
```

## Il modello dell'"uno"

`train.js` allena i pesi `DW` di `estimateDownbeat()` in `js/ears.js`:

1. `collect.js` fa girare tutti i brani e salva per ogni battito le caratteristiche grezze e la posizione vera.
2. `train.js` allena un modello lineare: per ognuno dei 4 modi di dividere 16 battiti in battute dà un punteggio guardando i 4 battiti di ogni battuta, e impara a dare il punteggio più alto alla divisione giusta.

```bash
node tools/bench/collect.js /percorso/dati /tmp/recs.json
```

```bash
node tools/bench/train.js /tmp/recs.json /tmp/pesi.json
```

Con `SPLIT=pari` allena solo sui brani pari, per misurare poi sui dispari. Senza, allena su tutto: è la versione nella pagina.

## Voci e brusio

`brusio.js` controlla che il parlato non faccia agganciare un ritmo. Prende una cartella di frasi in WAV a 16 bit, tutte alla stessa frequenza, e ne compone prove da 90 s: parlato continuo, parlato con pause, brusio di 4 e di 8 voci.

```bash
node tools/bench/brusio.js /percorso/voci 14
```

Le voci usate per tarare `MUSICAL` e `STILL_MUSICAL` vengono da FLEURS italiano (`google/fleurs` su Hugging Face, `data/it_it/audio/dev.tar.gz`, le prime 160 in ordine di nome) e da LibriSpeech dev-clean; quelle per la verifica sono le 160 di FLEURS successive. Vanno convertite prima, per esempio con `ffmpeg -i frase.wav -ac 1 -ar 32000 -sample_fmt s16 voci/frase.wav`.

| Agganci a vuoto, voci di verifica | Prima | Ora |
|---|---|---|
| Parlato continuo | 12 su 14 | 0 su 14 |
| Parlato con pause di 3,5 s | 14 su 14 | 4 su 14 |
| Brusio di 4 voci | 3 su 14 | 0 su 14 |
| Brusio di 8 voci | 2 su 14 | 0 su 14 |

## La scelta del BPM

`collect_tempo.js` salva le autocorrelazioni usate per stimare il tempo, con il BPM vero; `train_tempo.js` allena i pesi `TEMPO_W` di `js/ears.js`.

```bash
node tools/bench/collect_tempo.js /tmp/tempo.json lista.tsv
```

```bash
ESCLUDI=escludi.txt SPLIT=pari node tools/bench/train_tempo.js /tmp/tempo.json /tmp/pesi_tempo.json
```

`lista.tsv` ha una riga per brano: percorso del wav, tab, BPM vero. `escludi.txt` elenca i brani GiantSteps di drum and bass, dubstep, breaks, glitch hop, hardcore, psytrance, chill-out, hip hop, reggae-dub e dj-tools: lì il BPM annotato segue convenzioni opposte (174 contro 87, 140 contro 70) e confonde il modello. Allenare su tutti i dati senza `SPLIT=pari` oggi non converge bene: nella pagina ci sono i pesi allenati sui brani pari.

## La rete neurale

`js/neuro.js` calcola BeatNet in JavaScript. I pesi si rigenerano così, dal file nel pacchetto PyPI `BeatNet`:

```bash
python tools/bench/pesi_neuro.py model_1_weights.pt js/neuro.bin
```

`TUNE='{"neural":false}'` spegne la rete e misura l'analisi classica.

## Drop e BPM su house e techno

```bash
META=dispari node tools/bench/drop.js /percorso/giantsteps-tempo-dataset /percorso/wav 160
```

## Risultati storici, prima della rete (brani dispari, mai visti in allenamento)

I numeri attuali sono nel README principale.

| | Prima | Ora |
|---|---|---|
| GTZAN, BPM giusto | 61% | 63% |
| GTZAN, battiti giusti (F) | 59% | 61% |
| House/techno, BPM giusto | 65% | 93% |
| House/techno, battiti giusti (F) | 56% | 62% |
| GTZAN, "uno" giusto | 26% | 38-44% |
| House/techno, "uno" giusto (riferimento automatico) | 32% | 32-35% |

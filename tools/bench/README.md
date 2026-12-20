# Banco di prova dell'analisi audio

Fa girare `js/ears.js` (lo stesso file della pagina, senza modifiche) su brani veri con battiti e "uno" annotati a mano, molto più veloce del tempo reale (circa 1 s per un brano da 30 s).

## Dati

- **Audio**: GTZAN, 1000 brani da 30 s in 10 generi (blues, classica, country, disco, hip hop, jazz, metal, pop, reggae, rock). Su Hugging Face: `marsyas/gtzan`, file `data/genres.tar.gz`.
- **Annotazioni**: battiti e posizione nella battuta, dal repository GitHub `TempoBeatDownbeat/gtzan_tempo_beat` (cartella `beats/`, file `gtzan_<genere>_000NN.beats`).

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

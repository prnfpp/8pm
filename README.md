# 8PM — the adventures of Otto

Un personaggio in pixel art 8-bit che balla a tempo con la musica che senti nella stanza. È pensato come visual per maxi schermi o proiezioni di un DJ set o di un live, e come cornice da arredo: in silenzio è un orologio a sabbia 8-bit, quando sente musica si sveglia Otto. Progetto della cornice: [docs/livello-2-cornice.md](docs/livello-2-cornice.md).

Gira tutto nel browser: ascolta dal microfono, trova BPM e battito, riconosce build-up e drop e reagisce.

## Online

Il sito è pubblicato su GitHub Pages a ogni push su `main`: https://prnfpp.github.io/8pm/

Pages serve in HTTPS, quindi il microfono funziona. Per attivarlo la prima volta: Settings → Pages → Source: **GitHub Actions**.

## Come si prova in locale

Serve un server locale, perché il microfono e l'AudioWorklet non funzionano aprendo il file direttamente:

```bash
python3 -m http.server 8765
```

Poi apri http://localhost:8765 in Chrome, premi **Avvia microfono** e fai partire la musica dalle casse. Ci sono anche quattro brani demo sintetici: elettronica, rap boom bap, trap e ballata.

## Modalità

- **Auto** (predefinita): orologio in silenzio, avventura quando Otto sta capendo la musica (inizio, cambio di canzone o tempo, pause, ricerca di riff e drop), palco nel resto del tempo, al massimo 60 s di fila.
- **Orologio**: l'ora in 8-bit fatta di sabbia; al cambio del minuto le cifre si sbriciolano e la sabbia nuova le riempie. `?minuto=5` accelera il tempo per provarlo.
- **Palco**: il personaggio è grande al centro e lo schermo pulsa con la cassa. Quando spariscono i bassi la tensione sale, col conto alla rovescia 4-3-2-1. Sul drop cambia il mondo di colpo. I lampi sono al massimo 3 al secondo.
- **Avventura**: il personaggio viaggia tra 11 mondi con 7 mezzi, ~40 attività ed eventi a sorpresa. Balla quando sente riff, ritornelli e drop.

## Tasti

| Tasto | Azione |
|---|---|
| F | schermo intero |
| P | auto / palco / avventura / orologio |
| Invio | drop manuale |
| Spazio | balla |
| N | nuovo personaggio |
| V | cambia mondo |
| D | dati dell'analisi audio |

## Struttura

- `js/ears.js`: analisi audio (AudioWorklet a bande, tempo, battito, battute, riff, build-up, drop, genere).
- `js/stage.js`: modalità palco.
- `js/hourglass.js`: orologio a sabbia.
- `js/auto.js`: regia automatica tra orologio, avventura e palco.
- `js/cornice.js`: modalità cornice (`?cornice`): solo schermo, ascolto automatico.
- `js/director.js`, `js/game.js`: regia e motore dell'avventura.
- `js/worlds.js`, `js/vehicles.js`, `js/events.js`: mondi, mezzi ed eventi.
- `js/character.js`, `js/dances.js`: personaggio e mosse di ballo.
- `js/demo.js`: brani demo sintetici.

## Limiti noti

- È tarato su demo sintetiche e non ancora su un microfono in un locale vero.
- Il conto alla rovescia prima del drop è una stima: conta blocchi di 4 battute dall'inizio del break e parte solo se sente un riser. È tarato solo sul demo elettronico.

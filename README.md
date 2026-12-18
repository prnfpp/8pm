# 8PM — the adventures of Otto

Un personaggio in pixel art 8-bit che balla a tempo con la musica che senti nella stanza. È pensato come visual per maxi schermi o proeizioni di un DJ set o di un live.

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

- **Palco** (predefinita): il personaggio è grande al centro e lo schermo pulsa con la cassa. Quando spariscono i bassi la tensione sale, col conto alla rovescia 4-3-2-1. Sul drop cambia il mondo di colpo. I lampi sono al massimo 3 al secondo.
- **Avventura**: il personaggio viaggia tra 11 mondi con 7 mezzi, ~40 attività ed eventi a sorpresa. Balla quando sente riff, ritornelli e drop.

## Tasti

| Tasto | Azione |
|---|---|
| F | schermo intero |
| P | palco / avventura |
| Invio | drop manuale |
| Spazio | balla |
| N | nuovo personaggio |
| V | cambia mondo |
| D | dati dell'analisi audio |

## Struttura

- `js/ears.js`: analisi audio (AudioWorklet a bande, tempo, battito, battute, riff, build-up, drop, genere).
- `js/stage.js`: modalità palco.
- `js/director.js`, `js/game.js`: regia e motore dell'avventura.
- `js/worlds.js`, `js/vehicles.js`, `js/events.js`: mondi, mezzi ed eventi.
- `js/character.js`, `js/dances.js`: personaggio e mosse di ballo.
- `js/demo.js`: brani demo sintetici.

## Limiti noti

- È tarato su demo sintetiche e non ancora su un microfono in un locale vero.
- Il conto alla rovescia prima del drop è una stima: assume frasi di 8 battute.

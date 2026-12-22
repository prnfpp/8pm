# 8PM — the adventures of Otto

Un personaggio in pixel art 8-bit che balla a tempo con la musica che senti nella stanza. È pensato come visual per maxi schermi o proiezioni di un DJ set o di un live, e come cornice da arredo: in silenzio è un orologio 8-bit, quando sente musica si sveglia Otto. Progetto della cornice: [docs/livello-2-cornice.md](docs/livello-2-cornice.md).

Gira tutto nel browser: ascolta dal microfono, trova BPM e battito, riconosce build-up e drop e reagisce.

## Online

Il sito è pubblicato su GitHub Pages a ogni push su `main`: https://prnfpp.github.io/8pm/

Pages serve in HTTPS, quindi il microfono funziona. Per attivarlo la prima volta: Settings → Pages → Source: **GitHub Actions**.

## Come si prova in locale

Serve un server locale, perché il microfono e l'AudioWorklet non funzionano aprendo il file direttamente:

```bash
python3 -m http.server 8765
```

Poi apri http://localhost:8765 in Chrome, premi **Avvia microfono** e fai partire la musica dalle casse. Se la musica suona sullo stesso computer, o in cuffia, premi **Audio del computer**: Chrome chiede cosa condividere; scegli la scheda dove suona la musica (YouTube, Spotify web…) e attiva "Condividi audio". Su Windows e ChromeOS puoi condividere lo schermo intero e prendere tutto l'audio del sistema; su Mac lo schermo intero con l'audio dovrebbe funzionare da Chrome 141 con macOS 14.2 (non ancora provato qui): con versioni più vecchie si può condividere solo una scheda, e per un'app come Spotify desktop serve un dispositivo di loopback (per esempio BlackHole) impostato come microfono. Dal telefono si può usare solo il microfono, e la musica deve uscire da un altro dispositivo.

Il volume del microfono si regola da solo. Se i microfoni sono più di uno, il menu **Microfono** compare dopo l'avvio e la scelta resta memorizzata; sotto lo schermo c'è scritto quale microfono è in uso e se sente qualcosa. Ci sono anche quattro brani demo sintetici: elettronica, rap boom bap, trap e ballata.

## In un locale: mixer, MIDI e ritardo dello schermo

- **Dal mixer**: collega un'uscita Rec o Booth a una scheda audio USB, premi **Avvia microfono** e scegli la scheda nel menu **Microfono**. Il brusio della sala non arriva più. Si ascoltano i primi due ingressi della scheda.
- **Clock MIDI**: premi **Clock MIDI** e scegli l'ingresso. Tempo e battito arrivano dalla console o dal programma del DJ (24 impulsi per battito). L'"uno" arriva con Start o Song Position; se il programma non li manda, premi **1** sul primo battito della battuta. L'audio va collegato lo stesso: serve per sapere se c'è musica e per i drop. Il MIDI nel browser funziona su Chrome, Edge e Firefox per computer.
- **Tasto 1**: se Otto accenta il battito sbagliato, premi **1** (o "Questo è l'uno") sul primo battito della battuta. Resta fino alla prossima canzone.
- **Ritardo dello schermo**: TV e proiettori mostrano le immagini in ritardo. Alza **Ritardo schermo**, o usa le frecce ← →, finché Otto torna a tempo: le immagini partono in anticipo. Il valore resta memorizzato; per la cornice si imposta nell'indirizzo, per esempio `?cornice&ritardo=80`.

## Scuola di ballo

`scuola.html` insegna a Otto i tuoi balli. Balli davanti alla webcam (con la musica dalle casse) o carichi un video. MediaPipe Pose trova i punti del corpo, l'analisi audio trova battiti e "uno", e ogni mezzo battito diventa la posa di Otto più vicina. Poi puoi correggere le pose a mano, spostare il tempo, scegliere le battute e salvarle con un genere: Otto le usa nei suoi balli.

I passi restano nel browser. Per portarli sulla cornice, esporta `balli.json` e mettilo nella cartella del sito al posto di quello vuoto. La scuola ha bisogno di internet per scaricare MediaPipe; 8PM no.

## Modalità

- **Auto** (predefinita): orologio in silenzio, avventura quando Otto sta capendo la musica (inizio, cambio di canzone o tempo, pause, ricerca di riff e drop), palco nel resto del tempo, al massimo 60 s di fila.
- **Orologio**: l'ora in cifre 8-bit bianche sopra un attraversamento pedonale. A ogni minuto Otto e tre amici attraversano e cambiano le cifre; allo scoccare dell'ora attraversa tutto il cast. Accanto, una clessidra che dura un'ora e allo scoccare dell'ora si capovolge. `?minuto=5` accelera il tempo per provarlo.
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
| 1 | questo è l'"uno" della battuta |
| ← → | ritardo dello schermo, 10 ms alla volta |
| D | dati dell'analisi audio |

## Struttura

- `logo.svg`, `js/logo.js`: logo fermo e logo animato, che si vede solo all'apertura.
- `js/ears.js`: analisi audio (AudioWorklet a bande, tempo, battito, battute, riff, build-up, drop, genere).
- `js/neuro.js`, `js/neuro.bin`: rete neurale per battito e "uno" (BeatNet, Heydari, Cwitkowitz e Duan, ISMIR 2021, licenza CC BY 4.0; pesi del modello 1 ridotti a 8 bit).
- `js/midi.js`: clock MIDI.
- `js/stage.js`: modalità palco.
- `js/hourglass.js`: orologio con parata e clessidra da un'ora.
- `js/auto.js`: regia automatica tra orologio, avventura e palco.
- `js/cornice.js`: modalità cornice (`?cornice`): solo schermo, ascolto automatico.
- `js/director.js`, `js/game.js`: regia e motore dell'avventura.
- `js/worlds.js`, `js/vehicles.js`, `js/events.js`: mondi, mezzi ed eventi.
- `js/character.js`, `js/dances.js`: personaggio e mosse di ballo.
- `js/cast.js`: amici di Otto (personaggi secondari) e pubblico del palco.
- `js/demo.js`: brani demo sintetici.
- `scuola.html`, `js/scuola.js`, `js/pose2otto.js`: scuola di ballo e traduzione dei punti del corpo nelle pose di Otto.
- `tools/bench/`: banco di prova dell'analisi su brani veri annotati a mano.
- `tools/test/`: test della regia automatica e del filtro contro le voci (`node --test tools/test/*.test.js`).

## Limiti noti

- Misure di dicembre 2026 su brani mai usati per tarare, con il banco di prova in `tools/bench`. "Senza rete" è l'analisi di prima, sugli stessi brani:

  | | Senza rete | Con la rete |
  |---|---|---|
  | GTZAN (500 brani da 30 s, 10 generi), BPM giusto | 62% | 66% |
  | GTZAN, battiti giusti (F) | 54% | 69% |
  | GTZAN, "uno" giusto (a caso 25%) | 42% | 51% |
  | GTZAN, aggancio in media | 12,7 s | 6,6 s |
  | House, techno, trance e dubstep (80 estratti GiantSteps da 2 minuti), BPM giusto | 91% | 88% |

  Vanno meglio quasi tutti i generi. Peggiorano l'"uno" del reggae (dal 58% al 21%: la rete lo sente quasi sempre sul terzo battito) e, di poco, il BPM di house e techno. Non è ancora provato su un microfono in un locale vero.
- L'"uno" nella house non è misurato: non esistono brani house con l'"uno" annotato a mano. Se è sbagliato si corregge con il tasto **1** o con il clock MIDI.
- Tutto è contato in 4: i brani in 3/4 o 6/8 vengono ballati in 4. In GTZAN i brani con battute da 3 sono 49 su 993, tutti blues, classica, country, jazz e rock: nessuno in disco, hip hop, metal, pop e reggae.
- Drop, provati su 80 estratti GiantSteps con `tools/bench/drop.js`. Non sono annotati a mano: il riferimento è il ritorno dei bassi pieni dopo almeno 8 s di pausa. Ne coglie 25 su 64 (prima 16), quasi sempre entro 0,1 s. Altri 75 annunci non corrispondono a un drop di riferimento: spesso sono ritorni dei bassi dopo pause più brevi.
- Il demo sintetico "Rap 88" viene agganciato a 176, il doppio: sui brani hip hop veri invece il BPM è giusto nel 92% dei casi.
- Torna all'orologio quando la musica finisce anche se la stanza non è muta: il brusio conta come silenzio se è almeno 16 dB sotto il livello della musica appena sentita (provato con rumore rosa a -20 dB dopo brani GTZAN). Un rumore più forte, a -17 dB o meno, tiene ancora sveglio Otto.
- Voce e brusio svegliano Otto di rado: dall'orologio si esce solo quando il tempo è agganciato. Su 160 prove da 90 s con voci mai usate per tarare (LibriSpeech, `tools/bench/brusio.js`) aggancia 8 volte, per l'1,5% del tempo o meno. Se succede, Otto torna all'orologio alla prima pausa lunga o quando il ritmo non si ripete più da 30 s.
- Musica con brusio sopra: provato su 100 brani GTZAN da 30 s con 8 voci mescolate (`tools/bench/festa.js`). Aggancia nel 90% dei casi senza brusio, 89% con la musica 12 dB sopra le voci, 83% a +6 dB, 70% alla pari, 55% con le voci 6 dB sopra. Con il brusio il BPM cambia rispetto a quello trovato senza in circa un caso su sei quando la musica è più forte delle voci, uno su quattro quando è più debole. In sala conviene il segnale dal mixer.
- La rete neurale pesa 420 KB e occupa circa il 7% di un processore di fascia server a 48 kHz: su un telefono vecchio non è provata. Se non si carica entro 4 secondi si usa l'analisi senza rete.
- Il conto alla rovescia prima del drop è una stima: conta blocchi di 4 battute dall'inizio del break e parte solo se sente un riser. È inaffidabile: sui brani veri 6 conti su 53 finiscono sul drop.

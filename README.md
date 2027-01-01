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

## Otto Academy

All'ingresso (`academy.html`) si sceglie perché si registra: condividere il proprio ballo o insegnare un passo a Otto.

**Condividi il tuo ballo** (`academy.html`) è per divertirsi e condividere. Riconosce fino a quattro persone: la prima è Otto, le altre sono i suoi amici, e ognuna ritrova il suo personaggio se rientra entro 5 secondi.

- **In quanti si balla:** si parte da soli; il pulsante **DA SOLO** passa a 2, 3 o 4 persone. Va detto perché da vicino MediaPipe può vedere la stessa persona più volte. L'installazione parte da 4.
- **Basta il busto:** se le gambe non si vedono, quelle di Otto vanno a tempo da sole quando ti muovi; abbassarsi e saltare si leggono dalle spalle.
- **Inquadratura ferma e larga:** nessuno zoom, e la vista più ampia che la camera concede (ultragrandangolo dove il browser lo permette).
- **Senza toccare lo schermo:** mani in alto per poco più di un secondo e parte il conto alla rovescia; la registrazione si ferma da sola dopo 15, 30 o 60 secondi.
- **Il video:** verticale (720x1280, il formato delle storie, con Otto e il logo sopra la barra di risposta) o orizzontale (1280x720). Di partenza tu e Otto siete nella stessa inquadratura; in alternativa metà e metà, o Otto gigante. La musica è quella sentita dal microfono. Esce in MP4 dove il browser sa scriverlo (`js/clip.js`), altrimenti in WebM. Si scarica da solo; su iPhone si salva in Foto con un tocco. Gli ultimi cinque restano nel browser, in "I tuoi video". Le immagini non lasciano il dispositivo.
- **Installazione:** con `academy.html?installazione` va a schermo intero e dopo ogni video torna da sola alla sala.

**Insegna un passo a Otto** (`scuola.html`) insegna i passi a Otto e a 8PM, una persona alla volta, dalla webcam o da un video. MediaPipe Pose trova i punti del corpo, l'analisi audio trova battiti e "uno", e ogni mezzo battito diventa la posa di Otto più vicina. Poi puoi correggere le pose a mano, spostare il tempo, scegliere le battute e salvarle con un genere: Otto le usa nei suoi balli.

I passi restano nel browser. Per portarli sulla cornice, esporta `balli.json` e mettilo nella cartella del sito al posto di quello vuoto. L'Academy ha bisogno di internet per scaricare MediaPipe e Mediabunny (che scrive l'MP4); 8PM no (vedi sotto).

## YAMNet e la rete

Per capire se quello che sente è musica, e di che genere, 8PM usa YAMNet, un modello di Google che gira nel browser. Motore e modello sono nella cartella `yamnet/` del sito (28 MB, circa 10 da scaricare se il server comprime). L'audio non esce dal dispositivo, e le statistiche d'uso che la libreria manderebbe a Google sono bloccate in `js/yamnet-worker.js`.

La cornice funziona senza internet in due modi:

- **Sito in locale** (Raspberry Pi): basta la copia del repository, non c'è altro da scaricare.
- **Sito online** aperto con `?cornice`: alla prima apertura salva tutto nel browser (`sw.js`) e da lì in poi riparte anche senza rete. Quando la rete c'è prende gli aggiornamenti da sola.

Il tasto **D** mostra se YAMNet è pronta e quanto ci mette. Prove e numeri: [tools/bench/generi/README.md](tools/bench/generi/README.md).

## Che genere è?

Se Otto sbaglia genere, tocca la scena (o **CHE GENERE È?**, o il tasto **G**) e scegli quello giusto: la scena cambia subito. Scegliere quello che Otto ha già capito vale come conferma. La scelta dura fino al silenzio, a un cambio di tempo dopo i primi 30 s, o al massimo 6 minuti; **DECIDE OTTO** la toglie prima.

Ogni scelta fatta col microfono o con l'audio del computer diventa un esempio per allenare Otto: genere sentito, genere giusto e i 1.024 valori di YAMNet, uno ogni 10 s per 2 minuti al massimo. Niente audio: restano numeri, nel browser, finché non premi **SCARICA LE CORREZIONI**. `node tools/bench/generi/correzioni.js <file.json>` dice quante volte Otto aveva ragione.

## Modalità

- **Auto** (predefinita): pensata per DJ set e live. Orologio in silenzio, teatro con la classica, club con l'elettronica, video rap con il rap. All'inizio Otto è in avventura finché non trova tempo e riff, poi sale sul palco e ci resta per build-up, break e drop. Dopo 60 s, o quando cambia canzone, fa un'uscita intera: una volta un viaggio che arriva a destinazione, una volta una passeggiata con un amico. Se in viaggio arriva un drop, atterra subito sul palco nel mondo dove stava andando. `?regia=vecchia` riporta la regia di prima, per confrontarle.
- **Orologio**: l'ora in cifre 8-bit bianche sopra un attraversamento pedonale. A ogni minuto Otto e tre amici attraversano e cambiano le cifre; allo scoccare dell'ora attraversa tutto il cast. Accanto, una clessidra che dura un'ora e allo scoccare dell'ora si capovolge. `?minuto=5` accelera il tempo per provarlo.
- **Palco**: il personaggio è grande al centro e lo schermo pulsa con la cassa. Quando spariscono i bassi la tensione sale. Il conto alla rovescia 4-3-2-1 lo lancia chi suona, col tasto **C**: premuto a tempo parte da quel battito, e alla fine arriva il drop. Ripremuto, si annulla. Sul drop cambia il mondo di colpo. I lampi sono al massimo 3 al secondo.
- **Teatro**: con la musica classica Otto dirige l'orchestra in frac. I gesti seguono il volume, non il battito: raccolti nel piano, larghi nel forte, mano sinistra in alto e lampadario acceso nei crescendo. Ogni strumento si muove con le sue note. Se è un valzer la platea diventa una sala da ballo con quattro coppie. Quando la musica tace: inchino, applausi e rose. In automatico entra solo se YAMNet riconosce la classica.
- **Club**: con l'elettronica Otto sta in un capannone buio, con un muro di luce, laser, fumo e il pubblico in controluce. Niente scatta sul battito: luci e movimenti seguono l'intensità del suono, così un tempo perso o in levare non si vede. Nel build-up la sala si spegne piano, sul drop si riapre e cambia tinta. Nessun lampo.
- **Rap**: Otto e la sua spalla, Gino, girano un video rap fatto in casa: riprese dal basso, facce enormi, zoom a scatti e uno stacco ogni 2 o 4 battute. La bocca segue la voce. Ogni canzone ha il suo videoclip: 4 set su 11 diversi da quelli del brano prima, vestiti, ora del giorno, protagonista e a volte un ospite (Kay o Nonna Bruna). Ogni 16 battute c'è il ritornello, sempre con la stessa inquadratura. Ogni 2-3 minuti qualcosa va storto; sul drop, sala riunioni e bandana. Il videoclip cambia dopo una pausa della musica, un cambio di tempo o comunque 3 minuti e mezzo. Ogni 3 canzoni circa, un minuto di palco a New York. Quando la musica tace restano in imbarazzo a fissare l'obiettivo. Sopra i 120 BPM il tempo si conta dimezzato. **V** passa al videoclip dopo. In automatico entra solo se YAMNet riconosce il rap (circa metà dei brani nella prova più severa, 2% di falsi).
- **Avventura**: il personaggio viaggia tra 11 mondi con 7 mezzi, ~40 attività ed eventi a sorpresa. Balla quando sente riff, ritornelli e drop.

Con la musica lenta (genere Lenta / Chill) Otto resta sobrio in tutte le viste: solo mosse morbide, niente lampi o drop automatici. Con `?cornice` fa così anche finché non ha riconosciuto il genere.

Nei mondi il cielo segue l'ora vera: alba, mattino, pomeriggio, tramonto, sera, notte, con sole e luna che si spostano. Alba e tramonto cambiano con le stagioni (stima per il nord Italia). Luna, fondale e città neon hanno la loro luce. `?ora=19:30` prova un'altra ora, `?ora=6&minuto=1` fa vedere un giorno intero in 24 minuti.

Lo schermo resta acceso mentre 8PM ascolta, a schermo intero e nella cornice. Serve un browser con Screen Wake Lock (su iPhone e iPad da iOS 16.4) e il sito in https; con la batteria quasi scarica il sistema può spegnerlo lo stesso.

## Tasti

| Tasto | Azione |
|---|---|
| F | schermo intero |
| P | auto / palco / avventura / teatro / club / rap / orologio |
| Invio | drop manuale |
| C | conto alla rovescia 4-3-2-1 e drop |
| Spazio | balla |
| N | nuovo personaggio |
| V | cambia mondo (nel video rap: videoclip nuovo) |
| 1 | questo è l'"uno" della battuta |
| G | che genere è? (anche toccando la scena) |
| ← → | ritardo dello schermo, 10 ms alla volta |
| D | dati dell'analisi audio |

## Struttura

- `logo.svg`, `js/logo.js`: logo fermo e logo animato, che si vede solo all'apertura.
- `js/ears.js`: analisi audio (AudioWorklet a bande, tempo, battito, battute, riff, build-up, drop, genere di riserva).
- `js/mente.js`, `js/yamnet-worker.js`, `js/generi-pesi.js`: è musica? di che genere? (YAMNet, medie nel tempo, pesi allenati).
- `js/correzioni.js`: "Che genere è?": genere scelto a mano e raccolta delle correzioni.
- `js/neuro.js`, `js/neuro.bin`: rete neurale per battito e "uno" (BeatNet, Heydari, Cwitkowitz e Duan, ISMIR 2021, licenza CC BY 4.0; pesi del modello 1 ridotti a 8 bit).
- `js/midi.js`: clock MIDI.
- `js/stage.js`: modalità palco.
- `js/hourglass.js`: orologio con parata e clessidra da un'ora.
- `js/teatro.js`: il teatro, con Otto direttore, l'orchestra, il pubblico e le coppie del valzer.
- `js/club.js`: il club, per l'elettronica.
- `js/rap.js`, `js/rap-set.js`: il video rap: regia dei videoclip, inquadrature, busti e camera a mano; gli 11 set più la sala riunioni.
- `js/auto.js`: regia automatica tra orologio, avventura, palco, teatro, club e rap.
- `js/cornice.js`, `sw.js`: modalità cornice (`?cornice`): solo schermo, ascolto automatico, sito in cache per l'uso senza rete.
- `yamnet/`: motore MediaPipe Tasks Audio 1.5.0 e modello YAMNet, di Google (licenza Apache 2.0). Il modello è modificato: senza l'ultimo strato, dà i 1.024 valori interni (`tools/bench/generi/modello.py`; l'originale è nella stessa cartella).
- `js/director.js`, `js/game.js`: regia e motore dell'avventura.
- `js/cielo.js`: il cielo dei mondi in base all'ora vera.
- `js/worlds.js`, `js/vehicles.js`, `js/events.js`: mondi, mezzi ed eventi.
- `js/character.js`, `js/dances.js`: personaggio e mosse di ballo.
- `js/cast.js`: amici di Otto (personaggi secondari) e pubblico del palco.
- `js/demo.js`: brani demo sintetici.
- `academy.html`, `js/academy.js`: sala da ballo. `scuola.html`, `js/scuola.js`: sala allenamento. `academy.css`, `academy.svg`: aspetto e logo comuni.
- `js/ripresa.js`, `js/persone.js`, `js/pose2otto.js`: camera e riconoscimento, chi è chi tra più persone, dal corpo alle pose di Otto.
- `js/scena.js`, `js/clip.js`: la scena tu/Otto e il video da scaricare.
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
- Con YAMNet, sulla pagina vera e 45 brani mai visti (microfono finto di Chromium): sveglio in 43 casi, di solito in 7-9 s, genere giusto in 28. Col solo ritmo erano 35 e 5. Pop e disco restano deboli (1 su 9 giusti); una voce a cappella non sveglia. I punti qui sotto sul risveglio descrivono il solo ritmo, che resta come riserva. Misurato prima di aggiungere la rete per il battito: le due insieme sono provate solo su una cassa sintetica e su una voce, non su questi brani. Non ancora provato in una stanza vera né sul Raspberry Pi.
- Voce e brusio svegliano Otto di rado: dall'orologio si esce solo quando il tempo è agganciato. Su 160 prove da 90 s con voci mai usate per tarare (LibriSpeech, `tools/bench/brusio.js`) aggancia 8 volte, per l'1,5% del tempo o meno. Se succede, Otto torna all'orologio alla prima pausa lunga o quando il ritmo non si ripete più da 30 s.
- Musica con brusio sopra: provato su 100 brani GTZAN da 30 s con 8 voci mescolate (`tools/bench/festa.js`). Aggancia nel 90% dei casi senza brusio, 89% con la musica 12 dB sopra le voci, 83% a +6 dB, 70% alla pari, 55% con le voci 6 dB sopra. Con il brusio il BPM cambia rispetto a quello trovato senza in circa un caso su sei quando la musica è più forte delle voci, uno su quattro quando è più debole. In sala conviene il segnale dal mixer.
- La rete neurale pesa 420 KB e occupa circa il 7% di un processore di fascia server a 48 kHz: su un telefono vecchio non è provata. Se non si carica entro 4 secondi si usa l'analisi senza rete.

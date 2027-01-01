# Banco delle scene: Otto può riconoscere il tipo di musica?

Prove fatte prima di scrivere le "scene" (direttore d'orchestra, club, valzer...). "Oggi" è Otto col solo ritmo, com'era prima di `js/mente.js`.
Il modello provato è **YAMNet** (Google, 521 classi di suoni, 4 MB), che gira nel browser con `@mediapipe/tasks-audio`. L'originale è `yamnet.tflite` in questa cartella; la pagina usa la versione di `modello.py` (sezione 13).

## Dati

| Raccolta | Brani | A cosa serve |
|---|---|---|
| GTZAN | 999 (uno illeggibile) | 10 generi |
| Ballroom (ISMIR 2004) | 698 | valzer, tango, samba, rumba, cha cha, swing |
| FMA | 876 | **verifica indipendente**: altri artisti, altra codifica; anche techno, house, drum and bass |
| FMA funk | 128 (53 artisti) | funk vero, per allenare: senza elettronica né hip hop, artisti assenti dalla raccolta FMA qui sopra |
| FMA funk elettronico | 90 (69 artisti) | funk con etichetta elettronica, per allenare |
| FMA, altri brani | 2921 (18 generi, fino a 2 per artista) | allenamento e verifica incrociata per artista (sezione 13) |
| FLEURS italiano | 480 prove da 30 s | parlato e brusio di 4 e 8 voci |
| ESC-50 | 2000 | rumori d'ambiente |

Condizioni: pulito, "mic" (riverbero, cassa piccola e fruscio **simulati**), brusio con la musica a +6, 0 e -6 dB. Nessuna prova con un microfono vero.

## Risultati

### 1. Sapere se è musica: sì

Regola: media di "Music" su 5 s sopra 0,5 per 3 s di fila (`risveglio.py`).

| | Oggi (aggancio del ritmo) | YAMNet, mic | YAMNet, voci forti quanto la musica |
|---|---|---|---|
| Classica (GTZAN + FMA; ultima colonna solo GTZAN) | 43% | 97%, in 7 s | 97%, in 7 s |
| Parlato e brusio, 480 prove | non misurato qui (vedi `../README.md`) | 0% | 0% |
| Rumori ESC-50, "Music" medio sopra 0,5 | non misurato | 1% | |

"Oggi" è misurato sul segnale pulito e su un brano GTZAN ogni due. Il parlato di FMA (radio, a volte con musica sotto) sveglia nel 14% dei casi.

### 2. I sei generi di oggi sono spesso sbagliati

`seigeneri.py`: techno, house, hip hop, rock, metal, disco e pop.

| | `ears.js` (pulito) | YAMNet + modello lineare (mic) |
|---|---|---|
| GTZAN | 32% | 78% |
| FMA | 17% | 60% |

`ears.js` chiama hip hop il 50% della techno e il 40% della house, ed elettronica solo il 10%. Causa probabile: `voc` dovrebbe contare le sillabe ma conta gli attacchi in una banda dove suonano anche i synth. Vale 1,67 nella techno e 1,47 nell'hip hop: non distingue, eppure pesa +1,4 per l'hip hop e -0,9 per l'elettronica. Anche `ff` (cassa dritta) è quasi uguale, 0,66 e 0,64.
I brani senza genere entro 30 s contano come errori; contando solo quando decide, `ears.js` è al 39% e al 25%.

### 3. La famiglia della scena: solo con soglia alta

Verifica incrociata su GTZAN, Ballroom e FMA, ascolto mic, soglia 0,7, solo YAMNet (`unione.py`). Qui i numeri sui soli brani FMA, i più onesti:

| Famiglia | Trova | Precisione |
|---|---|---|
| Classica | 40% | 83% |
| Jazz e blues | 30% | 71% |
| Latino | 19% | 53% |
| Reggae | 10% | 31% |
| Valzer | 4% | 13% |

Brani da palco mandati per sbaglio in una scena: 6%. Senza soglia: 42%.

- **Errore evitato:** imparando solo da GTZAN e Ballroom i numeri sembravano ottimi (valzer 78%), ma su FMA crollavano (24%) e la techno diventava reggae nel 56% dei casi. Il modello riconosceva in parte la raccolta: GTZAN e Ballroom si distinguono all'88%.
- Unire le misure ritmiche di `ears.js` cambia poco. Allargare le famiglie neppure risolve.
- Le etichette FMA sono rumorose (i "valzer" sono scelti dal titolo, "reggae" comprende il dub elettronico): parte degli errori è nelle etichette.

### 4. Il 3/4 si riconosce dal ritmo, non dal timbro

`trequarti.py`: autocorrelazione degli attacchi, multipli di 3 contro multipli di 2 e 4.

- Regola secca, senza allenamento: trova l'89% dei valzer di Ballroom, 4% di falsi sugli altri balli.
- Con un modello lineare e soglia 0,85: 87% trovati, 1% di falsi.
- Inganni: blues 13% e classica 10% (terzine e veri 3/4), parlato 24%. Va usato solo dopo aver deciso che è musica.
- Su FMA solo il 18% dei brani con "valzer" nel titolo supera la soglia: titoli poco affidabili o rubato, da ascoltare a mano.

### 5. Il volume conta moltissimo

`livello.py`: a -20 dBFS è il riferimento; a -30 il genere più probabile cambia nel 34% dei casi, a -50 "Music" supera 0,5 solo nel 61%, a -60 nel 4%. Il segnale va portato a -20 dBFS prima di YAMNet.

### 6. Tempi e peso

- Prima scena giusta in circa 6-10 s; passaggio tra due scene in 10-12 s, ma nel 25-42% dei casi non avviene entro 30 s (`regia.py`, solo GTZAN e Ballroom).
- Chromium: 3-8 ms per analisi, 25-37 ms con CPU rallentata 6 volte; una analisi al secondo. Modello 4 MB, motore MediaPipe 23 MB, circa 6 MB da scaricare.

### 7. Il modello che sta nella pagina

`allena.py` allena 13 generi fini su media di 10 s e li somma nei 6 modi di ballare di Otto; `js/generi-pesi.js` è il risultato. Verifica incrociata, ascolto mic, brani da palco: 70% su GTZAN, 52% su FMA; techno 79%, house 66%, drum and bass 84%. Senza dare più peso ai generi da palco la techno scendeva al 53%.

Pagina intera in Chromium, 45 brani FMA di artisti mai visti e 6 registrazioni di parlato:

| | Solo ritmo (simulatore) | Con YAMNet (pagina vera) |
|---|---|---|
| Si sveglia | 35 su 45 | 43 su 45 |
| Classica: si sveglia | 1 su 6 | 6 su 6 |
| Genere giusto | 5 su 45 | 28 su 45 |
| Techno e house | 2 su 12 | 11 su 12 |
| Parlato: si sveglia | non misurato | 0 su 6 |

### 8. Il teatro

Quando entrare (`soglia_scena.py`, verifica incrociata, ascolto mic): probabilità di "classica" sopra 0,4 per 4 s di fila.

| Soglia | Classica GTZAN / FMA | Valzer da ballo (lento / viennese) | Tango | Ambient | Jazz GTZAN / FMA | Techno, house, rock, hip hop |
|---|---|---|---|---|---|---|
| **0,4** | 97% / 74% | 64% / 55% | 50% | 16% | 10% / 10% | 0% |
| 0,5 | 92% / 58% | 50% / 49% | 34% | 10% | 6% / 10% | 0% |
| 0,6 | 76% / 38% | 35% / 45% | 12% | 8% | 0% / 6% | 0% |

- Con brusio forte (6 dB sotto la musica) la classica scende a 72% / 34%, ma gli errori non aumentano.
- Si esce sotto 0,1 per 6 s: il sipario si chiude per sbaglio nel 2% dei casi (6% con 0,2). Dopo un cambio di genere esce in 11 s (mediana); nel 9% dei casi non esce entro 25 s.
- Valzer (`metro.js`, il codice della pagina, file originali senza passare dal microfono): con 29 s di ascolto e soglia 0,03 trova l'83% dei viennesi e il 68% dei lenti; tra gli altri balli sbaglia lo 0-2%, il tango l'8%. Sulla classica dice "valzer" nel 17% dei brani: senza etichette non si sa quanti siano davvero in 3/4.
- Limite del metro: una batteria sintetica in 4/4 perfettamente regolare a 90 BPM viene presa per 3/4. Per questo si usa solo in teatro.
- Pagina intera in Chromium: classica 6 su 6 in teatro (4 entro 13 s, le altre a 25 e 30 s), valzer da ballo 6 su 6 (coppie in 4), jazz 1 su 2, parlato 0 su 2; techno, house, rock e pop 0 su 8 (con l'uscita a 0,2, che non cambia l'ingresso).

### 9. Il rap

`soglia_rap.py`: verifica incrociata su GTZAN e FMA, ascolto mic, allenando su pulito e mic (senza Ballroom né brusio, quindi non identico ai pesi della pagina).

| | GTZAN | FMA |
|---|---|---|
| Rap riconosciuto sul brano intero | 77% di 100 | 56% di 50 |
| Altri generi presi per rap | 18 su 899 | 20 su 777 |
| **Entra sopra 0,4 per 4 s**: trova / falsi | 78% / 20 | 48% / 15 |
| Entra sopra 0,5 | 71% / 13 | 32% / 9 |
| Entra sopra 0,7 | 39% / 2 | 20% / 4 |

- Alzare la soglia toglie pochi falsi e molti brani giusti: resta 0,4. I falsi vengono soprattutto da reggae, pop e metal.
- Si esce sotto 0,15 per 6 s: per sbaglio nel 2% dei casi. Dopo un cambio di genere esce in 12 s (mediana), nell'8% dei casi non esce entro la fine del brano da 30 s. Con 0,1 non esce nel 17%, con 0,2 esce per sbaglio nel 6%.
- Pagina intera in Chromium, 4 brani GTZAN (già usati per allenare: prova solo il collegamento): 2 rap in scena a 11 s, classica in teatro, rock sul palco.

### 10. Canzoni e ritornelli nel rap

`canzoni.js` su 12 brani hip hop FMA interi (40 minuti, file originali senza microfono): serve a dare un videoclip a ogni canzone.

- **Cambio di canzone**, ultimo minuto di un brano attaccato al primo del successivo: una pausa di almeno 0,6 s si trova in 10 casi su 12; negli altri 2 arriva un cambio di tempo, dopo 9 e 33 s.
- **Falsi dentro un brano:** 4 in 40 minuti (3 stop della base, 1 cambio di tempo), con almeno 30 s dall'ultimo cambio per la pausa e 45 per il tempo. Il danno è un videoclip in più.
- **Ritornello:** `return` non scatta mai in 3 brani su 12, in altri 6 solo una o due volte, il primo tra 67 e 178 s. Se quelli che trova siano davvero ritornelli non è stato controllato. Per questo il ritornello del video va a cadenza di 16 battute e `return` lo anticipa soltanto.

In un mix senza stacchi, o con molto riverbero e voci in sala, le pause si sentono meno: resta il cambio dopo 3 minuti e mezzo.

### 11. Il funk

Fino a qui la classe "funk" era fatta di sola disco: il funk vero diventava spesso "chill" o rock. Ora all'allenamento si aggiungono 128 brani di funk FMA. I numeri delle sezioni 7, 8 e 9 sono dei pesi di prima.

Genere scelto alla fine dell'estratto da 30 s, con `mente.js` e una copia della logica di `Ears.hear`. Il funk puro è in verifica incrociata ad artisti separati; gli altri sono 60 brani per genere di artisti mai usati per allenare, giudicati dai pesi della pagina.

| Giusti | Mic: prima | Mic: dopo | Brusio a +6 dB: prima | Brusio a +6 dB: dopo |
|---|---|---|---|---|
| **Funk puro** (128) | 38% | **54%** | 47% | 62% |
| Techno | 47 su 60 | 48 su 60 | 38 su 60 | 35 su 60 |
| House | 44 su 60 | 44 su 60 | 27 su 60 | 27 su 60 |
| Hip hop | 30 su 60 | 28 su 60 | 31 su 60 | 29 su 60 |

- Funk puro, mic: guadagno di 16 punti (IC 95% per artista: da 10 a 24). Preso per rap 3% -> 2%, per elettronica 9% -> 6%, per chill 28% -> 17%.
- **Costo**, in verifica incrociata (mic): la disco GTZAN scende dall'85% al 75%, soprattutto verso pop; il jazz preso per funk sale dal 2% all'11% su GTZAN e dal 6% al 22% su FMA; il rock GTZAN dal 13% al 21%.
- Con il brusio la techno in verifica incrociata perde 7 punti (IC 95% da -13 a -2), ma 5 si perdono anche riallenando senza funk.
- **Scartato:** una classe a parte per il funk vero, che così pesa il doppio. Ne trova il 69%, ma prende per funk il 44% del rock GTZAN e il 38% del jazz FMA.
- Il funk con etichetta elettronica quasi non cambia (22% -> 24%, 90 brani): lì "elettronica" può anche essere giusto. Le etichette FMA sono rumorose e i classici del genere sono pochi.

### 12. Funk elettronico

I numeri della sezione 11 sono dei pesi di prima. Una prova in casa con "Donna Più" di Bruno Belissimo (italo/nu-disco, video di 16 s) faceva partire il club. Due correzioni:

- **pesi:** 90 brani di funk elettronico in più nell'allenamento, contati come funk;
- **`Ears.hear`:** da elettronica a funk basta un vantaggio di 0,1 invece di 0,25, sempre per 8 s. Da sola vale 1-2 punti.

| Giusti, mic | Prima | Dopo |
|---|---|---|
| **Funk elettronico** (90, verifica incrociata) | 24% | **40%** |
| Funk puro (128, verifica incrociata) | 54% | 53% |
| House (171, mai usati per allenare, pesi della pagina) | 125 | 113 |
| Techno (180, come sopra) | 136 | 131 |
| Hip hop (60, come sopra) | 28 | 30 |

- **Costo:** la house perde 12 brani su 171, tutti verso il funk (presi per funk da 19 a 31). Con il brusio a +6 dB la house passa da 84 a 74 e la techno da 87 a 81.
- **"Donna Più" non è risolta nel video:** alla fine il funk è avanti (0,40 contro 0,29), ma 16 s non bastano per vedere se il genere cambia.
- In FMA italo e nu-disco quasi non ci sono: si è allenato su funk elettronico generico. Servono registrazioni vere, più lunghe.

### 13. I 1.024 valori al posto dei 521 punteggi

I numeri delle sezioni 7-12 sono dei pesi di prima. Nei brani funk (mic) il 95% dei 521 punteggi di YAMNet vale zero, perché l'uscita è arrotondata a 1/256. Ora la pagina legge i 1.024 valori che li precedono; `modello.py` toglie l'ultimo strato e `generi-pesi.js` rifà il solo punteggio "Music" (differenza massima 0,012). In più, 2921 brani FMA nell'allenamento.

Verifica incrociata su 3709 brani FMA, artisti separati, genere alla fine dell'estratto di 30 s:

| Giusti | Mic: prima | Mic: dopo | Brusio a +6 dB: prima | Brusio a +6 dB: dopo |
|---|---|---|---|---|
| Techno | 78% | 79% | 56% | **64%** |
| House | 65% | 67% | 38% | **49%** |
| Drum and bass | 75% | 82% | 47% | **61%** |
| Hip hop | 49% | **61%** | 43% | **57%** |
| Funk | 51% | 50% | 56% | 61% |
| Funk elettronico | 42% | 43% | 46% | 39% |
| Disco | 38% | 38% | 48% | 41% |
| Rock | 65% | 62% | 59% | 57% |
| Jazz | 75% | 70% | 50% | 48% |
| Blues | 58% | 41% | 35% | 24% |
| Folk | 75% | 68% | 55% | 54% |
| **Media su 18 generi** | 55,9% | 57,6% | 48,2% | 50,4% |

- Il guadagno col brusio viene soprattutto dai 1.024 valori; quello in mic dai brani in più. I soli brani in più, coi 521 punteggi, peggioravano pop (72% -> 58%) e rock (37% -> 26%) di GTZAN. Ora: pop 73%, disco dal 72% all'82%, rock dal 37% al 28%.
- **Costo:** blues, folk e jazz vanno più spesso in pop e funk; col brusio perdono disco e funk elettronico.
- **Pesi enormi evitati:** molti dei 1.024 valori sono quasi sempre a zero e prendevano pesi fino a 1580. `FERMO` in `allena.py` li limita (massimo circa 3) senza perdere precisione.
- Le soglie di teatro e rap restano: rifatte con `soglia_scena.py` e `soglia_rap.py`, a 0,4 trovano il 97% / 78% della classica (GTZAN / FMA) e l'85% / 68% del rap, con 18 falsi su 899 e 19 su 777.
- Pagina intera in Chromium con microfono finto, 14 registrazioni: nessun errore, parlato 0 su 2 svegliano, stessi tempi di analisi di prima. Gli 11 brani di genere erano già nell'allenamento: provano il collegamento, non la precisione.
- "Donna Più" (sezione 12), mai usata per allenare: il video di 16 s, ripetuto, ora dà funk e palco; prima dava elettronica e club. È un solo brano.

Non provato: il tablet e un microfono vero con questa versione; Raspberry Pi 5; in una stanza vera c'è solo il video qui sopra.

## Rifare le prove

Python con `ai-edge-litert flatbuffers numpy scipy scikit-learn soundfile remotezip pandas`; la forma della cartella dati è in testa a `estrai.py`.

1. `scarica_fma.py <dati>`, poi `estrai.py` per ogni condizione (`pulito.npz`, `mic.npz`...; con gruppo `fma`: `fma_pulito.npz`, `fma_mic.npz`, `fma_brusio6.npz`; con gruppo `funk`: `funk_pulito.npz`, `funk_mic.npz`, `funk_brusio6.npz`; con gruppo `piu`: `piu_pulito.npz` e gli altri due). Per `allena.py` copiare `fma/artisti.json` nella cartella npz.
2. `oggi.js` su GTZAN e Ballroom (`oggi.json`, uno ogni 2) e su FMA convertito in WAV 16 bit (`oggi_fma.json`, tutti).
3. `analizza.py`, `esterna.py`, `regia.py`, `risveglio.py`, `unione.py`, `seigeneri.py` con `<cartella npz> <yamnet_class_map.csv>`; `trequarti.py` e `livello.py` leggono direttamente l'audio.
4. `modello.py yamnet.tflite ../../../yamnet/yamnet-1024.tflite` rifà il modello della pagina e lo confronta con l'originale.

# I balli di Otto

Analisi dei balli che Otto può imparare, genere per genere, e di cosa serve per disegnarli in 8-bit.

## Da dove partiamo

Otto oggi conosce **34 passi** in `js/dances.js`. Ogni passo dura una battuta: 8 pose, una ogni mezzo battito. Una posa combina:

- **braccia** (11 posizioni): giù, su, fuori, pugno, protese in alto, saluto, oscillazione, avanti, indicare in alto, indicare in basso, mani sui fianchi;
- **gambe** (7 posizioni): in piedi, divaricate, calcio, incrociate, accovacciato, raccolte (salto), arrampicata;
- **corpo**: busto giù, testa (inclinata, giù, su, cenno), girato, saltello, spostamento laterale, oggetto (chitarra, ombrello).

I passi sono raggruppati in 6 generi: rock, elettronica, hip hop, funk, pop e lenta. Mancano house, techno, trance, drum and bass, reggae, latino, swing, country, jazz e classica.

## Il principio: il tempo conta più della posa

In 8-bit una posa si riconosce poco, mentre il **quando** si muove si sente subito. Ogni genere ha un suo modo di stare sul tempo, e questo vale più di qualsiasi posa.

| Modo | Dove cade il movimento | Generi |
|---|---|---|
| **Giù sul battito** | Il corpo scende su ogni cassa | House, techno, trance, pop, rock |
| **Su in levare** | Il corpo sale o scatta sul contrattempo ("e") | Reggae, ska, swing, country |
| **Rilassato, in ritardo** | Il rimbalzo arriva un attimo dopo il battito | Hip hop, R&B, lo-fi |
| **A metà velocità** | Un passo ogni due battiti, anche se la musica corre | Drum and bass, dubstep, trap |
| **Accento sull'1** | Il gesto grande cade sul primo battito della battuta | Tutti: è qui che serve l'"uno" giusto |

Proposta: aggiungere a ogni passo un campo `groove` (`giù`, `levare`, `ritardo`, `metà`) che sposta il rimbalzo del corpo senza toccare le pose. Con un solo campo, gli stessi passi cambiano carattere da un genere all'altro.

## Genere per genere

Per ogni genere: i passi veri, come diventano in 8-bit e cosa manca.

### House

- **Passi veri**: il *jack* (il busto che pompa avanti e indietro su ogni cassa), lo *shuffle*, il *heel-toe*, lo *skate* (un piede che scivola di lato), il *farmer* (piedi che si aprono e chiudono), il *lofting* (braccia larghe che disegnano onde).
- **In 8-bit**: il jack è busto avanti e indietro di 1 pixel su ogni battito, con le gambe ferme e leggermente piegate. Lo skate è uno spostamento laterale con una gamba tesa.
- **Mancano**: busto inclinato avanti e indietro (oggi c'è solo "busto giù"), gamba tesa di lato, ginocchia piegate a rimbalzo.
- **Tempo**: giù sul battito.

### Techno

- **Passi veri**: lo *stomp* (piede che batte sulla cassa), il *two-step* minimo, il cenno della testa ostinato, i pugni bassi, le braccia che "tagliano" l'aria (*cutting shapes*).
- **In 8-bit**: lo stomp è una gamba alzata e poi battuta con un piccolo scossone dello schermo. È il genere dove "meno movimento" funziona meglio.
- **Mancano**: piede alzato e battuto, braccio piegato a gomito.
- **Tempo**: giù sul battito, molto regolare.

### Trance

- **Passi veri**: mani in alto, *fist pump*, braccia che ondeggiano sopra la testa, il cuore con le mani sul break.
- **In 8-bit**: buona parte c'è già (`handsup`, `fistpump`, `armwave`). Il cuore con le mani è una posa nuova e funziona benissimo in pixel art.
- **Mancano**: mani a cuore, braccia incrociate sopra la testa.
- **Tempo**: giù sul battito; sul break, ondeggiamento lento ogni 2 battiti.

### Drum and bass

- **Passi veri**: lo *skank* drum and bass (spalle che rimbalzano a metà velocità mentre le gambe corrono), il *running man* veloce.
- **In 8-bit**: gambe al doppio della velocità e busto a metà. È l'unico genere dove gambe e busto vanno a velocità diverse.
- **Mancano**: gambe e busto su tempi diversi (oggi una posa fissa tutto insieme).
- **Tempo**: a metà velocità per il corpo, pieno per le gambe.

### Dubstep e trap

- **Passi veri**: lo *skank* dubstep (passo pesante, braccia che pompano), *headbang* sul drop, *bounce* lento sul half-time.
- **In 8-bit**: passi pesanti con il busto giù e lo scossone dello schermo sul basso.
- **Tempo**: a metà velocità.

### Hip hop

- **Passi veri**: il *bounce* (le ginocchia che rimbalzano), il *two-step*, il *kick step*, il *Dougie*, la *Milly rock*, il *toprock*, *raise the roof*.
- **In 8-bit**: molti ci sono già. Il Dougie è una mano che passa sopra la testa con il busto inclinato; la Milly rock è braccia che girano davanti al petto con un passo laterale.
- **Mancano**: braccio piegato davanti al petto, busto inclinato di lato.
- **Tempo**: rilassato, in ritardo.

### Reggae e dancehall

- **Passi veri**: lo *skanking* (corsa sul posto con le braccia che pompano in levare), il *rub-a-dub* (dondolio lento), il *bogle* (onda del busto).
- **In 8-bit**: lo skank è il passo che dà più carattere al genere. Gambe che corrono sul posto e braccia che salgono sul contrattempo.
- **Mancano**: il tempo in levare.
- **Tempo**: su in levare. È il caso che dimostra il campo `groove`: gli stessi passi del pop, spostati in levare, diventano reggae.

### Rock e metal

- **Passi veri**: *headbang*, *pogo*, *air guitar*, corna con le mani, *mosh*.
- **In 8-bit**: quasi tutto c'è già. Mancano le corna (una mano con indice e mignolo alzati, 2 pixel).
- **Tempo**: giù sul battito; nel metal veloce, headbang a metà velocità.

### Funk e disco

- **Passi veri**: il dito al cielo, il *bus stop*, l'*hustle*, il *robot*, il *popping*.
- **In 8-bit**: ci sono già `disco`, `robot`, `bodyroll`. Il popping è uno scatto di 1 pixel su ogni arto, perfetto per l'8-bit.
- **Mancano**: scatti a mezzo battito ("pop").
- **Tempo**: giù sul battito, con accenti sugli "e".

### Pop

- **Passi veri**: coreografie a sequenza fissa (braccia che si muovono a turno su 8 battiti), *step touch*, *floss*.
- **In 8-bit**: ci sono già. Il pop è il genere dove le coreografie imparate da te renderanno di più, perché sono sequenze.
- **Tempo**: giù sul battito, con il gesto grande sull'1.

### Latino (reggaeton, salsa, cumbia)

- **Passi veri**: il passo base del reggaeton sul *dembow*, il passo base della salsa (avanti-indietro su 6 tempi in 8), la cumbia (passo laterale con il busto girato).
- **In 8-bit**: un movimento di fianchi, cioè il bacino che si sposta di 1 pixel mentre le spalle restano ferme.
- **Mancano**: fianchi e spalle separati.
- **Tempo**: accento sull'"e" del 2 e del 4.

### Swing e blues

- **Passi veri**: il *Charleston* (gambe che si incrociano a punta), il *Lindy hop*, le *jazz hands*.
- **In 8-bit**: il Charleston è gambe a "X" con il piede che punta in fuori.
- **Mancano**: piede puntato, mani aperte a ventaglio.
- **Tempo**: su in levare, con lo swing (il secondo mezzo battito più corto).

### Country

- **Passi veri**: i passi del *line dance* (*grapevine*, *heel-toe*, *boot scootin'*), i pollici nella cintura.
- **In 8-bit**: il grapevine è uno spostamento laterale con le gambe che si incrociano, quasi tutto già disponibile.
- **Tempo**: su in levare.

### Jazz e classica

- **Passi veri**: per la classica, il balletto preso con ironia (*plié*, *piroetta*, *arabesque*, il direttore d'orchestra); per il jazz, lo schiocco di dita e il *soft shoe*.
- **In 8-bit**: il direttore d'orchestra con la bacchetta è l'idea più riconoscibile e simpatica per la classica.
- **Fatto**: Otto direttore d'orchestra, con frac e bacchetta (`js/teatro.js`).
- **Manca**: gamba tesa all'indietro (arabesque).
- **Tempo**: lento, segue le frasi più che il battito.

## Cosa serve disegnare

Le pose nuove, in ordine di quanti generi sbloccano:

| Posa | Generi |
|---|---|
| Busto inclinato avanti e indietro | House, hip hop, reggae, techno |
| Ginocchia piegate a rimbalzo | House, hip hop, dubstep, reggae |
| Gambe e busto su tempi diversi | Drum and bass, reggae, latino |
| Fianchi separati dalle spalle | Latino, R&B, house |
| Piede alzato e battuto (stomp) | Techno, dubstep, country |
| Gamba tesa di lato o dietro | House (skate), classica, swing |
| Braccio piegato a gomito | Techno, hip hop |
| Mani a cuore, corna | Trance, rock |

## Come lo impara Otto: la scuola di ballo

È la sala "Insegna un passo a Otto" della Otto Academy, in `scuola.html`. Funziona così:

1. **Scuola di ballo**: registri o carichi un video, lo strumento trova i punti del corpo e li aggancia ai battiti.
2. **Ogni mezzo battito**: la posa del corpo viene tradotta nella posa di Otto più vicina tra quelle disegnate.
3. **Sicurezza**: i riquadri più scuri sono le pose che somigliano poco a quelle di Otto. Se ricorrono spesso sono candidate da disegnare (oggi lo strumento le segnala ma non le disegna).
4. **Passo nuovo**: ogni battuta tenuta diventa un passo di 8 pose, salvato con il suo genere, e Otto lo aggiunge ai suoi balli. Prima di salvare si possono correggere le pose una per una e spostare il tempo di ±250 ms.

## Ordine consigliato

1. Il campo `groove`: costa poco e cambia molto, perché i balli di oggi diventano subito reggae, hip hop o drum and bass.
2. Le prime 3 pose nuove della tabella (busto, ginocchia, gambe e busto separati): sbloccano house, techno e reggae.
3. I generi mancanti nella regia: house, techno, trance, reggae, latino.
4. Con più pose disegnate, la scuola di ballo traduce meglio le tue: oggi molte pose reali finiscono sulla posa di Otto "più vicina", che a volte è lontana.

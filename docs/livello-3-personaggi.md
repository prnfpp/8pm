# Livello 3: i personaggi

Prima parte dell'arte del livello 3. Formato 16:9 (320×180), stile 8-bit NES: palette ridotta, contorno scuro di 1 pixel, nessuna sfumatura.

## Gli amici di Otto

Dieci personaggi fissi, uno per mondo (Luna e Marte ne condividono uno). Sono disegnati con lo stesso motore di Otto, quindi sanno fare tutte le pose e tutti i passi, anche quelli registrati nella scuola di ballo.

| Amico | Chi è | Mondo | Passo firma | Dettagli |
|---|---|---|---|---|
| Nonna Bruna | sfoglina sotto i portici | Bologna | twist | crocchia grigia, occhiali tondi, mattarello |
| Kay | b-girl del Bronx | New York | freeze | felpa verde acido, cappellino al contrario |
| Zef | nomade delle dune | Deserto | lasso | turbante blu, tunica bianca, barba |
| Pino | pinguino ballerino | Antartide | heeltoe | in frac, becco e piedi arancioni |
| Bip | turista di Proxima b | Luna, Marte | floss | alieno verde, antenne, occhi grandi |
| Yuri | yeti timido | Montagna | starjump | pelliccia bianca, muso azzurro |
| Mia | esploratrice di templi | Giungla | sprinkler | cappello di paglia, zaino, giacca cachi |
| Lola | surfista | Spiaggia | shuffle | trecce bionde, fiore, pantaloncini rosa |
| Sirio | palombaro | Fondale marino | armwave | maschera e boccaglio, baffi |
| Volt | robot da discoteca | Città neon | robot | visiera azzurra, antenna, fulmine sulla maglia |

### In avventura

- Durante una camminata, al massimo un amico ogni 35 secondi, arriva di corsa da sinistra e si mette accanto a Otto. Il fumetto dice "!" la prima volta che si incontrano e "♥" le volte dopo. La riga di stato sotto lo schermo dice chi è: sullo schermo, come per il resto, niente scritte.
- Cammina con Otto, salta gli ostacoli, si siede quando Otto si riposa o quando la musica tace.
- Se parte un balletto, balla con lui gli stessi passi, ma una battuta su due fa il suo passo firma.
- Dopo 10-16 battute, o quando Otto cambia attività (scalata, liana, skate…) o parte con un mezzo, saluta e resta indietro.
- Il browser ricorda chi Otto ha già incontrato (`localStorage` `otto.amici`).

### Sul palco

- **Ballerini:** durante il drop, e a metà di ogni giro di 32 battute, ai lati di Otto salgono due ballerini su pedane. Sono l'amico del mondo e un ospite, uguali per tutta la tappa. Fanno i passi di Otto con il loro passo firma; quello a destra balla a specchio.
- **Pubblico:** teste e spalle in controluce ai due lati, colorate dalle luci del genere musicale. Saltano sulla cassa, alzano le mani nel drop e nel build-up, e nelle pause qualcuno alza una lucina.

## Cosa manca

- **Personaggi secondari negli eventi:** il ciclista, il taxi e le comparse di `js/events.js` sono ancora rettangoli semplici. Si possono ridisegnare con il motore dei personaggi.
- **Passi firma nuovi:** oggi ogni amico usa un passo già esistente. Passi propri (la sfoglia di Bruna, la nuotata di Sirio) vanno disegnati, oppure registrati nella scuola di ballo.
- **Incontri tra amici:** un amico ospite in un altro mondo, per esempio Bip in città. Oggi questo succede solo sul palco.
- **Paesaggi e mezzi:** gli altri due blocchi dell'arte del livello 3.

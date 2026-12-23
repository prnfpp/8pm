# 8PM — Livello 2: la cornice

8PM diventa un oggetto: una cornice da appendere in casa, da mettere in negozio, sul palco di un live o sul banco della console di un DJ.

- **In standby** è un orologio. L'ora si legge in un font 8-bit grande e molto leggibile, bianco su nero, sopra un attraversamento pedonale. A ogni minuto Otto e tre amici attraversano e le cifre cambiano quando ci passano sotto; allo scoccare dell'ora attraversa tutto il cast. Accanto all'ora c'è una clessidra che dura un'ora: si svuota minuto per minuto e allo scoccare dell'ora si capovolge.
- **Quando sente musica** si sveglia Otto, che alterna da solo **avventura** e **palco**.

## Regia automatica

La regia è pensata per DJ set e live: il **palco** è la vista principale, l'**avventura** è un'uscita con un inizio e una fine.

| Situazione | Vista | Regola |
|---|---|---|
| Nessun suono | Orologio | All'avvio e dopo 20 s di silenzio |
| La musica parte | Avventura | Quando YAMNet riconosce la musica (circa 8 s, anche senza cassa) o si aggancia un ritmo che si ripete, spesso 6–12 s dopo l'inizio del brano |
| Cerca il tempo o il riff | Avventura | Fino al primo riff o ritornello, al massimo 24 battute dall'aggancio. La musica senza un ritmo agganciato resta qui |
| Tutto il resto | Palco | 60 s, poi un'uscita |
| Build-up, break, drop | Palco | Non lo interrompe niente: il drop dura 8 battute intere |
| Uscita | Avventura | Una volta un viaggio intero, una volta una passeggiata di circa 14 s con l'amico del posto. Il palco aspetta che finisca (al massimo 45 s) |
| Drop durante un'uscita | Palco | Subito, senza attese. Se Otto era in viaggio, atterra nel mondo dove stava andando |
| Cambio di canzone, tempo o genere | Avventura | Un'uscita, ma solo dopo almeno 20 s di palco |
| Classica | Teatro | Quando YAMNet è sicura per 4 s, di solito 4 s dopo il risveglio. Resta tra un pezzo e l'altro (inchino e applausi) e nessun drop o cambio di tempo la interrompe. Esce circa 11 s dopo che parte un altro genere |
| Non è musica | Orologio | Dopo 30 s senza un ritmo che si ripete (voci, rumore), anche se il BPM era agganciato. Per risvegliarlo serve di nuovo un ritmo |

Con la musica lenta i drop non contano: il viaggio continua fino all'arrivo. `?regia=vecchia` riporta la regia di prima (`js/auto-vecchia.js`), per confrontarle sugli stessi brani.

Tutte le soglie sono in cima a `js/auto.js` e si cambiano in un punto solo.

Il pulsante modalità (tasto **P**) gira tra **auto → palco → avventura → teatro → orologio**. Le quattro manuali bloccano la regia.

### Come si è comportata sui brani demo

Quattro minuti per brano, demo sintetici, prima e dopo il cambio di regia.

| | Prima | Dopo |
|---|---|---|
| Viaggi arrivati / iniziati | 0 / 6 | 6 / 7 (il settimo era in corso a fine prova) |
| Elettronica: cambi di vista | 16 | 6 |
| Elettronica: tensione del build-up visibile sul palco | 0 s | 11 s |
| Rap: palco dopo un drop | 7 s, poi avventura | le 8 battute intere |

## Come si prova

- Sito: aggiungi `?minuto=5` all'indirizzo per far durare un minuto 5 secondi e vedere i cambi senza aspettare.
- Cornice: `?cornice` mostra solo lo schermo, senza pulsanti e senza cursore, e accende l'ascolto da sola.

## Hardware consigliato

| Parte | Scelta | Perché |
|---|---|---|
| Computer | Raspberry Pi 5 (4 GB) | Chromium in kiosk regge senza problemi un canvas 320×180 ingrandito |
| Orologio senza rete | Batteria RTC ufficiale del Pi 5 | **Senza, il Pi non sa che ore sono finché non trova internet.** In un locale o su un palco senza wifi l'orologio sbaglia |
| Schermo | Monitor IPS 16:9 Full HD da 13–16", senza scocca | Il disegno è in 16:9. **Niente OLED**: l'orologio fisso per ore lascia l'immagine stampata |
| Cornice | Cornice profonda (shadow box) con passe-partout nero | Nasconde i bordi del pannello; il nero del passe-partout si fonde con lo sfondo scuro |
| Ascolto in casa e in negozio | Microfono USB | Il più semplice: Chromium lo vede come un microfono normale |
| Ascolto per DJ e live | **Ingresso di linea**: uscita booth o rec del mixer in una scheda audio USB | Vedi sotto |
| Alimentazione | Un solo cavo USB-C PD da 27 W | Un cavo solo, dietro la cornice |

### Microfono o linea: il punto critico per DJ e live

Sul banco di un DJ o su un palco il microfono è la scelta sbagliata: il volume satura, il pubblico e il rimbombo sporcano i battiti e gli attacchi, e il drop si sente in ritardo. Lì serve il segnale pulito dal mixer.

Va però ritarata la sensibilità: oggi la soglia del silenzio e il guadagno sono pensati per un microfono a distanza. Con un ingresso di linea servirà una taratura dedicata (o un preset "linea") dopo una prova con un mixer vero.

### Avvio automatico (Raspberry Pi OS)

Il sito va servito **in locale** sulla cornice, così funziona anche senza internet (con la cartella `yamnet/`, vedi README; senza, riconosce musica e generi peggio). `localhost` conta come indirizzo sicuro, quindi il microfono è permesso.

```bash
cd ~/8pm && python3 -m http.server 8765
```

```bash
chromium-browser --kiosk --noerrdialogs --disable-infobars \
  --autoplay-policy=no-user-gesture-required \
  --use-fake-ui-for-media-stream \
  "http://localhost:8765/?cornice"
```

`--use-fake-ui-for-media-stream` concede il microfono senza mostrare la richiesta: va bene solo su un dispositivo dedicato come questo. Entrambi i comandi vanno messi in avvio automatico (servizio systemd per il server, autostart della sessione grafica per Chromium).

Se il browser non ottiene il microfono, la cornice mostra "Tocca lo schermo per accendere l'ascolto" e riprova al tocco.

## Dubbi aperti

1. **Il conto alla rovescia 4-3-2-1 va provato su brani veri.** Ora compare anche in avventura e le frasi si contano dal primo battito senza bassi del break, a blocchi di 4 battute. Parte solo se qualcosa sta salendo (acuti in crescita o build-up riconosciuto); se il drop non arriva riprova al massimo una volta, su un confine di 8 battute. Sul demo elettronico il 4-3-2-1 cade esatto sul drop in tutte le prove; sugli altri tre demo non parte mai a vuoto. Restano da verificare i break lunghi con pad e niente riser, e i break che iniziano con un fill a metà battuta.
2. **La regia nuova è provata solo sui demo sintetici.** Se in un locale il riff arriva tardi, Otto resta in avventura fino a 24 battute dall'aggancio. Le soglie (60 s di palco, 20 s minimi prima di un'uscita) vanno provate su un set vero.
3. **In negozio una conversazione può ancora svegliare Otto, ma di rado.** Succede soprattutto con frasi staccate da pause (4 prove su 14 nel banco del brusio). Alla prima pausa lunga il ritmo si sgancia e dopo 30 s torna l'orologio. Se dà fastidio si alza `MUSICAL` in `js/ears.js`, al prezzo di svegliarsi più tardi, o mai, con blues e rock.
4. **Formato della cornice.** Tutto è disegnato in 16:9. Una cornice quadrata o verticale (più "quadro" da parete) richiede di ridisegnare le scene: va deciso prima di lavorare all'arte del livello 3.
5. **Luminosità di notte.** In camera da letto un orologio luminoso disturba. Manca una regolazione per fascia oraria.

---

# Livello 3 (proposta): Otto impara a ballare da te

Nella richiesta "terzo livello" compare due volte: per l'arte (paesaggi, mezzi, personaggi) e per il ballo imparato. Qui li tratto come due blocchi separati del livello 3; se il ballo è un livello 4, cambia solo l'ordine.

## Lo strumento: MediaPipe Pose Landmarker

Ti registri col telefono, carichi il video in una pagina "scuola di ballo" di 8PM, e **MediaPipe Pose Landmarker** (Google, gratuito) trova 33 punti del corpo in ogni fotogramma: testa, spalle, gomiti, polsi, anche, ginocchia, caviglie.

Perché questo e non altri:

- Gira **dentro il browser**, nella stessa pagina di 8PM: il video non esce dal tuo computer.
- È gratuito e non richiede account.
- Per un personaggio 8-bit la precisione basta e avanza. Strumenti professionali di motion capture da video (Rokoko Video, DeepMotion) esportano scheletri 3D completi, ma sono a pagamento e danno molto più dettaglio di quanto Otto possa mostrare.

## Come funzionerebbe

1. **Registrazione**: corpo intero nell'inquadratura, telefono fermo, una persona sola, vestiti che staccano dallo sfondo, la musica che si sente nel video. Una mossa per volta, ripetuta per 8 battute.
2. **Analisi**: MediaPipe estrae i punti; l'orecchio di 8PM (`js/ears.js`) trova i battiti dall'audio del video.
3. **Quantizzazione**: per ogni battito (e mezzo battito) si prende la posa più caratteristica, così il ballo resta a tempo con qualunque BPM.
4. **Traduzione in 8-bit**: ogni posa si traduce nella posa di Otto più vicina (braccia e gambe) e diventa una mossa in `js/dances.js`.

## Il punto critico

Oggi Otto ha poche pose fisse per braccia e gambe. Con quelle, molte tue mosse diventerebbero "la posa di Otto più simile" e si perderebbe quello che le rende tue.

Due strade:

- **Più pose disegnate**: si raggruppano le tue pose ricorrenti e si disegnano come nuove pose 8-bit. Resta pixel art vera ed è il lavoro naturale da fare insieme all'arte del livello 3.
- **Scheletro snodato**: Otto viene disegnato con gli angoli reali delle articolazioni. È più fedele, ma rischia di sembrare un manichino animato più che un personaggio 8-bit.

Consiglio la prima, partendo da 5–6 mosse registrate.

'use strict';
// ---------------------------------------------------------------- modalità cornice (?cornice)
// Solo lo schermo, niente pulsanti: parte da sola in ascolto e mostra l'orologio finché non sente musica.
// Il browser in kiosk deve concedere il microfono senza chiedere (vedi docs/livello-2-cornice.md).
if (/[?&]cornice\b/.test(location.search)) {
  document.body.classList.add('cornice');
  const ov = $('overlay');
  ov.style.display = 'none';
  const tryStart = async () => {
    // senza il flag di autoplay del kiosk il browser non rifiuta: lascia l'audio sospeso per sempre.
    // Dopo 2 s senza ascolto si chiede il tocco, anche se l'avvio è ancora appeso.
    await Promise.race([begin('mic'), new Promise(r => setTimeout(r, 2000))]);
    if (Ears.S.running) { ov.style.display = 'none'; return; }
    // senza permesso o senza gesto dell'utente: un tocco sullo schermo fa partire il microfono
    // (#err resta: begin() ci scrive l'errore del microfono)
    ov.innerHTML = '<h2><img src="logo.svg" alt="8PM"></h2><p>Tocca lo schermo per accendere l\'ascolto.</p><div id="err"></div>';
    ov.style.display = 'flex';
    ov.onclick = () => { ov.onclick = null; tryStart(); };
  };
  tryStart();
  // microfono staccato: nessuno è lì a premere, si riprova da soli
  Ears.on('ended', () => { ov.style.display = 'none'; setTimeout(tryStart, 3000); });
  // tutto il sito in cache: aperta dal web, la cornice riparte anche senza internet
  if (navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(e => console.warn('cache per l\'uso senza rete non disponibile:', e));
  // lo schermo non deve spegnersi
  if (navigator.wakeLock) {
    const lock = () => navigator.wakeLock.request('screen').catch(() => {});
    lock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(); });
  }
}

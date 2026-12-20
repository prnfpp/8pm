'use strict';
// ---------------------------------------------------------------- modalità cornice (?cornice)
// Solo lo schermo, niente pulsanti: parte da sola in ascolto e mostra l'orologio finché non sente musica.
// Il browser in kiosk deve concedere il microfono senza chiedere (vedi docs/livello-2-cornice.md).
if (/[?&]cornice\b/.test(location.search)) {
  document.body.classList.add('cornice');
  const ov = $('overlay');
  ov.style.display = 'none';
  const tryStart = async () => {
    await begin('mic');
    if (Ears.S.running) { ov.style.display = 'none'; return; }
    // senza permesso o senza gesto dell'utente: un tocco sullo schermo fa partire il microfono
    ov.innerHTML = '<h2>8PM</h2><p>Tocca lo schermo per accendere l\'ascolto.</p>';
    ov.style.display = 'flex';
    ov.onclick = () => { ov.onclick = null; tryStart(); };
  };
  tryStart();
  // lo schermo non deve spegnersi
  if (navigator.wakeLock) {
    const lock = () => navigator.wakeLock.request('screen').catch(() => {});
    lock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(); });
  }
}

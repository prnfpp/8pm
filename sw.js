'use strict';
// La cornice senza internet: la registra solo js/cornice.js (?cornice). All'installazione mette in cache tutto quello che serve a 8PM.
// - yamnet/ (~28 MB, non cambia mai): sempre dalla cache. Se si aggiorna YAMNet, cambiare il numero in CACHE.
// - il resto: prima la rete, così gli aggiornamenti arrivano da soli; se manca o non risponde in 3 s, la cache.
const CACHE = '8pm-2';
const FILES = ['./', 'logo.svg', 'balli.json',
  ...['logo', 'util', 'demo', 'neuro', 'ears', 'generi-pesi', 'mente', 'yamnet-worker', 'character', 'dances', 'worlds', 'cielo', 'events', 'vehicles', 'director', 'cast', 'stage', 'hourglass', 'midi', 'game', 'teatro', 'club', 'rap-set', 'rap', 'auto', 'auto-vecchia', 'correzioni', 'cornice'].map(f => `js/${f}.js`),
  'js/neuro.bin',
  ...['audio_bundle.mjs', 'yamnet-1024.tflite', 'wasm/audio_wasm_module_internal.js', 'wasm/audio_wasm_module_internal.wasm'].map(f => 'yamnet/' + f)];

// ?v=, ?cornice e simili non contano: un file, una voce
const key = url => { const u = new URL(url, self.registration.scope); return u.origin + u.pathname.replace(/index\.html$/, ''); };

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(FILES.map(key));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  // via le versioni vecchie e il modello che prima si scaricava da Google
  for (const k of await caches.keys()) if (k.startsWith('8pm-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith(answer(e, r));
});

async function answer(e, r) {
  const c = await caches.open(CACHE), k = key(r.url), old = await c.match(k);
  if (old && r.url.startsWith(self.registration.scope + 'yamnet/')) return old;
  const net = fetch(r).then(async n => { if (n.ok) await c.put(k, n.clone()).catch(() => {}); return n; });
  if (!old) return net;
  e.waitUntil(net.catch(() => {}));
  const late = new Promise(ok => setTimeout(ok, 3000));
  const n = await Promise.race([net.catch(() => {}), late]);
  return n && n.ok ? n : old;
}

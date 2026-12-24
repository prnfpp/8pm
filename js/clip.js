// ---------------------------------------------------------------- clip video da scaricare: registra il canvas e l'audio, consegna un MP4
// Il browser registra come sa (Chrome e Safari in MP4, Firefox in WebM). Poi Mediabunny riscrive il file come MP4 normale,
// con durata e indice all'inizio: senza, alcune app di messaggi non lo aprono. Tutto resta sul dispositivo.
const MB = 'https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/dist/bundles/mediabunny.min.mjs';
const TYPES = ['video/mp4;codecs=avc1.64001F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
let lib = null;
const load = () => lib = lib || import(MB).catch(e => { lib = null; throw e; });

export const supported = () => typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
export const preload = () => { load().catch(() => {}); };

export function record(canvas, tap) {
  const stream = canvas.captureStream(30), chunks = [];
  if (tap) tap.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  const mimeType = TYPES.find(t => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6e6, audioBitsPerSecond: 160e3 });
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const ended = new Promise((res, rej) => {
    rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); if (tap) tap.close(); res(); };
    rec.onerror = e => rej(e.error || new Error('registrazione interrotta'));
  });
  ended.catch(() => {});
  rec.start(1000);
  return {
    async stop() {
      if (rec.state !== 'inactive') rec.stop();
      await ended;
      const raw = new Blob(chunks, { type: (rec.mimeType || mimeType || 'video/webm').split(';')[0] });
      if (!raw.size) throw new Error('nessun fotogramma registrato');
      // se la riscrittura si blocca si consegna il file com'è: meglio di niente
      const tooLong = new Promise((_, no) => setTimeout(() => no(new Error('troppo lenta')), 20000));
      try { return await Promise.race([toMp4(raw), tooLong]); } catch (e) { console.warn('MP4 non riscritto:', e); return raw; }
    },
  };
}

async function toMp4(blob) {
  const M = await load();
  const input = new M.Input({ source: new M.BlobSource(blob), formats: M.ALL_FORMATS });
  const target = new M.BufferTarget(), output = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  // H.264 e AAC si aprono ovunque; dove il browser non li sa scrivere si tiene quello che ha registrato
  const video = await M.canEncodeVideo('avc', { width: 720, height: 1280 }) ? { codec: 'avc', bitrate: 6e6 } : {};
  const audio = await M.canEncodeAudio('aac') ? { codec: 'aac', bitrate: 160e3 } : {};
  const conv = await M.Conversion.init({ input, output, video, audio, showWarnings: false });
  if (!conv.isValid || conv.discardedTracks.length) throw new Error('tracce non convertibili');
  await conv.execute();
  return new Blob([target.buffer], { type: 'video/mp4' });
}

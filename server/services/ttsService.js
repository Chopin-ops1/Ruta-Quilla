/**
 * ============================================
 * RutaQuilla - Servicio de Voz Neuronal Colombiana
 * ============================================
 *
 * Sintetiza audio MP3 natural en español colombiano (es-CO-SalomeNeural)
 * con caché LRU en memoria y deduplicación de peticiones en vuelo.
 */

const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const VOICE_NAME = 'es-CO-SalomeNeural';
const FORMAT = OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3;
const MAX_TEXT_LENGTH = 280;
const MAX_CACHE = 200;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const cache = new Map();
const inFlight = new Map();

function sanitizeText(raw) {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TEXT_LENGTH);
}

async function generateMp3Buffer(text) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(VOICE_NAME, FORMAT);
  const { audioStream } = tts.toStream(text);
  const chunks = [];
  for await (const chunk of audioStream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const buffer = Buffer.concat(chunks);
  if (!buffer.length) {
    throw new Error('Empty audio stream returned by TTS');
  }
  return buffer;
}

async function synthesizeColombianVoice(rawText) {
  const text = sanitizeText(rawText);
  if (!text) {
    throw new Error('Texto requerido para síntesis de voz');
  }

  const now = Date.now();
  const cached = cache.get(text);
  if (cached) {
    if (now - cached.createdAt < CACHE_TTL_MS) {
      // Refresh LRU position
      cache.delete(text);
      cache.set(text, cached);
      return cached.buffer;
    }
    cache.delete(text);
  }

  if (inFlight.has(text)) {
    return inFlight.get(text);
  }

  const promise = (async () => {
    let buffer;
    try {
      buffer = await generateMp3Buffer(text);
    } catch {
      // One retry on transient WebSocket/network failure
      buffer = await generateMp3Buffer(text);
    }

    if (cache.size >= MAX_CACHE) {
      const oldestKey = cache.keys().next().value;
      cache.delete(oldestKey);
    }
    cache.set(text, { buffer, createdAt: Date.now() });
    return buffer;
  })();

  inFlight.set(text, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(text);
  }
}

module.exports = {
  synthesizeColombianVoice,
  sanitizeText,
  VOICE_NAME,
};

/**
 * ============================================
 * RutaQuilla - Servicio de Voz Neuronal Colombiana
 * ============================================
 *
 * Sintetiza audio MP3 natural en español colombiano de alta calidad (96 kbps)
 * con perfiles seleccionables (Ximena, Gonzalo, Salomé), caché LRU y deduplicación.
 */

const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const DEFAULT_VOICE_ID = 'ximena';

const VOICE_PROFILES = {
  ximena: {
    id: 'ximena',
    voice: 'es-ES-XimenaNeural',
    label: 'Ximena (Femenina · Natural)',
    gender: 'female',
    rate: '+4%',
    pitch: '+0Hz',
  },
  gonzalo: {
    id: 'gonzalo',
    voice: 'es-CO-GonzaloNeural',
    label: 'Gonzalo (Masculina · Natural)',
    gender: 'male',
    rate: '+2%',
    pitch: '+0Hz',
  },
  salome: {
    id: 'salome',
    voice: 'es-CO-SalomeNeural',
    label: 'Salomé (Femenina · Clásica)',
    gender: 'female',
    rate: '+3%',
    pitch: '+0Hz',
  },
};

const VOICE_NAME = VOICE_PROFILES[DEFAULT_VOICE_ID].voice;
const FORMAT = OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3;
const MAX_TEXT_LENGTH = 280;
const MAX_CACHE = 240;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const cache = new Map();
const inFlight = new Map();

function sanitizeText(raw) {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TEXT_LENGTH);
}

function resolveVoiceProfile(rawId) {
  const key = String(rawId || '').trim().toLowerCase();
  if (key && Object.prototype.hasOwnProperty.call(VOICE_PROFILES, key)) {
    return VOICE_PROFILES[key];
  }
  const byVoiceName = Object.values(VOICE_PROFILES).find(
    (p) => p.voice.toLowerCase() === key
  );
  return byVoiceName || VOICE_PROFILES[DEFAULT_VOICE_ID];
}

async function generateMp3Buffer(text, profile) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(profile.voice, FORMAT);
  const { audioStream } = tts.toStream(text, {
    rate: profile.rate,
    pitch: profile.pitch,
  });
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

async function synthesizeColombianVoice(rawText, voiceId = DEFAULT_VOICE_ID) {
  const text = sanitizeText(rawText);
  if (!text) {
    throw new Error('Texto requerido para síntesis de voz');
  }

  const profile = resolveVoiceProfile(voiceId);
  const cacheKey = `${profile.id}::${text}`;

  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached) {
    if (now - cached.createdAt < CACHE_TTL_MS) {
      cache.delete(cacheKey);
      cache.set(cacheKey, cached);
      return cached.buffer;
    }
    cache.delete(cacheKey);
  }

  if (inFlight.has(cacheKey)) {
    return inFlight.get(cacheKey);
  }

  const promise = (async () => {
    let buffer;
    try {
      buffer = await generateMp3Buffer(text, profile);
    } catch {
      // Un reintento ante falla transitoria de WebSocket o red
      buffer = await generateMp3Buffer(text, profile);
    }

    if (cache.size >= MAX_CACHE) {
      const oldestKey = cache.keys().next().value;
      cache.delete(oldestKey);
    }
    cache.set(cacheKey, { buffer, createdAt: Date.now() });
    return buffer;
  })();

  inFlight.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(cacheKey);
  }
}

module.exports = {
  synthesizeColombianVoice,
  sanitizeText,
  resolveVoiceProfile,
  VOICE_PROFILES,
  DEFAULT_VOICE_ID,
  VOICE_NAME,
};

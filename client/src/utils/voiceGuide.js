/**
 * ============================================
 * RutaQuilla - Guía de Voz Natural (Dalia, Andrea y Gonzalo)
 * ============================================
 *
 * Estrategia sin atrasos ("zero-lag"):
 * 1. Clips MP3 estáticos de alta calidad (96 kbps) empaquetados por perfil en /audio/voice/*.mp3 (0 ms).
 * 2. Caché en memoria de Blob URLs precargadas desde /api/maps/tts?voice=... para giros y calles (0 ms).
 * 3. Timeout optimizado (3.8 s) para evitar caídas prematuras a voz robótica en red móvil 4G,
 *    con respaldo automático al motor nativo/sistema en español si no hay red.
 */

import { registerPlugin } from '@capacitor/core';
import { isNativeApp, isAndroidPlatform } from './platform';
import { mapsAPI } from '../services/api';

const NativeLocation = registerPlugin('NativeLocation');
const VOICE_ENABLED_KEY = 'rutaquilla_voice_enabled';
const VOICE_PROFILE_KEY = 'rutaquilla_voice_profile';
const DEFAULT_VOICE_PROFILE = 'dalia';
const MAX_BLOB_CACHE = 72;

export const VOICE_OPTIONS = [
  {
    id: 'dalia',
    name: 'Dalia',
    shortLabel: 'Dalia',
    subtitle: 'Femenina · Natural',
    gender: 'female',
  },
  {
    id: 'andrea',
    name: 'Andrea',
    shortLabel: 'Andrea',
    subtitle: 'Femenina · Andina',
    gender: 'female',
  },
  {
    id: 'gonzalo',
    name: 'Gonzalo',
    shortLabel: 'Gonzalo',
    subtitle: 'Masculina · Colombia',
    gender: 'male',
  },
];

const VALID_VOICE_IDS = new Set(VOICE_OPTIONS.map((v) => v.id));

const STATIC_CLIPS = new Set([
  'alight_1000',
  'alight_400',
  'alight_150',
  'missed_stop',
  'alighted',
  'arrived',
  'waiting_bus',
  'boarded',
  'rerouting',
  'turn_left',
  'turn_right',
  'go_straight',
  'corridor_alert',
  'voice_test',
]);

const blobCache = new Map();
const inFlightFetch = new Map();
const audioQueue = [];
let currentAudio = null;
let isPlaying = false;
let queueGeneration = 0;

export function getVoiceProfile() {
  try {
    const saved = String(localStorage.getItem(VOICE_PROFILE_KEY) || '').trim().toLowerCase();
    return VALID_VOICE_IDS.has(saved) ? saved : DEFAULT_VOICE_PROFILE;
  } catch {
    return DEFAULT_VOICE_PROFILE;
  }
}

function clearBlobCache() {
  for (const url of blobCache.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch { /* ignore */ }
  }
  blobCache.clear();
  inFlightFetch.clear();
}

export function setVoiceProfile(profileId) {
  const next = VALID_VOICE_IDS.has(String(profileId || '').trim().toLowerCase())
    ? String(profileId).trim().toLowerCase()
    : DEFAULT_VOICE_PROFILE;
  const prev = getVoiceProfile();
  try {
    localStorage.setItem(VOICE_PROFILE_KEY, next);
  } catch { /* ignore */ }
  if (prev !== next) {
    clearBlobCache();
  }
  return next;
}

export function getStaticClipUrl(clipKey, profileId = getVoiceProfile()) {
  const profile = VALID_VOICE_IDS.has(profileId) ? profileId : DEFAULT_VOICE_PROFILE;
  if (profile === 'dalia') {
    return `/audio/voice/${clipKey}.mp3`;
  }
  return `/audio/voice/${profile}/${clipKey}.mp3`;
}

export function isVoiceEnabled() {
  try {
    return localStorage.getItem(VOICE_ENABLED_KEY) !== 'false';
  } catch {
    return true;
  }
}

function stopAllAudio() {
  queueGeneration += 1;
  audioQueue.length = 0;
  isPlaying = false;

  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.src = '';
    } catch { /* ignore */ }
    currentAudio = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch { /* ignore */ }
  }
}

export function setVoiceEnabled(enabled) {
  const val = Boolean(enabled);
  try {
    localStorage.setItem(VOICE_ENABLED_KEY, val ? 'true' : 'false');
  } catch { /* ignore */ }
  if (!val) {
    stopAllAudio();
  }
  return val;
}

function pickSpanishVoice() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices?.() || [];
  const esVoices = voices.filter((v) => String(v.lang || '').toLowerCase().startsWith('es'));
  if (esVoices.length === 0) return null;

  const profile = getVoiceProfile();
  const hints =
    profile === 'gonzalo'
      ? ['gonzalo', 'alonso', 'jorge', 'tomas', 'alvaro', 'male']
      : ['dalia', 'andrea', 'paulina', 'sabina', 'paloma', 'monica', 'google español'];

  for (const hint of hints) {
    const match = esVoices.find((v) => String(v.name || '').toLowerCase().includes(hint));
    if (match) return match;
  }

  const langPriority = ['es-co', 'es-mx', 'es-us', 'es-419', 'es-es'];
  for (const code of langPriority) {
    const match = esVoices.find((v) => String(v.lang || '').toLowerCase().startsWith(code));
    if (match) return match;
  }
  return esVoices[0];
}

function playFallbackSpeech(text) {
  return new Promise((resolve) => {
    if (!text) {
      resolve();
      return;
    }

    if (isAndroidPlatform() && isNativeApp()) {
      try {
        NativeLocation.speak({ text: String(text) })
          .catch(() => {})
          .finally(resolve);
      } catch {
        resolve();
      }
      return;
    }

    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(String(text));
      utterance.lang = 'es-CO';
      utterance.rate = 1.02;
      const voice = pickSpanishVoice();
      if (voice) utterance.voice = voice;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      setTimeout(finish, 8000);
      window.speechSynthesis.speak(utterance);
    } catch {
      resolve();
    }
  });
}

function playAudioUrl(url) {
  return new Promise((resolve) => {
    if (typeof Audio === 'undefined') {
      resolve(false);
      return;
    }
    try {
      const audio = new Audio(url);
      currentAudio = audio;
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        if (currentAudio === audio) {
          currentAudio = null;
        }
        resolve(ok);
      };
      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);
      setTimeout(() => finish(true), 15000);

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => finish(false));
      }
    } catch {
      resolve(false);
    }
  });
}

async function pumpQueue() {
  if (isPlaying) return;
  isPlaying = true;
  const gen = queueGeneration;

  try {
    while (audioQueue.length > 0 && gen === queueGeneration) {
      const item = audioQueue.shift();
      if (!item || !isVoiceEnabled()) continue;

      if (item.type === 'url') {
        const ok = await playAudioUrl(item.url);
        if (!ok && gen === queueGeneration && item.fallbackText) {
          await playFallbackSpeech(item.fallbackText);
        }
      } else if (item.type === 'fallback') {
        await playFallbackSpeech(item.text);
      }
    }
  } finally {
    if (gen === queueGeneration) {
      isPlaying = false;
    }
  }
}

function enqueueItem(item) {
  audioQueue.push(item);
  pumpQueue();
}

function normalizeTtsText(text) {
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, 280);
}

async function fetchTtsBlob(rawText, timeoutMs = 4500, profileId = getVoiceProfile()) {
  const text = normalizeTtsText(rawText);
  if (!text) return null;

  const profile = VALID_VOICE_IDS.has(profileId) ? profileId : DEFAULT_VOICE_PROFILE;
  const cacheKey = `${profile}::${text}`;

  if (blobCache.has(cacheKey)) {
    const cachedUrl = blobCache.get(cacheKey);
    blobCache.delete(cacheKey);
    blobCache.set(cacheKey, cachedUrl);
    return cachedUrl;
  }

  if (inFlightFetch.has(cacheKey)) {
    return inFlightFetch.get(cacheKey);
  }

  const promise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(mapsAPI.getTtsUrl(text, profile), { signal: controller.signal });
      if (!res.ok) return null;
      const contentType = String(res.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('audio')) return null;

      const blob = await res.blob();
      if (!blob || blob.size === 0) return null;

      const objectUrl = URL.createObjectURL(blob);
      if (blobCache.size >= MAX_BLOB_CACHE) {
        const oldestKey = blobCache.keys().next().value;
        const oldUrl = blobCache.get(oldestKey);
        blobCache.delete(oldestKey);
        if (oldUrl) {
          try {
            URL.revokeObjectURL(oldUrl);
          } catch { /* ignore */ }
        }
      }
      blobCache.set(cacheKey, objectUrl);
      return objectUrl;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  })();

  inFlightFetch.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlightFetch.delete(cacheKey);
  }
}

export function prefetchSpeech(texts) {
  if (!Array.isArray(texts) || !isVoiceEnabled()) return;
  const profile = getVoiceProfile();
  const unique = [];
  const seen = new Set();
  for (const raw of texts) {
    const clean = normalizeTtsText(raw);
    const cacheKey = `${profile}::${clean}`;
    if (!clean || seen.has(cacheKey) || blobCache.has(cacheKey)) continue;
    seen.add(cacheKey);
    unique.push(clean);
    if (unique.length >= 16) break;
  }
  if (unique.length === 0) return;

  let cursor = 0;
  const worker = async () => {
    while (cursor < unique.length) {
      const idx = cursor++;
      await fetchTtsBlob(unique[idx], 6500, profile);
    }
  };

  const concurrency = Math.min(2, unique.length);
  for (let i = 0; i < concurrency; i += 1) {
    worker().catch(() => {});
  }
}

export function speak(text, { interrupt = false, clipKey = null, voiceProfile = null } = {}) {
  if (!isVoiceEnabled()) return;
  if (interrupt) {
    stopAllAudio();
  }

  const profile = VALID_VOICE_IDS.has(voiceProfile) ? voiceProfile : getVoiceProfile();
  const cleanText = normalizeTtsText(text);

  // Prioridad 1 (0 ms): clip estático de voz natural empaquetado en la app
  if (clipKey && STATIC_CLIPS.has(clipKey)) {
    enqueueItem({
      type: 'url',
      url: getStaticClipUrl(clipKey, profile),
      fallbackText: cleanText,
    });
    return;
  }

  if (!cleanText) return;

  const cacheKey = `${profile}::${cleanText}`;

  // Prioridad 2 (0 ms): MP3 neuronal precargado en Blob cache
  if (blobCache.has(cacheKey)) {
    const cachedUrl = blobCache.get(cacheKey);
    enqueueItem({ type: 'url', url: cachedUrl, fallbackText: cleanText });
    return;
  }

  // Prioridad 3: síntesis neuronal en vivo (timeout 3.8 s para redes móviles) o respaldo inmediato
  const gen = queueGeneration;
  fetchTtsBlob(cleanText, 3800, profile)
    .then((url) => {
      if (gen !== queueGeneration || !isVoiceEnabled()) return;
      if (url) {
        enqueueItem({ type: 'url', url, fallbackText: cleanText });
      } else {
        enqueueItem({ type: 'fallback', text: cleanText });
      }
    })
    .catch(() => {
      if (gen !== queueGeneration || !isVoiceEnabled()) return;
      enqueueItem({ type: 'fallback', text: cleanText });
    });
}

export function playVoiceSample(profileId = null) {
  const chosen = profileId ? setVoiceProfile(profileId) : getVoiceProfile();
  setVoiceEnabled(true);
  const label = VOICE_OPTIONS.find((v) => v.id === chosen)?.name || 'Dalia';
  speak(
    `Hola, soy ${label}, tu guía de voz en RutaQuilla. Te avisaré a tiempo dónde bajarte y cómo llegar a tu destino.`,
    { interrupt: true, clipKey: 'voice_test', voiceProfile: chosen }
  );
}

export function notifyAlert(title, body) {
  if (!title && !body) return;

  if (isAndroidPlatform() && isNativeApp()) {
    try {
      NativeLocation.notify({
        title: String(title || 'RutaQuilla'),
        body: String(body || ''),
      }).catch(() => {});
    } catch { /* ignore */ }
    return;
  }

  try {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      return;
    }
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      return;
    }

    const opts = {
      body: String(body || ''),
      tag: 'rq-nav',
      renotify: true,
      vibrate: [300, 150, 300],
      icon: '/logo.png',
    };

    if (typeof navigator !== 'undefined' && navigator.serviceWorker?.ready) {
      navigator.serviceWorker.ready
        .then((reg) => reg.showNotification(String(title || 'RutaQuilla'), opts))
        .catch(() => {
          try {
            new Notification(String(title || 'RutaQuilla'), { body: opts.body, icon: opts.icon });
          } catch { /* ignore */ }
        });
    } else {
      new Notification(String(title || 'RutaQuilla'), { body: opts.body, icon: opts.icon });
    }
  } catch { /* ignore */ }
}

export function requestNavAlertPermission() {
  try {
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      Notification.requestPermission().catch(() => {});
    }
  } catch { /* ignore */ }

  // Desbloquea reproducción HTML5 Audio en navegadores móviles dentro del gesto de usuario
  try {
    if (typeof Audio !== 'undefined') {
      const unlockAudio = new Audio(getStaticClipUrl('voice_test'));
      unlockAudio.volume = 0;
      const p = unlockAudio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          unlockAudio.pause();
          unlockAudio.currentTime = 0;
        }).catch(() => {});
      }
    }
  } catch { /* ignore */ }

  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices?.();
      const unlock = new SpeechSynthesisUtterance('');
      unlock.volume = 0;
      unlock.lang = 'es-CO';
      window.speechSynthesis.speak(unlock);
    }
  } catch { /* ignore */ }
}

export function nativeOwnsAlightAlerts() {
  return isAndroidPlatform() && isNativeApp();
}

export function setNativeNavTarget({ lat, lng, label, routeName }) {
  if (!isAndroidPlatform() || !isNativeApp()) return;
  try {
    NativeLocation.setNavTarget({
      lat: Number(lat),
      lng: Number(lng),
      label: String(label || 'tu parada'),
      routeName: String(routeName || 'Ruta'),
    }).catch(() => {});
  } catch { /* ignore */ }
}

export function clearNativeNavTarget() {
  if (!isAndroidPlatform() || !isNativeApp()) return;
  try {
    NativeLocation.clearNavTarget().catch(() => {});
  } catch { /* ignore */ }
}

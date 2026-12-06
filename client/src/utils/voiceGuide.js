/**
 * ============================================
 * RutaQuilla - Guía de Voz y Notificaciones
 * ============================================
 *
 * - Android nativo: delega TTS (TextToSpeech con audio focus) y
 *   notificaciones de alta prioridad al plugin NativeLocation.
 * - Web: usa Web Speech API (speechSynthesis) y Web Notifications API / Service Worker.
 */

import { registerPlugin } from '@capacitor/core';
import { isNativeApp, isAndroidPlatform } from './platform';

const NativeLocation = registerPlugin('NativeLocation');
const VOICE_ENABLED_KEY = 'rutaquilla_voice_enabled';

export function isVoiceEnabled() {
  try {
    return localStorage.getItem(VOICE_ENABLED_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setVoiceEnabled(enabled) {
  const val = Boolean(enabled);
  try {
    localStorage.setItem(VOICE_ENABLED_KEY, val ? 'true' : 'false');
  } catch { /* ignore */ }
  if (!val && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch { /* ignore */ }
  }
  return val;
}

function pickSpanishVoice() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices?.() || [];
  const esVoices = voices.filter((v) => String(v.lang || '').toLowerCase().startsWith('es'));
  if (esVoices.length === 0) return null;

  const priority = ['es-co', 'es-mx', 'es-us', 'es-419', 'es-es'];
  for (const code of priority) {
    const match = esVoices.find((v) => String(v.lang || '').toLowerCase().startsWith(code));
    if (match) return match;
  }
  return esVoices[0];
}

export function speak(text, { interrupt = false } = {}) {
  if (!text || !isVoiceEnabled()) return;

  if (isAndroidPlatform() && isNativeApp()) {
    try {
      NativeLocation.speak({ text: String(text) }).catch(() => {});
    } catch { /* ignore */ }
    return;
  }

  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (interrupt) {
      window.speechSynthesis.cancel();
    }
    const utterance = new SpeechSynthesisUtterance(String(text));
    utterance.lang = 'es-CO';
    utterance.rate = 1.0;
    const voice = pickSpanishVoice();
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  } catch { /* ignore */ }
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

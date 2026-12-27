/**
 * Utilidades de detección de entorno nativo (Capacitor Android) y acciones del sistema.
 */

export function isNativeApp() {
  return Boolean(
    typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.()
  );
}

export function isAndroidPlatform() {
  return Boolean(
    isNativeApp() && window.Capacitor?.getPlatform?.() === 'android'
  );
}

export function isIOSBrowser() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
}

export function isAndroidBrowser() {
  if (typeof navigator === 'undefined' || isNativeApp()) return false;
  return /Android/i.test(navigator.userAgent || '');
}

export function isGoogleInAppBrowser() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /\bGSA\/|; wv\)|FBAN|FBAV|Instagram|WhatsApp/i.test(ua);
}

export function isIOSInAppBrowser() {
  if (!isIOSBrowser() || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /\bGSA\/|FBAN|FBAV|Instagram|WhatsApp|TikTok|BytedanceWebview|Musical_ly|Line\/|Twitter|Snapchat/i.test(ua);
}

export function isIOSChromeOrAltBrowser() {
  if (!isIOSBrowser() || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
}

export function isIOSSafari() {
  if (!isIOSBrowser() || typeof navigator === 'undefined') return false;
  if (isIOSInAppBrowser() || isIOSChromeOrAltBrowser()) return false;
  const ua = navigator.userAgent || '';
  return /Safari/i.test(ua);
}

export function isStandalonePWA() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true
  );
}

/**
 * Comparte un resumen de ruta usando el menú nativo del teléfono o WhatsApp.
 */
export async function shareRouteSummary({
  title = 'RutaQuilla',
  text,
  url = 'https://rutaquilla.me',
} = {}) {
  const fullMessage = [text, url].filter(Boolean).join('\n');

  try {
    if (typeof navigator !== 'undefined' && navigator.share) {
      await navigator.share({ title, text, url });
      return { ok: true, method: 'native' };
    }
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { ok: false, cancelled: true };
    }
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(fullMessage);
    }
  } catch (_) {}

  try {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(fullMessage)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    return { ok: true, method: 'whatsapp' };
  } catch (_) {
    return { ok: true, method: 'clipboard' };
  }
}

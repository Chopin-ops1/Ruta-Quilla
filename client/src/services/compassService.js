/**
 * ============================================
 * RutaQuilla - Servicio Unificado de Brújula
 * ============================================
 *
 * Provee orientación en tiempo real compensada por inclinación:
 * - Android nativo: SensorManager (Rotation Vector / Geomagnético / Fusión Accel+Mag)
 *   vía plugin NativeLocation (evento 'compassUpdate'), con fallback automático a Web.
 * - iOS Safari: DeviceOrientationEvent.requestPermission() + webkitCompassHeading.
 * - Chrome / WebView estándar: deviceorientationabsolute (+ deviceorientation fallback).
 *
 * Pool singleton por suscripción: múltiples componentes comparten un solo sensor activo
 * y se apagan limpiamente cuando el último suscriptor sale de Modo GO.
 */

import { registerPlugin } from '@capacitor/core';
import { isAndroidPlatform } from '../utils/platform';

const NativeLocation = registerPlugin('NativeLocation');

const listeners = new Set();
let activeTeardown = null;
let latestReading = null;
let smoothedWebHeading = null;

/**
 * Normaliza cualquier ángulo en grados al rango [0, 360).
 */
export function normalizeDeg(deg) {
  if (!Number.isFinite(deg)) return 0;
  return ((deg % 360) + 360) % 360;
}

/**
 * Devuelve la diferencia angular más corta desde `fromDeg` hacia `toDeg` en [-180, 180].
 * Positivo = girar hacia la derecha (sentido horario).
 */
export function shortestAngleDelta(fromDeg, toDeg) {
  if (!Number.isFinite(fromDeg) || !Number.isFinite(toDeg)) return 0;
  return ((toDeg - fromDeg + 540) % 360) - 180;
}

/**
 * Calcula el rumbo geográfico (0..360, Norte = 0, Este = 90) desde punto 1 hacia punto 2.
 */
export function computeBearingDeg(lat1, lng1, lat2, lng2) {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2)
  ) {
    return 0;
  }
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dLon = ((lng2 - lng1) * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
  return normalizeDeg((Math.atan2(y, x) * 180) / Math.PI);
}

/**
 * Calcula una indicación relativa intuitiva comparando hacia dónde mira el usuario
 * (`userHeading`) respecto al rumbo hacia su objetivo (`targetBearing`).
 */
export function getRelativeDirectionCue(userHeading, targetBearing) {
  if (!Number.isFinite(userHeading) || !Number.isFinite(targetBearing)) {
    return null;
  }

  const deltaDeg = shortestAngleDelta(userHeading, targetBearing);
  const abs = Math.abs(deltaDeg);
  const arrowDeg = Math.round(deltaDeg);

  if (abs <= 28) {
    return {
      deltaDeg,
      arrowDeg,
      label: 'Vas en dirección correcta',
      shortLabel: 'Al frente',
      aligned: true,
      tone: 'mangle',
    };
  }
  if (deltaDeg > 28 && deltaDeg <= 70) {
    return {
      deltaDeg,
      arrowDeg,
      label: 'Gira ligeramente a la derecha',
      shortLabel: 'Der. suave',
      aligned: false,
      tone: 'caribe',
    };
  }
  if (deltaDeg > 70 && deltaDeg <= 135) {
    return {
      deltaDeg,
      arrowDeg,
      label: 'Gira a tu derecha',
      shortLabel: 'A la derecha',
      aligned: false,
      tone: 'brand',
    };
  }
  if (deltaDeg < -28 && deltaDeg >= -70) {
    return {
      deltaDeg,
      arrowDeg,
      label: 'Gira ligeramente a la izquierda',
      shortLabel: 'Izq. suave',
      aligned: false,
      tone: 'caribe',
    };
  }
  if (deltaDeg < -70 && deltaDeg >= -135) {
    return {
      deltaDeg,
      arrowDeg,
      label: 'Gira a tu izquierda',
      shortLabel: 'A la izquierda',
      aligned: false,
      tone: 'brand',
    };
  }
  return {
    deltaDeg,
    arrowDeg,
    label: 'Gira y da media vuelta',
    shortLabel: 'Detrás de ti',
    aligned: false,
    tone: 'carnaval',
  };
}

function getScreenOrientationAngle() {
  if (typeof window === 'undefined') return 0;
  const angle = window.screen?.orientation?.angle ?? window.orientation ?? 0;
  return Number.isFinite(Number(angle)) ? Number(angle) : 0;
}

/**
 * Calcula el rumbo geográfico compensado por inclinación a partir de un DeviceOrientationEvent.
 * Si el teléfono está plano o inclinado en mano al caminar, el vector combinado (y_dev - z_dev)
 * proyectado al plano horizontal ENU evita saltos de gimbal en ~45°-90°.
 */
function extractHeadingFromWebEvent(e) {
  if (!e) return null;

  if (
    typeof e.webkitCompassHeading === 'number' &&
    Number.isFinite(e.webkitCompassHeading) &&
    e.webkitCompassHeading >= 0
  ) {
    return {
      heading: normalizeDeg(e.webkitCompassHeading),
      accuracy:
        typeof e.webkitCompassAccuracy === 'number' && Number.isFinite(e.webkitCompassAccuracy)
          ? e.webkitCompassAccuracy
          : null,
      source: 'webkit',
    };
  }

  if (
    typeof e.alpha !== 'number' ||
    typeof e.beta !== 'number' ||
    typeof e.gamma !== 'number' ||
    !Number.isFinite(e.alpha) ||
    !Number.isFinite(e.beta) ||
    !Number.isFinite(e.gamma)
  ) {
    return null;
  }

  const a = (e.alpha * Math.PI) / 180;
  const b = (e.beta * Math.PI) / 180;
  const g = (e.gamma * Math.PI) / 180;

  const cA = Math.cos(a);
  const sA = Math.sin(a);
  const cB = Math.cos(b);
  const sB = Math.sin(b);
  const cG = Math.cos(g);
  const sG = Math.sin(g);

  // Vector combinado screenTop (+Y_dev) + backCamera (-Z_dev) proyectado al plano East-North
  const screenAngle = getScreenOrientationAngle();
  let east;
  let north;

  if (screenAngle === 90 || screenAngle === -270) {
    // ROTATION_90: top = +X_dev
    east = cA * cG - cA * sG - sA * sB * cG;
    north = sA * cG - sA * sG + cA * sB * cG;
  } else if (screenAngle === 180 || screenAngle === -180) {
    // ROTATION_180: top = -Y_dev
    east = sA * cB - cA * sG - sA * sB * cG;
    north = -cA * cB - sA * sG + cA * sB * cG;
  } else if (screenAngle === 270 || screenAngle === -90) {
    // ROTATION_270: top = -X_dev
    east = -cA * cG - cA * sG - sA * sB * cG;
    north = -sA * cG - sA * sG + cA * sB * cG;
  } else {
    // PORTRAIT: top = +Y_dev
    east = -sA * (cB + sB * cG) - cA * sG;
    north = cA * (cB + sB * cG) - sA * sG;
  }

  if (Math.hypot(east, north) < 0.08) {
    return null;
  }

  const rawHeading = normalizeDeg((Math.atan2(east, north) * 180) / Math.PI);
  return {
    heading: rawHeading,
    accuracy: null,
    source: e.absolute ? 'web-absolute' : 'web-relative',
  };
}

function broadcastReading(reading) {
  latestReading = reading;
  listeners.forEach((cb) => {
    try {
      cb(reading);
    } catch {
      /* ignore subscriber errors */
    }
  });
}

function startWebCompassListeners() {
  if (typeof window === 'undefined') return () => {};

  let receivedAbsolute = false;
  let lastEmitMs = 0;

  const handleWebOrientation = (e, fromAbsoluteListener = false) => {
    const isAbsolute = fromAbsoluteListener || e.absolute === true;
    if (isAbsolute) {
      receivedAbsolute = true;
    } else if (receivedAbsolute && typeof e.webkitCompassHeading !== 'number') {
      // No degradar con orientación relativa cuando el navegador ya entrega absoluto
      return;
    }

    const parsed = extractHeadingFromWebEvent(e);
    if (!parsed) return;

    const now = Date.now();
    if (smoothedWebHeading === null) {
      smoothedWebHeading = parsed.heading;
    } else {
      const delta = shortestAngleDelta(smoothedWebHeading, parsed.heading);
      smoothedWebHeading = normalizeDeg(smoothedWebHeading + delta * 0.28);
    }

    if (now - lastEmitMs < 45) return;
    lastEmitMs = now;

    broadcastReading({
      heading: Math.round(smoothedWebHeading * 10) / 10,
      accuracy: parsed.accuracy,
      source: parsed.source,
      timestamp: now,
    });
  };

  const onAbs = (e) => handleWebOrientation(e, true);
  const onRel = (e) => handleWebOrientation(e, false);

  window.addEventListener('deviceorientationabsolute', onAbs, true);
  window.addEventListener('deviceorientation', onRel, true);

  return () => {
    window.removeEventListener('deviceorientationabsolute', onAbs, true);
    window.removeEventListener('deviceorientation', onRel, true);
    smoothedWebHeading = null;
  };
}

function startCompassEngine() {
  if (typeof window === 'undefined') return () => {};

  let disposed = false;
  let nativeSub = null;
  let webCleanup = null;
  let nativeTimeoutId = null;
  let nativeReceivedEvent = false;

  const ensureWebFallback = () => {
    if (disposed || webCleanup) return;
    webCleanup = startWebCompassListeners();
  };

  if (isAndroidPlatform()) {
    (async () => {
      try {
        nativeSub = await NativeLocation.addListener('compassUpdate', (data) => {
          if (disposed) return;
          const h = Number(data?.heading);
          if (!Number.isFinite(h)) return;
          nativeReceivedEvent = true;
          if (nativeTimeoutId) {
            clearTimeout(nativeTimeoutId);
            nativeTimeoutId = null;
          }
          broadcastReading({
            heading: normalizeDeg(h),
            accuracy: typeof data?.accuracy === 'number' ? data.accuracy : null,
            source: 'android-native',
            timestamp: typeof data?.timestamp === 'number' ? data.timestamp : Date.now(),
          });
        });

        if (disposed) {
          nativeSub.remove();
          return;
        }

        const startRes = await NativeLocation.startCompass();
        if (!startRes?.started) {
          ensureWebFallback();
        } else {
          nativeTimeoutId = setTimeout(() => {
            if (!disposed && !nativeReceivedEvent) {
              ensureWebFallback();
            }
          }, 1200);
        }
      } catch {
        ensureWebFallback();
      }
    })();
  } else {
    ensureWebFallback();
  }

  return () => {
    disposed = true;
    if (nativeTimeoutId) {
      clearTimeout(nativeTimeoutId);
      nativeTimeoutId = null;
    }
    if (nativeSub) {
      try {
        nativeSub.remove();
      } catch { /* ignore */ }
      nativeSub = null;
    }
    if (isAndroidPlatform()) {
      NativeLocation.stopCompass().catch(() => {});
    }
    if (webCleanup) {
      webCleanup();
      webCleanup = null;
    }
  };
}

/**
 * Solicita permiso explícito de sensores en iOS Safari (requiere gesto del usuario).
 * En Android y navegadores de escritorio resuelve inmediatamente `true`.
 */
export async function requestCompassPermission() {
  if (typeof window === 'undefined') return false;
  const DOE = window.DeviceOrientationEvent;
  if (DOE && typeof DOE.requestPermission === 'function') {
    try {
      const result = await DOE.requestPermission();
      return result === 'granted';
    } catch {
      return false;
    }
  }
  return true;
}

/**
 * Suscribe una función a las actualizaciones continuas de rumbo de la brújula.
 * Devuelve una función `unsubscribe`.
 */
export function subscribeCompass(callback) {
  if (typeof callback !== 'function') return () => {};
  listeners.add(callback);

  if (latestReading) {
    try {
      callback(latestReading);
    } catch {
      /* ignore */
    }
  }

  if (!activeTeardown) {
    activeTeardown = startCompassEngine();
  }

  return () => {
    listeners.delete(callback);
    if (listeners.size === 0 && activeTeardown) {
      activeTeardown();
      activeTeardown = null;
      latestReading = null;
    }
  };
}

/**
 * Lectura síncrona de la última orientación disponible (o `null`).
 */
export function getLatestCompassHeading() {
  return latestReading && Number.isFinite(latestReading.heading) ? latestReading.heading : null;
}

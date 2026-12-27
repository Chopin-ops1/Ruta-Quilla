/**
 * ============================================
 * RutaQuilla - Product Analytics (PostHog)
 * ============================================
 *
 * Wrapper silencioso y multiplataforma (Web escritorio, Web móvil y Android Capacitor).
 * - Si no existe VITE_POSTHOG_KEY, todas las funciones son no-op silenciosos.
 * - Respeta el opt-out del usuario (`rq_analytics_optout === '1'`).
 * - Privacidad estricta: nunca envía email, nombre real, teléfono, coordenadas GPS
 *   exactas ni texto libre de usuario.
 */

import posthog from 'posthog-js';
import {
  isNativeApp,
  isAndroidPlatform,
  isAndroidBrowser,
  isIOSBrowser,
  isStandalonePWA,
} from './platform';
import { LOCAL_APP_VERSION } from '../config/appVersion';

const ANALYTICS_OPTOUT_KEY = 'rq_analytics_optout';

const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY || '';
const POSTHOG_HOST = import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com';
const REPLAY_ENABLED = import.meta.env.VITE_POSTHOG_REPLAY === 'true';

let initialized = false;

const BLOCKED_PROP_KEYS = new Set([
  'email',
  'name',
  'fullname',
  'phone',
  'telefono',
  'password',
  'lat',
  'lng',
  'latitude',
  'longitude',
  'coords',
  'coordinates',
  'location',
  'address',
  'direccion',
  'description',
  'descripcion',
  'text',
  'message',
  'mensaje',
  'body',
  'content',
  'comment',
  'token',
]);

function isOptedOutInStorage() {
  try {
    if (typeof localStorage === 'undefined') return true;
    if (localStorage.getItem(ANALYTICS_OPTOUT_KEY) === '1') return true;
    const consent = localStorage.getItem('rutaquilla_cookies_accepted');
    return consent !== 'all' && consent !== 'true';
  } catch {
    return true;
  }
}

function getPlatformTag() {
  if (isNativeApp() || isAndroidPlatform()) return 'android';
  if (isIOSBrowser() && isStandalonePWA()) return 'ios_pwa';
  if (isAndroidBrowser() || isIOSBrowser()) return 'web_mobile';
  if (typeof window !== 'undefined' && window.innerWidth < 768) return 'web_mobile';
  return 'web_desktop';
}

function sanitizeProps(props) {
  if (!props || typeof props !== 'object') return undefined;
  const clean = {};
  for (const [key, value] of Object.entries(props)) {
    if (BLOCKED_PROP_KEYS.has(String(key).toLowerCase())) continue;
    if (value === undefined || typeof value === 'function') continue;
    clean[key] = value;
  }
  return clean;
}

export function initAnalytics() {
  if (!POSTHOG_KEY || initialized || typeof window === 'undefined') return;
  try {
    const optOut = isOptedOutInStorage();
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      persistence: 'localStorage',
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: true,
      disable_session_recording: !REPLAY_ENABLED,
      opt_out_capturing_by_default: optOut,
      loaded: (ph) => {
        if (optOut) {
          ph.opt_out_capturing();
        }
      },
    });
    posthog.register({
      platform: getPlatformTag(),
      app_version: LOCAL_APP_VERSION,
    });
    initialized = true;
  } catch {
    // No-op silencioso: nunca bloquear UI
  }
}

export function trackEvent(eventName, properties) {
  if (!POSTHOG_KEY || !initialized || !eventName) return;
  if (isOptedOutInStorage()) return;
  try {
    posthog.capture(eventName, sanitizeProps(properties));
  } catch {
    // No-op silencioso
  }
}

export function identifyUser(userId) {
  if (!POSTHOG_KEY || !initialized || !userId) return;
  if (isOptedOutInStorage()) return;
  try {
    posthog.identify(String(userId));
  } catch {
    // No-op silencioso
  }
}

export function resetAnalytics() {
  if (!POSTHOG_KEY || !initialized) return;
  try {
    posthog.reset();
    posthog.register({
      platform: getPlatformTag(),
      app_version: LOCAL_APP_VERSION,
    });
  } catch {
    // No-op silencioso
  }
}

export function setAnalyticsOptOut(isOptOut) {
  if (!POSTHOG_KEY || !initialized) return;
  try {
    if (isOptOut) {
      posthog.opt_out_capturing();
      posthog.reset();
    } else {
      posthog.opt_in_capturing();
      posthog.register({
        platform: getPlatformTag(),
        app_version: LOCAL_APP_VERSION,
      });
    }
  } catch {
    // No-op silencioso
  }
}

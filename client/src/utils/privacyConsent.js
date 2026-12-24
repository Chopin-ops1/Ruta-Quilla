import { setAnalyticsOptOut } from './analytics';

export const STORAGE_CONSENT_KEY = 'rutaquilla_cookies_accepted';
export const ANALYTICS_OPTOUT_KEY = 'rq_analytics_optout';
export const ANON_SESSION_KEY = 'rq_anon_sid';

export function getStorageConsent() {
  try {
    const val = localStorage.getItem(STORAGE_CONSENT_KEY);
    if (val === 'essential') return 'essential';
    if (val === 'all' || val === 'true') return 'all';
    return null;
  } catch {
    return null;
  }
}

export function hasAnalyticsConsent() {
  return getStorageConsent() === 'all';
}

export function isAnalyticsOptedOut() {
  try {
    if (localStorage.getItem(ANALYTICS_OPTOUT_KEY) === '1') return true;
  } catch {
    return true;
  }
  return !hasAnalyticsConsent();
}

export function setStorageConsent(mode = 'all') {
  const safeMode = mode === 'essential' ? 'essential' : 'all';
  try {
    localStorage.setItem(STORAGE_CONSENT_KEY, safeMode);
    if (safeMode === 'essential') {
      localStorage.setItem(ANALYTICS_OPTOUT_KEY, '1');
      localStorage.removeItem(ANON_SESSION_KEY);
    } else {
      localStorage.removeItem(ANALYTICS_OPTOUT_KEY);
    }
  } catch {
    // Ignorado en almacenamiento restringido
  }
  setAnalyticsOptOut(safeMode === 'essential');
  return safeMode;
}

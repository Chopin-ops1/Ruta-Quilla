/**
 * ============================================
 * RutaQuilla - Limpieza de Sesión y Caché Local
 * ============================================
 *
 * Centraliza los eventos y la limpieza determinista de datos de usuario
 * al cerrar sesión o cuando el token expira (401/403).
 */

export const SESSION_CLEARED_EVENT = 'rutaquilla:session-cleared';
export const AUTH_EXPIRED_EVENT = 'rutaquilla:auth-expired';

const USER_LOCAL_STORAGE_KEYS = [
  'rutaquilla_token',
  'rutaquilla_usage_count',
  'rutaquilla_favorites',
  'rutaquilla_search_history',
  'rutaquilla_saved_places_v1',
  'rutaquilla_gps_draft_v1',
  'rutaquilla_anon_session_v1',
];

const USER_LOCAL_STORAGE_PREFIXES = [
  'rutaquilla_level_',
  'rutaquilla_badges_',
  'rutaquilla_user_',
];

/**
 * Elimina todo el estado persistido de la sesión actual en localStorage y
 * sessionStorage, y notifica a los componentes montados para limpiar memoria.
 */
export function clearUserSessionStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      for (const key of USER_LOCAL_STORAGE_KEYS) {
        window.localStorage.removeItem(key);
      }
      const keysToRemove = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (
          key &&
          USER_LOCAL_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix))
        ) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Silencioso si almacenamiento restringido
  }

  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.clear();
    }
  } catch {
    // Silencioso si almacenamiento restringido
  }

  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SESSION_CLEARED_EVENT));
    }
  } catch {
    // Silencioso en entornos sin DOM
  }
}

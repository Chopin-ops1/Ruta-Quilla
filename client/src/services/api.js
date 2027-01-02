/**
 * ============================================
 * RutaQuilla - API Service
 * ============================================
 * 
 * Wrapper HTTP optimizado para redes inestables (3G/4G):
 * - Timeout de 10 segundos por request
 * - Retry automático con backoff exponencial (3 intentos)
 * - Manejo centralizado de tokens JWT
 * - Cache básico con localStorage
 */

/**
 * En producción (Render), el frontend y backend están en dominios distintos.
 * VITE_API_URL apunta al backend (ej: https://rutaquilla-api.onrender.com/api).
 * En desarrollo, usamos '/api' que el proxy de Vite redirige a localhost:5000.
 */
import { isNativeApp } from '../utils/platform';
import { ANON_SESSION_KEY, isAnalyticsOptedOut } from '../utils/privacyConsent';
import { AUTH_EXPIRED_EVENT } from '../utils/sessionCleanup';
import { getOfflinePack, getOfflineRouteById } from '../utils/offlineVault';

const AUTH_EXEMPT_401_ENDPOINTS = [
  '/users/login',
  '/users/register',
  '/users/verify',
  '/users/google',
  '/users/2fa',
];

const API_BASE = import.meta.env.VITE_API_URL || (isNativeApp() ? 'https://ruta-quilla2.onrender.com/api' : '/api');

const OFFLINE_ROUTES_KEY = 'rutaquilla_offline_routes_v1';
const OFFLINE_GEOM_KEY = 'rutaquilla_offline_geoms_v1';
const OFFLINE_TRANSMETRO_KEY = 'rutaquilla_offline_transmetro_v1';

function getAnonSessionId() {
  if (isAnalyticsOptedOut()) return '';
  try {
    let sid = localStorage.getItem(ANON_SESSION_KEY);
    if (sid && /^[a-zA-Z0-9_-]{8,64}$/.test(sid)) return sid;
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      sid = crypto.randomUUID().replace(/-/g, '').slice(0, 24);
    } else {
      sid = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    }
    localStorage.setItem(ANON_SESSION_KEY, sid);
    return sid;
  } catch {
    return '';
  }
}

function getClientPlatform() {
  if (isNativeApp()) return 'android';
  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent || '';
    if (/Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry/i.test(ua)) return 'web_mobile';
  }
  if (typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth < 768) {
    return 'web_mobile';
  }
  return 'web_desktop';
}

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* ignore storage quota */ }
}

function saveOfflineRouteGeom(id, routeData) {
  if (!id || !routeData) return;
  const map = readJsonStorage(OFFLINE_GEOM_KEY, {});
  const next = { ...map, [id]: { route: routeData, savedAt: Date.now() } };
  const entries = Object.entries(next).sort((a, b) => (b[1]?.savedAt || 0) - (a[1]?.savedAt || 0)).slice(0, 25);
  writeJsonStorage(OFFLINE_GEOM_KEY, Object.fromEntries(entries));
}

/**
 * Obtiene el token JWT del localStorage.
 */
function getToken() {
  return localStorage.getItem('rutaquilla_token');
}

/**
 * Guarda el token JWT en localStorage.
 */
export function setToken(token) {
  localStorage.setItem('rutaquilla_token', token);
}

/**
 * Elimina el token (logout).
 */
export function removeToken() {
  localStorage.removeItem('rutaquilla_token');
}

/**
 * Fetch con timeout — Importante para conexiones 3G inestables.
 * Si el servidor no responde en `ms` milisegundos, aborta el request.
 * 
 * @param {string} url - URL completa
 * @param {object} options - Opciones de fetch
 * @param {number} ms - Timeout en milisegundos
 */
async function fetchWithTimeout(url, options = {}, ms = 10000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Request HTTP con retry y backoff exponencial.
 * 
 * En redes 3G/4G de Barranquilla, los timeouts y errores
 * de red son comunes. Esta función reintenta automáticamente
 * con una espera creciente entre intentos:
 * 
 * Intento 1: inmediato
 * Intento 2: espera 1 segundo
 * Intento 3: espera 2 segundos
 * 
 * @param {string} endpoint - Ruta relativa de la API (ej: '/routes')
 * @param {object} options - Opciones de fetch
 * @param {number} retries - Número de reintentos
 */
async function apiRequest(endpoint, options = {}, retries = 3, timeoutMs = 10000) {
  const url = `${API_BASE}${endpoint}`;

  // Agregar token JWT si existe
  const token = getToken();
  const anonSessionId = getAnonSessionId();
  const headers = {
    'Content-Type': 'application/json',
    'X-RutaQuilla-Client': getClientPlatform(),
    ...(anonSessionId ? { 'X-RutaQuilla-Session': anonSessionId } : {}),
    ...options.headers,
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const fetchOptions = {
    ...options,
    headers,
  };

  let lastError;

  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const response = await fetchWithTimeout(url, fetchOptions, timeoutMs);

      // Si es error del servidor (5xx), reintentar
      if (response.status >= 500 && attempt < retries - 1) {
        const delay = Math.pow(2, attempt) * 1000; // Backoff exponencial
        await new Promise(r => setTimeout(r, delay));
        continue;
      }

      const data = await response.json();

      if (!response.ok) {
        const isAuthEndpoint = AUTH_EXEMPT_401_ENDPOINTS.some((p) =>
          String(endpoint || '').startsWith(p)
        );
        if (response.status === 401 && token && !isAuthEndpoint && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
        }
        throw { status: response.status, ...data };
      }

      return data;
    } catch (error) {
      lastError = error;

      // Si es error de red o timeout, reintentar
      if (error.name === 'AbortError' || error.name === 'TypeError') {
        if (attempt < retries - 1) {
          const delay = Math.pow(2, attempt) * 1000;
          console.warn(`⚠️ Intento ${attempt + 1} fallido. Reintentando en ${delay}ms...`);
          await new Promise(r => setTimeout(r, delay));
          continue;
        }
        if (error.name === 'AbortError') {
          throw {
            status: 408,
            code: 'REQUEST_TIMEOUT',
            message: 'El servidor tardó demasiado en responder. Por favor intenta de nuevo en unos segundos.',
          };
        }
        throw {
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'No se pudo conectar con el servidor. Verifica tu conexión e intenta de nuevo.',
        };
      }

      // Si es error de autenticación, no reintentar
      if (error.status === 401 || error.status === 403) {
        throw error;
      }

      // Si es error de validación (4xx), no reintentar
      if (error.status >= 400 && error.status < 500) {
        throw error;
      }

      // Para otros errores, reintentar si quedan intentos
      if (attempt >= retries - 1) {
        throw lastError;
      }
    }
  }

  throw lastError;
}

// ============================================
// Endpoints de la API
// ============================================

// ---- Rutas ----
export const routesAPI = {
  /** Catálogo cacheado instantáneo (stale-while-revalidate) */
  getCachedAll: () => {
    const cached = readJsonStorage(OFFLINE_ROUTES_KEY, null);
    return Array.isArray(cached) && cached.length > 0 ? cached : null;
  },

  /** Obtener todas las rutas (con respaldo offline para Android/conexión intermitente) */
  getAll: async (filters = {}) => {
    const cleanFilters = Object.fromEntries(
      Object.entries(filters || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const params = new URLSearchParams(cleanFilters).toString();
    const isFullCatalog = Object.keys(cleanFilters).length === 0;
    try {
      const res = await apiRequest(`/routes${params ? `?${params}` : ''}`);
      if (isFullCatalog && Array.isArray(res?.data) && res.data.length > 0) {
        writeJsonStorage(OFFLINE_ROUTES_KEY, res.data);
      }
      return res;
    } catch (err) {
      if (isFullCatalog) {
        const vault = await getOfflinePack();
        if (vault?.routes?.length) {
          return { success: true, data: vault.routes, offline: true };
        }
        const cached = readJsonStorage(OFFLINE_ROUTES_KEY, null);
        if (Array.isArray(cached) && cached.length > 0) {
          return { success: true, data: cached, offline: true };
        }
      }
      throw err;
    }
  },

  /** Obtener ruta por ID (con caché local offline de las últimas 25 rutas vistas) */
  getById: async (id) => {
    try {
      const res = await apiRequest(`/routes/${id}`);
      if (res?.data) {
        saveOfflineRouteGeom(id, res.data);
      }
      return res;
    } catch (err) {
      const vaultRoute = await getOfflineRouteById(id);
      if (vaultRoute) {
        return { success: true, data: vaultRoute, offline: true };
      }
      const geomMap = readJsonStorage(OFFLINE_GEOM_KEY, {});
      if (geomMap[id]?.route) {
        return { success: true, data: geomMap[id].route, offline: true };
      }
      throw err;
    }
  },

  /** Búsqueda radial de rutas cercanas */
  getNearby: (lat, lng, radius = 500, { limit = 25, includeGeometry = false } = {}) =>
    apiRequest(
      `/routes/nearby?lat=${lat}&lng=${lng}&radius=${radius}&limit=${limit}&includeGeometry=${includeGeometry}`
    ),

  /** Capturar nueva ruta GPS */
  capture: (routeData) =>
    apiRequest('/routes/capture', {
      method: 'POST',
      body: JSON.stringify(routeData),
    }),

  /** Navegar: buscar opciones de ruta entre origen y destino */
  navigate: (origin, destination) =>
    apiRequest('/routes/navigate', {
      method: 'POST',
      body: JSON.stringify({ origin, destination }),
    }),
};

// ---- Admin Rutas (requiere token JWT de admin) ----
export const adminRoutesAPI = {
  /** Crear ruta oficial */
  create: (routeData) =>
    apiRequest('/routes/admin/create', {
      method: 'POST',
      body: JSON.stringify(routeData),
    }),

  /** Actualizar ruta */
  update: (id, updates) =>
    apiRequest(`/routes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    }),

  /** Alternar estado activa / pausada */
  toggleActive: (id, activa) =>
    apiRequest(`/routes/${id}/toggle-active`, {
      method: 'PATCH',
      body: JSON.stringify(activa !== undefined ? { activa } : {}),
    }),

  /** Obtener rutas pendientes de auditoría */
  getAudit: () => apiRequest('/routes/auditoria'),

  /** Eliminar ruta */
  delete: (id) =>
    apiRequest(`/routes/${id}`, {
      method: 'DELETE',
    }),

  /** Eliminar TODAS las rutas */
  deleteAll: (confirmPhrase) =>
    apiRequest('/routes/admin/all', {
      method: 'DELETE',
      body: JSON.stringify({ confirmPhrase }),
    }),
};

// ---- Usuarios ----
export const usersAPI = {
  /** Obtener token temporal HMAC anti-bots para el formulario */
  getFormToken: () => apiRequest('/users/form-token', {}, 1),

  /** Registrar nuevo usuario (sin reintentos automáticos para evitar invalidar verificación) */
  register: (userData) =>
    apiRequest('/users/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    }, 1, 20000),

  /** Verificar email con código */
  verify: (email, code) =>
    apiRequest('/users/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }, 1, 15000),

  /** Verificar código OTP 2FA de acceso Admin */
  verify2FA: (email, code) =>
    apiRequest('/users/verify-2fa', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }, 1, 15000),

  /** Reenviar código de verificación */
  resendCode: (email) =>
    apiRequest('/users/resend-code', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }, 1, 20000),

  /** Solicitar código de recuperación de contraseña */
  forgotPassword: (email) =>
    apiRequest('/users/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }, 1, 20000),

  /** Restablecer contraseña con código OTP */
  resetPassword: (email, code, newPassword) =>
    apiRequest('/users/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, code, newPassword }),
    }, 1, 15000),

  /** Iniciar sesión */
  login: (credentials) =>
    apiRequest('/users/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }, 1, 15000),

  /** Iniciar sesión o registrarse con Google */
  googleAuth: (idToken, consentMeta = {}) =>
    apiRequest('/users/google', {
      method: 'POST',
      body: JSON.stringify({ idToken, ...consentMeta }),
    }, 1, 15000),

  /** Obtener perfil del usuario autenticado */
  getProfile: () => apiRequest('/users/profile'),

  /** Actualizar personalización de perfil (nombre, avatar, color, marco, bio) */
  updateProfile: (data) =>
    apiRequest('/users/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  /** Obtener notificaciones in-app */
  getNotifications: () => apiRequest('/users/notifications'),

  /** Marcar una o todas las notificaciones como leídas */
  markNotificationsRead: (payload = { all: true }) =>
    apiRequest('/users/notifications/read', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  /** Actualizar plan de usuario (solo admin) */
  upgrade: (userId, role = 'premium') =>
    apiRequest('/users/upgrade', {
      method: 'PATCH',
      body: JSON.stringify({ userId, role }),
    }),

  /** Exportar copia portátil de datos personales (Derecho de acceso - Ley 1581/2012) */
  exportMyData: () => apiRequest('/users/me/data-export'),

  /** Eliminar cuenta propia (Derecho de supresión - Ley 1581/2012) */
  deleteAccount: (data) =>
    apiRequest('/users/me', {
      method: 'DELETE',
      body: JSON.stringify(data || {}),
    }, 1),
};

// ---- Mapas ----
export const mapsAPI = {
  /** Obtener ubicaciones patrocinadas */
  getSponsored: () => apiRequest('/maps/sponsored'),

  /** Paquete privado de rutas/paraderos offline (exclusivo Android, IndexedDB) */
  fetchAndroidOfflinePack: () => apiRequest('/maps/offline-pack', {}, 2, 25000),

  /** Autocompletado geocodificado via proxy del backend (con caché) */
  geocode: (q) => apiRequest(`/maps/geocode?q=${encodeURIComponent(q)}`, {}, 1),

  /** Geocodificación inversa via proxy del backend (con caché) */
  reverse: (lat, lng) => apiRequest(`/maps/reverse?lat=${lat}&lng=${lng}`, {}, 1),

  /** Puntos de interés (POIs) en vivo de OpenStreetMap via proxy del backend */
  getPOIs: ({ south, west, north, east }) =>
    apiRequest(`/maps/pois?south=${south}&west=${west}&north=${north}&east=${east}`, {}, 1),

  /** Paraderos Transmetro cacheados localmente */
  getCachedTransmetroStops: () => {
    const cached = readJsonStorage(OFFLINE_TRANSMETRO_KEY, null);
    return Array.isArray(cached) && cached.length > 0 ? cached : null;
  },

  /** Catálogo oficial de paraderos de Transmetro (datos.gov.co con caché local) */
  getTransmetroStops: async () => {
    try {
      const res = await apiRequest('/maps/transmetro-stops', {}, 2);
      if (Array.isArray(res?.data) && res.data.length > 0) {
        writeJsonStorage(OFFLINE_TRANSMETRO_KEY, res.data);
      }
      return res;
    } catch (err) {
      const vault = await getOfflinePack();
      if (vault?.transmetroStops?.length) {
        return { success: true, data: vault.transmetroStops, offline: true };
      }
      const cached = readJsonStorage(OFFLINE_TRANSMETRO_KEY, null);
      if (Array.isArray(cached) && cached.length > 0) {
        return { success: true, data: cached, offline: true };
      }
      throw err;
    }
  },

  /** Capa opcional de seguridad vial: semáforos y fotodetección (datos.gov.co) */
  getRoadSafety: () => apiRequest('/maps/road-safety', {}, 1),

  /** Zonas de riesgo activas en Barranquilla */
  getRiskZones: () => apiRequest('/maps/risk-zones', {}, 1),

  /** Crear nueva zona de riesgo en el mapa */
  createRiskZone: (data) =>
    apiRequest('/maps/risk-zones', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  /** Configuración pública en vivo (banner, límites freemium, flags anti-bot/registro) */
  getPublicConfig: () => apiRequest(`/maps/public-config?_t=${Date.now()}`, { cache: 'no-store' }, 1),

  /** Pulso ligero de presencia en vivo */
  sendHeartbeat: () => {
    if (isAnalyticsOptedOut()) return Promise.resolve({ success: true, skipped: true });
    return apiRequest('/maps/heartbeat', { method: 'POST', body: '{}' }, 1, 5000);
  },

  /** URL de audio MP3 con voz neuronal seleccionable */
  getTtsUrl: (text, voiceId = 'dalia') => {
    const q = new URLSearchParams({
      text: String(text || '').trim(),
      voice: String(voiceId || 'dalia').trim(),
    });
    return `${API_BASE}/maps/tts?${q.toString()}`;
  },

  /** Registrar evento anónimo de conversión (donaciones, Instagram, APK) */
  trackEvent: (event) => {
    if (isAnalyticsOptedOut()) return Promise.resolve(null);
    return apiRequest('/maps/telemetry-event', {
      method: 'POST',
      body: JSON.stringify({ event }),
    }).catch(() => null);
  },
};

// ---- Health ----
export const healthAPI = {
  check: () => apiRequest('/health'),
};

// ---- Admin Panel ----
export const adminAPI = {
  /** Dashboard stats */
  getDashboard: () => apiRequest('/admin/dashboard'),

  /** Traffic data (last 24h) */
  getTraffic: () => apiRequest('/admin/traffic'),

  /** Full persistent telemetry (24h | 7d | 30d) */
  getTelemetry: (range = '24h') => apiRequest(`/admin/telemetry?range=${encodeURIComponent(range)}`),

  /** List users with optional search, role filter and pagination */
  getUsers: (filters = {}) => {
    const params = new URLSearchParams(filters).toString();
    return apiRequest(`/admin/users${params ? `?${params}` : ''}`);
  },

  /** Update user plan, verification, suspension or revoke active sessions */
  updateUser: (id, data) =>
    apiRequest(`/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  /** User authenticity & MX forensic audit */
  getUsersAudit: () => apiRequest('/admin/users/audit'),

  /** Resend OTP verification email to user (surfacing real SMTP status) */
  resendUserVerification: (id) =>
    apiRequest(`/admin/users/${id}/resend-verification`, {
      method: 'POST',
    }),

  /** Delete invalid, demo or spam user account */
  deleteUser: (id) =>
    apiRequest(`/admin/users/${id}`, {
      method: 'DELETE',
    }),

  /** System health, DB latency & security posture */
  getSystemHealth: () => apiRequest('/admin/system-health'),

  /** Get dynamic security & site configuration */
  getSecurityConfig: () => apiRequest('/admin/security-config'),

  /** Update dynamic security & site configuration */
  updateSecurityConfig: (data) =>
    apiRequest('/admin/security-config', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  /** Preview or purge stale unverified accounts with 0 contributions */
  purgeUnverifiedUsers: (data = {}) =>
    apiRequest('/admin/security-actions/purge-unverified', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  /** Revoke active JWT sessions for all non-admin users */
  revokeAllSessions: () => apiRequest('/admin/security-actions/revoke-all-sessions', { method: 'POST' }),

  /** Clear temporary lockouts across user accounts */
  unlockAccounts: () => apiRequest('/admin/security-actions/unlock-accounts', { method: 'POST' }),

  /** Clear in-memory map & external API caches */
  clearCaches: () => apiRequest('/admin/cache/clear', { method: 'POST' }),

  /** Paginated admin & security audit logs */
  getAuditLogs: (filters = {}) => {
    const params = new URLSearchParams(filters).toString();
    return apiRequest(`/admin/audit-logs${params ? `?${params}` : ''}`);
  },

  /** List captured routes with optional filters */
  getCaptures: (filters = {}) => {
    const params = new URLSearchParams(filters).toString();
    return apiRequest(`/admin/captures${params ? `?${params}` : ''}`);
  },

  /** Get single capture detail */
  getCaptureById: (id) => apiRequest(`/admin/captures/${id}`),

  /** Approve or reject a capture */
  reviewCapture: (id, data) =>
    apiRequest(`/admin/captures/${id}/review`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  /** Delete a capture permanently */
  deleteCapture: (id) =>
    apiRequest(`/admin/captures/${id}`, {
      method: 'DELETE',
    }),

  /** Compare captures of the same route */
  compareCaptures: (routeName, company) => {
    const params = new URLSearchParams({ routeName, ...(company ? { company } : {}) }).toString();
    return apiRequest(`/admin/captures/compare?${params}`);
  },

  /** List composite routes (collaborative captures) */
  getComposites: (filters = {}) => {
    const params = new URLSearchParams(filters).toString();
    return apiRequest(`/admin/composites${params ? `?${params}` : ''}`);
  },

  /** Get composite route detail */
  getCompositeById: (id) => apiRequest(`/admin/composites/${id}`),

  /** Delete a composite route */
  deleteComposite: (id) =>
    apiRequest(`/admin/composites/${id}`, {
      method: 'DELETE',
    }),

  /** Promote composite route to official */
  promoteComposite: (id, data = {}) =>
    apiRequest(`/admin/composites/${id}/promote`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  /** List all risk zones for moderation */
  getRiskZones: () => apiRequest('/admin/risk-zones'),

  /** Update or verify/toggle a risk zone */
  updateRiskZone: (id, data) =>
    apiRequest(`/admin/risk-zones/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  /** Delete a risk zone */
  deleteRiskZone: (id) =>
    apiRequest(`/admin/risk-zones/${id}`, {
      method: 'DELETE',
    }),

  /** List donations and pending Quilla-Pass claims */
  getDonations: (status = 'all') =>
    apiRequest(`/admin/donations?status=${encodeURIComponent(status)}`),

  /** Approve a donation and activate Quilla-Pass + badge */
  approveDonation: (id, data = {}) =>
    apiRequest(`/admin/donations/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  /** Reject a donation claim */
  rejectDonation: (id, data = {}) =>
    apiRequest(`/admin/donations/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};

// ---- Community (Quilla XP + Foro) ----
export const communityAPI = {
  getLeaderboard: (limit = 10) => apiRequest(`/community/leaderboard?limit=${limit}`),
  getProfile: () => apiRequest('/community/me'),
  getLevels: () => apiRequest('/community/levels'),
  getPublicProfile: (id) => apiRequest(`/community/user/${id}`),
  getFeed: (limit = 20) => apiRequest(`/community/feed?limit=${limit}`),
  getForumPosts: (params = {}) => {
    const clean = Object.fromEntries(
      Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const qs = new URLSearchParams(clean).toString();
    return apiRequest(`/community/forum${qs ? `?${qs}` : ''}`);
  },
  getForumPost: (id) => apiRequest(`/community/forum/${id}`),
  createForumPost: (data) =>
    apiRequest('/community/forum', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  broadcastForumPost: (id) =>
    apiRequest(`/community/forum/${id}/broadcast`, { method: 'POST' }),
  replyForumPost: (id, body, parentReplyId = null) =>
    apiRequest(`/community/forum/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({
        body,
        ...(parentReplyId ? { parentReplyId } : {}),
      }),
    }),
  toggleReplyUpvote: (id, replyId) =>
    apiRequest(`/community/forum/${id}/reply/${replyId}/upvote`, { method: 'POST' }),
  toggleVerifiedReply: (id, replyId) =>
    apiRequest(`/community/forum/${id}/reply/${replyId}/verify`, { method: 'PATCH' }),
  toggleForumUpvote: (id) => apiRequest(`/community/forum/${id}/upvote`, { method: 'POST' }),
  toggleForumResolved: (id) => apiRequest(`/community/forum/${id}/resolve`, { method: 'PATCH' }),
  toggleForumPinned: (id) => apiRequest(`/community/forum/${id}/pin`, { method: 'PATCH' }),
  deleteForumPost: (id) => apiRequest(`/community/forum/${id}`, { method: 'DELETE' }),
  deleteForumReply: (id, replyId) =>
    apiRequest(`/community/forum/${id}/reply/${replyId}`, { method: 'DELETE' }),
};

// ---- Reports (Incidencias en tiempo real) ----
export const reportAPI = {
  create: (data) => apiRequest('/reports', { method: 'POST', body: JSON.stringify(data) }),
  getActive: (lat, lng, radius = 5000) => {
    const params = lat && lng ? `?lat=${lat}&lng=${lng}&radius=${radius}` : '';
    return apiRequest(`/reports/active${params}`);
  },
  confirm: (id) => apiRequest(`/reports/${id}/confirm`, { method: 'POST' }),
  dismiss: (id, reason) => apiRequest(`/reports/${id}/dismiss`, { method: 'POST', body: JSON.stringify({ reason }) }),
  getTypes: () => apiRequest('/reports/types'),
  getAffected: (routeId) => apiRequest(`/reports/affected/${routeId}`),
  // Admin
  adminGetAll: (filters = {}) => {
    const params = new URLSearchParams(filters).toString();
    return apiRequest(`/reports/admin${params ? `?${params}` : ''}`);
  },
  adminDelete: (id, reason = '') => apiRequest(`/reports/admin/${id}`, { method: 'DELETE', body: JSON.stringify({ reason }) }),
};

// ---- Marketing & Instagram Studio ----
export const marketingAPI = {
  getPosts: (filters = {}) => {
    const params = new URLSearchParams(filters).toString();
    return apiRequest(`/marketing/posts${params ? `?${params}` : ''}`);
  },
  generateWeek: (days = 7) =>
    apiRequest('/marketing/generate-week', {
      method: 'POST',
      body: JSON.stringify({ days }),
    }),
  createPost: (data) =>
    apiRequest('/marketing/posts', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updatePost: (id, data) =>
    apiRequest(`/marketing/posts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deletePost: (id) =>
    apiRequest(`/marketing/posts/${id}`, { method: 'DELETE' }),
  publishNow: (id) =>
    apiRequest(`/marketing/posts/${id}/publish-now`, { method: 'POST' }),
  updateConfig: (data) =>
    apiRequest('/marketing/config', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  getSlideUrl: (id, slideIdx = 0) => `${API_BASE}/marketing/media/${id}/${slideIdx}.jpg`,
  getVideoUrl: (id) => `${API_BASE}/marketing/media/${id}/video.mp4`,
};

// ---- Route Comments (Comentarios rápidos por ruta) ----
export const routeCommentsAPI = {
  getCounts: () => apiRequest('/route-comments/counts'),
  listByRoute: (routeId, { tag, sort, page, limit } = {}) => {
    const clean = Object.fromEntries(
      Object.entries({ tag, sort, page, limit }).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const qs = new URLSearchParams(clean).toString();
    return apiRequest(`/route-comments/route/${routeId}${qs ? `?${qs}` : ''}`);
  },
  create: (routeId, { body, tag } = {}) =>
    apiRequest(`/route-comments/route/${routeId}`, {
      method: 'POST',
      body: JSON.stringify({ body, ...(tag !== undefined ? { tag } : {}) }),
    }),
  reply: (commentId, { body } = {}) =>
    apiRequest(`/route-comments/${commentId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  toggleUpvote: (commentId) =>
    apiRequest(`/route-comments/${commentId}/upvote`, { method: 'POST' }),
  report: (commentId, reason) =>
    apiRequest(`/route-comments/${commentId}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  remove: (commentId) =>
    apiRequest(`/route-comments/${commentId}`, { method: 'DELETE' }),
  removeReply: (commentId, replyId) =>
    apiRequest(`/route-comments/${commentId}/reply/${replyId}`, { method: 'DELETE' }),
  togglePin: (commentId) =>
    apiRequest(`/route-comments/${commentId}/pin`, { method: 'PATCH' }),
  adminList: ({ filter, page, limit } = {}) => {
    const clean = Object.fromEntries(
      Object.entries({ filter, page, limit }).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const qs = new URLSearchParams(clean).toString();
    return apiRequest(`/route-comments/admin/moderation${qs ? `?${qs}` : ''}`);
  },
  adminUpdateStatus: (commentId, { status, clearReports } = {}) =>
    apiRequest(`/route-comments/admin/${commentId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(clearReports !== undefined ? { clearReports } : {}) }),
    }),
};

// ---- Donations ----
export const donationsAPI = {
  submitClaim: (data) =>
    apiRequest('/donations/claim', {
      method: 'POST',
      body: JSON.stringify(data),
    }, 1, 15000),
};

export default { routesAPI, usersAPI, mapsAPI, healthAPI, adminAPI, communityAPI, routeCommentsAPI, reportAPI, marketingAPI, donationsAPI };

/**
 * ============================================
 * RutaQuilla - Middleware Anti-Scraping
 * ============================================
 *
 * Protege los endpoints de rutas, paraderos y comunidad frente a:
 * - Bots, CLI scrapers, crawlers de IA y navegadores headless
 * - Solicitudes automatizadas sin origen ni cabecera de cliente oficial
 * - Barrido secuencial (harvesting) del detalle de rutas (/api/routes/:id)
 */

const { logAdminAction } = require('../models/AdminLogModel');
const { recordSecurityEvent } = require('../services/telegramAlertService');
const { extractClientIp } = require('./security');

const ALLOWED_CLIENT_PLATFORMS = new Set(['web_desktop', 'web_mobile', 'android']);

const SCRAPER_UA_RE = /(?:\b(?:curl|wget|python-requests|python-urllib|aiohttp|httpx|scrapy|httpie|insomnia|postmanruntime|playwright|puppeteer|selenium|headlesschrome|phantomjs|httrack|nikto|sqlmap|ffuf|gobuster|dirbuster|nuclei|masscan|zgrab|libwww-perl|go-http-client|node-fetch|undici|gptbot|chatgpt-user|ccbot|claudebot|anthropic-ai|bytespider|amazonbot|perplexitybot|ahrefsbot|semrushbot|mj12bot|dotbot)\b|\baxios\/)/i;

const PROTECTED_DATA_PREFIXES = [
  '/api/routes',
  '/api/route-comments',
  '/api/maps/transmetro-stops',
  '/api/maps/road-safety',
  '/api/maps/risk-zones',
  '/api/maps/pois',
  '/api/maps/sponsored',
  '/api/maps/offline-pack',
  '/api/community',
  '/api/reports',
];

const HARVEST_WINDOW_10M_MS = 10 * 60 * 1000;
const HARVEST_WINDOW_60S_MS = 60 * 1000;
const HARVEST_BLOCK_MS = 30 * 60 * 1000;
const HARVEST_MAX_10M = 22;
const HARVEST_MAX_60S = 10;
const MAX_TRACKED_IPS = 5000;

const harvestTracker = new Map();

function getAllowedOrigins() {
  const list = [
    'https://rutaquilla.me',
    'https://www.rutaquilla.me',
    'https://app.rutaquilla.me',
    'https://localhost',
    'capacitor://localhost',
    'http://localhost',
  ];
  const envClient = String(process.env.CLIENT_URL || '').trim().replace(/\/+$/, '');
  if (envClient) list.push(envClient);
  return new Set(list.map((o) => o.toLowerCase()));
}

function normalizeOrigin(raw) {
  return String(raw || '').trim().replace(/\/+$/, '').toLowerCase();
}

function isAllowedReferer(rawReferer, allowedOrigins, serverHost) {
  if (!rawReferer || typeof rawReferer !== 'string') return false;
  try {
    const parsed = new URL(rawReferer.trim());
    const refOrigin = parsed.origin.toLowerCase();
    if (allowedOrigins.has(refOrigin)) return true;
    if (serverHost && parsed.host.toLowerCase() === String(serverHost).toLowerCase()) {
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    }
  } catch {
    return false;
  }
  return false;
}

function isProtectedDataPath(urlPath) {
  if (urlPath === '/api/maps/tts' || urlPath.startsWith('/api/maps/tts/')) {
    return false;
  }
  return PROTECTED_DATA_PREFIXES.some(
    (prefix) => urlPath === prefix || urlPath.startsWith(`${prefix}/`)
  );
}

/**
 * Añade cabecera anti-indexación / anti-archivo a todas las respuestas de la API.
 */
function apiRobotsHeader(req, res, next) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  next();
}

/**
 * Bloquea scrapers por User-Agent y valida origen + cabecera oficial de cliente en producción.
 */
function antiScrapingGuard(req, res, next) {
  if (req.method === 'OPTIONS') return next();

  const urlPath = (req.originalUrl || req.path || '').split('?')[0];
  if (
    urlPath === '/api/ping' ||
    urlPath === '/api/health' ||
    urlPath === '/api/health/monitor-summary' ||
    urlPath === '/api/donations/kofi-webhook' ||
    urlPath.startsWith('/api/marketing/media/') ||
    urlPath.startsWith('/api/marketing/kofi-release/') ||
    urlPath.startsWith('/api/marketing/zapier/')
  ) {
    return next();
  }

  const isProduction = process.env.NODE_ENV === 'production';
  const ua = String(req.headers['user-agent'] || '').trim();
  const rawOrigin = req.headers.origin;
  const originHeader = rawOrigin !== undefined ? String(rawOrigin || '') : '';
  const clientIp = extractClientIp(req) || 'desconocida';

  if (SCRAPER_UA_RE.test(ua)) {
    recordSecurityEvent('scraper_block', {
      ip: clientIp,
      path: urlPath,
      reason: 'ua_scraper',
      ua,
      origin: originHeader,
    });
    return res.status(403).json({
      success: false,
      code: 'ACCESS_DENIED',
      message: 'Acceso no permitido',
    });
  }

  if (isProduction && ua.length < 8) {
    recordSecurityEvent('scraper_block', {
      ip: clientIp,
      path: urlPath,
      reason: 'ua_corto',
      ua,
      origin: originHeader,
    });
    return res.status(403).json({
      success: false,
      code: 'ACCESS_DENIED',
      message: 'Acceso no permitido',
    });
  }

  if (isProduction && isProtectedDataPath(urlPath)) {
    const allowedOrigins = getAllowedOrigins();

    if (rawOrigin !== undefined && !allowedOrigins.has(normalizeOrigin(rawOrigin))) {
      recordSecurityEvent('scraper_block', {
        ip: clientIp,
        path: urlPath,
        reason: 'origin_no_permitido',
        ua,
        origin: originHeader,
      });
      return res.status(403).json({
        success: false,
        code: 'ACCESS_DENIED',
        message: 'Acceso no permitido',
      });
    }

    const clientPlatform = String(req.headers['x-rutaquilla-client'] || '').trim().toLowerCase();
    const hasValidClientHeader = ALLOWED_CLIENT_PLATFORMS.has(clientPlatform);
    const hasValidOrigin = rawOrigin !== undefined && allowedOrigins.has(normalizeOrigin(rawOrigin));
    const hasValidReferer = isAllowedReferer(req.headers.referer, allowedOrigins, req.headers.host);
    const isSameOriginFetch = String(req.headers['sec-fetch-site'] || '').toLowerCase() === 'same-origin';

    if (!hasValidClientHeader) {
      recordSecurityEvent('scraper_block', {
        ip: clientIp,
        path: urlPath,
        reason: 'sin_header_cliente',
        ua,
        origin: originHeader,
      });
      return res.status(403).json({
        success: false,
        code: 'ACCESS_DENIED',
        message: 'Acceso no permitido',
      });
    }

    if (!hasValidOrigin && !hasValidReferer && !isSameOriginFetch) {
      recordSecurityEvent('scraper_block', {
        ip: clientIp,
        path: urlPath,
        reason: 'sin_origin_ni_referer',
        ua,
        origin: originHeader,
      });
      return res.status(403).json({
        success: false,
        code: 'ACCESS_DENIED',
        message: 'Acceso no permitido',
      });
    }
  }

  return next();
}

function getOrCreateTracker(ip, now) {
  let entry = harvestTracker.get(ip);
  if (entry) {
    harvestTracker.delete(ip);
    harvestTracker.set(ip, entry);
    return entry;
  }

  if (harvestTracker.size >= MAX_TRACKED_IPS) {
    for (const [key, item] of harvestTracker.entries()) {
      if (item.blockedUntil <= now && item.routeIds10m.size === 0) {
        harvestTracker.delete(key);
      }
      if (harvestTracker.size < MAX_TRACKED_IPS) break;
    }
    if (harvestTracker.size >= MAX_TRACKED_IPS) {
      const oldestKey = harvestTracker.keys().next().value;
      if (oldestKey !== undefined) harvestTracker.delete(oldestKey);
    }
  }

  entry = {
    blockedUntil: 0,
    lastLoggedAt: 0,
    routeIds10m: new Map(),
    routeIds60s: new Map(),
  };
  harvestTracker.set(ip, entry);
  return entry;
}

/**
 * Detecta y frena barridos sistemáticos (harvesting) de GET /api/routes/:id por IP.
 * Debe montarse después de `optionalAuth`.
 */
function routeHarvestingGuard(req, res, next) {
  if (req.user?.role === 'admin') {
    return next();
  }

  const now = Date.now();
  const ip = extractClientIp(req) || 'unknown';
  const routeId = String(req.params?.id || '').trim();
  const entry = getOrCreateTracker(ip, now);

  if (now < entry.blockedUntil) {
    return res.status(429).json({
      success: false,
      message: 'Demasiadas consultas de rutas distintas. Intenta más tarde.',
      code: 'ROUTE_HARVEST_LIMIT',
    });
  }

  for (const [id, ts] of entry.routeIds10m.entries()) {
    if (now - ts > HARVEST_WINDOW_10M_MS) entry.routeIds10m.delete(id);
  }
  for (const [id, ts] of entry.routeIds60s.entries()) {
    if (now - ts > HARVEST_WINDOW_60S_MS) entry.routeIds60s.delete(id);
  }

  if (routeId) {
    entry.routeIds10m.set(routeId, now);
    entry.routeIds60s.set(routeId, now);
  }

  if (entry.routeIds10m.size > HARVEST_MAX_10M || entry.routeIds60s.size > HARVEST_MAX_60S) {
    entry.blockedUntil = now + HARVEST_BLOCK_MS;

    if (!entry.lastLoggedAt || now - entry.lastLoggedAt > HARVEST_BLOCK_MS) {
      entry.lastLoggedAt = now;
      recordSecurityEvent('route_harvest', { ip, path: req.originalUrl });
      void logAdminAction({
        req,
        action: 'SCRAPER_BLOCKED',
        category: 'security',
        summary: `Barrido de rutas bloqueado (${entry.routeIds10m.size} rutas/10m, ${entry.routeIds60s.size} rutas/60s)`,
        adminEmailOverride: 'anti-scraping',
        metadata: {
          ip,
          count10m: entry.routeIds10m.size,
          count60s: entry.routeIds60s.size,
        },
      }).catch(() => {});
    }

    return res.status(429).json({
      success: false,
      message: 'Demasiadas consultas de rutas distintas. Intenta más tarde.',
      code: 'ROUTE_HARVEST_LIMIT',
    });
  }

  return next();
}

function resetHarvestTrackerForTests() {
  harvestTracker.clear();
}

module.exports = {
  apiRobotsHeader,
  antiScrapingGuard,
  routeHarvestingGuard,
  resetHarvestTrackerForTests,
};

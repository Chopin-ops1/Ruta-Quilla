/**
 * RutaQuilla - Security Helpers
 * Input validation and sanitization utilities.
 */

const mongoose = require('mongoose');

/**
 * Proxies confiables para Express (`app.set('trust proxy', TRUSTED_PROXIES)`):
 * - Rangos internos (loopback, linklocal, uniquelocal) para balanceador interno de Render (10.x.x.x).
 * - Rangos oficiales IPv4/IPv6 de Cloudflare para resolver la IP pública real sin permitir spoofing.
 */
const TRUSTED_PROXIES = [
  'loopback',
  'linklocal',
  'uniquelocal',
  // Cloudflare IPv4
  '173.245.48.0/20',
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '141.101.64.0/18',
  '108.162.192.0/18',
  '190.93.240.0/20',
  '188.114.96.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
  '162.158.0.0/15',
  '104.16.0.0/13',
  '104.24.0.0/14',
  '172.64.0.0/13',
  '131.0.72.0/22',
  // Cloudflare IPv6
  '2400:cb00::/32',
  '2606:4700::/32',
  '2803:f800::/32',
  '2405:b500::/32',
  '2405:8100::/32',
  '2a06:98c0::/29',
  '2c0f:f248::/32',
];

/**
 * Validate that a string is a valid MongoDB ObjectId.
 * Returns true if valid, false otherwise.
 */
function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

/**
 * Express middleware: validate :id and :*Id params are valid ObjectIds.
 * Returns 400 if invalid, preventing CastError crashes.
 */
function validateObjectId(req, res, next) {
  const params = req.params || {};
  for (const [key, value] of Object.entries(params)) {
    if ((key === 'id' || key.endsWith('Id')) && value !== undefined && !isValidObjectId(String(value))) {
      return res.status(400).json({
        success: false,
        message: 'ID inválido',
        code: 'INVALID_ID',
      });
    }
  }
  next();
}

/**
 * Escape special regex characters from user input
 * to prevent ReDoS attacks and regex injection.
 */
function escapeRegex(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Escape HTML special characters to prevent HTML/XSS injection
 * in email templates or rendered HTML strings.
 */
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validate geographic coordinates.
 * When metroAreaOnly is true, enforces Barranquilla / Atlántico metro bounds.
 */
function isValidCoord(lat, lng, metroAreaOnly = false) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (metroAreaOnly) {
    return lat >= 10.3 && lat <= 11.3 && lng >= -75.3 && lng <= -74.5;
  }
  return true;
}

/**
 * Log auth-related events for security monitoring.
 */
function logAuthEvent(event, email, ip, success = true) {
  const timestamp = new Date().toISOString();
  const status = success ? '✅' : '❌';
  console.log(`[AUTH] ${status} ${event} | email=${email} | ip=${ip} | time=${timestamp}`);
}

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Recursively remove prototype-pollution keys from an object or array in place.
 */
function sanitizeObjectKeys(value, depth = 0) {
  if (depth > 10 || value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      sanitizeObjectKeys(value[i], depth + 1);
    }
    return;
  }
  for (const key of Object.keys(value)) {
    if (DANGEROUS_KEYS.has(key)) {
      delete value[key];
    } else {
      sanitizeObjectKeys(value[key], depth + 1);
    }
  }
}

/**
 * Express middleware: strip __proto__, constructor, prototype keys from body, query, params.
 */
function stripDangerousKeys(req, res, next) {
  if (req.body && typeof req.body === 'object') sanitizeObjectKeys(req.body);
  if (req.query && typeof req.query === 'object') sanitizeObjectKeys(req.query);
  if (req.params && typeof req.params === 'object') sanitizeObjectKeys(req.params);
  next();
}

/**
 * Express middleware: normalize HTTP Parameter Pollution (repeated query params as arrays).
 */
function preventParamPollution(req, res, next) {
  if (req.query && typeof req.query === 'object') {
    for (const key of Object.keys(req.query)) {
      const val = req.query[key];
      if (Array.isArray(val)) {
        req.query[key] = val.length > 0 ? val[val.length - 1] : '';
      }
    }
  }
  next();
}

/**
 * Express middleware: disable caching on sensitive endpoints (/api/admin, /api/users).
 */
function noStoreHeaders(req, res, next) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
}

/**
 * Extract normalized client IP address from Express request (max 80 chars).
 * Relies on `req.ip` resolved via `trust proxy` (never reads raw X-Forwarded-For).
 */
function extractClientIp(req) {
  const raw = req?.ip || req?.socket?.remoteAddress || '';
  const first = String(Array.isArray(raw) ? raw[0] : raw).split(',')[0].trim();
  return first.replace(/^::ffff:/i, '').slice(0, 80);
}

/**
 * Strip invisible ASCII control characters and optionally angle brackets (<, >).
 */
function cleanPlainText(str, maxLen = 200, { stripAngles = false } = {}) {
  if (typeof str !== 'string') return '';
  let cleaned = str.replace(/[\u0000-\u001F\u007F]/g, ' ');
  if (stripAngles) {
    cleaned = cleaned.replace(/[<>]/g, '');
  }
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  return maxLen > 0 ? cleaned.slice(0, maxLen) : cleaned;
}

module.exports = {
  TRUSTED_PROXIES,
  isValidObjectId,
  validateObjectId,
  escapeRegex,
  escapeHtml,
  isValidCoord,
  logAuthEvent,
  stripDangerousKeys,
  preventParamPollution,
  noStoreHeaders,
  extractClientIp,
  cleanPlainText,
};

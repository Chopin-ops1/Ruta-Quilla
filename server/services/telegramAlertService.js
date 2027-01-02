/**
 * ============================================
 * RutaQuilla - Servicio de Alertas por Telegram
 * ============================================
 *
 * Envía alertas en tiempo real a Telegram ante:
 * - Posibles ataques (fuerza bruta en auth, picos de 429, scraping, harvesting)
 * - Errores 5xx repetidos, desconexión de MongoDB o excepciones no capturadas
 * - Sobrecarga sostenida de RAM, CPU o lag del event loop
 *
 * No requiere dependencias externas (usa fetch nativo de Node 18+).
 * Si TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID no están configurados, no lanza errores.
 */

const mongoose = require('mongoose');
const { logAdminAction } = require('../models/AdminLogModel');

const WINDOW_5M_MS = 5 * 60 * 1000;
const WINDOW_24H_MS = 24 * 60 * 60 * 1000;
const RESOURCE_SAMPLE_INTERVAL_MS = 30 * 1000;
const MAX_EVENTS_PER_TYPE = 2000;
const MAX_RECENT_ANOMALIES = 5;

const SECURITY_EVENT_TYPES = [
  'auth_rate_limit',
  'rate_limit',
  'scraper_block',
  'route_harvest',
  'server_error_5xx',
];

const SECURITY_RULES = {
  auth_rate_limit: {
    alertKey: 'auth_brute_force',
    title: '🚨 Posible fuerza bruta en Auth',
    envThreshold: 'MONITOR_AUTH_429_THRESHOLD',
    defaultThreshold: 8,
  },
  rate_limit: {
    alertKey: 'rate_limit_spike',
    title: '⚠️ Pico de Rate Limit (429)',
    envThreshold: 'MONITOR_RATE_LIMIT_THRESHOLD',
    defaultThreshold: 20,
  },
  scraper_block: {
    alertKey: 'scraper_spike',
    title: '🛡️ Bloqueos anti-scraping activos',
    envThreshold: 'MONITOR_SCRAPER_THRESHOLD',
    defaultThreshold: 15,
  },
  route_harvest: {
    alertKey: 'route_harvest_spike',
    title: '🕷️ Barrido (harvesting) de rutas detectado',
    envThreshold: 'MONITOR_HARVEST_THRESHOLD',
    defaultThreshold: 3,
  },
  server_error_5xx: {
    alertKey: 'server_5xx_spike',
    title: '🔥 Pico de errores 5xx en la API',
    envThreshold: 'MONITOR_5XX_THRESHOLD',
    defaultThreshold: 8,
  },
};

const alertCooldowns = new Map();
const adminLogCooldowns = new Map();
const eventBuckets = new Map();
const recentAnomalies = [];

let resourceTimer = null;
let prevCpuUsage = process.cpuUsage();
let prevSampleAt = Date.now();
let lastMetrics = {
  rssMb: Number((process.memoryUsage().rss / 1048576).toFixed(1)),
  heapUsedMb: Number((process.memoryUsage().heapUsed / 1048576).toFixed(1)),
  cpuPct: 0,
  eventLoopLagMs: 0,
};
let consecutiveHighRam = 0;
let consecutiveHighCpu = 0;
let consecutiveHighLag = 0;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getBogotaTime() {
  return new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' });
}

function getPositiveEnvNumber(name, fallback) {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
}

function sanitizeShort(value, maxLen = 80) {
  return String(value || '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function pruneTimestamps(arr, cutoff) {
  let idx = 0;
  while (idx < arr.length && arr[idx] < cutoff) {
    idx += 1;
  }
  if (idx > 0) {
    arr.splice(0, idx);
  }
}

function getOrCreateBucket(type) {
  let bucket = eventBuckets.get(type);
  if (!bucket) {
    bucket = [];
    eventBuckets.set(type, bucket);
  }
  return bucket;
}

async function sendTelegramMessage(htmlText) {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = String(process.env.TELEGRAM_CHAT_ID || '').trim();

  if (!token || !chatId) {
    return { ok: false, skipped: true };
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: String(htmlText || '').slice(0, 4000),
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return { ok: false, status: response.status };
    }
    return { ok: true, status: response.status };
  } catch (err) {
    return { ok: false, error: err?.message || 'telegram_fetch_error' };
  }
}

async function sendTelegramAlert(alertKey, title, lines = [], options = {}) {
  const now = Date.now();
  const cooldownMs = getPositiveEnvNumber('TELEGRAM_ALERT_COOLDOWN_MS', 15 * 60 * 1000);
  const lastSentAt = alertCooldowns.get(alertKey) || 0;

  if (!options.bypassCooldown && now - lastSentAt < cooldownMs) {
    return { ok: false, throttled: true };
  }

  alertCooldowns.set(alertKey, now);

  const bodyLines = Array.isArray(lines)
    ? lines.map((line) => escapeHtml(line))
    : [escapeHtml(lines)];

  const message = [
    `<b>${escapeHtml(title)}</b>`,
    ...bodyLines,
    `<i>Hora (CO): ${escapeHtml(getBogotaTime())}</i>`,
  ].join('\n');

  const result = await sendTelegramMessage(message);
  if (!result.ok && result.skipped) {
    // No bloquear cooldown si aún no hay credenciales configuradas
    alertCooldowns.delete(alertKey);
  }
  return result;
}

function recordSecurityEvent(type, meta = {}) {
  if (!SECURITY_EVENT_TYPES.includes(type)) return;

  const now = Date.now();
  const bucket = getOrCreateBucket(type);
  bucket.push(now);

  pruneTimestamps(bucket, now - WINDOW_24H_MS);
  if (bucket.length > MAX_EVENTS_PER_TYPE) {
    bucket.splice(0, bucket.length - MAX_EVENTS_PER_TYPE);
  }

  const sanitizedIp = sanitizeShort(meta.ip || 'desconocida', 45);
  const sanitizedPath = sanitizeShort(meta.path || '', 80);
  const sanitizedReason = sanitizeShort(meta.reason || '', 40);
  const sanitizedUa = sanitizeShort(meta.ua || '', 80);
  const sanitizedOrigin = sanitizeShort(meta.origin || '', 60);
  recentAnomalies.unshift({
    type,
    ip: sanitizedIp,
    path: sanitizedPath,
    reason: sanitizedReason || undefined,
    ua: sanitizedUa || undefined,
    origin: sanitizedOrigin || undefined,
    status: Number.isFinite(Number(meta.status)) ? Number(meta.status) : undefined,
    at: new Date(now).toISOString(),
  });
  if (recentAnomalies.length > MAX_RECENT_ANOMALIES) {
    recentAnomalies.length = MAX_RECENT_ANOMALIES;
  }

  const rule = SECURITY_RULES[type];
  if (!rule) return;

  const cutoff5m = now - WINDOW_5M_MS;
  let count5m = 0;
  for (let i = bucket.length - 1; i >= 0; i -= 1) {
    if (bucket[i] >= cutoff5m) count5m += 1;
    else break;
  }

  const threshold = getPositiveEnvNumber(rule.envThreshold, rule.defaultThreshold);
  if (count5m >= threshold) {
    const alertLines = [
      `Eventos en últimos 5 min: ${count5m} (umbral: ${threshold})`,
      sanitizedPath ? `Última ruta: ${sanitizedPath}` : 'Ruta: N/A',
      `Última IP: ${sanitizedIp}`,
    ];
    if (sanitizedReason) alertLines.push(`Motivo: ${sanitizedReason}`);
    if (sanitizedUa) alertLines.push(`UA: ${sanitizedUa}`);
    if (sanitizedOrigin) alertLines.push(`Origin: ${sanitizedOrigin}`);

    void sendTelegramAlert(rule.alertKey, rule.title, alertLines).catch(() => {});

    const cooldownMs = getPositiveEnvNumber('TELEGRAM_ALERT_COOLDOWN_MS', 15 * 60 * 1000);
    const lastAdminLogAt = adminLogCooldowns.get(rule.alertKey) || 0;
    if (mongoose.connection?.readyState === 1 && now - lastAdminLogAt >= cooldownMs) {
      adminLogCooldowns.set(rule.alertKey, now);
      const adminAction = type === 'scraper_block' || type === 'route_harvest'
        ? 'SCRAPER_BLOCKED'
        : 'SECURITY_ALERT';
      void logAdminAction({
        action: adminAction,
        category: 'security',
        targetType: rule.alertKey,
        summary: `${rule.title} (${count5m} eventos/5m, IP: ${sanitizedIp}${sanitizedReason ? `, motivo: ${sanitizedReason}` : ''})`,
        adminEmailOverride: 'security-monitor',
        metadata: {
          alertKey: rule.alertKey,
          eventType: type,
          count5m,
          threshold,
          ip: sanitizedIp,
          path: sanitizedPath,
          reason: sanitizedReason || undefined,
          ua: sanitizedUa || undefined,
          origin: sanitizedOrigin || undefined,
        },
      }).catch(() => {});
    }
  }
}

function getSecurityMetricsSnapshot() {
  const now = Date.now();
  const cutoff5m = now - WINDOW_5M_MS;
  const cutoff24h = now - WINDOW_24H_MS;

  const last5m = {};
  const last24h = {};

  for (const type of SECURITY_EVENT_TYPES) {
    const bucket = getOrCreateBucket(type);
    pruneTimestamps(bucket, cutoff24h);
    let c5 = 0;
    for (let i = bucket.length - 1; i >= 0; i -= 1) {
      if (bucket[i] >= cutoff5m) c5 += 1;
      else break;
    }
    last5m[type] = c5;
    last24h[type] = bucket.length;
  }

  return {
    last5m,
    last24h,
    recentAnomalies: recentAnomalies.slice(0, MAX_RECENT_ANOMALIES),
  };
}

function sampleResources() {
  const now = Date.now();
  const elapsedMs = Math.max(1, now - prevSampleAt);
  const cpuDelta = process.cpuUsage(prevCpuUsage);
  const cpuTotalMs = (cpuDelta.user + cpuDelta.system) / 1000;
  const cpuPct = Number(((cpuTotalMs / elapsedMs) * 100).toFixed(1));
  const eventLoopLagMs = Math.max(0, Math.round(elapsedMs - RESOURCE_SAMPLE_INTERVAL_MS));
  const mem = process.memoryUsage();
  const rssMb = Number((mem.rss / 1048576).toFixed(1));
  const heapUsedMb = Number((mem.heapUsed / 1048576).toFixed(1));

  prevCpuUsage = process.cpuUsage();
  prevSampleAt = now;
  lastMetrics = { rssMb, heapUsedMb, cpuPct, eventLoopLagMs };

  const ramWarnMb = getPositiveEnvNumber('MONITOR_RAM_WARN_MB', 410);
  const cpuWarnPct = getPositiveEnvNumber('MONITOR_CPU_WARN_PCT', 85);
  const lagWarnMs = getPositiveEnvNumber('MONITOR_LAG_WARN_MS', 500);

  consecutiveHighRam = rssMb > ramWarnMb ? consecutiveHighRam + 1 : 0;
  consecutiveHighCpu = cpuPct > cpuWarnPct ? consecutiveHighCpu + 1 : 0;
  consecutiveHighLag = eventLoopLagMs > lagWarnMs ? consecutiveHighLag + 1 : 0;

  if (consecutiveHighRam >= 2) {
    void sendTelegramAlert('high_ram', '🧠 Alerta de memoria RAM alta', [
      `RSS actual: ${rssMb} MB (umbral: ${ramWarnMb} MB / límite Render Free: 512 MB)`,
      `Heap usado: ${heapUsedMb} MB`,
    ]).catch(() => {});
  }

  if (consecutiveHighCpu >= 2) {
    void sendTelegramAlert('high_cpu', '⚡ Alerta de CPU elevada', [
      `CPU promedio: ${cpuPct}% (umbral: ${cpuWarnPct}%)`,
      `RSS actual: ${rssMb} MB`,
    ]).catch(() => {});
  }

  if (consecutiveHighLag >= 2) {
    void sendTelegramAlert('high_event_loop_lag', '🐢 Lag alto del Event Loop', [
      `Retraso detectado: ${eventLoopLagMs} ms (umbral: ${lagWarnMs} ms)`,
      `CPU: ${cpuPct}% | RSS: ${rssMb} MB`,
    ]).catch(() => {});
  }
}

function startResourceMonitor() {
  if (resourceTimer) return;
  prevCpuUsage = process.cpuUsage();
  prevSampleAt = Date.now();
  resourceTimer = setInterval(sampleResources, RESOURCE_SAMPLE_INTERVAL_MS);
  if (typeof resourceTimer.unref === 'function') {
    resourceTimer.unref();
  }
}

function stopResourceMonitor() {
  if (!resourceTimer) return;
  clearInterval(resourceTimer);
  resourceTimer = null;
}

function getSystemMetricsSnapshot() {
  const mem = process.memoryUsage();
  return {
    uptimeSec: Math.floor(process.uptime()),
    rssMb: Number((mem.rss / 1048576).toFixed(1)),
    heapUsedMb: Number((mem.heapUsed / 1048576).toFixed(1)),
    cpuPct: lastMetrics.cpuPct,
    eventLoopLagMs: lastMetrics.eventLoopLagMs,
    mongoReadyState: mongoose.connection?.readyState ?? 0,
  };
}

function _resetStateForTests() {
  alertCooldowns.clear();
  adminLogCooldowns.clear();
  eventBuckets.clear();
  recentAnomalies.length = 0;
  stopResourceMonitor();
  consecutiveHighRam = 0;
  consecutiveHighCpu = 0;
  consecutiveHighLag = 0;
  lastMetrics = {
    rssMb: Number((process.memoryUsage().rss / 1048576).toFixed(1)),
    heapUsedMb: Number((process.memoryUsage().heapUsed / 1048576).toFixed(1)),
    cpuPct: 0,
    eventLoopLagMs: 0,
  };
}

module.exports = {
  sendTelegramMessage,
  sendTelegramAlert,
  recordSecurityEvent,
  startResourceMonitor,
  stopResourceMonitor,
  getSystemMetricsSnapshot,
  getSecurityMetricsSnapshot,
  _resetStateForTests,
};

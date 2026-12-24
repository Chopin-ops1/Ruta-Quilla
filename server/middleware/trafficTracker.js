/**
 * ============================================
 * RutaQuilla - Motor de Telemetría Persistente
 * ============================================
 *
 * Acumula métricas por cubeta horaria UTC en memoria y las persiste
 * por lotes cada 20s en MongoDB (`TelemetryBucket`) para sobrevivir
 * reinicios sin penalizar la latencia de cada petición HTTP.
 */

const crypto = require('crypto');
const mongoose = require('mongoose');
const TelemetryBucket = require('../models/TelemetryBucketModel');

const FLUSH_INTERVAL_MS = 20 * 1000;
const SLOW_REQUEST_MS = 1000;
const MAX_PENDING_BUCKETS = 48;
const MAX_LIVE_SESSIONS = 5000;
const LIVE_FEED_LIMIT = 15;
const WINDOW_5M_MS = 5 * 60 * 1000;
const WINDOW_15M_MS = 15 * 60 * 1000;
const WINDOW_30M_MS = 30 * 60 * 1000;

const ENDPOINT_LABELS = {
  routes_navigate: 'Navegación punto a punto',
  routes_list: 'Listado / cercanas de rutas',
  routes_detail: 'Detalle de ruta',
  routes_capture: 'Capturas GPS',
  maps_geocode: 'Geocoding / búsqueda dirección',
  maps_pois: 'POIs y seguridad vial',
  maps_layers: 'Config pública y zonas',
  users_auth: 'Auth y perfiles',
  community: 'Comunidad y foro',
  reports: 'Reportes en vivo',
  admin: 'Panel Admin',
  other: 'Otros endpoints',
};

// Map<hourKey, { inc: Record<string, number>, maxLatencyMs: number, bucketDate: Date }>
const pendingBuckets = new Map();
let flushing = false;

// Estado en vivo en memoria (sesiones recientes, ritmo por minuto, pico diario, feed)
const liveSessions = new Map();
const hourVisitors = new Map();
const recentRequestTimestamps = [];
const liveFeed = [];
let peakOnlineTracker = {
  dayKey: new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }),
  count: 0,
};

function getColombiaDayKey(date = new Date()) {
  return date.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
}

function pruneLiveSessions(now = Date.now()) {
  const cutoff30m = now - WINDOW_30M_MS;
  for (const [k, s] of liveSessions.entries()) {
    if (s.lastSeen < cutoff30m) {
      liveSessions.delete(k);
    }
  }
  while (liveSessions.size > MAX_LIVE_SESSIONS) {
    const oldest = liveSessions.keys().next().value;
    if (!oldest) break;
    liveSessions.delete(oldest);
  }
}

function getVisitorKey(req) {
  const rawSid = String(req.headers?.['x-rutaquilla-session'] || '').trim();
  if (/^[a-zA-Z0-9_-]{8,64}$/.test(rawSid)) {
    return `sid:${rawSid}`;
  }
  const ip = String(req.ip || req.headers?.['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const ua = String(req.headers?.['user-agent'] || '').slice(0, 120);
  const hash = crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 16);
  return `anon:${hash}`;
}

function getUtcHourKey(date = new Date()) {
  return date.toISOString().slice(0, 13); // "YYYY-MM-DDTHH"
}

function getBucketDateFromKey(hourKey) {
  return new Date(`${hourKey}:00:00.000Z`);
}

function sanitizeMapKey(label, fallback = 'desconocido') {
  const cleaned = String(label || '')
    .replace(/[.$]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  return cleaned || fallback;
}

function ensurePendingBucket(hourKey) {
  let entry = pendingBuckets.get(hourKey);
  if (!entry) {
    if (pendingBuckets.size >= MAX_PENDING_BUCKETS) {
      const oldestKey = pendingBuckets.keys().next().value;
      if (oldestKey) pendingBuckets.delete(oldestKey);
    }
    entry = {
      bucketDate: getBucketDateFromKey(hourKey),
      inc: Object.create(null),
      maxLatencyMs: 0,
    };
    pendingBuckets.set(hourKey, entry);
  }
  return entry;
}

function addPendingIncrement(hourKey, field, delta = 1) {
  if (!Number.isFinite(delta) || delta === 0) return;
  const entry = ensurePendingBucket(hourKey);
  entry.inc[field] = (entry.inc[field] || 0) + delta;
}

function detectPlatform(req) {
  const origin = String(req.headers?.origin || '').toLowerCase();
  const ua = String(req.headers?.['user-agent'] || '');
  const clientHeader = String(req.headers?.['x-rutaquilla-client'] || '').toLowerCase();

  if (
    clientHeader === 'android' ||
    origin.startsWith('capacitor://') ||
    origin.startsWith('https://localhost') ||
    origin === 'http://localhost' ||
    /RutaQuilla/i.test(ua) ||
    (/Android/i.test(ua) && /\bwv\b/i.test(ua))
  ) {
    return 'android';
  }
  if (clientHeader === 'web_mobile') {
    return 'web_mobile';
  }
  if (clientHeader === 'web_desktop') {
    return 'web_desktop';
  }
  if (/Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry/i.test(ua)) {
    return 'web_mobile';
  }
  if (/Mozilla|Chrome|Safari|Firefox|Edg/i.test(ua)) {
    return 'web_desktop';
  }
  return 'other';
}

function classifyEndpoint(urlPath) {
  if (urlPath.startsWith('/api/routes/navigate')) return 'routes_navigate';
  if (urlPath.startsWith('/api/routes/capture')) return 'routes_capture';
  if (/^\/api\/routes\/[a-f0-9]{24}$/i.test(urlPath)) return 'routes_detail';
  if (urlPath.startsWith('/api/routes')) return 'routes_list';
  if (urlPath.startsWith('/api/maps/geocode') || urlPath.startsWith('/api/maps/reverse')) return 'maps_geocode';
  if (urlPath.startsWith('/api/maps/pois') || urlPath.startsWith('/api/maps/road-safety') || urlPath.startsWith('/api/maps/transmetro-stops')) {
    return 'maps_pois';
  }
  if (urlPath.startsWith('/api/maps')) return 'maps_layers';
  if (urlPath.startsWith('/api/users')) return 'users_auth';
  if (urlPath.startsWith('/api/community')) return 'community';
  if (urlPath.startsWith('/api/reports')) return 'reports';
  if (urlPath.startsWith('/api/admin')) return 'admin';
  return 'other';
}

/**
 * Middleware Express: captura latencia, estado HTTP, plataforma y endpoint.
 */
function trafficTracker(req, res, next) {
  const urlPath = (req.originalUrl || req.path || '').split('?')[0];
  if (!urlPath.startsWith('/api/') || urlPath === '/api/health' || urlPath === '/api/ping') {
    return next();
  }

  const startNs = process.hrtime.bigint();
  const platform = detectPlatform(req);
  const endpointKey = classifyEndpoint(urlPath);
  const visitorKey = endpointKey !== 'admin' ? getVisitorKey(req) : null;
  const hasAuthHeader = Boolean(req.headers?.authorization);

  res.on('finish', () => {
    try {
      const now = Date.now();
      const elapsedMs = Math.max(0, Math.round(Number(process.hrtime.bigint() - startNs) / 1e6));
      const hourKey = getUtcHourKey(new Date(now));
      const status = res.statusCode || 200;

      const entry = ensurePendingBucket(hourKey);
      entry.inc.requests = (entry.inc.requests || 0) + 1;
      entry.inc.totalLatencyMs = (entry.inc.totalLatencyMs || 0) + elapsedMs;
      if (elapsedMs > entry.maxLatencyMs) {
        entry.maxLatencyMs = elapsedMs;
      }
      if (elapsedMs >= SLOW_REQUEST_MS) {
        entry.inc.slowRequests = (entry.inc.slowRequests || 0) + 1;
      }

      if (status >= 500) entry.inc.status5xx = (entry.inc.status5xx || 0) + 1;
      else if (status >= 400) entry.inc.status4xx = (entry.inc.status4xx || 0) + 1;
      else if (status >= 300) entry.inc.status3xx = (entry.inc.status3xx || 0) + 1;
      else entry.inc.status2xx = (entry.inc.status2xx || 0) + 1;

      if (status === 429) {
        entry.inc.rateLimited = (entry.inc.rateLimited || 0) + 1;
      }

      if (platform === 'android') {
        entry.inc['platforms.android'] = (entry.inc['platforms.android'] || 0) + 1;
      } else if (platform === 'web_mobile') {
        entry.inc['platforms.web'] = (entry.inc['platforms.web'] || 0) + 1;
        entry.inc['platforms.webMobile'] = (entry.inc['platforms.webMobile'] || 0) + 1;
      } else if (platform === 'web_desktop') {
        entry.inc['platforms.web'] = (entry.inc['platforms.web'] || 0) + 1;
        entry.inc['platforms.webDesktop'] = (entry.inc['platforms.webDesktop'] || 0) + 1;
      } else {
        entry.inc['platforms.other'] = (entry.inc['platforms.other'] || 0) + 1;
      }
      entry.inc[`endpoints.${endpointKey}`] = (entry.inc[`endpoints.${endpointKey}`] || 0) + 1;

      // Presencia en vivo + visitantes únicos (excluyendo llamadas del panel admin)
      if (visitorKey && platform !== 'other') {
        pruneLiveSessions(now);

        let hourSet = hourVisitors.get(hourKey);
        if (!hourSet) {
          hourSet = new Set();
          hourVisitors.set(hourKey, hourSet);
          while (hourVisitors.size > 3) {
            const oldestHour = hourVisitors.keys().next().value;
            if (!oldestHour || oldestHour === hourKey) break;
            hourVisitors.delete(oldestHour);
          }
        }
        if (!hourSet.has(visitorKey)) {
          hourSet.add(visitorKey);
          entry.inc.uniqueVisitors = (entry.inc.uniqueVisitors || 0) + 1;
        }

        const existingSession = liveSessions.get(visitorKey);
        if (existingSession) {
          existingSession.lastSeen = now;
          existingSession.platform = platform;
          if (hasAuthHeader) existingSession.authenticated = true;
          existingSession.lastAction = endpointKey;
          existingSession.reqCount += 1;
        } else {
          liveSessions.set(visitorKey, {
            firstSeen: now,
            lastSeen: now,
            platform,
            authenticated: hasAuthHeader,
            lastAction: endpointKey,
            reqCount: 1,
          });
        }

        recentRequestTimestamps.push(now);
        const cutoff60s = now - 60 * 1000;
        while (recentRequestTimestamps.length > 0 && recentRequestTimestamps[0] < cutoff60s) {
          recentRequestTimestamps.shift();
        }

        // Actualizar pico en línea hoy (hora Colombia)
        const todayKey = getColombiaDayKey(new Date(now));
        if (peakOnlineTracker.dayKey !== todayKey) {
          peakOnlineTracker = { dayKey: todayKey, count: 0 };
        }
        const cutoff5m = now - WINDOW_5M_MS;
        let onlineCountNow = 0;
        for (const s of liveSessions.values()) {
          if (s.lastSeen >= cutoff5m) onlineCountNow += 1;
        }
        if (onlineCountNow > peakOnlineTracker.count) {
          peakOnlineTracker.count = onlineCountNow;
        }

        // Feed de actividad real en vivo (sin heartbeat ni public-config)
        if (
          urlPath !== '/api/maps/heartbeat' &&
          urlPath !== '/api/maps/public-config' &&
          urlPath !== '/api/users/form-token'
        ) {
          liveFeed.unshift({
            ts: now,
            action: ENDPOINT_LABELS[endpointKey] || endpointKey,
            endpointKey,
            platform,
            latencyMs: elapsedMs,
            status,
          });
          if (liveFeed.length > LIVE_FEED_LIMIT) {
            liveFeed.length = LIVE_FEED_LIMIT;
          }
        }
      }
    } catch (_) {
      // Telemetría nunca debe interrumpir una respuesta
    }
  });

  next();
}

function recordNavigationTelemetry({ found = false, topRoute = null } = {}) {
  try {
    const hourKey = getUtcHourKey();
    addPendingIncrement(hourKey, 'navigation.searches', 1);
    addPendingIncrement(hourKey, found ? 'navigation.covered' : 'navigation.uncovered', 1);
    if (found && topRoute) {
      const label = sanitizeMapKey(
        topRoute.codigo ? `${topRoute.codigo} · ${topRoute.nombre || topRoute.name || ''}` : (topRoute.nombre || topRoute.name || ''),
        ''
      );
      if (label) {
        addPendingIncrement(hourKey, `topRoutes.${label}`, 1);
      }
    }
  } catch (_) {}
}

function recordRouteViewTelemetry(route) {
  try {
    if (!route) return;
    const hourKey = getUtcHourKey();
    const label = sanitizeMapKey(
      route.codigo ? `${route.codigo} · ${route.nombre || ''}` : (route.nombre || ''),
      ''
    );
    if (label) {
      addPendingIncrement(hourKey, `topRoutes.${label}`, 1);
    }
  } catch (_) {}
}

function recordFunnelEvent(eventName) {
  try {
    const hourKey = getUtcHourKey();
    if (eventName === 'donation_click') addPendingIncrement(hourKey, 'funnel.donationClicks', 1);
    else if (eventName === 'instagram_click') addPendingIncrement(hourKey, 'funnel.instagramClicks', 1);
    else if (eventName === 'tiktok_click') addPendingIncrement(hourKey, 'funnel.tiktokClicks', 1);
    else if (eventName === 'facebook_click') addPendingIncrement(hourKey, 'funnel.facebookClicks', 1);
    else if (eventName === 'apk_download') addPendingIncrement(hourKey, 'funnel.apkDownloads', 1);
  } catch (_) {}
}

/**
 * Vuelca las cubetas pendientes en memoria a MongoDB por lotes.
 */
async function flushTelemetry() {
  if (flushing || pendingBuckets.size === 0) return 0;
  if (mongoose.connection.readyState !== 1) return 0;

  flushing = true;
  const snapshot = Array.from(pendingBuckets.entries());
  pendingBuckets.clear();

  try {
    const ops = snapshot.map(([hourKey, entry]) => {
      const update = {
        $setOnInsert: { hourKey, bucketDate: entry.bucketDate },
      };
      if (Object.keys(entry.inc).length > 0) {
        update.$inc = entry.inc;
      }
      if (entry.maxLatencyMs > 0) {
        update.$max = { maxLatencyMs: entry.maxLatencyMs };
      }
      return {
        updateOne: {
          filter: { hourKey },
          update,
          upsert: true,
        },
      };
    });

    if (ops.length > 0) {
      await TelemetryBucket.bulkWrite(ops, { ordered: false });
    }
    return ops.length;
  } catch (err) {
    // Restaurar snapshot en memoria si falló la escritura para no perder métricas
    for (const [hourKey, entry] of snapshot) {
      const current = ensurePendingBucket(hourKey);
      for (const [field, val] of Object.entries(entry.inc)) {
        current.inc[field] = (current.inc[field] || 0) + val;
      }
      if (entry.maxLatencyMs > current.maxLatencyMs) {
        current.maxLatencyMs = entry.maxLatencyMs;
      }
    }
    console.warn('⚠️ Telemetry flush skipped:', err.message);
    return 0;
  } finally {
    flushing = false;
  }
}

const flushTimer = setInterval(() => {
  void flushTelemetry();
}, FLUSH_INTERVAL_MS);
if (typeof flushTimer.unref === 'function') {
  flushTimer.unref();
}

function createEmptyAgg() {
  return {
    requests: 0,
    uniqueVisitors: 0,
    status2xx: 0,
    status3xx: 0,
    status4xx: 0,
    status5xx: 0,
    rateLimited: 0,
    slowRequests: 0,
    totalLatencyMs: 0,
    maxLatencyMs: 0,
    platforms: { web: 0, webDesktop: 0, webMobile: 0, android: 0, other: 0 },
    navigation: { searches: 0, covered: 0, uncovered: 0 },
    funnel: { donationClicks: 0, instagramClicks: 0, tiktokClicks: 0, facebookClicks: 0, apkDownloads: 0 },
    endpoints: new Map(),
    topRoutes: new Map(),
  };
}

function mergeDocIntoAgg(agg, doc) {
  if (!doc) return;
  agg.requests += Number(doc.requests || 0);
  agg.uniqueVisitors += Number(doc.uniqueVisitors || 0);
  agg.status2xx += Number(doc.status2xx || 0);
  agg.status3xx += Number(doc.status3xx || 0);
  agg.status4xx += Number(doc.status4xx || 0);
  agg.status5xx += Number(doc.status5xx || 0);
  agg.rateLimited += Number(doc.rateLimited || 0);
  agg.slowRequests += Number(doc.slowRequests || 0);
  agg.totalLatencyMs += Number(doc.totalLatencyMs || 0);
  agg.maxLatencyMs = Math.max(agg.maxLatencyMs, Number(doc.maxLatencyMs || 0));

  agg.platforms.web += Number(doc.platforms?.web || 0);
  agg.platforms.webDesktop += Number(doc.platforms?.webDesktop || 0);
  agg.platforms.webMobile += Number(doc.platforms?.webMobile || 0);
  agg.platforms.android += Number(doc.platforms?.android || 0);
  agg.platforms.other += Number(doc.platforms?.other || 0);

  agg.navigation.searches += Number(doc.navigation?.searches || 0);
  agg.navigation.covered += Number(doc.navigation?.covered || 0);
  agg.navigation.uncovered += Number(doc.navigation?.uncovered || 0);

  agg.funnel.donationClicks += Number(doc.funnel?.donationClicks || 0);
  agg.funnel.instagramClicks += Number(doc.funnel?.instagramClicks || 0);
  agg.funnel.tiktokClicks += Number(doc.funnel?.tiktokClicks || 0);
  agg.funnel.facebookClicks += Number(doc.funnel?.facebookClicks || 0);
  agg.funnel.apkDownloads += Number(doc.funnel?.apkDownloads || 0);

  const epSource = doc.endpoints instanceof Map ? Object.fromEntries(doc.endpoints) : (doc.endpoints || {});
  for (const [k, v] of Object.entries(epSource)) {
    agg.endpoints.set(k, (agg.endpoints.get(k) || 0) + Number(v || 0));
  }

  const routeSource = doc.topRoutes instanceof Map ? Object.fromEntries(doc.topRoutes) : (doc.topRoutes || {});
  for (const [k, v] of Object.entries(routeSource)) {
    agg.topRoutes.set(k, (agg.topRoutes.get(k) || 0) + Number(v || 0));
  }
}

function mergePendingIntoAgg(agg, entry) {
  if (!entry) return;
  const inc = entry.inc || {};
  agg.requests += Number(inc.requests || 0);
  agg.uniqueVisitors += Number(inc.uniqueVisitors || 0);
  agg.status2xx += Number(inc.status2xx || 0);
  agg.status3xx += Number(inc.status3xx || 0);
  agg.status4xx += Number(inc.status4xx || 0);
  agg.status5xx += Number(inc.status5xx || 0);
  agg.rateLimited += Number(inc.rateLimited || 0);
  agg.slowRequests += Number(inc.slowRequests || 0);
  agg.totalLatencyMs += Number(inc.totalLatencyMs || 0);
  agg.maxLatencyMs = Math.max(agg.maxLatencyMs, Number(entry.maxLatencyMs || 0));

  agg.platforms.web += Number(inc['platforms.web'] || 0);
  agg.platforms.webDesktop += Number(inc['platforms.webDesktop'] || 0);
  agg.platforms.webMobile += Number(inc['platforms.webMobile'] || 0);
  agg.platforms.android += Number(inc['platforms.android'] || 0);
  agg.platforms.other += Number(inc['platforms.other'] || 0);

  agg.navigation.searches += Number(inc['navigation.searches'] || 0);
  agg.navigation.covered += Number(inc['navigation.covered'] || 0);
  agg.navigation.uncovered += Number(inc['navigation.uncovered'] || 0);

  agg.funnel.donationClicks += Number(inc['funnel.donationClicks'] || 0);
  agg.funnel.instagramClicks += Number(inc['funnel.instagramClicks'] || 0);
  agg.funnel.tiktokClicks += Number(inc['funnel.tiktokClicks'] || 0);
  agg.funnel.facebookClicks += Number(inc['funnel.facebookClicks'] || 0);
  agg.funnel.apkDownloads += Number(inc['funnel.apkDownloads'] || 0);

  for (const [field, val] of Object.entries(inc)) {
    if (field.startsWith('endpoints.')) {
      const k = field.slice('endpoints.'.length);
      agg.endpoints.set(k, (agg.endpoints.get(k) || 0) + Number(val || 0));
    } else if (field.startsWith('topRoutes.')) {
      const k = field.slice('topRoutes.'.length);
      agg.topRoutes.set(k, (agg.topRoutes.get(k) || 0) + Number(val || 0));
    }
  }
}

/**
 * Consulta telemetría agregada persistida en MongoDB + buffer en memoria.
 * @param {'24h'|'7d'|'30d'} range
 */
async function getTelemetryRange(range = '24h') {
  const safeRange = ['24h', '7d', '30d'].includes(range) ? range : '24h';
  const now = new Date();
  const hoursCount = safeRange === '24h' ? 24 : safeRange === '7d' ? 7 * 24 : 30 * 24;
  const cutoff = new Date(now.getTime() - (hoursCount - 1) * 60 * 60 * 1000);
  cutoff.setUTCMinutes(0, 0, 0);

  let docs = [];
  if (mongoose.connection.readyState === 1) {
    try {
      docs = await TelemetryBucket.find({ bucketDate: { $gte: cutoff } }).lean();
    } catch (err) {
      console.warn('⚠️ Telemetry read fallback to memory:', err.message);
    }
  }

  const byHour = new Map();
  for (const doc of docs) {
    const agg = createEmptyAgg();
    mergeDocIntoAgg(agg, doc);
    byHour.set(doc.hourKey, agg);
  }

  for (const [hourKey, entry] of pendingBuckets.entries()) {
    if (entry.bucketDate >= cutoff) {
      const agg = byHour.get(hourKey) || createEmptyAgg();
      mergePendingIntoAgg(agg, entry);
      byHour.set(hourKey, agg);
    }
  }

  const totalAgg = createEmptyAgg();
  const series = [];

  if (safeRange === '24h') {
    for (let i = 23; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 60 * 60 * 1000);
      const hourKey = getUtcHourKey(d);
      const bucket = byHour.get(hourKey) || createEmptyAgg();
      mergeDocIntoAgg(totalAgg, bucket);
      const errors = bucket.status4xx + bucket.status5xx;
      series.push({
        key: hourKey,
        label: d.toLocaleTimeString('es-CO', {
          timeZone: 'America/Bogota',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
        requests: bucket.requests,
        uniqueVisitors: bucket.uniqueVisitors,
        errors,
        avgLatencyMs: bucket.requests > 0 ? Math.round(bucket.totalLatencyMs / bucket.requests) : 0,
        searches: bucket.navigation.searches,
        uncovered: bucket.navigation.uncovered,
      });
    }
  } else {
    const daysCount = safeRange === '7d' ? 7 : 30;
    const byDay = new Map();

    for (let i = hoursCount - 1; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 60 * 60 * 1000);
      const hourKey = getUtcHourKey(d);
      const dayKey = d.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }); // YYYY-MM-DD
      const bucket = byHour.get(hourKey);
      if (!byDay.has(dayKey)) {
        byDay.set(dayKey, {
          dateObj: d,
          agg: createEmptyAgg(),
        });
      }
      if (bucket) {
        mergeDocIntoAgg(byDay.get(dayKey).agg, bucket);
      }
    }

    const dayEntries = Array.from(byDay.entries()).slice(-daysCount);
    for (const [dayKey, item] of dayEntries) {
      const bucket = item.agg;
      mergeDocIntoAgg(totalAgg, bucket);
      const errors = bucket.status4xx + bucket.status5xx;
      series.push({
        key: dayKey,
        label: item.dateObj.toLocaleDateString('es-CO', {
          timeZone: 'America/Bogota',
          month: 'short',
          day: 'numeric',
        }),
        requests: bucket.requests,
        uniqueVisitors: bucket.uniqueVisitors,
        errors,
        avgLatencyMs: bucket.requests > 0 ? Math.round(bucket.totalLatencyMs / bucket.requests) : 0,
        searches: bucket.navigation.searches,
        uncovered: bucket.navigation.uncovered,
      });
    }
  }

  // Top 3 horas pico en horario de Barranquilla (America/Bogota)
  const hourBucketsMap = new Map();
  for (let i = hoursCount - 1; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 60 * 60 * 1000);
    const hk = getUtcHourKey(d);
    const bucket = byHour.get(hk);
    if (!bucket || bucket.requests === 0) continue;
    const bogotaHour = d.toLocaleTimeString('es-CO', {
      timeZone: 'America/Bogota',
      hour: '2-digit',
      hour12: false,
    });
    const label = `${bogotaHour}:00`;
    const cur = hourBucketsMap.get(label) || { hourLabel: label, requests: 0, uniqueVisitors: 0 };
    cur.requests += bucket.requests;
    cur.uniqueVisitors += bucket.uniqueVisitors;
    hourBucketsMap.set(label, cur);
  }
  const peakHours = Array.from(hourBucketsMap.values())
    .sort((a, b) => b.requests - a.requests)
    .slice(0, 3);

  const totalErrors = totalAgg.status4xx + totalAgg.status5xx;
  const totalRequests = totalAgg.requests;
  const avgLatencyMs = totalRequests > 0 ? Math.round(totalAgg.totalLatencyMs / totalRequests) : 0;
  const errorRate = totalRequests > 0 ? Math.round((totalErrors / totalRequests) * 1000) / 10 : 0;

  const endpoints = Array.from(totalAgg.endpoints.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([key, count]) => ({
      key,
      label: ENDPOINT_LABELS[key] || key,
      count,
      pct: totalRequests > 0 ? Math.round((count / totalRequests) * 100) : 0,
    }));

  const topRoutes = Array.from(totalAgg.topRoutes.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([label, count]) => ({ label, count }));

  const navSearches = totalAgg.navigation.searches;
  const coverageRate = navSearches > 0 ? Math.round((totalAgg.navigation.covered / navSearches) * 1000) / 10 : 100;

  return {
    range: safeRange,
    persistent: mongoose.connection.readyState === 1,
    summary: {
      totalRequests,
      uniqueVisitorsTotal: totalAgg.uniqueVisitors,
      avgLatencyMs,
      maxLatencyMs: totalAgg.maxLatencyMs,
      errorRate,
      status2xx: totalAgg.status2xx,
      status3xx: totalAgg.status3xx,
      status4xx: totalAgg.status4xx,
      status5xx: totalAgg.status5xx,
      rateLimited: totalAgg.rateLimited,
      slowRequests: totalAgg.slowRequests,
    },
    series,
    platforms: totalAgg.platforms,
    endpoints,
    navigation: {
      ...totalAgg.navigation,
      coverageRate,
    },
    topRoutes,
    funnel: totalAgg.funnel,
    peakHours,
  };
}

/**
 * Retorna una fotografía en tiempo real de usuarios conectados, ritmo y feed reciente.
 */
function getLiveSnapshot() {
  const now = Date.now();
  pruneLiveSessions(now);

  const cutoff5m = now - WINDOW_5M_MS;
  const cutoff15m = now - WINDOW_15M_MS;
  const cutoff60s = now - 60 * 1000;

  let onlineNow = 0;
  let activeLast15m = 0;
  const activeLast30m = liveSessions.size;
  const onlineByPlatform = { webDesktop: 0, webMobile: 0, android: 0, other: 0 };
  const onlineAuthSplit = { authenticated: 0, guests: 0 };

  for (const session of liveSessions.values()) {
    if (session.lastSeen >= cutoff15m) {
      activeLast15m += 1;
    }
    if (session.lastSeen >= cutoff5m) {
      onlineNow += 1;
      if (session.platform === 'android') onlineByPlatform.android += 1;
      else if (session.platform === 'web_mobile') onlineByPlatform.webMobile += 1;
      else if (session.platform === 'web_desktop') onlineByPlatform.webDesktop += 1;
      else onlineByPlatform.other += 1;

      if (session.authenticated) onlineAuthSplit.authenticated += 1;
      else onlineAuthSplit.guests += 1;
    }
  }

  while (recentRequestTimestamps.length > 0 && recentRequestTimestamps[0] < cutoff60s) {
    recentRequestTimestamps.shift();
  }

  const todayKey = getColombiaDayKey(new Date(now));
  if (peakOnlineTracker.dayKey !== todayKey) {
    peakOnlineTracker = { dayKey: todayKey, count: onlineNow };
  } else if (onlineNow > peakOnlineTracker.count) {
    peakOnlineTracker.count = onlineNow;
  }

  return {
    onlineNow,
    activeLast15m,
    activeLast30m,
    peakOnlineToday: peakOnlineTracker.count,
    requestsPerMin: recentRequestTimestamps.length,
    onlineByPlatform,
    onlineAuthSplit,
    liveFeed: liveFeed.slice(0, LIVE_FEED_LIMIT),
  };
}

/**
 * Compatibilidad con GET /api/admin/traffic (últimas 24h).
 */
async function getTrafficData() {
  const telemetry = await getTelemetryRange('24h');
  return telemetry.series.map((p) => ({
    hour: p.key,
    label: p.label,
    count: p.requests,
    errors: p.errors,
    avgLatencyMs: p.avgLatencyMs,
  }));
}

module.exports = {
  trafficTracker,
  getTrafficData,
  getTelemetryRange,
  getLiveSnapshot,
  flushTelemetry,
  sanitizeMapKey,
  recordNavigationTelemetry,
  recordRouteViewTelemetry,
  recordFunnelEvent,
};

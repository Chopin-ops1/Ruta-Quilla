/**
 * RutaQuilla Monitor Worker (Cloudflare Workers + Cron Triggers)
 *
 * - Cada 10 min (cron every 10 minutes): chequea frontend, backend (/api/ping con reintento por cold start)
 *   y Worker apk-gateway. Solo envía Telegram si detecta fallos o ausencia de headers críticos.
 * - Cron 0 13 * * *: resumen diario 8:00 AM Colombia (UTC-5) con métricas internas de
 *   /api/health/monitor-summary (protegido con x-monitor-secret).
 * - Fetch HTTP protegido con x-monitor-secret: GET /run-check y GET /run-daily.
 */

const DEFAULT_FRONTEND_URL = 'https://rutaquilla.me';
const DEFAULT_BACKEND_URL = 'https://ruta-quilla2.onrender.com';
const DEFAULT_APK_GATEWAY_URL = 'https://app.rutaquilla.me/healthz';
const DAILY_CRON = '0 13 * * *';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getBogotaTime() {
  return new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' });
}

const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...SECURITY_HEADERS,
    },
  });
}

function timingSafeEqualString(a, b) {
  const enc = new TextEncoder();
  const ab = enc.encode(String(a || ''));
  const bb = enc.encode(String(b || ''));
  const maxLen = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (ab[i] || 0) ^ (bb[i] || 0);
  }
  return bb.length > 0 && diff === 0;
}

function getUrls(env) {
  const frontendUrl = String(env.FRONTEND_URL || DEFAULT_FRONTEND_URL).replace(/\/+$/, '');
  const backendUrl = String(env.BACKEND_URL || DEFAULT_BACKEND_URL).replace(/\/+$/, '');
  const apkGatewayUrl = String(env.APK_GATEWAY_URL || DEFAULT_APK_GATEWAY_URL);
  return { frontendUrl, backendUrl, apkGatewayUrl };
}

async function sendTelegram(env, htmlText) {
  const token = String(env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = String(env.TELEGRAM_CHAT_ID || '').trim();
  if (!token || !chatId) {
    return { ok: false, skipped: true };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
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
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, error: err?.message || 'telegram_error' };
  }
}

async function probeUrl(name, url, options = {}) {
  const maxAttempts = options.retries ? options.retries + 1 : 1;
  const timeoutMs = options.timeoutMs || 15000;
  let lastResult = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const started = Date.now();
    try {
      const res = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
        headers: { 'User-Agent': 'RutaQuillaMonitor/1.0' },
      });
      const latencyMs = Date.now() - started;
      const missingHeaders = [];

      if (options.checkSecurityHeaders) {
        if (!res.headers.get('strict-transport-security')) {
          missingHeaders.push('HSTS');
        }
        if (!res.headers.get('x-content-type-options')) {
          missingHeaders.push('X-Content-Type-Options');
        }
      }

      const ok = res.status === 200;
      lastResult = {
        name,
        url,
        ok,
        status: res.status,
        latencyMs,
        attempt,
        missingHeaders,
        error: null,
      };
      if (ok) return lastResult;
    } catch (err) {
      lastResult = {
        name,
        url,
        ok: false,
        status: 0,
        latencyMs: Date.now() - started,
        attempt,
        missingHeaders: [],
        error: err?.message || 'network_error',
      };
    }

    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  return lastResult;
}

async function runAllProbes(env) {
  const { frontendUrl, backendUrl, apkGatewayUrl } = getUrls(env);
  const [frontend, backend, apkGateway] = await Promise.all([
    probeUrl('Frontend', frontendUrl, { timeoutMs: 12000, checkSecurityHeaders: true }),
    probeUrl('Backend (/api/ping)', `${backendUrl}/api/ping`, {
      timeoutMs: 25000,
      retries: 1, // tolera cold start de Render Free
    }),
    probeUrl('APK Gateway', apkGatewayUrl, { timeoutMs: 12000 }),
  ]);
  return [frontend, backend, apkGateway];
}

async function fetchMonitorSummary(env) {
  const secret = String(env.MONITOR_SECRET || '').trim();
  if (!secret) {
    return { ok: false, skipped: true, reason: 'MONITOR_SECRET no configurado' };
  }

  const { backendUrl } = getUrls(env);
  try {
    const res = await fetch(`${backendUrl}/api/health/monitor-summary`, {
      method: 'GET',
      headers: {
        'x-monitor-secret': secret,
        'User-Agent': 'RutaQuillaMonitor/1.0',
      },
      signal: AbortSignal.timeout(20000),
    });

    if (!res.ok) {
      return { ok: false, status: res.status };
    }
    const data = await res.json();
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err?.message || 'summary_error' };
  }
}

function formatProbeLine(p) {
  const icon = p.ok ? '✅' : '❌';
  const statusText = p.error ? `ERROR (${escapeHtml(p.error)})` : `HTTP ${p.status}`;
  const warn =
    p.missingHeaders && p.missingHeaders.length > 0
      ? ` [faltan headers: ${escapeHtml(p.missingHeaders.join(', '))}]`
      : '';
  return `${icon} <b>${escapeHtml(p.name)}</b>: ${statusText} · ${p.latencyMs} ms${warn}`;
}

function formatUptime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  return `${h}h ${m}m`;
}

function mongoLabel(state) {
  const labels = { 0: 'Desconectado', 1: 'Conectado', 2: 'Conectando', 3: 'Desconectando' };
  return labels[state] || `Estado ${state}`;
}

async function runHealthCheck(env) {
  const probes = await runAllProbes(env);
  const issues = probes.filter((p) => !p.ok);
  let alerted = false;

  if (issues.length > 0) {
    const msg = [
      '<b>🚨 Alerta externa de RutaQuilla</b>',
      ...probes.map(formatProbeLine),
      `<i>Hora (CO): ${escapeHtml(getBogotaTime())}</i>`,
    ].join('\n');
    const tg = await sendTelegram(env, msg);
    alerted = tg.ok;
  }

  return { ok: issues.length === 0, alerted, probes };
}

async function runDailyReport(env) {
  const [probes, summary] = await Promise.all([runAllProbes(env), fetchMonitorSummary(env)]);
  const lines = [
    '<b>🚌 Resumen diario de RutaQuilla</b>',
    '',
    '<b>Disponibilidad externa</b>',
    ...probes.map(formatProbeLine),
  ];

  if (summary.ok && summary.data) {
    const sys = summary.data.system || {};
    const sec = summary.data.security?.last24h || {};
    const tr = summary.data.traffic24h || {};
    lines.push(
      '',
      '<b>Tráfico (últimas 24h)</b>',
      `• Peticiones: ${escapeHtml(tr.totalRequests ?? 'N/D')}`,
      `• Errores: ${escapeHtml(tr.totalErrors ?? 'N/D')}`,
      `• Latencia promedio: ${escapeHtml(tr.avgLatencyMs ?? 'N/D')} ms`,
      '',
      '<b>Seguridad (últimas 24h)</b>',
      `• Bloqueos scraping: ${escapeHtml(sec.scraper_block ?? 0)}`,
      `• Harvesting rutas: ${escapeHtml(sec.route_harvest ?? 0)}`,
      `• Rate limit Auth (429): ${escapeHtml(sec.auth_rate_limit ?? 0)}`,
      `• Rate limit general (429): ${escapeHtml(sec.rate_limit ?? 0)}`,
      `• Errores 5xx: ${escapeHtml(sec.server_error_5xx ?? 0)}`,
      '',
      '<b>Servidor Render</b>',
      `• Uptime: ${escapeHtml(formatUptime(sys.uptimeSec))}`,
      `• RAM RSS: ${escapeHtml(sys.rssMb ?? 'N/D')} MB (heap ${escapeHtml(sys.heapUsedMb ?? 'N/D')} MB)`,
      `• CPU: ${escapeHtml(sys.cpuPct ?? 'N/D')}% | Lag: ${escapeHtml(sys.eventLoopLagMs ?? 'N/D')} ms`,
      `• MongoDB: ${escapeHtml(mongoLabel(sys.mongoReadyState))}`
    );
  } else {
    lines.push(
      '',
      `⚠️ <i>Sin métricas internas: ${escapeHtml(
        summary.reason || summary.error || `HTTP ${summary.status}`
      )}</i>`
    );
  }

  lines.push('', `<i>Hora (CO): ${escapeHtml(getBogotaTime())}</i>`);
  const tg = await sendTelegram(env, lines.join('\n'));
  return { ok: probes.every((p) => p.ok), sent: tg.ok, probes, summaryOk: summary.ok };
}

export default {
  async scheduled(controller, env, ctx) {
    if (controller.cron === DAILY_CRON) {
      ctx.waitUntil(runDailyReport(env));
    } else {
      ctx.waitUntil(runHealthCheck(env));
    }
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    const secret = String(env.MONITOR_SECRET || '').trim();
    const provided = request.headers.get('x-monitor-secret') || '';

    if (!secret) {
      return jsonResponse({ ok: false, error: 'MONITOR_SECRET no configurado' }, 503);
    }

    if (!timingSafeEqualString(provided, secret)) {
      return jsonResponse({ ok: false, error: 'No autorizado' }, 401);
    }

    if (request.method !== 'GET') {
      return jsonResponse({ ok: false, error: 'Método no permitido' }, 405);
    }

    try {
      if (url.pathname === '/run-check') {
        const result = await runHealthCheck(env);
        return jsonResponse(result, 200);
      }

      if (url.pathname === '/run-daily') {
        const result = await runDailyReport(env);
        return jsonResponse(result, 200);
      }

      return jsonResponse({ ok: false, error: 'Ruta no encontrada' }, 404);
    } catch {
      return jsonResponse({ ok: false, error: 'Error interno del monitor' }, 500);
    }
  },
};

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Users,
  Bus,
  Activity,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  TrendingUp,
  Zap,
  Trophy,
  Server,
  Trash2,
  ArrowRight,
  ShieldCheck,
  Loader2,
  Compass,
  Smartphone,
  Globe,
  Gauge,
  Database,
  Clock,
  Heart,
} from 'lucide-react';
import { adminAPI, communityAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';

const RANGE_OPTIONS = [
  { id: '24h', label: '24h' },
  { id: '7d', label: '7d' },
  { id: '30d', label: '30d' },
];

function KpiCard({ icon: Icon, label, value, color, sub, badge, progressPct, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`rq-card admin-kpi-card text-left w-full${onClick ? ' clickable' : ''}`}
      style={{
        padding: '13px 14px',
        cursor: onClick ? 'pointer' : 'default',
        borderTop: `2.5px solid ${color}`,
      }}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="rq-section-label">{label}</span>
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: 8,
            background: `color-mix(in srgb, ${color} 14%, transparent)`,
            color,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icon size={14} />
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <p className="font-mono text-[23px] font-extrabold tabular-nums m-0 leading-tight" style={{ color }}>
          {value}
        </p>
        {badge && (
          <span
            className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded"
            style={{
              background: `color-mix(in srgb, ${color} 13%, transparent)`,
              color,
            }}
          >
            {badge}
          </span>
        )}
      </div>

      {sub && (
        <p className="text-[11px] mt-1.5 mb-0 truncate" style={{ color: 'var(--text-secondary)' }}>
          {sub}
        </p>
      )}

      {typeof progressPct === 'number' && (
        <div className="admin-meter mt-2">
          <div
            style={{
              width: `${Math.max(0, Math.min(100, progressPct))}%`,
              background: color,
              borderRadius: 999,
            }}
          />
        </div>
      )}
    </Tag>
  );
}

function TelemetryChart({ series = [], summary = {}, range = '24h', onChangeRange, persistent = true }) {
  const [tooltip, setTooltip] = useState(null);
  const [hoverIndex, setHoverIndex] = useState(null);
  const svgRef = useRef(null);

  const data = Array.isArray(series) ? series : [];
  if (!data.length) {
    return (
      <div className="rq-card p-5 flex items-center justify-center text-xs" style={{ color: 'var(--text-muted)' }}>
        Sin muestras de tráfico en este rango todavía.
      </div>
    );
  }

  const W = 580;
  const H = 175;
  const PAD = { top: 16, right: 14, bottom: 26, left: 38 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;

  const max = Math.max(...data.map((d) => d.requests), 1);
  const totalReq = summary.totalRequests ?? data.reduce((s, d) => s + d.requests, 0);
  const totalErr = (summary.status4xx || 0) + (summary.status5xx || 0);
  const peakIndex = data.reduce((best, d, i) => (d.requests > data[best].requests ? i : best), 0);
  const yTicks = [0, Math.round(max * 0.5), max];

  const toX = (i) => PAD.left + (i / Math.max(1, data.length - 1)) * innerW;
  const toY = (v) => PAD.top + innerH - (v / max) * innerH;

  const points = data.map((d, i) => [toX(i), toY(d.requests)]);
  const linePath = points
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${points[points.length - 1][0].toFixed(1)},${(
    PAD.top + innerH
  ).toFixed(1)} L${points[0][0].toFixed(1)},${(PAD.top + innerH).toFixed(1)} Z`;

  const hasErrors = data.some((d) => d.errors > 0);
  const errPath = hasErrors
    ? data.map((d, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(d.errors).toFixed(1)}`).join(' ')
    : '';

  const step = Math.max(1, Math.floor((data.length - 1) / 4));
  const xLabelIndices = Array.from(
    new Set([0, step, step * 2, step * 3, data.length - 1].filter((i) => i >= 0 && i < data.length))
  );

  const updatePointer = (clientX) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const mx = (clientX - rect.left) * (W / rect.width) - PAD.left;
    const idx = Math.round((mx / innerW) * (data.length - 1));
    const clamped = Math.max(0, Math.min(data.length - 1, idx));
    setHoverIndex(clamped);
    setTooltip({ x: toX(clamped), y: toY(data[clamped].requests), d: data[clamped] });
  };

  return (
    <div className="rq-card overflow-hidden h-full flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 flex-wrap px-3.5 pt-3.5 pb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Activity size={14} color="var(--brand)" />
          <span className="font-display text-[13.5px] font-bold" style={{ color: 'var(--text-primary)' }}>
            Tráfico y Rendimiento API
          </span>
          <span
            className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold px-1.5 py-0.5 rounded"
            style={{
              background: persistent ? 'var(--mangle-soft)' : 'var(--brand-soft)',
              color: persistent ? 'var(--mangle)' : 'var(--brand)',
            }}
          >
            {persistent ? 'PERSISTENTE' : 'MEMORIA'}
          </span>
        </div>

        <div className="admin-range-group" role="group" aria-label="Rango de telemetría">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeRange?.(opt.id)}
              className={`admin-range-btn${range === opt.id ? ' active' : ''}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pills de métricas rápidas del rango */}
      <div className="flex items-center gap-1.5 flex-wrap px-3.5 pb-1.5">
        <span
          className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold px-2 py-0.5 rounded"
          style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
        >
          <TrendingUp size={10} />
          {totalReq.toLocaleString('es-CO')} req
        </span>
        <span
          className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold px-2 py-0.5 rounded"
          style={{ background: 'var(--caribe-soft)', color: 'var(--caribe)' }}
        >
          <Zap size={10} />
          Pico {data[peakIndex]?.requests} @ {data[peakIndex]?.label}
        </span>
        <span
          className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold px-2 py-0.5 rounded"
          style={{ background: 'var(--mangle-soft)', color: 'var(--mangle)' }}
        >
          <Gauge size={10} />
          {summary.avgLatencyMs || 0} ms media
        </span>
        {totalErr > 0 && (
          <span
            className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold px-2 py-0.5 rounded"
            style={{ background: 'var(--carnaval-soft)', color: 'var(--carnaval)' }}
          >
            {totalErr} err ({summary.errorRate || 0}%)
          </span>
        )}
      </div>

      <div style={{ position: 'relative', padding: '0 12px 12px' }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          style={{ width: '100%', height: 'auto', display: 'block', cursor: 'crosshair', touchAction: 'none' }}
          onMouseMove={(e) => updatePointer(e.clientX)}
          onTouchMove={(e) => {
            if (e.touches[0]) updatePointer(e.touches[0].clientX);
          }}
          onMouseLeave={() => {
            setTooltip(null);
            setHoverIndex(null);
          }}
          onTouchEnd={() => {
            setTooltip(null);
            setHoverIndex(null);
          }}
        >
          <defs>
            <linearGradient id="rq-traffic-area-v5" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFC21A" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#FFC21A" stopOpacity="0" />
            </linearGradient>
          </defs>

          {yTicks.map((v) => {
            const y = toY(v);
            return (
              <g key={v}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={W - PAD.right}
                  y2={y}
                  stroke="var(--border-color)"
                  strokeWidth="1"
                  strokeDasharray={v === 0 ? 'none' : '4,4'}
                />
                <text
                  x={PAD.left - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="var(--text-muted)"
                  fontFamily="var(--font-mono)"
                >
                  {v}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill="url(#rq-traffic-area-v5)" />
          <path
            d={linePath}
            fill="none"
            stroke="var(--brand)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {hasErrors && (
            <path
              d={errPath}
              fill="none"
              stroke="var(--carnaval)"
              strokeWidth="1.5"
              strokeDasharray="3,3"
              strokeLinecap="round"
            />
          )}

          <circle
            cx={toX(peakIndex)}
            cy={toY(data[peakIndex].requests)}
            r="4"
            fill="var(--brand)"
            stroke="var(--bg-card)"
            strokeWidth="1.5"
          />

          {xLabelIndices.map((i) => (
            <text
              key={i}
              x={toX(i)}
              y={H - 5}
              textAnchor="middle"
              fontSize="9"
              fill="var(--text-muted)"
              fontFamily="var(--font-mono)"
            >
              {data[i]?.label}
            </text>
          ))}

          {tooltip && hoverIndex !== null && (
            <>
              <line
                x1={tooltip.x}
                y1={PAD.top}
                x2={tooltip.x}
                y2={PAD.top + innerH}
                stroke="var(--brand)"
                strokeOpacity="0.4"
                strokeWidth="1"
                strokeDasharray="3,3"
              />
              <circle
                cx={tooltip.x}
                cy={tooltip.y}
                r="5"
                fill="var(--brand)"
                stroke="var(--bg-card)"
                strokeWidth="2"
              />
            </>
          )}
        </svg>

        {tooltip && (
          <div
            style={{
              position: 'absolute',
              left: `${Math.min(68, Math.max(8, (tooltip.x / W) * 100))}%`,
              top: 6,
              pointerEvents: 'none',
              background: 'var(--plate-bg)',
              color: '#F2EFE8',
              border: '1px solid rgba(255, 194, 26, 0.38)',
              borderRadius: 9,
              padding: '6px 10px',
              boxShadow: 'var(--shadow-md)',
              zIndex: 10,
              minWidth: 132,
            }}
          >
            <div className="font-mono text-[9.5px]" style={{ color: '#A3A9B4' }}>
              {tooltip.d.label}
            </div>
            <div className="font-mono text-sm font-bold tabular-nums" style={{ color: '#FFC21A' }}>
              {tooltip.d.requests.toLocaleString('es-CO')} req
            </div>
            <div className="font-mono text-[10px] mt-0.5 flex items-center gap-2" style={{ color: '#D1D5DB' }}>
              <span>{tooltip.d.avgLatencyMs} ms</span>
              <span>· {tooltip.d.searches} búsq</span>
              {tooltip.d.errors > 0 && <span style={{ color: '#FF6B6B' }}>· {tooltip.d.errors} err</span>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function formatUptime(seconds = 0) {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export default function DashboardTab({ refreshTick = 0, onNavigateTab }) {
  const toast = useToast();
  const [range, setRange] = useState('24h');
  const [stats, setStats] = useState(null);
  const [telemetry, setTelemetry] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [health, setHealth] = useState(null);
  const [clearingCache, setClearingCache] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [dashRes, telRes, lbRes, healthRes] = await Promise.all([
        adminAPI.getDashboard(),
        adminAPI.getTelemetry(range),
        communityAPI.getLeaderboard(5),
        adminAPI.getSystemHealth(),
      ]);
      setStats(dashRes.data);
      setTelemetry(telRes.data || null);
      setLeaderboard(lbRes.data || []);
      setHealth(healthRes.data || null);
    } catch (e) {
      console.error('Error cargando dashboard:', e);
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 30000);
    return () => clearInterval(timer);
  }, [loadData, refreshTick]);

  const handleClearCaches = async () => {
    setClearingCache(true);
    try {
      await adminAPI.clearCaches();
      toast.success('Cachés de mapas limpiadas');
      loadData();
    } catch (e) {
      toast.error(e.message || 'No se pudieron limpiar las cachés');
    } finally {
      setClearingCache(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
        <Loader2 size={15} className="animate-spin" color="var(--brand)" />
        <span>Cargando centro de telemetría...</span>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="p-6 text-center text-xs" style={{ color: 'var(--carnaval)' }}>
        No se pudieron cargar las estadísticas de administración.
      </div>
    );
  }

  const telSummary = telemetry?.summary || {};
  const telNav = telemetry?.navigation || { searches: 0, covered: 0, uncovered: 0, coverageRate: 100 };
  const telPlatforms = telemetry?.platforms || { web: 0, android: 0, other: 0 };
  const telEndpoints = telemetry?.endpoints || [];
  const telTopRoutes = telemetry?.topRoutes || [];
  const telFunnel = telemetry?.funnel || { donationClicks: 0, instagramClicks: 0, apkDownloads: 0 };
  const growth = telemetry?.growth || {};

  const cacheTotal = health?.caches
    ? Object.values(health.caches).reduce((s, n) => s + (Number(n) || 0), 0)
    : 0;

  const sec = health?.security || {};
  const secScoreItems = [
    Boolean(sec.jwtStrongSecret && sec.jwtAlgorithmPinned),
    Boolean(sec.adminShortSession && sec.google2faEnforced),
    Boolean(sec.accountLockout),
    Boolean(sec.tokenRevocation),
    Boolean(sec.mongoSanitize && sec.prototypePollutionGuard && sec.helmetCSP),
    Boolean(sec.bulkWipeLocked && sec.noStoreSensitiveRoutes),
    Boolean(sec.smtpConfigured),
  ];
  const secPassed = secScoreItems.filter(Boolean).length;

  const heapUsed = health?.memory?.heapUsedMB || 0;
  const rssMB = health?.memory?.rssMB || 1;
  const memPct = Math.min(100, Math.round((rssMB / 512) * 100)); // Render Free = 512MB RAM

  const totalPlatformHits = (telPlatforms.web || 0) + (telPlatforms.android || 0) + (telPlatforms.other || 0);
  const webPct = totalPlatformHits > 0 ? Math.round((telPlatforms.web / totalPlatformHits) * 100) : 0;
  const androidPct = totalPlatformHits > 0 ? Math.round((telPlatforms.android / totalPlatformHits) * 100) : 0;
  const otherPct = totalPlatformHits > 0 ? Math.max(0, 100 - webPct - androidPct) : 0;

  const totalRoutesCount = stats.routes?.total || 0;
  const activeRoutesPct = totalRoutesCount > 0 ? Math.round(((stats.routes?.active || 0) / totalRoutesCount) * 100) : 0;

  const statusTotal =
    (telSummary.status2xx || 0) +
    (telSummary.status3xx || 0) +
    (telSummary.status4xx || 0) +
    (telSummary.status5xx || 0);
  const pct2xx = statusTotal > 0 ? Math.round(((telSummary.status2xx || 0) / statusTotal) * 100) : 100;
  const pct4xx = statusTotal > 0 ? Math.round(((telSummary.status4xx || 0) / statusTotal) * 100) : 0;
  const pct5xx = statusTotal > 0 ? Math.round(((telSummary.status5xx || 0) / statusTotal) * 100) : 0;

  const netTotal = (stats.routes?.masivo || 0) + (stats.routes?.urbano || 0) + (stats.routes?.intermunicipal || 0);

  return (
    <div className="animate-fade-in p-3 sm:p-4 space-y-3.5 max-w-[1260px] mx-auto">
      {/* 1. Hero Strip de Estado del Sistema */}
      <div
        className="rq-card p-3 flex items-center justify-between gap-3 flex-wrap"
        style={{ background: 'var(--bg-surface)' }}
      >
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Database size={14} color={health?.database?.status === 'connected' ? 'var(--mangle)' : 'var(--carnaval)'} />
            <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              MongoDB Atlas:
            </span>
            <span
              className="font-mono text-[10px] font-bold px-2 py-0.5 rounded uppercase"
              style={{
                background: health?.database?.status === 'connected' ? 'var(--mangle-soft)' : 'var(--carnaval-soft)',
                color: health?.database?.status === 'connected' ? 'var(--mangle)' : 'var(--carnaval)',
              }}
            >
              {health?.database?.status === 'connected'
                ? `OK · ${health?.database?.latencyMs ?? '—'} ms`
                : health?.database?.status || 'N/A'}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            <Server size={13} color="var(--caribe)" />
            <span className="font-mono tabular-nums">
              RAM {rssMB}MB / 512MB (Heap {heapUsed}MB)
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            <Clock size={13} color="var(--brand)" />
            <span className="font-mono tabular-nums">Uptime {formatUptime(health?.uptimeSeconds)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onNavigateTab?.('security')}
            className="rq-chip"
            style={{
              padding: '4px 10px',
              fontSize: 11,
              color: secPassed >= 6 ? 'var(--mangle)' : 'var(--brand)',
              borderColor: 'color-mix(in srgb, var(--mangle) 35%, var(--border-color))',
            }}
          >
            <ShieldCheck size={12} />
            <span>Blindaje {secPassed}/7</span>
          </button>

          <button
            type="button"
            onClick={handleClearCaches}
            disabled={clearingCache}
            className="rq-btn-ghost text-[11px]"
            style={{ padding: '5px 10px' }}
          >
            <Trash2 size={12} color="var(--brand)" />
            <span>{clearingCache ? 'Limpiando...' : `Vaciar cachés (${cacheTotal})`}</span>
          </button>
        </div>
      </div>

      {/* 2. Grid de 4 KPIs Ejecutivos */}
      <div className="admin-kpi-grid">
        <KpiCard
          icon={Bus}
          label="Red de Rutas"
          value={stats.routes?.active ?? 0}
          color="var(--brand)"
          badge={`${activeRoutesPct}% activas`}
          sub={`${totalRoutesCount} totales · ${stats.routes?.needsAudit || 0} por auditar`}
          progressPct={activeRoutesPct}
          onClick={() => onNavigateTab?.('routes', 'all')}
        />
        <KpiCard
          icon={Users}
          label="Usuarios y Crecimiento"
          value={stats.users?.total || 0}
          color="var(--caribe)"
          badge={growth.newUsers7d ? `+${growth.newUsers7d} / 7d` : `${stats.users?.premium || 0} Pro`}
          sub={`${stats.users?.active || 0} activos 7d · ${stats.users?.unverified || 0} sin verificar`}
          progressPct={
            (stats.users?.total || 0) > 0
              ? Math.round(((stats.users?.active || 0) / stats.users.total) * 100)
              : 0
          }
          onClick={() => onNavigateTab?.('users')}
        />
        <KpiCard
          icon={Compass}
          label={`Búsquedas (${range})`}
          value={(telNav.searches || 0).toLocaleString('es-CO')}
          color="var(--mangle)"
          badge={`${telNav.coverageRate ?? 100}% cobertura`}
          sub={`${telNav.covered || 0} con ruta · ${telNav.uncovered || 0} sin cobertura`}
          progressPct={telNav.coverageRate ?? 100}
        />
        <KpiCard
          icon={Activity}
          label={`Tráfico API (${range})`}
          value={(telSummary.totalRequests || 0).toLocaleString('es-CO')}
          color={telSummary.errorRate > 5 ? 'var(--carnaval)' : 'var(--brand)'}
          badge={`${telSummary.avgLatencyMs || 0} ms`}
          sub={`Error ${telSummary.errorRate || 0}% · 429 bloqueados: ${telSummary.rateLimited || 0}`}
          progressPct={Math.max(0, 100 - (telSummary.errorRate || 0))}
        />
      </div>

      {/* 3. Bandeja de Pendientes Operativos */}
      {(stats.captures?.pending > 0 || stats.routes?.needsAudit > 0 || stats.reports?.activeNow > 0 || stats.users?.suspended > 0) && (
        <div className="rq-card p-3 flex items-center justify-between gap-2 flex-wrap">
          <span className="rq-section-label">Pendientes operativos</span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {stats.captures?.pending > 0 && (
              <button type="button" onClick={() => onNavigateTab?.('captures')} className="rq-chip active">
                <span>{stats.captures.pending} capturas por revisar</span>
                <ArrowRight size={11} />
              </button>
            )}
            {stats.routes?.needsAudit > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('routes', 'audit')}
                className="rq-chip"
                style={{ color: 'var(--caribe)', borderColor: 'color-mix(in srgb, var(--caribe) 35%, var(--border-color))' }}
              >
                <span>{stats.routes.needsAudit} rutas por auditar</span>
                <ArrowRight size={11} />
              </button>
            )}
            {stats.reports?.activeNow > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('reports')}
                className="rq-chip"
                style={{ color: 'var(--carnaval)', borderColor: 'color-mix(in srgb, var(--carnaval) 35%, var(--border-color))' }}
              >
                <span>{stats.reports.activeNow} incidencias activas</span>
                <ArrowRight size={11} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 4. Suite de Telemetría: Gráfica + Confiabilidad / Plataformas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2">
          <TelemetryChart
            series={telemetry?.series || []}
            summary={telSummary}
            range={range}
            onChangeRange={setRange}
            persistent={telemetry?.persistent !== false}
          />
        </div>

        <div className="rq-card p-3.5 flex flex-col justify-between gap-3.5">
          {/* Salud HTTP */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="rq-section-label">Confiabilidad HTTP ({range})</span>
              <span className="font-mono text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>
                Pico {telSummary.maxLatencyMs || 0} ms
              </span>
            </div>

            <div className="admin-meter" style={{ height: 8 }}>
              <div style={{ width: `${pct2xx}%`, background: 'var(--mangle)' }} title={`2xx: ${telSummary.status2xx || 0}`} />
              <div style={{ width: `${pct4xx}%`, background: 'var(--brand)' }} title={`4xx: ${telSummary.status4xx || 0}`} />
              <div style={{ width: `${pct5xx}%`, background: 'var(--carnaval)' }} title={`5xx: ${telSummary.status5xx || 0}`} />
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>2xx Exitosas</span>
                <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--mangle)' }}>
                  {telSummary.status2xx || 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>4xx Cliente</span>
                <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--brand)' }}>
                  {telSummary.status4xx || 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>5xx Servidor</span>
                <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--carnaval)' }}>
                  {telSummary.status5xx || 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>Lentas (&ge;1s)</span>
                <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                  {telSummary.slowRequests || 0}
                </span>
              </div>
            </div>
          </div>

          {/* Plataformas */}
          <div className="space-y-2 pt-2.5" style={{ borderTop: '1px solid var(--border-color)' }}>
            <div className="flex items-center justify-between">
              <span className="rq-section-label">Plataformas de Acceso</span>
              <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {totalPlatformHits.toLocaleString('es-CO')} hits
              </span>
            </div>

            <div className="space-y-1.5 text-[11px]">
              <div>
                <div className="flex items-center justify-between mb-0.5">
                  <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                    <Globe size={11} color="var(--caribe)" /> Web / PWA
                  </span>
                  <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                    {webPct}% ({telPlatforms.web || 0})
                  </span>
                </div>
                <div className="admin-meter">
                  <div style={{ width: `${webPct}%`, background: 'var(--caribe)' }} />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-0.5">
                  <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                    <Smartphone size={11} color="var(--mangle)" /> Android APK
                  </span>
                  <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                    {androidPct}% ({telPlatforms.android || 0})
                  </span>
                </div>
                <div className="admin-meter">
                  <div style={{ width: `${androidPct}%`, background: 'var(--mangle)' }} />
                </div>
              </div>

              {otherPct > 0 && (
                <div className="flex items-center justify-between text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                  <span>Otros / Bots / CLI</span>
                  <span className="font-mono tabular-nums">{otherPct}% ({telPlatforms.other || 0})</span>
                </div>
              )}
            </div>
          </div>

          {/* Uso de RAM Render */}
          <div className="pt-2" style={{ borderTop: '1px solid var(--border-color)' }}>
            <div className="flex items-center justify-between text-[10.5px] mb-1">
              <span style={{ color: 'var(--text-secondary)' }}>Memoria Render (RSS)</span>
              <span className="font-mono font-bold tabular-nums" style={{ color: memPct > 80 ? 'var(--carnaval)' : 'var(--text-primary)' }}>
                {memPct}%
              </span>
            </div>
            <div className="admin-meter">
              <div
                style={{
                  width: `${memPct}%`,
                  background: memPct > 80 ? 'var(--carnaval)' : 'var(--brand)',
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 5. Inteligencia Operativa (3 columnas) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Endpoints más usados */}
        <div className="rq-card p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="rq-section-label">Endpoints más usados ({range})</span>
          </div>
          {telEndpoints.length === 0 ? (
            <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
              Aún sin tráfico registrado en este rango.
            </p>
          ) : (
            <div className="space-y-2">
              {telEndpoints.slice(0, 6).map((ep) => (
                <div key={ep.key} className="text-[11px]">
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="truncate font-medium" style={{ color: 'var(--text-primary)' }}>
                      {ep.label}
                    </span>
                    <span className="font-mono text-[10.5px] font-bold tabular-nums flex-shrink-0" style={{ color: 'var(--brand)' }}>
                      {ep.count} ({ep.pct}%)
                    </span>
                  </div>
                  <div className="admin-meter" style={{ height: 4 }}>
                    <div style={{ width: `${Math.max(4, ep.pct)}%`, background: 'var(--brand)' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Rutas Consultadas */}
        <div className="rq-card p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="rq-section-label">Rutas más consultadas ({range})</span>
          </div>
          {telTopRoutes.length === 0 ? (
            <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
              Las rutas consultadas en búsquedas y detalles aparecerán aquí.
            </p>
          ) : (
            <div className="space-y-2">
              {telTopRoutes.slice(0, 6).map((r, i) => (
                <div key={r.label} className="flex items-center gap-2 text-[11.5px]">
                  <span
                    className="font-mono text-[10px] font-bold w-5 h-5 rounded flex items-center justify-center flex-shrink-0"
                    style={{
                      background: i === 0 ? 'var(--brand-soft)' : 'var(--bg-surface)',
                      color: i === 0 ? 'var(--brand)' : 'var(--text-muted)',
                    }}
                  >
                    {i + 1}
                  </span>
                  <span className="flex-1 truncate font-medium" style={{ color: 'var(--text-primary)' }}>
                    {r.label}
                  </span>
                  <span className="font-mono text-[10.5px] font-bold tabular-nums" style={{ color: 'var(--mangle)' }}>
                    {r.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Composición de Red + Conversión */}
        <div className="rq-card p-3.5 flex flex-col justify-between gap-3">
          <div>
            <div className="rq-section-label mb-2.5">Composición de la red</div>
            {netTotal > 0 && (
              <div className="admin-meter mb-2.5" style={{ height: 7 }}>
                <div style={{ width: `${(stats.routes.masivo / netTotal) * 100}%`, background: 'var(--caribe)' }} />
                <div style={{ width: `${(stats.routes.urbano / netTotal) * 100}%`, background: 'var(--mangle)' }} />
                <div style={{ width: `${(stats.routes.intermunicipal / netTotal) * 100}%`, background: 'var(--brand)' }} />
              </div>
            )}
            <div className="space-y-1.5 text-[11.5px]">
              {[
                { label: 'Transmetro (BRT)', val: stats.routes?.masivo || 0, color: 'var(--caribe)' },
                { label: 'Buses Urbanos', val: stats.routes?.urbano || 0, color: 'var(--mangle)' },
                { label: 'Intermunicipales', val: stats.routes?.intermunicipal || 0, color: 'var(--brand)' },
                {
                  label: 'Colab. en curso',
                  val: (stats.composites?.building || 0) + (stats.composites?.complete || 0),
                  color: 'var(--text-secondary)',
                },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: row.color }} />
                    <span style={{ color: 'var(--text-secondary)' }}>{row.label}</span>
                  </div>
                  <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                    {row.val}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2.5" style={{ borderTop: '1px solid var(--border-color)' }}>
            <div className="flex items-center gap-1.5 mb-1.5">
              <Heart size={11} color="var(--mangle)" />
              <span className="rq-section-label">Embudo Comunidad ({range})</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-center">
              {[
                { label: 'Donar', val: telFunnel.donationClicks || 0, color: 'var(--mangle)' },
                { label: 'Instagram', val: telFunnel.instagramClicks || 0, color: 'var(--brand)' },
                { label: 'APK', val: telFunnel.apkDownloads || 0, color: 'var(--caribe)' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="py-1.5 px-1 rounded-lg"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                >
                  <div className="font-mono text-sm font-extrabold tabular-nums" style={{ color: item.color }}>
                    {item.val}
                  </div>
                  <div className="text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                    {item.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 6. Comunidad, Capturas y Auditoría (3 columnas) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Ranking Quilla XP */}
        <div className="rq-card p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-1.5">
              <Trophy size={13} color="var(--brand)" />
              <span className="rq-section-label">Top 5 Quilla XP</span>
            </div>
          </div>
          {leaderboard.length === 0 ? (
            <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
              Sin contribuidores aún
            </p>
          ) : (
            <div className="space-y-2">
              {leaderboard.map((u, idx) => (
                <div key={u._id} className="flex items-center gap-2 text-[11.5px]">
                  <span className="font-mono font-bold w-4 text-center" style={{ color: 'var(--brand)' }}>
                    {idx + 1}
                  </span>
                  <span className="flex-1 truncate font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {u.name}
                  </span>
                  <span className="font-mono text-[10.5px] font-bold tabular-nums" style={{ color: 'var(--mangle)' }}>
                    {u.xp} XP
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Últimas Capturas Recibidas */}
        <div className="rq-card p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="rq-section-label">Últimas capturas GPS</span>
            <button
              type="button"
              onClick={() => onNavigateTab?.('captures')}
              className="text-[10.5px] font-semibold cursor-pointer bg-transparent border-none p-0"
              style={{ color: 'var(--brand)' }}
            >
              Ver todas
            </button>
          </div>
          {(stats.recentCaptures || []).length === 0 ? (
            <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
              Sin capturas recientes
            </p>
          ) : (
            <div className="space-y-2">
              {stats.recentCaptures.slice(0, 5).map((c, idx) => (
                <div key={c._id || idx} className="flex items-center gap-2 text-[11.5px]">
                  {c.status === 'pending' ? (
                    <AlertTriangle size={12} color="var(--brand)" className="flex-shrink-0" />
                  ) : c.status === 'approved' ? (
                    <CheckCircle2 size={12} color="var(--mangle)" className="flex-shrink-0" />
                  ) : (
                    <XCircle size={12} color="var(--carnaval)" className="flex-shrink-0" />
                  )}
                  <span className="flex-1 truncate font-medium" style={{ color: 'var(--text-primary)' }}>
                    {c.routeName}
                  </span>
                  <span className="text-[10px] truncate max-w-[90px]" style={{ color: 'var(--text-muted)' }}>
                    {c.company}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bitácora reciente */}
        <div className="rq-card p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-1.5">
              <ShieldCheck size={13} color="var(--caribe)" />
              <span className="rq-section-label">Auditoría reciente</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab?.('security')}
              className="text-[10.5px] font-semibold cursor-pointer bg-transparent border-none p-0"
              style={{ color: 'var(--brand)' }}
            >
              Ver todo
            </button>
          </div>
          {(stats.recentLogs || []).length === 0 ? (
            <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
              Sin acciones registradas aún
            </p>
          ) : (
            <div className="space-y-2">
              {(stats.recentLogs || []).slice(0, 5).map((log) => (
                <div key={log._id} className="text-[11px] leading-snug pb-1.5" style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <div className="font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                    {log.summary || log.action}
                  </div>
                  <div className="text-[9.5px] font-mono mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                    {log.adminEmail} ·{' '}
                    {new Date(log.createdAt).toLocaleString('es-CO', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

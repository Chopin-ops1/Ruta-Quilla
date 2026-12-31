/**
 * ============================================
 * RutaQuilla - Centro de Control Admin v5
 * ============================================
 *
 * Revamp completo:
 * - Rail lateral agrupado por Operación y Comunidad/Control
 * - Widget en vivo de estado Atlas + latencia + versión en el pie del rail
 * - Topbar con indicador LIVE, subtítulo contextual y última actualización
 * - Barra inferior táctil en móvil para acceso rápido en campo
 */

import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  LayoutDashboard,
  Map,
  Radar,
  GitMerge,
  AlertTriangle,
  Users,
  Shield,
  Sun,
  Moon,
  RefreshCw,
  Database,
  Megaphone,
  MessageSquareWarning,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { adminAPI } from '../services/api';
import { LOCAL_APP_VERSION } from '../config/appVersion';

import DashboardTab from './admin/DashboardTab';
import RoutesManagerTab from './admin/RoutesManagerTab';
import CapturesTab from './admin/CapturesTab';
import CompositesTab from './admin/CompositesTab';
import ReportsTab from './ReportsTab';
import UsersTab from './admin/UsersTab';
import SecurityAuditTab from './admin/SecurityAuditTab';
import MarketingTab from './admin/MarketingTab';
import RouteCommentsModerationTab from './admin/RouteCommentsModerationTab';

const ADMIN_TABS = [
  {
    id: 'dashboard',
    section: 'operation',
    label: 'Resumen',
    short: 'Resumen',
    subtitle: 'Telemetría persistente, salud y estado global',
    icon: LayoutDashboard,
  },
  {
    id: 'routes',
    section: 'operation',
    label: 'Rutas y Editor',
    short: 'Rutas',
    subtitle: 'Trazado oficial, variantes y auditoría GIS',
    icon: Map,
  },
  {
    id: 'captures',
    section: 'operation',
    label: 'Capturas GPS',
    short: 'Capturas',
    subtitle: 'Revisión de recorridos enviados por usuarios',
    icon: Radar,
  },
  {
    id: 'composites',
    section: 'operation',
    label: 'Colaborativas',
    short: 'Colab.',
    subtitle: 'Fusión de segmentos comunitarios a rutas oficiales',
    icon: GitMerge,
  },
  {
    id: 'reports',
    section: 'control',
    label: 'Reportes',
    short: 'Reportes',
    subtitle: 'Incidencias viales y moderación ciudadana',
    icon: AlertTriangle,
  },
  {
    id: 'comments',
    section: 'control',
    label: 'Comentarios',
    short: 'Coment.',
    subtitle: 'Moderación de comentarios y reportes por ruta',
    icon: MessageSquareWarning,
  },
  {
    id: 'users',
    section: 'control',
    label: 'Usuarios',
    short: 'Usuarios',
    subtitle: 'Cuentas, Quilla-Pass, auditoría MX y sesiones',
    icon: Users,
  },
  {
    id: 'marketing',
    section: 'control',
    label: 'Marketing IG',
    short: 'Marketing',
    subtitle: 'Campaña diaria, piezas automáticas y Zapier (@ruta.quilla)',
    icon: Megaphone,
  },
  {
    id: 'security',
    section: 'control',
    label: 'Seguridad',
    short: 'Seguridad',
    subtitle: 'Políticas en vivo, Turnstile, 2FA y bitácora',
    icon: Shield,
  },
];

export default function AdminPanel({ onBack }) {
  const { user, refreshPublicConfig } = useAuth();
  const handleBack = useCallback(() => {
    refreshPublicConfig?.({ force: true });
    onBack?.();
  }, [refreshPublicConfig, onBack]);
  const { isDark, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [refreshTick, setRefreshTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [badges, setBadges] = useState({ pendingCaptures: 0, activeReports: 0, needsAudit: 0 });
  const [railHealth, setRailHealth] = useState({ status: 'checking', latencyMs: null, env: '' });
  const [routesFilterPreset, setRoutesFilterPreset] = useState('all');
  const [editorSeedCapture, setEditorSeedCapture] = useState(null);

  const loadShellStatus = useCallback(async () => {
    try {
      const [dashRes, healthRes] = await Promise.all([
        adminAPI.getDashboard(),
        adminAPI.getSystemHealth().catch(() => null),
      ]);
      const d = dashRes?.data || {};
      setBadges({
        pendingCaptures: d.captures?.pending || 0,
        activeReports: d.reports?.activeNow || 0,
        needsAudit: d.routes?.needsAudit || 0,
      });
      if (healthRes?.data) {
        setRailHealth({
          status: healthRes.data.database?.status || 'unknown',
          latencyMs: healthRes.data.database?.latencyMs ?? null,
          env: healthRes.data.environment || 'prod',
        });
      }
      setLastUpdated(new Date());
    } catch {
      // silent shell refresh
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      loadShellStatus();
    }, 0);
    return () => clearTimeout(id);
  }, [loadShellStatus, refreshTick]);

  const handleTriggerRefresh = () => {
    setRefreshing(true);
    setRefreshTick((t) => t + 1);
    setTimeout(() => setRefreshing(false), 600);
  };

  const handleOpenRoutesWithPreset = useCallback((preset = 'all') => {
    setRoutesFilterPreset(preset);
    setEditorSeedCapture(null);
    setActiveTab('routes');
  }, []);

  const handleUseCaptureInEditor = useCallback((capture) => {
    if (!capture) return;
    setEditorSeedCapture({ ...capture, _seedTs: Date.now() });
    setActiveTab('routes');
  }, []);

  const currentTabMeta = ADMIN_TABS.find((t) => t.id === activeTab) || ADMIN_TABS[0];

  const getBadgeForTab = (tabId) => {
    if (tabId === 'captures' && badges.pendingCaptures > 0) return badges.pendingCaptures;
    if (tabId === 'reports' && badges.activeReports > 0) return badges.activeReports;
    if (tabId === 'routes' && badges.needsAudit > 0) return badges.needsAudit;
    return 0;
  };

  const operationTabs = ADMIN_TABS.filter((t) => t.section === 'operation');
  const controlTabs = ADMIN_TABS.filter((t) => t.section === 'control');

  const renderRailButton = (tab) => {
    const Icon = tab.icon;
    const active = activeTab === tab.id;
    const badge = getBadgeForTab(tab.id);
    return (
      <button
        key={tab.id}
        type="button"
        id={`admin-rail-${tab.id}`}
        onClick={() => setActiveTab(tab.id)}
        className={`admin-rail-btn${active ? ' active' : ''}`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon size={15} color={active ? 'var(--brand)' : 'var(--text-muted)'} />
          <span className="truncate">{tab.label}</span>
        </span>
        {badge > 0 && (
          <span
            className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums"
            style={{
              background: tab.id === 'routes' ? 'var(--caribe-soft)' : 'var(--brand-soft)',
              color: tab.id === 'routes' ? 'var(--caribe)' : 'var(--brand)',
            }}
          >
            {badge}
          </span>
        )}
      </button>
    );
  };

  const dbConnected = railHealth.status === 'connected';

  return (
    <div className="admin-shell">
      {/* Rail lateral Desktop */}
      <aside className="admin-rail" aria-label="Navegación de administración">
        <div
          className="flex items-center justify-between gap-2 pb-2.5 mb-2"
          style={{ borderBottom: '1px solid var(--border-color)' }}
        >
          <button
            type="button"
            onClick={handleBack}
            className="rq-btn-ghost"
            style={{ padding: '6px 10px', fontSize: 12 }}
          >
            <ArrowLeft size={14} />
            <span>Volver al mapa</span>
          </button>
        </div>

        <div className="px-2 py-1.5 mb-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="transit-code" style={{ fontSize: 10 }}>ADMIN</span>
              <span className="font-display text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                RutaQuilla
              </span>
            </div>
            <span className="font-mono text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
              v{LOCAL_APP_VERSION}
            </span>
          </div>
          <p className="text-[10.5px] m-0 mt-1 truncate" style={{ color: 'var(--text-muted)' }}>
            Centro de control operacional
          </p>
        </div>

        <div className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
          <div className="admin-rail-section">Operación</div>
          {operationTabs.map(renderRailButton)}

          <div className="admin-rail-section mt-2">Comunidad y Control</div>
          {controlTabs.map(renderRailButton)}
        </div>

        <div className="pt-2.5 mt-2 space-y-2" style={{ borderTop: '1px solid var(--border-color)' }}>
          {/* Estado compacto del servidor */}
          <div
            className="px-2.5 py-2 rounded-lg flex items-center justify-between gap-2"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Database size={12} color={dbConnected ? 'var(--mangle)' : 'var(--carnaval)'} />
              <span className="text-[10.5px] font-semibold truncate" style={{ color: 'var(--text-secondary)' }}>
                {dbConnected ? 'Atlas Online' : railHealth.status === 'checking' ? 'Verificando...' : 'Atlas Alerta'}
              </span>
            </div>
            <span
              className="font-mono text-[10px] font-bold tabular-nums flex-shrink-0"
              style={{ color: dbConnected ? 'var(--mangle)' : 'var(--text-muted)' }}
            >
              {railHealth.latencyMs != null ? `${railHealth.latencyMs}ms` : '—'}
            </span>
          </div>

          <div
            className="px-2.5 py-2 rounded-lg"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-mono uppercase" style={{ color: 'var(--brand)', fontWeight: 700 }}>
                Sesión activa
              </span>
              {railHealth.env && (
                <span className="font-mono text-[9px] uppercase" style={{ color: 'var(--text-muted)' }}>
                  {railHealth.env}
                </span>
              )}
            </div>
            <div className="text-[11px] font-semibold truncate mt-0.5" style={{ color: 'var(--text-primary)' }}>
              {user?.name || 'Admin'}
            </div>
            <div className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
              {user?.email}
            </div>
          </div>
        </div>
      </aside>

      {/* Área principal */}
      <div className="admin-main">
        {/* Topbar */}
        <header className="admin-topbar">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={handleBack}
              className="rq-icon-btn md:hidden flex-shrink-0"
              style={{ width: 34, height: 34, borderRadius: 9 }}
              aria-label="Volver al mapa"
              title="Volver al mapa"
            >
              <ArrowLeft size={16} />
            </button>
            <span className="transit-code flex-shrink-0" style={{ fontSize: 10 }}>ADMIN</span>
            <div className="min-w-0">
              <h1
                className="font-display text-[14.5px] sm:text-[15px] font-bold m-0 truncate leading-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                {currentTabMeta.label}
              </h1>
              <p
                className="hidden sm:block text-[10.5px] m-0 truncate leading-tight"
                style={{ color: 'var(--text-muted)' }}
              >
                {currentTabMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <div
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10.5px] font-mono"
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
              }}
              title="Telemetría en vivo"
            >
              <span className="admin-live-dot" />
              <span>LIVE</span>
              {lastUpdated && (
                <span style={{ color: 'var(--text-muted)' }}>
                  · {lastUpdated.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleTriggerRefresh}
              className="rq-icon-btn"
              style={{ width: 34, height: 34, borderRadius: 9 }}
              title="Actualizar módulo actual"
              aria-label="Actualizar datos"
            >
              <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="rq-icon-btn"
              style={{ width: 34, height: 34, borderRadius: 9, color: isDark ? 'var(--brand)' : 'var(--text-primary)' }}
              title={isDark ? 'Modo claro' : 'Modo oscuro'}
              aria-label="Cambiar tema"
            >
              {isDark ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <span
              className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-medium max-w-[190px] truncate"
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
              }}
            >
              {user?.email}
            </span>
          </div>
        </header>

        {/* Contenido */}
        <div className={`admin-content${activeTab === 'routes' ? ' no-scroll' : ''}`}>
          {activeTab === 'dashboard' && (
            <DashboardTab
              refreshTick={refreshTick}
              onNavigateTab={(tabId, preset) => {
                if (tabId === 'routes' && preset) {
                  handleOpenRoutesWithPreset(preset);
                } else {
                  setActiveTab(tabId);
                }
              }}
            />
          )}
          {activeTab === 'routes' && (
            <RoutesManagerTab
              refreshTick={refreshTick}
              initialFilter={routesFilterPreset}
              seedCapture={editorSeedCapture}
              onClearSeedCapture={() => setEditorSeedCapture(null)}
              onRoutesMutated={loadShellStatus}
            />
          )}
          {activeTab === 'captures' && (
            <CapturesTab
              refreshTick={refreshTick}
              onUseInEditor={handleUseCaptureInEditor}
              onCapturesMutated={loadShellStatus}
            />
          )}
          {activeTab === 'composites' && (
            <CompositesTab
              refreshTick={refreshTick}
              onCompositesMutated={loadShellStatus}
            />
          )}
          {activeTab === 'reports' && (
            <ReportsTab
              refreshTick={refreshTick}
              onReportsMutated={loadShellStatus}
            />
          )}
          {activeTab === 'comments' && <RouteCommentsModerationTab refreshTick={refreshTick} />}
          {activeTab === 'users' && <UsersTab refreshTick={refreshTick} />}
          {activeTab === 'marketing' && <MarketingTab refreshTick={refreshTick} />}
          {activeTab === 'security' && <SecurityAuditTab refreshTick={refreshTick} />}
        </div>

        {/* Barra inferior táctil en móvil */}
        <nav className="admin-bottom-nav" aria-label="Navegación móvil de administración">
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const badge = getBadgeForTab(tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                id={`admin-mobile-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`admin-bottom-btn${active ? ' active' : ''}`}
              >
                <div className="relative flex items-center justify-center">
                  <Icon size={15} />
                  {badge > 0 && (
                    <span
                      className="font-mono tabular-nums"
                      style={{
                        position: 'absolute',
                        top: -5,
                        right: -10,
                        fontSize: 8.5,
                        fontWeight: 700,
                        padding: '0 4px',
                        borderRadius: 999,
                        background: 'var(--brand)',
                        color: 'var(--brand-ink)',
                        lineHeight: '13px',
                      }}
                    >
                      {badge}
                    </span>
                  )}
                </div>
                <span>{tab.short}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

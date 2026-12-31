/**
 * ============================================
 * RutaQuilla - Sidebar v4 (Señalética Editorial)
 * ============================================
 *
 * Panel lateral con 4 tabs:
 * - Navegar: Planificador origen→destino estilo itinerario
 * - Rutas: Catálogo agrupado por empresa con placas de bus y ficha técnica
 * - Favoritos: Acceso rápido a rutas guardadas
 * - Capturar: Telemetría GPS para crowdsourcing
 */

import { useState, useEffect, useMemo } from 'react';
import { motion as Motion } from 'motion/react';
import {
  Route,
  Navigation,
  MapPin,
  Bus,
  ChevronRight,
  ChevronDown,
  Crown,
  Download,
  Eye,
  EyeOff,
  Zap,
  Star,
  Clock,
  X,
  Search,
  Loader2,
  ArrowLeftRight,
  ArrowRight,
  RotateCcw,
  Radio,
  Crosshair,
  GitMerge,
  AlertTriangle,
  Flag,
  RefreshCw,
  HelpCircle,
  Heart,
  CheckCircle2,
  MessageCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { mapsAPI, routesAPI } from '../services/api';
import { SESSION_CLEARED_EVENT } from '../utils/sessionCleanup';
import { getOfflinePackMeta, saveOfflinePack } from '../utils/offlineVault';
import OperatorBadge from './OperatorBadge';
import BusPhotoThumb from './BusPhotoThumb';
import { getOperatorBrand, getLiveryBackground } from '../utils/operatorBrand';
import { getRouteLength } from '../utils/geoUtils';
import { safeColor } from '../utils/sanitize';
import { isNativeApp, isAndroidPlatform, isIOSBrowser, isStandalonePWA } from '../utils/platform';
import { DEFAULT_APK_DOWNLOAD_URL } from '../config/appVersion';
import { getTodayBarranquillaFare, getEffectiveRouteFare, formatCop } from '../utils/colombiaFare';
import RouteNavigator from './RouteNavigator';
import { ParaderoEmptySvg } from './BarranquillaIllustrations';

function ScheduleRow({ label, block }) {
  if (block === null || block === undefined) {
    return (
      <div className="flex items-center justify-between text-[11px] py-1">
        <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{label}</span>
        <span style={{ color: 'var(--text-muted)' }}>Sin información</span>
      </div>
    );
  }
  if (block.opera === false) {
    return (
      <div className="flex items-center justify-between text-[11px] py-1">
        <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{label}</span>
        <span className="font-mono" style={{ color: 'var(--carnaval)', fontWeight: 600 }}>No opera</span>
      </div>
    );
  }
  const timeRange =
    block.primera_salida && block.ultima_salida
      ? `${block.primera_salida} – ${block.ultima_salida}`
      : 'Servicio activo';
  const freq = block.frecuencia_minutos;
  const freqParts = [];
  if (freq?.pico != null) freqParts.push(`pico ${freq.pico}m`);
  if (freq?.valle != null && freq.valle !== freq?.pico) freqParts.push(`valle ${freq.valle}m`);

  return (
    <div className="flex items-start justify-between gap-2 text-[11px] py-1">
      <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{label}</span>
      <div className="flex flex-col items-end leading-tight tabular-nums text-right">
        <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{timeRange}</span>
        {freqParts.length > 0 && (
          <span className="text-[10px]" style={{ color: 'var(--caribe)', fontWeight: 500 }}>
            {freqParts.join(' · ')}
          </span>
        )}
      </div>
    </div>
  );
}

function getRouteDisplay(route) {
  const hasCode = Boolean(route?.codigo);
  const nameDiffersFromCode = Boolean(route?.nombre && route.nombre !== route?.codigo);
  const title = nameDiffersFromCode
    ? route.nombre
    : route?.descripcion || route?.operador || route?.nombre || 'Ruta';
  const showSubtitle =
    Boolean(route?.descripcion) &&
    route.descripcion !== title &&
    route.descripcion !== route?.nombre;
  const km = Number(route?.distanciaKm) || getRouteLength(route?.ida?.trazado?.coordinates);
  const peakMin = route?.horarios?.lunes_a_viernes?.frecuencia_minutos?.pico;
  const hasReturn = Boolean(route?.tieneRegreso || route?.regreso?.trazado?.coordinates?.length > 1);
  return { hasCode, title, showSubtitle, km, peakMin, hasReturn };
}

function RoutePassCard({
  route,
  isSelected,
  isLoading,
  isFav,
  isAffected,
  showOperator = false,
  onSelect,
  onToggleFavorite,
  onZoomBusPhoto,
}) {
  const routeColor = safeColor(route?.color, '#FFC21A');
  const { hasCode, title, showSubtitle, km, peakMin, hasReturn } = getRouteDisplay(route);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect?.(route)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.(route);
        }
      }}
      className={`route-pass-card${isSelected ? ' active' : ''}`}
      style={{ '--route-color': routeColor }}
    >
      <div className="flex items-start gap-2.5">
        <BusPhotoThumb
          route={route}
          size="xs"
          onZoom={onZoomBusPhoto}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            {hasCode && (
              <span className="transit-code flex-shrink-0">{route.codigo}</span>
            )}
            <span
              className="font-display text-[13px] font-bold truncate block"
              style={{ color: 'var(--text-primary)' }}
              title={title}
            >
              {title}
            </span>
          </div>

          {(showSubtitle || (showOperator && title !== route.operador)) && (
            <div className="flex items-center gap-1.5 mt-1 min-w-0 flex-wrap">
              {showOperator && title !== route.operador && (
                <OperatorBadge
                  company={route.operador}
                  fallbackColor={route.color}
                  size="xs"
                  maxWidth={170}
                />
              )}
              {showSubtitle && (
                <span
                  className="text-[11px] truncate min-w-0"
                  style={{ color: 'var(--text-secondary)' }}
                  title={route.descripcion}
                >
                  {route.descripcion}
                </span>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
            {route.sistema === 'masivo' && (
              <span
                className="font-mono text-[9.5px] px-1.5 py-0.5 rounded font-semibold uppercase"
                style={{
                  background: 'var(--caribe-soft)',
                  color: 'var(--caribe)',
                  border: '1px solid color-mix(in srgb, var(--caribe) 28%, transparent)',
                }}
              >
                Transmetro
              </span>
            )}
            {route.esIntermunicipal && (
              <span
                className="font-mono text-[9.5px] px-1.5 py-0.5 rounded font-semibold uppercase"
                style={{
                  background: 'var(--brand-soft)',
                  color: 'var(--brand)',
                  border: '1px solid color-mix(in srgb, var(--brand) 34%, transparent)',
                }}
              >
                Intermunicipal
              </span>
            )}
            {route.type === 'community' && (
              <span className="badge badge-community" style={{ fontSize: '9px', padding: '1px 6px' }}>
                Comunidad
              </span>
            )}
            {km > 0 && (
              <span
                className="inline-flex items-center text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded"
                style={{
                  background: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-color)',
                }}
              >
                {km.toFixed(1)} km
              </span>
            )}
            {route.distance != null && (
              <span
                className="inline-flex items-center gap-0.5 text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded"
                style={{
                  background: 'var(--caribe-soft)',
                  color: 'var(--caribe)',
                  border: '1px solid color-mix(in srgb, var(--caribe) 28%, transparent)',
                }}
              >
                <Crosshair size={9} />
                a {route.distance} m
              </span>
            )}
            <span
              className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-medium"
              style={{
                background: 'var(--bg-surface)',
                color: 'var(--text-muted)',
                border: '1px solid var(--border-color)',
              }}
            >
              {hasReturn ? <ArrowLeftRight size={9} /> : <ArrowRight size={9} />}
              {hasReturn ? 'Ida y reg.' : 'Lineal'}
            </span>
            {peakMin != null && (
              <span
                className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded font-semibold tabular-nums"
                style={{
                  background: 'var(--mangle-soft)',
                  color: 'var(--mangle)',
                  border: '1px solid color-mix(in srgb, var(--mangle) 28%, transparent)',
                }}
              >
                <Zap size={9} />
                {peakMin}m
              </span>
            )}
            {isAffected && (
              <span
                className="inline-flex items-center gap-1 font-mono text-[9.5px] px-1.5 py-0.5 rounded font-bold uppercase"
                style={{
                  background: 'var(--carnaval-soft)',
                  color: 'var(--carnaval)',
                  border: '1px solid color-mix(in srgb, var(--carnaval) 32%, transparent)',
                }}
              >
                <AlertTriangle size={9} /> Reporte
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0 pt-0.5">
          {isLoading && <Loader2 size={14} className="animate-spin" color="var(--brand)" />}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite?.(route._id);
            }}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: 4,
              display: 'flex',
              transition: 'transform 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.15)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
            }}
            title={isFav ? 'Quitar de favoritos' : 'Agregar a favoritos'}
            aria-label={isFav ? 'Quitar de favoritos' : 'Agregar a favoritos'}
          >
            <Star
              size={14}
              fill={isFav ? 'var(--brand)' : 'none'}
              color={isFav ? 'var(--brand)' : 'var(--text-muted)'}
            />
          </button>
          <ChevronRight size={13} style={{ color: 'var(--text-muted)' }} />
        </div>
      </div>
    </div>
  );
}

function SelectedRouteFicha({
  route,
  isLoading,
  isFav,
  onToggleFavorite,
  onReportRouteChange,
  onClose,
  onFocusStop,
  activeOfficialVariant,
  onSelectOfficialVariant,
  onZoomBusPhoto,
  commentCount = 0,
  onOpenComments,
}) {
  const [showStopsList, setShowStopsList] = useState(false);
  const [stopDirFilter, setStopDirFilter] = useState('all');
  const [showAllZones, setShowAllZones] = useState(false);

  if (!route) return null;

  const routeColor = safeColor(route.color, '#FFC21A');
  const { hasCode, title, showSubtitle, km, hasReturn } = getRouteDisplay(route);
  const officialVariants = Array.isArray(route.variantesOficiales) ? route.variantesOficiales : [];
  const hasOfficialStops = Array.isArray(route.paradasOficiales) && route.paradasOficiales.length > 0;
  const selectedVariantObj =
    officialVariants.length > 1
      ? officialVariants.find((v) => v.nombre === activeOfficialVariant) || officialVariants[0]
      : null;
  const stops = selectedVariantObj
    ? selectedVariantObj.paradas
    : hasOfficialStops
    ? route.paradasOficiales
    : Array.isArray(route.paradas)
    ? route.paradas
    : [];
  const isOfficialStops = Boolean(selectedVariantObj || hasOfficialStops);
  const hasIdaStops = !isOfficialStops && stops.some((p) => p.sentido !== 'regreso');
  const hasRegStops = !isOfficialStops && stops.some((p) => p.sentido === 'regreso');
  const filteredStops = isOfficialStops
    ? stops
    : stops.filter((p) => {
        if (stopDirFilter === 'all') return true;
        const dir = p.sentido === 'regreso' ? 'regreso' : 'ida';
        return dir === stopDirFilter;
      });
  const zones = Array.isArray(route.barriosCubiertos) ? route.barriosCubiertos : [];
  const visibleZones = showAllZones ? zones : zones.slice(0, 8);

  return (
    <div
      className="mx-3 mt-3 rq-card overflow-hidden animate-fade-in"
      style={{
        '--route-color': routeColor,
        borderColor: `color-mix(in srgb, ${routeColor} 55%, var(--border-color))`,
        boxShadow: 'var(--shadow-md)',
      }}
    >
      <div style={{ height: 3, background: routeColor }} />

      <div className="p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
              {hasCode && <span className="transit-code">{route.codigo}</span>}
              <span
                className="font-mono text-[9.5px] px-2 py-0.5 rounded font-semibold uppercase"
                style={{
                  background:
                    route.sistema === 'masivo'
                      ? 'var(--caribe-soft)'
                      : route.esIntermunicipal
                      ? 'var(--brand-soft)'
                      : 'var(--bg-surface)',
                  color:
                    route.sistema === 'masivo'
                      ? 'var(--caribe)'
                      : route.esIntermunicipal
                      ? 'var(--brand)'
                      : 'var(--text-secondary)',
                  border: '1px solid var(--border-color)',
                }}
              >
                {route.sistema === 'masivo'
                  ? 'Transmetro'
                  : route.esIntermunicipal
                  ? 'Intermunicipal'
                  : 'Bus Urbano'}
              </span>
            </div>

            <h4 className="font-display text-[15px] font-bold leading-snug m-0" style={{ color: 'var(--text-primary)' }}>
              {title}
            </h4>

            {showSubtitle && (
              <p className="text-[11.5px] mt-0.5 mb-0" style={{ color: 'var(--text-secondary)' }}>
                {route.descripcion}
              </p>
            )}

            {route.operador && title !== route.operador && (
              <div className="mt-1.5">
                <OperatorBadge
                  company={route.operador}
                  fallbackColor={routeColor}
                  size="sm"
                  maxWidth={220}
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite?.(route._id)}
              aria-label={isFav ? 'Quitar de favoritos' : 'Agregar a favoritos'}
              title={isFav ? 'Quitar de favoritos' : 'Guardar en favoritos'}
              className="rq-icon-btn"
              style={{
                width: 28,
                height: 28,
                borderColor: isFav ? 'color-mix(in srgb, var(--brand) 50%, var(--border-color))' : undefined,
              }}
            >
              <Star
                size={14}
                fill={isFav ? 'var(--brand)' : 'none'}
                color={isFav ? 'var(--brand)' : 'var(--text-secondary)'}
              />
            </button>
            <button
              type="button"
              onClick={() => onClose?.()}
              aria-label="Cerrar ficha de ruta"
              title="Cerrar ruta"
              className="rq-icon-btn"
              style={{ width: 28, height: 28 }}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Foto / librea del bus en ficha técnica */}
        <div className="mt-2.5">
          <BusPhotoThumb
            route={route}
            size="hero"
            eager={true}
            onZoom={onZoomBusPhoto}
          />
        </div>

        {/* Matriz 3 datos clave */}
        <div
          className="grid grid-cols-3 gap-1.5 mt-3 p-2 rounded-lg"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
        >
          <div className="text-center">
            <div className="rq-section-label">Distancia</div>
            <div className="text-[12px] font-bold tabular-nums mt-0.5" style={{ color: 'var(--text-primary)' }}>
              {km > 0 ? `${km.toFixed(1)} km` : '—'}
            </div>
          </div>
          <div className="text-center" style={{ borderLeft: '1px solid var(--border-color)', borderRight: '1px solid var(--border-color)' }}>
            <div className="rq-section-label">Trazado</div>
            <div className="text-[11.5px] font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>
              {hasReturn ? 'Ida y reg.' : 'Lineal'}
            </div>
          </div>
          <div className="text-center">
            <div className="rq-section-label">Pasaje hoy</div>
            <div className="text-[12px] font-bold tabular-nums mt-0.5" style={{ color: 'var(--brand)' }}>
              {formatCop(getEffectiveRouteFare(route))}
            </div>
            <div className="text-[9.5px] font-mono" style={{ color: 'var(--text-muted)' }}>
              {getTodayBarranquillaFare().shortLabel}
            </div>
          </div>
        </div>

        {/* Horarios */}
        <div className="mt-2.5 pt-2.5" style={{ borderTop: '1px solid var(--border-color)' }}>
          <div className="flex items-center gap-1.5 mb-1">
            <Clock size={11} color="var(--brand)" />
            <span className="rq-section-label">Horarios y frecuencias</span>
          </div>
          {route.horarios ? (
            <div>
              <ScheduleRow label="Lun – Vie" block={route.horarios.lunes_a_viernes} />
              <ScheduleRow label="Sábado" block={route.horarios.sabado} />
              <ScheduleRow label="Dom / Fest" block={route.horarios.domingo_y_festivos} />
              <p className="text-[10px] m-0 mt-1.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
                Frecuencia referencial según horarios recopilados; no es tiempo real y puede variar por tráfico o despacho.
              </p>
            </div>
          ) : (
            <p className="text-[11px] m-0 py-0.5" style={{ color: 'var(--text-muted)' }}>
              Sin información de horarios
            </p>
          )}
        </div>

        {/* Métodos de pago */}
        <div
          className="mt-2.5 pt-2.5 flex items-center justify-between gap-2 flex-wrap"
          style={{ borderTop: '1px solid var(--border-color)' }}
        >
          <span className="rq-section-label">Medios de pago</span>
          <div className="flex items-center gap-1 flex-wrap">
            {(route.metodosPago?.length ? route.metodosPago : ['Efectivo']).map((m) => (
              <span
                key={m}
                className="text-[10px] px-2 py-0.5 rounded font-medium"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-secondary)',
                }}
              >
                {m}
              </span>
            ))}
          </div>
        </div>

        {/* Paradas interactivas */}
        {(stops.length > 0 || (route.tieneParadas && isLoading)) && (
          <div className="mt-2.5 pt-2.5" style={{ borderTop: '1px solid var(--border-color)' }}>
            {stops.length > 0 ? (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold px-2 py-1 rounded-md"
                    style={{
                      background: isOfficialStops ? 'var(--caribe-soft)' : 'var(--mangle-soft)',
                      color: isOfficialStops ? 'var(--caribe)' : 'var(--mangle)',
                      border: `1px solid color-mix(in srgb, ${isOfficialStops ? 'var(--caribe)' : 'var(--mangle)'} 28%, transparent)`,
                    }}
                  >
                    <MapPin size={11} />
                    <span className="tabular-nums">
                      {stops.length} {isOfficialStops ? 'paraderos oficiales' : 'paradas nombradas'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowStopsList((v) => !v)}
                    className="rq-chip"
                  >
                    <span>{showStopsList ? 'Ocultar lista' : 'Ver paradas'}</span>
                    <ChevronDown
                      size={12}
                      style={{
                        transform: showStopsList ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.18s ease',
                      }}
                    />
                  </button>
                </div>

                {showStopsList && (
                  <div className="mt-2 space-y-1.5 animate-fade-in">
                    {officialVariants.length > 1 && (
                      <div className="flex items-center gap-1 flex-wrap">
                        {officialVariants.map((variant) => {
                          const activeVar = (selectedVariantObj?.nombre || officialVariants[0].nombre) === variant.nombre;
                          const shortLabel = variant.nombre.replace(/^A5-3\s+/i, '').trim() || variant.nombre;
                          return (
                            <button
                              key={variant.nombre}
                              type="button"
                              onClick={() => onSelectOfficialVariant?.(variant.nombre)}
                              className={`rq-chip${activeVar ? ' active' : ''}`}
                              style={{ padding: '3px 8px', fontSize: 10 }}
                            >
                              {shortLabel} ({variant.paradas.length})
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {hasIdaStops && hasRegStops && (
                      <div className="flex items-center gap-1">
                        {[
                          { id: 'all', label: 'Todas' },
                          { id: 'ida', label: 'Ida' },
                          { id: 'regreso', label: 'Regreso' },
                        ].map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => setStopDirFilter(d.id)}
                            className={`rq-chip${stopDirFilter === d.id ? ' active' : ''}`}
                            style={{ padding: '3px 8px', fontSize: 10 }}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    )}

                    <div
                      className="max-h-44 overflow-y-auto space-y-1 p-1.5 rounded-lg"
                      style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                    >
                      {filteredStops.map((stop, idx) => {
                        const isReg = stop.sentido === 'regreso';
                        const dotColor = isOfficialStops
                          ? 'var(--caribe)'
                          : isReg
                          ? 'var(--carnaval)'
                          : 'var(--mangle)';
                        return (
                          <button
                            key={`${stop.sentido || 'of'}-${stop.orden}-${idx}`}
                            type="button"
                            onClick={() => onFocusStop?.(stop)}
                            className="w-full flex items-center gap-2 text-left px-2 py-1.5 rounded-md cursor-pointer transition-colors"
                            style={{ background: 'transparent', border: 'none' }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = 'var(--bg-card)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'transparent';
                            }}
                            title="Centrar mapa en esta parada"
                          >
                            <span
                              className="w-2 h-2 rounded-full flex-shrink-0"
                              style={{ background: dotColor }}
                            />
                            <span
                              className="text-[10px] font-bold tabular-nums flex-shrink-0"
                              style={{ color: 'var(--text-muted)', minWidth: 24 }}
                            >
                              #{stop.orden || idx + 1}
                            </span>
                            <span className="text-[11.5px] flex-1 truncate" style={{ color: 'var(--text-primary)' }}>
                              {stop.nombre}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {isOfficialStops && (
                      <p className="text-[10px] m-0 px-0.5" style={{ color: 'var(--text-muted)' }}>
                        Secuencia oficial de paraderos
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                <Loader2 size={11} className="animate-spin" color="var(--brand)" />
                <span>Cargando paradas en el mapa...</span>
              </div>
            )}
          </div>
        )}

        {/* Zonas / Barrios */}
        {zones.length > 0 && (
          <div className="mt-2.5 pt-2.5" style={{ borderTop: '1px solid var(--border-color)' }}>
            <div className="rq-section-label mb-1.5">Zonas cubiertas</div>
            <div className="flex flex-wrap gap-1">
              {visibleZones.map((zone, i) => (
                <span
                  key={`${zone}-${i}`}
                  className="text-[10.5px] px-2 py-0.5 rounded"
                  style={{
                    background: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  {zone}
                </span>
              ))}
              {zones.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAllZones((v) => !v)}
                  className="rq-chip"
                  style={{ padding: '2px 8px', fontSize: 10 }}
                >
                  {showAllZones ? 'Ver menos' : `+${zones.length - 8} más`}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Comentarios y reporte de cambio o desvío */}
        <div className="mt-2.5 pt-2.5 space-y-1.5" style={{ borderTop: '1px solid var(--border-color)' }}>
          <button
            type="button"
            onClick={() => onOpenComments?.(route)}
            className="rq-pressable w-full flex items-center justify-between gap-2 text-[11.5px] font-semibold rounded-lg cursor-pointer"
            style={{
              padding: '7px 10px',
              background: 'var(--bg-surface)',
              border: '1px solid color-mix(in srgb, var(--caribe) 32%, var(--border-color))',
              color: 'var(--text-primary)',
            }}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <MessageCircle size={13} color="var(--caribe)" className="flex-shrink-0" />
              <span className="truncate">Comentarios de esta ruta</span>
              <span className="inline-flex items-center gap-0.5 flex-shrink-0" aria-hidden="true">
                <span style={{ width: 5, height: 5, borderRadius: 999, background: '#3B8BF0' }} />
                <span style={{ width: 5, height: 5, borderRadius: 999, background: '#E5484D' }} />
                <span style={{ width: 5, height: 5, borderRadius: 999, background: '#FFC21A' }} />
              </span>
            </span>
            {commentCount > 0 && (
              <span
                className="font-mono text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-full flex-shrink-0"
                style={{
                  background: 'var(--caribe-soft)',
                  color: 'var(--caribe)',
                  border: '1px solid color-mix(in srgb, var(--caribe) 28%, transparent)',
                  lineHeight: 1.1,
                }}
              >
                {commentCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onReportRouteChange?.(route)}
            className="rq-btn-ghost w-full text-[11.5px]"
            style={{ padding: '7px 10px', justifyContent: 'center' }}
          >
            <Flag size={12} color="var(--brand)" />
            <span>Reportar cambio o desvío en esta ruta</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Sidebar({
  routes,
  isOpen,
  onRouteSelect,
  selectedRoute,
  loadingRouteId = null,
  onClearSelectedRoute,
  onFocusStop,
  activeOfficialVariant = null,
  onSelectOfficialVariant,
  onReportRouteChange,
  userPosition = null,
  onRequestGPS,
  transmetroStops = [],
  loadingTransmetroStops = false,
  onEnsureTransmetroStops,
  showTransmetroStops = false,
  onToggleTransmetroStops,
  onFocusTransmetroStop,
  onSelectRouteByCode,
  onToggleLayer,
  layerVisibility,
  onStartCapture,
  isCapturing,
  // Navigation props
  onNavigate,
  onClearNavigation,
  navigationResetTrigger = 0,
  navigationResult,
  isNavigating,
  selectedOptionIdx,
  onSelectOptionIdx,
  onSetOriginFromMap,
  onSetDestinationFromMap,
  pinMode,
  onPinModeChange,
  onPreviewOriginChange,
  onPreviewDestinationChange,
  activeReports = [],
  onDownloadAndroid,
  onInstallIOS,
  onOpenFaq,
  onOpenDonation,
  donationEnabled = true,
  requestedTab = null,
  onZoomBusPhoto,
  routeCommentCounts = {},
  onOpenRouteComments,
}) {
  const { isPremium, isAuthenticated } = useAuth();
  const [filterType, setFilterType] = useState('all');
  const [filterCompany, setFilterCompany] = useState('all');
  const [activeTab, setActiveTab] = useState('navigate');
  const [searchText, setSearchText] = useState('');
  const [expandedCompany, setExpandedCompany] = useState(null);
  const [showPremiumInfo, setShowPremiumInfo] = useState(false);
  const [offlinePackMeta, setOfflinePackMeta] = useState(() =>
    isAndroidPlatform() ? getOfflinePackMeta() : null
  );
  const [downloadingOffline, setDownloadingOffline] = useState(false);
  const [offlineError, setOfflineError] = useState('');

  // ---- Modos de exploración en tab Rutas (Catálogo | Cerca de mí | Paraderos TM) ----
  const [routeListMode, setRouteListMode] = useState('catalog'); // 'catalog' | 'nearby' | 'stops'
  const [nearbyRadius, setNearbyRadius] = useState(500);
  const [nearbyRoutes, setNearbyRoutes] = useState([]);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [nearbyError, setNearbyError] = useState('');
  const [stopsLimit, setStopsLimit] = useState(40);

  const affectedRouteIds = useMemo(
    () => new Set(activeReports.map((r) => r.routeId).filter(Boolean)),
    [activeReports]
  );

  const activeRouteCodes = useMemo(
    () => new Set(routes.flatMap((r) => [r.codigo, r.nombre].filter(Boolean))),
    [routes]
  );

  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('rutaquilla_favorites') || '[]');
    } catch {
      return [];
    }
  });

  const toggleFavorite = (routeId) => {
    setFavorites((prev) => {
      const next = prev.includes(routeId)
        ? prev.filter((id) => id !== routeId)
        : [...prev, routeId];
      localStorage.setItem('rutaquilla_favorites', JSON.stringify(next));
      return next;
    });
  };

  const isFavorite = (routeId) => favorites.includes(routeId);

  useEffect(() => {
    const handleSessionCleared = () => {
      setFavorites([]);
      setSearchText('');
      setShowPremiumInfo(false);
    };
    window.addEventListener(SESSION_CLEARED_EVENT, handleSessionCleared);
    return () => window.removeEventListener(SESSION_CLEARED_EVENT, handleSessionCleared);
  }, []);

  useEffect(() => {
    if (onSetOriginFromMap || onSetDestinationFromMap) {
      setActiveTab('navigate');
    }
  }, [onSetOriginFromMap, onSetDestinationFromMap]);

  useEffect(() => {
    if (requestedTab?.tab) {
      setActiveTab(requestedTab.tab);
      if (requestedTab.tab === 'routes') {
        if (typeof requestedTab.company === 'string') {
          setRouteListMode('catalog');
          setFilterType('all');
          setFilterCompany(requestedTab.company);
          setExpandedCompany(requestedTab.company !== 'all' ? requestedTab.company : null);
        }
        if (typeof requestedTab.query === 'string') {
          setSearchText(requestedTab.query);
        }
      }
    }
  }, [requestedTab]);

  const layerVisibleRoutes = useMemo(
    () =>
      routes.filter((route) => {
        const routeType = route.type || 'official';
        if (routeType === 'official' && layerVisibility?.official === false) return false;
        if (routeType === 'community' && layerVisibility?.community === false) return false;
        return true;
      }),
    [routes, layerVisibility]
  );

  const systemCounts = useMemo(
    () => ({
      all: layerVisibleRoutes.length,
      masivo: layerVisibleRoutes.filter((r) => r.sistema === 'masivo').length,
      urbano: layerVisibleRoutes.filter(
        (r) => (r.sistema || 'urbano') === 'urbano' && !r.esIntermunicipal
      ).length,
      intermunicipal: layerVisibleRoutes.filter((r) => Boolean(r.esIntermunicipal)).length,
    }),
    [layerVisibleRoutes]
  );

  const filteredRoutes = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return layerVisibleRoutes.filter((route) => {
      if (filterType === 'masivo' && route.sistema !== 'masivo') return false;
      if (filterType === 'urbano' && ((route.sistema || 'urbano') !== 'urbano' || route.esIntermunicipal)) {
        return false;
      }
      if (filterType === 'intermunicipal' && !route.esIntermunicipal) return false;
      if (filterCompany !== 'all' && (route.operador || route.company) !== filterCompany) return false;
      if (q) {
        const n = (route.nombre || route.name || '').toLowerCase();
        const cod = (route.codigo || '').toLowerCase();
        const desc = (route.descripcion || '').toLowerCase();
        const c = (route.operador || route.company || '').toLowerCase();
        const zonas = (route.barriosCubiertos || []).join(' ').toLowerCase();
        return n.includes(q) || cod.includes(q) || desc.includes(q) || c.includes(q) || zonas.includes(q);
      }
      return true;
    });
  }, [layerVisibleRoutes, filterType, filterCompany, searchText]);

  const companies = useMemo(() => {
    const unique = [...new Set(routes.map((r) => r.operador || r.company).filter(Boolean))];
    return unique.sort((a, b) => {
      if (a === 'Transmetro') return -1;
      if (b === 'Transmetro') return 1;
      return a.localeCompare(b, 'es');
    });
  }, [routes]);

  const groupedOperators = useMemo(() => {
    const grouped = new Map();
    for (const route of filteredRoutes) {
      const co = route.operador || 'Otra';
      if (!grouped.has(co)) grouped.set(co, []);
      grouped.get(co).push(route);
    }
    return [...grouped.entries()].sort(([a], [b]) => {
      if (a === 'Transmetro') return -1;
      if (b === 'Transmetro') return 1;
      return a.localeCompare(b, 'es');
    });
  }, [filteredRoutes]);

  const hasActiveFilters = filterType !== 'all' || filterCompany !== 'all' || searchText.trim().length > 0;
  const forceExpandAll = searchText.trim().length > 0 || filterCompany !== 'all';

  const handleResetFilters = () => {
    setFilterType('all');
    setFilterCompany('all');
    setSearchText('');
  };

  const fetchNearby = async (radiusToUse = nearbyRadius) => {
    setLoadingNearby(true);
    setNearbyError('');
    try {
      let pos = userPosition;
      if (!pos && onRequestGPS) {
        pos = await onRequestGPS();
      }
      if (!pos) {
        setNearbyRoutes([]);
        setNearbyError('Activa o autoriza tu ubicación GPS para ver rutas cercanas.');
        return;
      }
      const res = await routesAPI.getNearby(pos.lat, pos.lng, radiusToUse, {
        limit: 25,
        includeGeometry: false,
      });
      setNearbyRoutes(res.data || []);
    } catch (err) {
      console.error('Error buscando rutas cercanas:', err);
      setNearbyError('No pudimos consultar las rutas cercanas. Intenta nuevamente.');
    } finally {
      setLoadingNearby(false);
    }
  };

  const handleToggleNearbyMode = () => {
    if (routeListMode === 'nearby') {
      setRouteListMode('catalog');
      return;
    }
    setRouteListMode('nearby');
    fetchNearby(nearbyRadius);
  };

  const handleToggleStopsMode = () => {
    if (routeListMode === 'stops') {
      setRouteListMode('catalog');
      return;
    }
    setRouteListMode('stops');
    setStopsLimit(40);
    onEnsureTransmetroStops?.();
  };

  const filteredTransmetroStops = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return transmetroStops;
    return transmetroStops.filter((stop) => {
      if ((stop.nombre || '').toLowerCase().includes(q)) return true;
      return (stop.rutas || []).some(
        (r) =>
          (r.codigo || '').toLowerCase().includes(q) ||
          (r.rutaOficial || '').toLowerCase().includes(q)
      );
    });
  }, [transmetroStops, searchText]);

  const handleUpgrade = () => {
    setShowPremiumInfo((prev) => !prev);
  };

  const handleDownloadOffline = async () => {
    if (!isAndroidPlatform() || downloadingOffline || offlinePackMeta) return;
    setDownloadingOffline(true);
    setOfflineError('');
    try {
      const res = await mapsAPI.fetchAndroidOfflinePack();
      if (!res?.data) {
        throw new Error('Respuesta inválida del servidor.');
      }
      const meta = await saveOfflinePack(res.data);
      setOfflinePackMeta(meta);
    } catch (err) {
      console.error('Error guardando mapa offline:', err);
      setOfflineError(err?.message || 'No se pudo guardar el mapa offline.');
    } finally {
      setDownloadingOffline(false);
    }
  };

  return (
    <aside
      style={{
        position: 'fixed',
        top: 'var(--header-total)',
        left: 0,
        bottom: 0,
        zIndex: 1050,
        width: '88vw',
        maxWidth: '22.5rem',
        paddingLeft: 'var(--safe-left)',
        overflow: 'hidden',
        transition: 'transform 0.25s cubic-bezier(0.2, 0, 0, 1)',
        transform: isOpen ? 'translateX(0)' : 'translateX(-100%)',
        borderRight: '1px solid var(--border-color)',
        background: 'var(--bg-surface)',
        boxShadow: isOpen ? 'var(--shadow-lg)' : 'none',
      }}
    >
      <div
        className="h-full flex flex-col"
        style={{
          paddingBottom:
            onOpenFaq || (donationEnabled && onOpenDonation) ? 0 : 'var(--safe-bottom)',
        }}
      >
        {/* Tabs — Riel editorial con indicador sólido */}
        <div
          style={{
            padding: '10px 10px 8px',
            borderBottom: '1px solid var(--border-color)',
            background: 'var(--bg-surface)',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 4,
              padding: 3,
              borderRadius: 10,
              background: 'var(--bg-dark)',
              border: '1px solid var(--border-color)',
            }}
          >
            {[
              { id: 'navigate', icon: Navigation, label: 'Navegar' },
              { id: 'routes', icon: Route, label: 'Rutas' },
              { id: 'favorites', icon: Star, label: 'Favoritos', badge: favorites.length },
              { id: 'capture', icon: Radio, label: 'Capturar' },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  id={`tab-${tab.id}`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 3,
                    padding: '8px 4px 7px',
                    borderRadius: 7,
                    border: '1px solid transparent',
                    cursor: 'pointer',
                    position: 'relative',
                    background: 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    transition: 'color 0.15s ease',
                  }}
                >
                  {active && (
                    <Motion.span
                      layoutId="rq-sidebar-tab-bg"
                      transition={{ type: 'spring', stiffness: 410, damping: 23, mass: 0.85 }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 7,
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        zIndex: 0,
                      }}
                    />
                  )}
                  <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <tab.icon
                      size={15}
                      color={active ? 'var(--brand)' : 'var(--text-muted)'}
                    />
                    {tab.badge > 0 && (
                      <span
                        className="tabular-nums"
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
                        {tab.badge}
                      </span>
                    )}
                  </div>
                  <span
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      fontSize: 10,
                      fontWeight: active ? 700 : 500,
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                      lineHeight: 1,
                    }}
                  >
                    {tab.label}
                  </span>
                  {active && (
                    <Motion.span
                      layoutId="rq-sidebar-tab-bar"
                      transition={{ type: 'spring', stiffness: 410, damping: 23, mass: 0.85 }}
                      style={{
                        position: 'absolute',
                        bottom: 1,
                        width: 20,
                        height: 2.5,
                        borderRadius: 999,
                        background: 'var(--brand)',
                        zIndex: 2,
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-y-auto">
          <Motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
          {/* ---- Tab: Navegar ---- */}
          {activeTab === 'navigate' && (
            <RouteNavigator
              onNavigate={onNavigate}
              onClear={onClearNavigation}
              resetTrigger={navigationResetTrigger}
              navigationResult={navigationResult}
              isNavigating={isNavigating}
              onSetOriginFromMap={onSetOriginFromMap}
              onSetDestinationFromMap={onSetDestinationFromMap}
              pinMode={pinMode}
              onPinModeChange={onPinModeChange}
              selectedOptionIdx={selectedOptionIdx}
              onSelectOptionIdx={onSelectOptionIdx}
              onPreviewOriginChange={onPreviewOriginChange}
              onPreviewDestinationChange={onPreviewDestinationChange}
              onZoomBusPhoto={onZoomBusPhoto}
            />
          )}

          {/* ---- Tab: Rutas ---- */}
          {activeTab === 'routes' && (
            <div>
              <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-color)' }}>
                {/* Live summary */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11.5px] font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                      {filteredRoutes.length} {filteredRoutes.length === 1 ? 'ruta' : 'rutas'}
                    </span>
                    <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      · {groupedOperators.length} {groupedOperators.length === 1 ? 'empresa' : 'empresas'}
                    </span>
                  </div>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="rq-chip"
                      style={{
                        padding: '3px 8px',
                        fontSize: 10.5,
                        color: 'var(--brand)',
                        borderColor: 'color-mix(in srgb, var(--brand) 38%, var(--border-color))',
                      }}
                    >
                      <RotateCcw size={10} />
                      Limpiar
                    </button>
                  )}
                </div>

                {/* Buscador */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 11px',
                    borderRadius: 8,
                    marginBottom: 10,
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <Search size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <input
                    type="text"
                    placeholder={
                      routeListMode === 'stops'
                        ? 'Buscar paradero o ruta Transmetro...'
                        : 'Buscar código, ruta, empresa o zona...'
                    }
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    className="flex-1 bg-transparent outline-none"
                    style={{ color: 'var(--text-primary)', fontSize: 12.5, minWidth: 0 }}
                  />
                  {searchText && (
                    <button
                      type="button"
                      onClick={() => setSearchText('')}
                      aria-label="Borrar búsqueda"
                      style={{
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 6,
                        width: 20,
                        height: 20,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>

                {/* Banner compacto de tarifa vigente hoy */}
                {(() => {
                  const todayFare = getTodayBarranquillaFare();
                  return (
                    <div
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg mb-2"
                      style={{
                        background: todayFare.isSundayOrHoliday ? 'var(--brand-soft)' : 'var(--bg-card)',
                        border: `1px solid ${todayFare.isSundayOrHoliday ? 'color-mix(in srgb, var(--brand) 38%, var(--border-color))' : 'var(--border-color)'}`,
                      }}
                    >
                      <span className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                        Pasaje hoy · {todayFare.label}
                      </span>
                      <span className="font-mono text-[11.5px] font-bold tabular-nums" style={{ color: 'var(--brand)' }}>
                        {todayFare.formatted}
                      </span>
                    </div>
                  );
                })()}

                {/* Filtros por sistema */}
                <div style={{ display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' }}>
                  {[
                    { value: 'all', label: 'Todas', count: systemCounts.all },
                    { value: 'masivo', label: 'Transmetro', count: systemCounts.masivo },
                    { value: 'urbano', label: 'Urbano', count: systemCounts.urbano },
                    { value: 'intermunicipal', label: 'Intermunic.', count: systemCounts.intermunicipal },
                  ].map((opt) => {
                    const isActive = filterType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setFilterType(opt.value)}
                        className={`rq-chip${isActive ? ' active' : ''}`}
                        style={{ padding: '4px 9px', fontSize: 11 }}
                      >
                        <span>{opt.label}</span>
                        <span className="tabular-nums text-[9.5px] opacity-80" style={{ fontWeight: 700 }}>
                          {opt.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Selector de empresa */}
                {companies.length > 1 && (
                  <select
                    value={filterCompany}
                    onChange={(e) => setFilterCompany(e.target.value)}
                    aria-label="Filtrar por empresa operadora"
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 500,
                      outline: 'none',
                      marginBottom: 9,
                      background: 'var(--bg-card)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-color)',
                      cursor: 'pointer',
                    }}
                  >
                    <option value="all" style={{ background: 'var(--bg-card)', color: 'var(--text-primary)' }}>
                      Todas las empresas ({routes.length})
                    </option>
                    {companies.map((c) => (
                      <option
                        key={c}
                        value={c}
                        style={{ background: 'var(--bg-card)', color: 'var(--text-primary)' }}
                      >
                        {c} ({routes.filter((r) => (r.operador || r.company) === c).length})
                      </option>
                    ))}
                  </select>
                )}

                {/* Toggles Oficial / Comunidad */}
                <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                  <button
                    type="button"
                    onClick={() => onToggleLayer?.('official')}
                    className="rq-chip"
                    style={{
                      flex: 1,
                      justifyContent: 'center',
                      padding: '6px 8px',
                      background: layerVisibility?.official ? 'var(--mangle-soft)' : 'var(--bg-card)',
                      color: layerVisibility?.official ? 'var(--mangle)' : 'var(--text-muted)',
                      borderColor: layerVisibility?.official
                        ? 'color-mix(in srgb, var(--mangle) 35%, transparent)'
                        : 'var(--border-color)',
                    }}
                  >
                    {layerVisibility?.official ? <Eye size={12} /> : <EyeOff size={12} />}
                    Oficiales
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleLayer?.('community')}
                    className="rq-chip"
                    style={{
                      flex: 1,
                      justifyContent: 'center',
                      padding: '6px 8px',
                      background: layerVisibility?.community ? 'var(--caribe-soft)' : 'var(--bg-card)',
                      color: layerVisibility?.community ? 'var(--caribe)' : 'var(--text-muted)',
                      borderColor: layerVisibility?.community
                        ? 'color-mix(in srgb, var(--caribe) 35%, transparent)'
                        : 'var(--border-color)',
                    }}
                  >
                    {layerVisibility?.community ? <Eye size={12} /> : <EyeOff size={12} />}
                    Comunidad
                  </button>
                </div>

                {/* Modos rápidos: Cerca de mí + Paraderos Transmetro */}
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    id="nearby-routes-btn"
                    onClick={handleToggleNearbyMode}
                    className={`rq-chip${routeListMode === 'nearby' ? ' active' : ''}`}
                    style={{
                      flex: 1,
                      justifyContent: 'center',
                      padding: '6px 8px',
                    }}
                  >
                    <Crosshair size={12} />
                    <span>Cerca de mí</span>
                  </button>
                  <button
                    type="button"
                    id="transmetro-stops-tab-btn"
                    onClick={handleToggleStopsMode}
                    className="rq-chip"
                    style={{
                      flex: 1,
                      justifyContent: 'center',
                      padding: '6px 8px',
                      background: routeListMode === 'stops' ? 'var(--caribe-soft)' : 'var(--bg-card)',
                      color: routeListMode === 'stops' ? 'var(--caribe)' : 'var(--text-secondary)',
                      borderColor:
                        routeListMode === 'stops'
                          ? 'color-mix(in srgb, var(--caribe) 45%, transparent)'
                          : 'var(--border-color)',
                    }}
                  >
                    <MapPin size={12} />
                    <span>Paraderos TM</span>
                  </button>
                </div>
              </div>

              {/* Ficha de ruta seleccionada */}
              {selectedRoute && (
                <SelectedRouteFicha
                  key={selectedRoute._id}
                  route={selectedRoute}
                  isLoading={loadingRouteId === selectedRoute._id}
                  isFav={isFavorite(selectedRoute._id)}
                  onToggleFavorite={toggleFavorite}
                  onReportRouteChange={onReportRouteChange}
                  onClose={() => onClearSelectedRoute?.()}
                  onFocusStop={onFocusStop}
                  activeOfficialVariant={activeOfficialVariant}
                  onSelectOfficialVariant={onSelectOfficialVariant}
                  onZoomBusPhoto={onZoomBusPhoto}
                  commentCount={Number(routeCommentCounts?.[selectedRoute._id]) || 0}
                  onOpenComments={onOpenRouteComments}
                />
              )}

              {/* Vista condicional: Cerca de mí | Paraderos TM | Catálogo */}
              {routeListMode === 'nearby' ? (
                <div className="p-2.5 space-y-2 animate-fade-in">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-1">
                      {[300, 500, 1000].map((rad) => (
                        <button
                          key={rad}
                          type="button"
                          onClick={() => {
                            setNearbyRadius(rad);
                            fetchNearby(rad);
                          }}
                          className={`rq-chip${nearbyRadius === rad ? ' active' : ''}`}
                          style={{ padding: '3px 8px', fontSize: 10.5 }}
                        >
                          {rad >= 1000 ? '1 km' : `${rad} m`}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchNearby(nearbyRadius)}
                      className="rq-icon-btn"
                      style={{ width: 26, height: 26 }}
                      title="Actualizar ubicación"
                      aria-label="Actualizar rutas cercanas"
                    >
                      <RefreshCw size={12} className={loadingNearby ? 'animate-spin' : ''} />
                    </button>
                  </div>

                  {loadingNearby ? (
                    <div className="text-center py-8 px-4">
                      <Loader2 size={24} className="animate-spin mx-auto" color="var(--brand)" />
                      <p className="text-xs font-medium mt-2" style={{ color: 'var(--text-secondary)' }}>
                        Buscando rutas a menos de {nearbyRadius >= 1000 ? '1 km' : `${nearbyRadius} m`}...
                      </p>
                    </div>
                  ) : nearbyError ? (
                    <div className="rq-card p-4 text-center space-y-2">
                      <Crosshair size={22} style={{ color: 'var(--brand)', margin: '0 auto' }} />
                      <p className="text-xs m-0" style={{ color: 'var(--text-secondary)' }}>
                        {nearbyError}
                      </p>
                      <button
                        type="button"
                        onClick={() => fetchNearby(nearbyRadius)}
                        className="rq-btn-primary text-xs"
                        style={{ padding: '6px 12px', margin: '0 auto' }}
                      >
                        Reintentar GPS
                      </button>
                    </div>
                  ) : nearbyRoutes.length === 0 ? (
                    <div className="text-center py-4 px-3">
                      <ParaderoEmptySvg
                        title={`No hay rutas activas dentro de ${nearbyRadius >= 1000 ? '1 km' : `${nearbyRadius} m`}`}
                        subtitle="Amplía el radio o mueve el mapa a otra vía principal"
                      />
                      {nearbyRadius < 1000 && (
                        <button
                          type="button"
                          onClick={() => {
                            setNearbyRadius(1000);
                            fetchNearby(1000);
                          }}
                          className="rq-btn-ghost mt-1 text-xs"
                          style={{ padding: '5px 11px' }}
                        >
                          Ampliar a 1 km
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="rq-section-label px-1">
                        {nearbyRoutes.length} {nearbyRoutes.length === 1 ? 'ruta cercana' : 'rutas cercanas'}
                      </div>
                      {nearbyRoutes.map((route) => (
                        <RoutePassCard
                          key={route._id}
                          route={route}
                          isSelected={selectedRoute?._id === route._id}
                          isLoading={loadingRouteId === route._id}
                          isFav={isFavorite(route._id)}
                          isAffected={affectedRouteIds.has(route._id)}
                          showOperator={true}
                          onSelect={onRouteSelect}
                          onToggleFavorite={toggleFavorite}
                          onZoomBusPhoto={onZoomBusPhoto}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : routeListMode === 'stops' ? (
                <div className="p-2.5 space-y-2 animate-fade-in">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {loadingTransmetroStops
                        ? 'Cargando catálogo...'
                        : `${filteredTransmetroStops.length} paraderos Transmetro`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleTransmetroStops?.(!showTransmetroStops)}
                      className="rq-chip"
                      style={{
                        padding: '3px 8px',
                        fontSize: 10.5,
                        background: showTransmetroStops ? 'var(--caribe-soft)' : undefined,
                        color: showTransmetroStops ? 'var(--caribe)' : undefined,
                        borderColor: showTransmetroStops
                          ? 'color-mix(in srgb, var(--caribe) 40%, transparent)'
                          : undefined,
                      }}
                    >
                      {showTransmetroStops ? <Eye size={11} /> : <EyeOff size={11} />}
                      <span>{showTransmetroStops ? 'En mapa' : 'Ver en mapa'}</span>
                    </button>
                  </div>

                  {loadingTransmetroStops ? (
                    <div className="text-center py-8 px-4">
                      <Loader2 size={24} className="animate-spin mx-auto" color="var(--caribe)" />
                      <p className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>
                        Cargando paraderos oficiales...
                      </p>
                    </div>
                  ) : filteredTransmetroStops.length === 0 ? (
                    <div className="text-center py-8 px-4">
                      <MapPin size={26} style={{ color: 'var(--text-muted)', margin: '0 auto', opacity: 0.55 }} />
                      <p className="text-xs font-semibold mt-2" style={{ color: 'var(--text-secondary)' }}>
                        Sin paraderos que coincidan con "{searchText}"
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {filteredTransmetroStops.slice(0, stopsLimit).map((stop) => (
                        <div
                          key={stop.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => onFocusTransmetroStop?.(stop)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onFocusTransmetroStop?.(stop);
                            }
                          }}
                          className="route-pass-card"
                          style={{ '--route-color': 'var(--caribe)', padding: '9px 11px 9px 13px' }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p
                              className="font-display text-[12.5px] font-bold m-0 leading-snug"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {stop.nombre}
                            </p>
                            <MapPin size={13} color="var(--caribe)" className="flex-shrink-0 mt-0.5" />
                          </div>
                          <div className="flex items-center gap-1 flex-wrap mt-2">
                            {(stop.rutas || []).map((r) => {
                              const isActiveRoute = activeRouteCodes.has(r.codigo);
                              return (
                                <button
                                  key={`${stop.id}-${r.codigo}-${r.rutaOficial}`}
                                  type="button"
                                  disabled={!isActiveRoute}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (isActiveRoute) onSelectRouteByCode?.(r.codigo);
                                  }}
                                  className="transit-code"
                                  style={{
                                    cursor: isActiveRoute ? 'pointer' : 'default',
                                    opacity: isActiveRoute ? 1 : 0.45,
                                    borderColor: isActiveRoute ? 'rgba(14, 165, 233, 0.45)' : undefined,
                                    fontSize: 10,
                                    padding: '2px 6px',
                                  }}
                                  title={
                                    isActiveRoute
                                      ? `Ver ruta ${r.rutaOficial}`
                                      : `${r.rutaOficial} (no activa en catálogo)`
                                  }
                                >
                                  {r.codigo}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}

                      {filteredTransmetroStops.length > stopsLimit && (
                        <button
                          type="button"
                          onClick={() => setStopsLimit((n) => n + 40)}
                          className="rq-btn-ghost w-full text-xs"
                          style={{ padding: '7px 10px' }}
                        >
                          Ver más paraderos ({filteredTransmetroStops.length - stopsLimit} restantes)
                        </button>
                      )}

                      <p className="text-[10px] text-center m-0 pt-1" style={{ color: 'var(--text-muted)' }}>
                        Paraderos oficiales de Transmetro
                      </p>
                    </div>
                  )}
                </div>
              ) : (
              /* Lista agrupada por empresa */
              <div className="p-2.5 space-y-1.5">
                {groupedOperators.length === 0 ? (
                  <div className="text-center py-8 px-4">
                    <Bus size={30} style={{ color: 'var(--text-muted)', margin: '0 auto', opacity: 0.55 }} />
                    <p className="text-xs font-semibold mt-2" style={{ color: 'var(--text-secondary)' }}>
                      No se encontraron rutas con ese filtro
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="rq-btn-ghost mt-3"
                        style={{ padding: '6px 12px', fontSize: 11.5 }}
                      >
                        Restablecer filtros
                      </button>
                    )}
                  </div>
                ) : (
                  groupedOperators.map(([operador, operadorRoutes]) => {
                    const opColor = safeColor(operadorRoutes[0]?.color, '#FFC21A');
                    const opBrand = getOperatorBrand(operador, opColor);
                    const isExpanded = forceExpandAll || expandedCompany === operador;

                    return (
                      <div key={operador}>
                        <button
                          type="button"
                          onClick={() => {
                            if (forceExpandAll) return;
                            setExpandedCompany(expandedCompany === operador ? null : operador);
                          }}
                          className={`operator-group-btn${isExpanded ? ' expanded' : ''}`}
                          style={{ '--op-color': opBrand.primary }}
                        >
                          <div
                            style={{
                              width: 4,
                              height: 22,
                              borderRadius: 2,
                              background: getLiveryBackground(opBrand),
                              flexShrink: 0,
                            }}
                          />
                          <div className="flex-1 min-w-0 text-left flex items-center gap-1.5">
                            <OperatorBadge
                              company={operador}
                              fallbackColor={opBrand.primary}
                              size="md"
                              maxWidth={205}
                            />
                          </div>
                          <span
                            className="text-[10.5px] px-2 py-0.5 rounded font-semibold tabular-nums flex-shrink-0"
                            style={{
                              background: 'var(--bg-surface)',
                              color: isExpanded ? 'var(--text-primary)' : 'var(--text-muted)',
                              border: '1px solid var(--border-color)',
                            }}
                          >
                            {operadorRoutes.length}
                          </span>
                          <ChevronRight
                            size={14}
                            style={{
                              color: 'var(--text-muted)',
                              transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                              transition: 'transform 0.16s ease',
                              flexShrink: 0,
                            }}
                          />
                        </button>

                        {isExpanded && (
                          <div className="pl-2 pr-0.5 space-y-1.5 mt-1.5 mb-2 animate-fade-in">
                            {operadorRoutes.map((route) => (
                              <RoutePassCard
                                key={route._id}
                                route={route}
                                isSelected={selectedRoute?._id === route._id}
                                isLoading={loadingRouteId === route._id}
                                isFav={isFavorite(route._id)}
                                isAffected={affectedRouteIds.has(route._id)}
                                onSelect={onRouteSelect}
                                onToggleFavorite={toggleFavorite}
                                onZoomBusPhoto={onZoomBusPhoto}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
              )}
            </div>
          )}

          {/* ---- Tab: Favoritos ---- */}
          {activeTab === 'favorites' && (
            <div className="p-3">
              {(() => {
                const favRoutes = routes.filter((r) => isFavorite(r._id));
                if (favRoutes.length === 0) {
                  return (
                    <div className="text-center py-6 px-3">
                      <ParaderoEmptySvg
                        title="Sin rutas favoritas"
                        subtitle="Marca con estrella cualquier ruta del catálogo para tenerla aquí a un toque."
                      />
                    </div>
                  );
                }
                return (
                  <div className="space-y-1.5">
                    <div className="rq-section-label mb-2">
                      {favRoutes.length} {favRoutes.length === 1 ? 'ruta guardada' : 'rutas guardadas'}
                    </div>
                    {favRoutes.map((route) => (
                      <RoutePassCard
                        key={route._id}
                        route={route}
                        isSelected={selectedRoute?._id === route._id}
                        isLoading={loadingRouteId === route._id}
                        isFav={true}
                        isAffected={affectedRouteIds.has(route._id)}
                        showOperator={true}
                        onSelect={onRouteSelect}
                        onToggleFavorite={toggleFavorite}
                        onZoomBusPhoto={onZoomBusPhoto}
                      />
                    ))}
                  </div>
                );
              })()}
            </div>
          )}

          {/* ---- Tab: Captura GPS ---- */}
          {activeTab === 'capture' && (
            <div className="p-3.5 space-y-3">
              {/* Tarjeta principal modo colaborador */}
              <div className="rq-card p-4">
                <div className="flex items-start gap-3">
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 9,
                      background: 'var(--plate-bg)',
                      color: 'var(--brand)',
                      border: '1px solid rgba(255, 194, 26, 0.28)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Radio size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="rq-section-label mb-0.5">Aporte comunitario</div>
                    <h3 className="font-display text-[15px] font-bold m-0" style={{ color: 'var(--text-primary)' }}>
                      Registrar recorrido en vivo
                    </h3>
                    <p className="text-[11.5px] mt-1 mb-0 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      Graba el trazado mientras viajas en bus para aportar o actualizar rutas de la ciudad.
                    </p>
                  </div>
                </div>
              </div>

              {/* Estado y detalles simples */}
              <div className="rq-card p-3.5">
                <div className="flex items-center justify-between pb-2.5 mb-2.5" style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <div className="flex items-center gap-2">
                    <div className={`gps-dot ${isCapturing ? 'recording' : 'inactive'}`} />
                    <span
                      className="text-xs font-bold"
                      style={{ color: isCapturing ? 'var(--carnaval)' : 'var(--text-primary)' }}
                    >
                      {isCapturing ? 'Grabación en curso' : 'GPS listo'}
                    </span>
                  </div>
                  <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {isCapturing ? 'En vivo' : 'En espera'}
                  </span>
                </div>

                <div className="space-y-2">
                  {[
                    { icon: Clock, color: 'var(--brand)', text: 'Sigue grabando aunque apagues la pantalla' },
                    { icon: Crosshair, color: 'var(--mangle)', text: 'Ubicación de alta precisión en todo el trayecto' },
                    { icon: GitMerge, color: 'var(--caribe)', text: 'Ayuda a mantener actualizadas las rutas' },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-2.5 text-[11.5px]" style={{ color: 'var(--text-secondary)' }}>
                      <item.icon size={13} color={item.color} className="flex-shrink-0" />
                      <span>{item.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={() => onStartCapture?.()}
                id="capture-btn"
                className={isCapturing ? 'rq-btn-ghost' : 'rq-btn-primary'}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  fontSize: 13.5,
                  ...(isCapturing
                    ? {
                        background: 'var(--carnaval)',
                        color: '#FFFFFF',
                        borderColor: 'var(--carnaval)',
                      }
                    : {}),
                }}
              >
                {isCapturing ? <Navigation size={16} /> : <Radio size={16} />}
                {isCapturing ? 'Detener captura' : 'Iniciar captura GPS'}
              </button>

              {!isAuthenticated && (
                <div
                  className="flex items-center gap-2 p-2.5 rounded-lg text-[11px]"
                  style={{
                    background: 'var(--brand-soft)',
                    border: '1px solid color-mix(in srgb, var(--brand) 32%, transparent)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <AlertTriangle size={13} color="var(--brand)" className="flex-shrink-0" />
                  <span>Inicia sesión para guardar capturas y ganar XP.</span>
                </div>
              )}
            </div>
          )}
          </Motion.div>
        </div>

        {/* Descarga / instalación de app en web (Android APK o iPhone PWA) */}
        {!isNativeApp() && !isStandalonePWA() && (
          <div className="px-3 pb-2.5 pt-2" style={{ borderTop: '1px solid var(--border-color)' }}>
            {isIOSBrowser() ? (
              <button
                type="button"
                onClick={() => onInstallIOS?.()}
                className="rq-card w-full p-2.5 flex items-center gap-2.5 cursor-pointer text-left"
              >
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    background: 'var(--mangle-soft)',
                    color: 'var(--mangle)',
                    border: '1px solid color-mix(in srgb, var(--mangle) 30%, transparent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Download size={14} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold m-0" style={{ color: 'var(--text-primary)' }}>
                    App para iPhone (iOS)
                  </p>
                  <p className="text-[10px] m-0" style={{ color: 'var(--text-muted)' }}>
                    Agrégala a tu pantalla de inicio desde Safari
                  </p>
                </div>
                <ChevronRight size={13} style={{ color: 'var(--text-muted)' }} />
              </button>
            ) : (
              <a
                href={DEFAULT_APK_DOWNLOAD_URL}
                download="RutaQuilla.apk"
                onClick={(e) => {
                  if (typeof onDownloadAndroid === 'function') {
                    e.preventDefault();
                    onDownloadAndroid();
                  }
                }}
                className="rq-card w-full p-2.5 flex items-center gap-2.5 cursor-pointer text-left"
                style={{ textDecoration: 'none' }}
              >
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    background: 'var(--mangle-soft)',
                    color: 'var(--mangle)',
                    border: '1px solid color-mix(in srgb, var(--mangle) 30%, transparent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Download size={14} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold m-0" style={{ color: 'var(--text-primary)' }}>
                    App para Android
                  </p>
                  <p className="text-[10px] m-0" style={{ color: 'var(--text-muted)' }}>
                    Instala la app oficial con guía paso a paso
                  </p>
                </div>
                <ChevronRight size={13} style={{ color: 'var(--text-muted)' }} />
              </a>
            )}
          </div>
        )}

        {/* Footer: Quilla-Pass */}
        {isAuthenticated && !isPremium && (
          <div className="p-3" style={{ borderTop: '1px solid var(--border-color)' }}>
            <button
              onClick={handleUpgrade}
              id="upgrade-btn"
              className="rq-card w-full p-2.5 flex items-center gap-2.5 cursor-pointer text-left transition-colors"
            >
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: 'var(--brand)',
                  color: 'var(--brand-ink)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Crown size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold m-0" style={{ color: 'var(--text-primary)' }}>
                  Quilla-Pass
                </p>
                <p className="text-[10.5px] m-0" style={{ color: 'var(--text-muted)' }}>
                  {isAndroidPlatform() ? 'Sin publicidad · Mapa offline' : 'Sin publicidad · Impulsor Quilla'}
                </p>
              </div>
              <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
            </button>
            {showPremiumInfo && (
              <div
                className="animate-fade-in mt-2 p-2.5 rounded-lg text-[11px] leading-relaxed"
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-secondary)',
                }}
              >
                Activa Quilla-Pass escribiendo a{' '}
                <strong style={{ color: 'var(--brand)' }}>@ruta.quilla</strong>. Con{' '}
                <strong style={{ color: 'var(--brand)' }}>500 XP</strong> tienes 30% de descuento.
              </div>
            )}
          </div>
        )}

        {isAndroidPlatform() && isPremium && (
          <div className="p-3" style={{ borderTop: '1px solid var(--border-color)' }}>
            {offlinePackMeta ? (
              <div
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[11.5px] font-semibold"
                style={{
                  background: 'var(--mangle-soft, rgba(16,185,129,0.14))',
                  color: 'var(--mangle)',
                  border: '1px solid color-mix(in srgb, var(--mangle) 30%, transparent)',
                }}
              >
                <CheckCircle2 size={14} />
                <span>Mapa offline listo · {offlinePackMeta.routeCount} rutas</span>
              </div>
            ) : (
              <>
                <button
                  onClick={handleDownloadOffline}
                  disabled={downloadingOffline}
                  className="rq-btn-ghost w-full text-xs"
                  id="download-offline-btn"
                >
                  <Download size={14} /> {downloadingOffline ? 'Guardando...' : 'Guardar mapa offline'}
                </button>
                {offlineError && (
                  <p className="text-[10.5px] mt-1.5 text-center" style={{ color: 'var(--carnaval)' }}>
                    {offlineError}
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {(onOpenFaq || (donationEnabled && onOpenDonation) || !isNativeApp()) && (
          <div
            className="px-3 flex flex-col gap-1.5"
            style={{
              paddingTop: 8,
              paddingBottom: 'calc(10px + var(--safe-bottom))',
              borderTop: '1px solid var(--border-color)',
              background: 'var(--bg-surface)',
            }}
          >
            {(onOpenFaq || (donationEnabled && onOpenDonation)) && (
              <div className="flex items-center gap-2">
                {onOpenFaq && (
                  <button
                    type="button"
                    id="sidebar-faq-btn"
                    onClick={onOpenFaq}
                    className="rq-chip flex-1 justify-center"
                    style={{ padding: '6px 8px', fontSize: 11 }}
                  >
                    <HelpCircle size={12} color="var(--caribe)" />
                    <span>Ayuda / FAQ</span>
                  </button>
                )}
                {donationEnabled && onOpenDonation && (
                  <button
                    type="button"
                    id="sidebar-donate-btn"
                    onClick={onOpenDonation}
                    className="rq-chip flex-1 justify-center"
                    style={{
                      padding: '6px 8px',
                      fontSize: 11,
                      color: 'var(--mangle)',
                      borderColor: 'color-mix(in srgb, var(--mangle) 35%, var(--border-color))',
                    }}
                  >
                    <Heart size={12} />
                    <span>Apoyar proyecto</span>
                  </button>
                )}
              </div>
            )}
            {!isNativeApp() && (
              <div className="flex items-center justify-center flex-wrap gap-x-2 gap-y-1 text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                <a href="/rutas/" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>Directorio de rutas</a>
                <span aria-hidden="true">·</span>
                <a href="/rutas/sobusa/" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>Sobusa</a>
                <span aria-hidden="true">·</span>
                <a href="/rutas/alianza-sodis/" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>Alianza Sodis</a>
                <span aria-hidden="true">·</span>
                <a href="/rutas/la-carolina/" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>La Carolina</a>
                <span aria-hidden="true">·</span>
                <a href="/como-llegar/cc-viva/" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>C.C. Viva</a>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

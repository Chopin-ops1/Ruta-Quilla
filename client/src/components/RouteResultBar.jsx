/**
 * ============================================
 * RutaQuilla - RouteResultBar v6 (R1: Itinerario 2 Niveles + Barra Proporcional)
 * ============================================
 *
 * Tarjeta flotante de resultado sin truncamiento en móvil:
 * - Nivel 1: Placa, nombre, operador, sentido, tiempo y tarifa (alto contraste claro/oscuro)
 * - Nivel 2: Barra proporcional animada + desglose completo de tramos
 * - Nivel 3: CTA principal ("Iniciar guía GPS"), compartir y expandir opciones
 */

import { useState } from 'react';
import { motion as Motion, AnimatePresence } from 'motion/react';
import {
  Bus,
  Footprints,
  Star,
  X,
  ChevronUp,
  ChevronDown,
  MapPin,
  Navigation,
  CornerDownRight,
  Share2,
  MessageCircle,
} from 'lucide-react';
import { shareRouteSummary } from '../utils/platform';
import { getEffectiveRouteFare, getTodayBarranquillaFare, formatCop } from '../utils/colombiaFare';
import { getEstimatedRouteFrequency } from '../utils/routeFrequency';
import { fxTap } from '../utils/soundAndHaptics';
import { useToast } from '../context/ToastContext';
import { MiniRouteJourneySvg } from './BarranquillaIllustrations';
import OperatorBadge from './OperatorBadge';
import BusPhotoThumb from './BusPhotoThumb';
import { getOperatorAccentBar, getOperatorBrand } from '../utils/operatorBrand';
import {
  getRouteCategory,
  describeBoardWalk,
  describeAlightWalk,
  getAvailableFilters,
  filterOptionsByCategory,
} from '../utils/routeSummary';

const INITIAL_ALT_LIMIT = 5;

function RouteResultBarContent({
  navigationResult,
  selectedOptionIdx,
  onSelectOptionIdx,
  onClear,
  onStartLiveNav,
  onZoomBusPhoto,
  routeCommentCounts = {},
  onOpenRouteComments,
}) {
  const [showDetails, setShowDetails] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');
  const [showAllAlternatives, setShowAllAlternatives] = useState(false);
  const [openVariantGroup, setOpenVariantGroup] = useState(null);
  const toast = useToast();

  const options = navigationResult.options;
  const selectedOpt = options[selectedOptionIdx] || options[0];
  const selectedCategory = getRouteCategory(selectedOpt);
  const selectedFreq = getEstimatedRouteFrequency(selectedOpt.route?.horarios);
  const mainRouteId = selectedOpt.route?._id;
  const secondRouteId = selectedOpt.isTransfer ? selectedOpt.transfer?.secondRoute?._id : null;
  const commentCount =
    (mainRouteId ? Number(routeCommentCounts?.[mainRouteId]) || 0 : 0) +
    (secondRouteId ? Number(routeCommentCounts?.[secondRouteId]) || 0 : 0);
  const routeCol = selectedOpt.route.color || '#FFC21A';
  const mainRouteName =
    selectedOpt.isTransfer && selectedOpt.transfer?.secondRoute
      ? `${selectedOpt.route.name || selectedOpt.route.nombre} → ${
          selectedOpt.transfer.secondRoute.codigo ? `[${selectedOpt.transfer.secondRoute.codigo}] ` : ''
        }${selectedOpt.transfer.secondRoute.name}`
      : selectedOpt.route.name || selectedOpt.route.nombre;

  const availableFilters = getAvailableFilters(options);
  const filteredAlternatives = filterOptionsByCategory(options, activeFilter).filter(
    ({ originalIdx }) => originalIdx !== selectedOptionIdx
  );
  const visibleAlternatives = showAllAlternatives
    ? filteredAlternatives
    : filteredAlternatives.slice(0, INITIAL_ALT_LIMIT);
  const hiddenAltCount = Math.max(0, filteredAlternatives.length - visibleAlternatives.length);

  const handleSelectOption = (idx) => {
    fxTap();
    onSelectOptionIdx?.(idx);
  };

  const handleClose = () => {
    fxTap();
    setShowDetails(false);
    setActiveFilter('all');
    setShowAllAlternatives(false);
    setOpenVariantGroup(null);
    onClear?.();
  };

  const handleShare = async () => {
    fxTap();
    const codigo = selectedOpt.route.codigo ? `[${selectedOpt.route.codigo}] ` : '';
    const op = selectedOpt.route.company || selectedOpt.route.operador || '';
    const text = `🚌 Ruta sugerida en RutaQuilla: ${codigo}${mainRouteName}${op ? ` (${op})` : ''} · ~${selectedOpt.totalMinutes} min · Camina ${selectedOpt.boardPoint.walkDistance} m para abordar.`;
    const res = await shareRouteSummary({ title: 'Mi ruta en RutaQuilla', text });
    if (res?.method === 'clipboard') {
      toast.success('Resumen de ruta copiado al portapapeles');
    }
  };

  const nearestStopText = selectedOpt.boardPoint?.nearestStop
    ? `Paradero cercano: ${selectedOpt.boardPoint.nearestStop.nombre} (${selectedOpt.boardPoint.nearestStop.distance} m)`
    : selectedOpt.alightPoint?.nearestStop
    ? `Descenso cercano: ${selectedOpt.alightPoint.nearestStop.nombre}`
    : null;

  const hasExtraDetails = true;

  const walk1Dist = Math.round(selectedOpt.boardPoint?.walkDistance ?? 0);
  const walk2Dist = Math.round(selectedOpt.alightPoint?.walkDistance ?? 0);
  const walk1Min = selectedOpt.boardPoint?.walkMinutes ?? Math.max(1, Math.ceil(walk1Dist / 80));
  const walk2Min = selectedOpt.alightPoint?.walkMinutes ?? Math.max(1, Math.ceil(walk2Dist / 80));
  const boardInfo = describeBoardWalk(walk1Dist, walk1Min);
  const alightInfo = describeAlightWalk(walk2Dist, walk2Min);
  const busMin = Math.max(1, selectedOpt.busMinutes || 10);

  const rawSegments = [];
  rawSegments.push({
    key: 'walk1',
    color: 'var(--caribe)',
    flex: walk1Dist < 35 ? 10 : Math.max(14, Math.min(26, walk1Min * 3)),
  });
  if (selectedOpt.isTransfer && selectedOpt.transfer) {
    const leg1Min = Math.max(1, busMin - (selectedOpt.transfer.secondBusMinutes || 0));
    const xferWalkMin = Math.max(1, selectedOpt.transfer.walkMinutes || 2);
    const leg2Min = Math.max(1, selectedOpt.transfer.secondBusMinutes || 5);
    rawSegments.push({
      key: 'bus1',
      color: routeCol,
      flex: Math.max(24, leg1Min * 3),
    });
    rawSegments.push({
      key: 'walk-xfer',
      color: 'var(--brand)',
      flex: Math.max(10, Math.min(18, xferWalkMin * 2.5)),
    });
    rawSegments.push({
      key: 'bus2',
      color: selectedOpt.transfer.secondRoute?.color || '#8B7CF6',
      flex: Math.max(22, leg2Min * 3),
    });
  } else {
    rawSegments.push({
      key: 'bus1',
      color: routeCol,
      flex: Math.max(48, busMin * 3),
    });
  }
  rawSegments.push({
    key: 'walk2',
    color: walk2Dist < 45 ? 'var(--mangle)' : 'var(--carnaval)',
    flex: walk2Dist < 45 ? 10 : Math.max(14, Math.min(28, walk2Min * 3)),
  });

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 'calc(10px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1200,
        width: 'min(calc(100% - 16px), 448px)',
        paddingLeft: 'var(--safe-left, 0px)',
        paddingRight: 'var(--safe-right, 0px)',
        pointerEvents: 'none',
      }}
    >
      <Motion.div
        className="rq-sheet"
        initial={{ opacity: 0, y: 26, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        style={{
          pointerEvents: 'auto',
          '--route-color': routeCol,
          overflow: 'hidden',
          maxHeight: showDetails ? 'min(68dvh, 560px)' : 'auto',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
      <Motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        style={{
          height: 3.5,
          flexShrink: 0,
          background: getOperatorAccentBar(selectedOpt.route.company || selectedOpt.route.operador, routeCol),
          transformOrigin: 'left center',
        }}
      />

      <div style={{ padding: '10px 12px 11px', flexShrink: 0 }}>
        {/* Nivel 1: Foto del bus + Placa + Nombre + Tiempo/Tarifa + Cerrar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 9, marginBottom: 8 }}>
          <BusPhotoThumb
            route={selectedOpt.route}
            secondaryRoute={selectedOpt.isTransfer ? selectedOpt.transfer?.secondRoute : null}
            size="md"
            eager={true}
            onZoom={onZoomBusPhoto}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              {selectedOpt.route.codigo && (
                <span className="transit-code flex-shrink-0" style={{ fontSize: 10.5, padding: '2px 6px' }}>
                  {selectedOpt.route.codigo}
                </span>
              )}
              <p
                className="font-display"
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  margin: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {mainRouteName}
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', marginTop: 4 }}>
              <OperatorBadge
                company={selectedOpt.route.company || selectedOpt.route.operador}
                fallbackColor={routeCol}
                size="sm"
                maxWidth={195}
              />
              {selectedOpt.isTransfer && selectedOpt.transfer?.secondRoute && (
                <>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>+</span>
                  <OperatorBadge
                    company={selectedOpt.transfer.secondRoute.company}
                    fallbackColor={selectedOpt.transfer.secondRoute.color}
                    size="sm"
                    maxWidth={155}
                  />
                </>
              )}
              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>·</span>
              <span
                className="font-mono"
                style={{
                  fontSize: 9.5,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: selectedOpt.direction === 'ida' ? 'var(--mangle)' : 'var(--carnaval)',
                }}
              >
                {selectedOpt.direction === 'ida' ? 'Ida' : 'Vuelta'}
              </span>
              {selectedOpt.isOptimal && (
                <span
                  className="font-mono"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 2,
                    padding: '1px 5px',
                    borderRadius: 4,
                    background: 'var(--brand)',
                    color: 'var(--brand-ink)',
                    fontSize: 8.5,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                  }}
                >
                  <Star size={7} fill="currentColor" /> Óptima
                </span>
              )}
              {selectedCategory === 'masivo' && (
                <span
                  className="font-mono"
                  style={{
                    padding: '1px 5px',
                    borderRadius: 4,
                    background: 'var(--caribe-soft)',
                    color: 'var(--caribe)',
                    fontSize: 8.5,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                  }}
                >
                  Transmetro
                </span>
              )}
              {selectedCategory === 'intermunicipal' && (
                <span
                  className="font-mono"
                  style={{
                    padding: '1px 5px',
                    borderRadius: 4,
                    background: 'var(--brand-soft)',
                    color: 'var(--fare-fg)',
                    fontSize: 8.5,
                    fontWeight: 700,
                  }}
                >
                  Intermunicipal · menor frec.
                </span>
              )}
              {selectedOpt.isTransfer && (
                <span
                  className="font-mono"
                  style={{
                    padding: '1px 5px',
                    borderRadius: 4,
                    background: 'var(--caribe-soft)',
                    color: 'var(--caribe)',
                    fontSize: 8.5,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    lineHeight: 1.3,
                  }}
                >
                  1 transbordo
                </span>
              )}
              {selectedOpt.transfer?.sistemasNoIntegrados && (
                <span
                  className="font-mono"
                  style={{
                    padding: '1px 5px',
                    borderRadius: 4,
                    background: 'var(--brand-soft)',
                    color: 'var(--fare-fg)',
                    fontSize: 8.5,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    lineHeight: 1.3,
                  }}
                >
                  2 pasajes
                </span>
              )}
              {selectedOpt.isTransfer && selectedOpt.transfer?.isIntegrated && (
                <span
                  className="font-mono"
                  style={{
                    padding: '1px 5px',
                    borderRadius: 4,
                    background: 'var(--mangle-soft, rgba(16,185,129,0.14))',
                    color: 'var(--mangle)',
                    fontSize: 8.5,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    lineHeight: 1.3,
                  }}
                >
                  Integrado · 1 pasaje
                </span>
              )}
              {selectedFreq && (
                <span
                  className="font-mono"
                  title={selectedFreq.disclaimer}
                  style={{
                    padding: '1px 5px',
                    borderRadius: 4,
                    background: selectedFreq.outOfServiceWarning
                      ? 'var(--brand-soft)'
                      : 'var(--bg-surface)',
                    border: selectedFreq.outOfServiceWarning
                      ? 'none'
                      : '1px solid var(--border-color)',
                    color: selectedFreq.outOfServiceWarning
                      ? 'var(--fare-fg)'
                      : 'var(--text-secondary)',
                    fontSize: 8.5,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    lineHeight: 1.3,
                  }}
                >
                  {selectedFreq.compactWarning || selectedFreq.shortLabel}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <div style={{ textAlign: 'right' }}>
              <div className="tabular-nums" style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>
                ~{selectedOpt.totalMinutes}
                <span style={{ fontSize: 10.5, fontWeight: 500, color: 'var(--text-muted)', marginLeft: 1 }}>m</span>
              </div>
              <div
                className="tabular-nums"
                style={{ fontSize: 11, fontWeight: 700, color: 'var(--fare-fg)', marginTop: 2 }}
                title={getTodayBarranquillaFare().label}
              >
                {formatCop(
                  selectedOpt.isTransfer
                    ? (selectedOpt.route.fare || getEffectiveRouteFare(selectedOpt.route))
                    : getEffectiveRouteFare(selectedOpt.route)
                )}
              </div>
            </div>
            <button
              onClick={handleClose}
              aria-label="Cerrar resultados"
              className="rq-icon-btn rq-pressable"
              style={{ width: 28, height: 28 }}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Nivel 2 (R1): Mini-recorrido compacto integrado + barra proporcional */}
        <div
          style={{
            padding: '6px 9px 7px',
            borderRadius: 10,
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            marginBottom: 8,
          }}
        >
          <MiniRouteJourneySvg
            compact={true}
            routeColor={routeCol}
            isTransfer={Boolean(selectedOpt.isTransfer)}
            secondRouteColor={selectedOpt.transfer?.secondRoute?.color || '#8B7CF6'}
          />
          <Motion.div
            key={`bar-${selectedOptionIdx}-${selectedOpt.route?._id || mainRouteName}`}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 3,
              height: 4,
              borderRadius: 999,
              overflow: 'hidden',
              marginBottom: 6,
              transformOrigin: 'left center',
            }}
          >
            {rawSegments.map((seg) => (
              <div
                key={seg.key}
                style={{
                  flex: seg.flex,
                  height: '100%',
                  background: seg.color,
                  borderRadius: 999,
                }}
              />
            ))}
          </Motion.div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            <span
              className="tabular-nums"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 11,
                fontWeight: 700,
                color: boardInfo.tone,
                whiteSpace: 'nowrap',
              }}
            >
              {boardInfo.near ? <MapPin size={12} /> : <Footprints size={12} />}
              <span>{boardInfo.short}</span>
            </span>

            <CornerDownRight size={10} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />

            <span
              className="tabular-nums"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 11,
                fontWeight: 700,
                color: 'var(--text-primary)',
                whiteSpace: 'nowrap',
              }}
            >
              <Bus size={12} color={routeCol} />
              <span>~{selectedOpt.busMinutes} min en bus{selectedOpt.isTransfer ? ' · 2' : ''}</span>
            </span>

            <CornerDownRight size={10} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />

            <span
              className="tabular-nums"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 11,
                fontWeight: 700,
                color: alightInfo.tone,
                whiteSpace: 'nowrap',
              }}
            >
              {alightInfo.near ? <MapPin size={12} /> : <Footprints size={12} />}
              <span>{alightInfo.short}</span>
            </span>
          </div>
        </div>

        {/* Nivel 3: Acciones principales (Iniciar guía GPS + Compartir + +N Opciones) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          {onStartLiveNav && (
            <button
              type="button"
              onClick={() => {
                fxTap();
                onStartLiveNav(selectedOpt);
              }}
              className="rq-pressable"
              style={{
                flex: 1,
                height: 36,
                padding: '0 14px',
                borderRadius: 9,
                border: '1px solid rgba(255,255,255,0.12)',
                background: 'var(--mangle)',
                color: '#FFFFFF',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <Navigation size={13} />
              <span>Iniciar guía GPS</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              fxTap();
              onOpenRouteComments?.(
                selectedOpt.route,
                selectedOpt.isTransfer ? selectedOpt.transfer?.secondRoute || null : null
              );
            }}
            title="Comentarios de esta ruta"
            aria-label="Comentarios de esta ruta"
            className="rq-icon-btn rq-pressable"
            style={{
              height: 36,
              minWidth: 36,
              padding: commentCount > 0 ? '0 9px' : '0',
              gap: 4,
              flexShrink: 0,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MessageCircle size={14} color={commentCount > 0 ? 'var(--caribe)' : undefined} />
            {commentCount > 0 && (
              <span
                className="font-mono tabular-nums"
                style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--caribe)', lineHeight: 1 }}
              >
                {commentCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleShare}
            title="Compartir ruta"
            aria-label="Compartir ruta"
            className="rq-icon-btn rq-pressable"
            style={{ width: 36, height: 36, flexShrink: 0 }}
          >
            <Share2 size={14} />
          </button>

          {hasExtraDetails && (
            <button
              type="button"
              onClick={() => {
                fxTap();
                setShowDetails((v) => !v);
              }}
              className="rq-chip rq-pressable"
              style={{
                height: 36,
                padding: '0 10px',
                fontSize: 11,
                fontWeight: 700,
                flexShrink: 0,
              }}
              aria-label="Ver detalles y otras rutas"
            >
              <span>{options.length > 1 ? `+${options.length - 1}` : 'Pasos'}</span>
              {showDetails ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          )}
        </div>
      </div>

      {/* Detalles y opciones alternativas (expandible) */}
      <AnimatePresence initial={false}>
        {showDetails && (
          <Motion.div
            key="details"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
            }}
          >
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '8px 11px 10px',
                borderTop: '1px solid var(--border-color)',
                WebkitOverflowScrolling: 'touch',
              }}
            >
          {nearestStopText && (
            <div
              style={{
                marginBottom: 9,
                padding: '6px 9px',
                borderRadius: 8,
                background: 'var(--caribe-soft)',
                border: '1px solid color-mix(in srgb, var(--caribe) 26%, transparent)',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <MapPin size={11} color="var(--caribe)" style={{ flexShrink: 0 }} />
              <span style={{ fontSize: 11, color: 'var(--text-primary)' }}>{nearestStopText}</span>
            </div>
          )}

          {/* Guía paso a paso (Subir → En bus → Al bajar) */}
          <div
            style={{
              marginBottom: options.length > 1 ? 10 : 0,
              padding: '8px 10px',
              borderRadius: 10,
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <Motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.22, delay: 0, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-2 text-[11.5px]"
              style={{ color: 'var(--text-primary)' }}
            >
              <span style={{ background: boardInfo.tone }} className="w-2 h-2 rounded-full flex-shrink-0" />
              <span>
                <strong>1. Subir:</strong> {boardInfo.detail}
              </span>
            </Motion.div>
            {selectedOpt.isTransfer && selectedOpt.transfer ? (
              <>
                <Motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.22, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-center gap-2 text-[11.5px]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: routeCol }} />
                  <span>
                    <strong>2. En bus:</strong> ~
                    {Math.max(1, selectedOpt.busMinutes - (selectedOpt.transfer.secondBusMinutes || 0))} min en{' '}
                    {selectedOpt.route.name || selectedOpt.route.nombre} y bájate en{' '}
                    {selectedOpt.transfer.isIntegrated && selectedOpt.transfer.stationName
                      ? selectedOpt.transfer.stationName
                      : 'el punto de transbordo marcado en el mapa'}
                  </span>
                </Motion.div>
                <Motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.22, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-center gap-2 text-[11.5px]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{
                      background:
                        selectedOpt.transfer.isIntegrated && selectedOpt.transfer.stationName
                          ? 'var(--mangle)'
                          : 'var(--brand)',
                    }}
                  />
                  <span>
                    {selectedOpt.transfer.isIntegrated && selectedOpt.transfer.stationName ? (
                      <>
                        <strong>3. Transbordo integrado en {selectedOpt.transfer.stationName}</strong> y toma{' '}
                        {selectedOpt.transfer.secondRoute?.codigo
                          ? `[${selectedOpt.transfer.secondRoute.codigo}] `
                          : ''}
                        {selectedOpt.transfer.secondRoute?.name || 'siguiente bus'}
                      </>
                    ) : (
                      <>
                        <strong>3. Transbordo:</strong> camina {selectedOpt.transfer.walkDistance} m (~
                        {selectedOpt.transfer.walkMinutes} min) y toma{' '}
                        {selectedOpt.transfer.secondRoute?.codigo
                          ? `[${selectedOpt.transfer.secondRoute.codigo}] `
                          : ''}
                        {selectedOpt.transfer.secondRoute?.name || 'siguiente bus'}
                      </>
                    )}
                  </span>
                </Motion.div>
                <Motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.22, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-center gap-2 text-[11.5px]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ background: selectedOpt.transfer.secondRoute?.color || '#8B5CF6' }}
                  />
                  <span>
                    <strong>4. En bus:</strong> ~{selectedOpt.transfer.secondBusMinutes} min
                  </span>
                </Motion.div>
                <Motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.22, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-center gap-2 text-[11.5px]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: alightInfo.tone }} />
                  <span>
                    <strong>5. Al bajar:</strong> {alightInfo.detail}
                  </span>
                </Motion.div>
              </>
            ) : (
              <>
                <Motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.22, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-center gap-2 text-[11.5px]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: routeCol }} />
                  <span>
                    <strong>2. En bus:</strong> ~{selectedOpt.busMinutes} min en {mainRouteName}
                  </span>
                </Motion.div>
                <Motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.22, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-center gap-2 text-[11.5px]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: alightInfo.tone }} />
                  <span>
                    <strong>3. Al bajar:</strong> {alightInfo.detail}
                  </span>
                </Motion.div>
              </>
            )}
            {selectedFreq && (
              <p
                className="text-[10.5px] m-0 pt-1 leading-snug"
                style={{ color: 'var(--text-muted)' }}
              >
                {selectedFreq.outOfServiceWarning
                  ? `${selectedFreq.outOfServiceWarning}. `
                  : `Frecuencia referencial: ${selectedFreq.rangeText}. `}
                Estimada según horarios recopilados; no es GPS en tiempo real y puede variar según tráfico o despacho.
              </p>
            )}
          </div>

          {Array.isArray(selectedOpt.groupedVariants) && selectedOpt.groupedVariants.length > 0 && (
            <div
              style={{
                marginBottom: options.length > 1 ? 10 : 0,
                padding: '7px 9px',
                borderRadius: 9,
                background: 'var(--brand-soft)',
                border: '1px solid color-mix(in srgb, var(--brand) 30%, transparent)',
                fontSize: 10.5,
                color: 'var(--text-primary)',
                lineHeight: 1.4,
              }}
            >
              <strong style={{ color: 'var(--fare-fg)' }}>
                También te sirven {selectedOpt.groupedVariants.length} variantes de {selectedOpt.route.company}:
              </strong>{' '}
              {selectedOpt.groupedVariants.map((v) => v.route.name || v.route.nombre).join(' · ')}
            </div>
          )}

          {options.length > 1 && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                <div className="rq-section-label m-0">Otras opciones disponibles</div>
                <span className="font-mono tabular-nums" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {filteredAlternatives.length}
                </span>
              </div>

              {availableFilters.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    overflowX: 'auto',
                    scrollbarWidth: 'none',
                    paddingBottom: 2,
                    marginBottom: 8,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {availableFilters.map((f) => {
                    const isActive = activeFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          fxTap();
                          setActiveFilter(f.id);
                          setShowAllAlternatives(false);
                        }}
                        className="rq-pressable"
                        style={{
                          padding: '4px 9px',
                          borderRadius: 999,
                          fontSize: 10.5,
                          fontWeight: 700,
                          flexShrink: 0,
                          cursor: 'pointer',
                          border: `1px solid ${isActive ? 'var(--brand)' : 'var(--border-color)'}`,
                          background: isActive ? 'var(--brand)' : 'var(--bg-card)',
                          color: isActive ? 'var(--brand-ink)' : 'var(--text-secondary)',
                        }}
                      >
                        {f.label} <span className="tabular-nums" style={{ opacity: 0.78 }}>{f.count}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {visibleAlternatives.map(({ opt, originalIdx }) => {
                  const altCol = opt.route.color || '#FFC21A';
                  const altCat = getRouteCategory(opt);
                  const altBoard = describeBoardWalk(opt.boardPoint?.walkDistance, opt.boardPoint?.walkMinutes);
                  const altAlight = describeAlightWalk(opt.alightPoint?.walkDistance, opt.alightPoint?.walkMinutes);
                  const altVariants = Array.isArray(opt.groupedVariants) ? opt.groupedVariants : [];
                  const isGroupOpen = openVariantGroup === originalIdx;

                  const segWalk1 = opt.boardPoint?.walkDistance < 45 ? 10 : Math.max(14, Math.min(26, (opt.boardPoint?.walkMinutes || 1) * 3));
                  const segBus = Math.max(46, (opt.busMinutes || 5) * 3);
                  const segWalk2 = opt.alightPoint?.walkDistance < 45 ? 10 : Math.max(14, Math.min(26, (opt.alightPoint?.walkMinutes || 1) * 3));
                  const altFreq = getEstimatedRouteFrequency(opt.route?.horarios);

                  return (
                    <div
                      key={`${originalIdx}-${opt.route?._id || opt.route?.codigo || ''}`}
                      className="rq-card"
                      style={{
                        '--route-color': altCol,
                        padding: '9px 10px',
                        borderLeft: `3.5px solid ${getOperatorBrand(opt.route.company || opt.route.operador, altCol).primary}`,
                      }}
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectOption(originalIdx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectOption(originalIdx);
                          }
                        }}
                        style={{
                          width: '100%',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                          <BusPhotoThumb
                            route={opt.route}
                            secondaryRoute={opt.isTransfer ? opt.transfer?.secondRoute : null}
                            size="xs"
                            onZoom={onZoomBusPhoto}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                              {opt.route.codigo && (
                                <span className="transit-code flex-shrink-0">{opt.route.codigo}</span>
                              )}
                              <p
                                className="font-display"
                                style={{
                                  fontSize: 12.5,
                                  fontWeight: 700,
                                  color: 'var(--text-primary)',
                                  margin: 0,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {opt.isTransfer && opt.transfer?.secondRoute
                                  ? `${opt.route.name || opt.route.nombre} → ${opt.transfer.secondRoute.name}`
                                  : opt.route.name || opt.route.nombre}
                              </p>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', marginTop: 3 }}>
                              <OperatorBadge
                                company={opt.route.company || opt.route.operador}
                                fallbackColor={altCol}
                                size="xs"
                                maxWidth={165}
                              />
                              <span style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 600 }}>
                                · {opt.direction === 'ida' ? 'Ida' : 'Vuelta'}
                                {opt.isTransfer ? ' · 1 transbordo' : ''}
                              </span>
                              {altCat === 'masivo' && (
                                <span
                                  className="font-mono"
                                  style={{
                                    padding: '1px 4px',
                                    borderRadius: 4,
                                    background: 'var(--caribe-soft)',
                                    color: 'var(--caribe)',
                                    fontSize: 8.5,
                                    fontWeight: 700,
                                  }}
                                >
                                  Transmetro
                                </span>
                              )}
                              {opt.isTransfer && opt.transfer?.sistemasNoIntegrados && (
                                <span
                                  className="font-mono"
                                  style={{
                                    padding: '1px 4px',
                                    borderRadius: 4,
                                    background: 'var(--brand-soft)',
                                    color: 'var(--fare-fg)',
                                    fontSize: 8.5,
                                    fontWeight: 700,
                                  }}
                                >
                                  2 pasajes
                                </span>
                              )}
                              {opt.isTransfer && opt.transfer?.isIntegrated && (
                                <span
                                  className="font-mono"
                                  style={{
                                    padding: '1px 4px',
                                    borderRadius: 4,
                                    background: 'var(--mangle-soft, rgba(16,185,129,0.14))',
                                    color: 'var(--mangle)',
                                    fontSize: 8.5,
                                    fontWeight: 700,
                                    whiteSpace: 'nowrap',
                                    lineHeight: 1.3,
                                  }}
                                >
                                  1 pasaje
                                </span>
                              )}
                              {altCat === 'intermunicipal' && (
                                <span
                                  className="font-mono"
                                  style={{
                                    padding: '1px 4px',
                                    borderRadius: 4,
                                    background: 'var(--brand-soft)',
                                    color: 'var(--fare-fg)',
                                    fontSize: 8.5,
                                    fontWeight: 700,
                                  }}
                                >
                                  Intermunicipal
                                </span>
                              )}
                              {altFreq && (
                                <span
                                  className="font-mono"
                                  title={altFreq.disclaimer}
                                  style={{
                                    padding: '1px 4px',
                                    borderRadius: 4,
                                    background: altFreq.outOfServiceWarning
                                      ? 'var(--brand-soft)'
                                      : 'var(--bg-surface)',
                                    border: altFreq.outOfServiceWarning
                                      ? 'none'
                                      : '1px solid var(--border-color)',
                                    color: altFreq.outOfServiceWarning
                                      ? 'var(--fare-fg)'
                                      : 'var(--text-secondary)',
                                    fontSize: 8.5,
                                    fontWeight: 600,
                                    whiteSpace: 'nowrap',
                                    lineHeight: 1.3,
                                  }}
                                >
                                  {altFreq.compactWarning || altFreq.compactLabel}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="tabular-nums" style={{ textAlign: 'right', flexShrink: 0 }}>
                            <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                              ~{opt.totalMinutes}m
                            </p>
                            <p style={{ fontSize: 10, fontWeight: 700, color: 'var(--fare-fg)', margin: '1px 0 0' }}>
                              {formatCop(
                                opt.isTransfer
                                  ? (opt.route.fare || getEffectiveRouteFare(opt.route))
                                  : getEffectiveRouteFare(opt.route)
                              )}
                            </p>
                          </div>
                        </div>

                        {/* Tira de decisión clara de 3 tramos */}
                        <div
                          style={{
                            marginTop: 7,
                            padding: '6px 8px',
                            borderRadius: 7,
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-color)',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 2, height: 3, borderRadius: 999, overflow: 'hidden', marginBottom: 5 }}>
                            <div style={{ flex: segWalk1, height: '100%', background: altBoard.tone, borderRadius: 999 }} />
                            <div style={{ flex: segBus, height: '100%', background: altCol, borderRadius: 999 }} />
                            <div style={{ flex: segWalk2, height: '100%', background: altAlight.tone, borderRadius: 999 }} />
                          </div>
                          <div
                            className="tabular-nums"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: '3px 6px',
                              fontSize: 10.5,
                              lineHeight: 1.25,
                            }}
                          >
                            <span style={{ color: altBoard.tone, fontWeight: 700 }}>{altBoard.short}</span>
                            <span style={{ color: 'var(--text-muted)' }}>·</span>
                            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>~{opt.busMinutes} min en bus</span>
                            <span style={{ color: 'var(--text-muted)' }}>·</span>
                            <span style={{ color: altAlight.tone, fontWeight: 700 }}>{altAlight.short}</span>
                          </div>
                        </div>
                      </div>

                      {/* Variantes intermunicipales agrupadas */}
                      {altVariants.length > 0 && (
                        <div style={{ marginTop: 6 }}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              fxTap();
                              setOpenVariantGroup(isGroupOpen ? null : originalIdx);
                            }}
                            style={{
                              width: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 6,
                              padding: '5px 8px',
                              borderRadius: 6,
                              border: '1px dashed color-mix(in srgb, var(--brand) 45%, var(--border-color))',
                              background: 'var(--brand-soft)',
                              color: 'var(--fare-fg)',
                              fontSize: 10.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                              textAlign: 'left',
                            }}
                          >
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              +{altVariants.length} {altVariants.length === 1 ? 'ruta similar' : 'rutas similares'} por esta vía
                            </span>
                            {isGroupOpen ? <ChevronUp size={12} style={{ flexShrink: 0 }} /> : <ChevronDown size={12} style={{ flexShrink: 0 }} />}
                          </button>

                          {isGroupOpen && (
                            <div
                              className="animate-fade-in"
                              style={{
                                marginTop: 5,
                                paddingLeft: 8,
                                borderLeft: '2px solid color-mix(in srgb, var(--brand) 45%, transparent)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 3,
                              }}
                            >
                              {altVariants.map((variant, vIdx) => (
                                <div
                                  key={`${originalIdx}-var-${vIdx}`}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 6,
                                    fontSize: 10.5,
                                    color: 'var(--text-secondary)',
                                  }}
                                >
                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {variant.route.name || variant.route.nombre}
                                  </span>
                                  <span className="tabular-nums" style={{ flexShrink: 0, color: 'var(--text-muted)' }}>
                                    ~{variant.totalMinutes}m
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {filteredAlternatives.length === 0 && (
                  <p style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', margin: '6px 0' }}>
                    No hay otras opciones en esta categoría.
                  </p>
                )}

                {filteredAlternatives.length > INITIAL_ALT_LIMIT && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setShowAllAlternatives((v) => !v);
                    }}
                    className="rq-btn-ghost rq-pressable"
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      fontSize: 11.5,
                      fontWeight: 700,
                    }}
                  >
                    {showAllAlternatives ? (
                      <>
                        <ChevronUp size={13} /> Mostrar menos
                      </>
                    ) : (
                      <>
                        <ChevronDown size={13} /> Ver {hiddenAltCount} {hiddenAltCount === 1 ? 'ruta más' : 'rutas más'}
                      </>
                    )}
                  </button>
                )}
              </div>
            </>
          )}
            </div>
          </Motion.div>
        )}
      </AnimatePresence>
      </Motion.div>
    </div>
  );
}

export default function RouteResultBar({
  navigationResult,
  selectedOptionIdx = 0,
  onSelectOptionIdx,
  onClear,
  onStartLiveNav,
  onZoomBusPhoto,
  routeCommentCounts = {},
  onOpenRouteComments,
}) {
  const options = navigationResult?.options || [];
  if (!navigationResult || options.length === 0) return null;

  const navKey = `${navigationResult?.origin?.lat || ''}-${navigationResult?.destination?.lat || ''}-${options.length}`;

  return (
    <RouteResultBarContent
      key={navKey}
      navigationResult={navigationResult}
      selectedOptionIdx={selectedOptionIdx}
      onSelectOptionIdx={onSelectOptionIdx}
      onClear={onClear}
      onStartLiveNav={onStartLiveNav}
      onZoomBusPhoto={onZoomBusPhoto}
      routeCommentCounts={routeCommentCounts}
      onOpenRouteComments={onOpenRouteComments}
    />
  );
}

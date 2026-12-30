/**
 * ============================================
 * RutaQuilla - MapQuickBar (Bottom Floating Bar)
 * ============================================
 *
 * Minimalist floating bar that appears at the bottom
 * when origin/destination are set from ANY source:
 * - Map context menu (right-click / long-press)
 * - Sidebar GPS button
 * - Sidebar address search
 *
 * Shows:
 * - Origin address (green)
 * - Destination address (red) 
 * - "Buscar ruta" button when both are set
 *
 * Designed primarily for mobile UX so users don't
 * need to open the sidebar to search.
 */

import { useState, useEffect, useRef } from 'react';
import { motion as Motion, AnimatePresence } from 'motion/react';
import { Search, X, Navigation, Bus, ArrowRight, MapPin } from 'lucide-react';
import { reverseGeocode, isCoordinateString } from '../services/routingService';

const RADAR_MESSAGES = [
  'Escaneando corredores urbanos...',
  'Evaluando buses y Transmetro...',
  'Priorizando rutas frecuentes...',
  'Ordenando mejores opciones...',
];

export default function MapQuickBar({
  originFromMap,
  destFromMap,
  previewOrigin,
  previewDestination,
  onNavigate,
  onClear,
  isNavigating,
  navigationResult,
  pinMode = null,
  onRequestPinMode,
}) {
  const [originName, setOriginName] = useState(null);
  const [destName, setDestName] = useState(null);
  const [msgIdx, setMsgIdx] = useState(0);

  // Detección segura de puntero táctil (móvil / Android)
  const isTouchDevice =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);

  // Compute effective origin/dest from ANY source
  const effectiveOrigin = previewOrigin || originFromMap;
  const effectiveDest = previewDestination || destFromMap;

  // Track previous coords to avoid redundant geocoding
  const prevOriginRef = useRef(null);
  const prevDestRef = useRef(null);

  // Rotar mensajes de estado mientras busca rutas
  useEffect(() => {
    if (!isNavigating) {
      setMsgIdx(0);
      return undefined;
    }
    setMsgIdx(0);
    const timer = setInterval(() => {
      setMsgIdx((prev) => (prev + 1) % RADAR_MESSAGES.length);
    }, 1450);
    return () => clearInterval(timer);
  }, [isNavigating]);

  // Resolve origin address
  useEffect(() => {
    if (!effectiveOrigin?.lat) {
      setOriginName(null);
      prevOriginRef.current = null;
      return;
    }
    // Skip if same coordinates
    const key = `${effectiveOrigin.lat.toFixed(6)},${effectiveOrigin.lng.toFixed(6)}`;
    if (prevOriginRef.current === key) return;
    prevOriginRef.current = key;

    const presetOriginName = effectiveOrigin.displayName || effectiveOrigin.name;
    if (presetOriginName && !isCoordinateString(presetOriginName)) {
      setOriginName(presetOriginName);
      return;
    }

    setOriginName(null); // Show "Cargando..." while fetching
    reverseGeocode(effectiveOrigin.lat, effectiveOrigin.lng)
      .then(name => setOriginName(name || 'Origen en el mapa'))
      .catch(() => setOriginName('Origen en el mapa'));
  }, [effectiveOrigin?.lat, effectiveOrigin?.lng, effectiveOrigin?.displayName, effectiveOrigin?.name]);

  // Resolve destination address
  useEffect(() => {
    if (!effectiveDest?.lat) {
      setDestName(null);
      prevDestRef.current = null;
      return;
    }
    const key = `${effectiveDest.lat.toFixed(6)},${effectiveDest.lng.toFixed(6)}`;
    if (prevDestRef.current === key) return;
    prevDestRef.current = key;

    const presetDestName = effectiveDest.displayName || effectiveDest.name;
    if (presetDestName && !isCoordinateString(presetDestName)) {
      setDestName(presetDestName);
      return;
    }

    setDestName(null);
    reverseGeocode(effectiveDest.lat, effectiveDest.lng)
      .then(name => setDestName(name || 'Destino en el mapa'))
      .catch(() => setDestName('Destino en el mapa'));
  }, [effectiveDest?.lat, effectiveDest?.lng, effectiveDest?.displayName, effectiveDest?.name]);

  // Hide when navigation results are shown
  if (navigationResult) return null;

  // Hide if nothing set from any source
  if (!effectiveOrigin && !effectiveDest) return null;

  const hasBothPoints = Boolean(effectiveOrigin?.lat && effectiveDest?.lat);
  const canSearch = hasBothPoints && !isNavigating;

  const handleSearch = () => {
    if (!canSearch) return;
    onNavigate(
      { lat: effectiveOrigin.lat, lng: effectiveOrigin.lng },
      { lat: effectiveDest.lat, lng: effectiveDest.lng }
    );
  };

  const handleClose = () => {
    setOriginName(null);
    setDestName(null);
    prevOriginRef.current = null;
    prevDestRef.current = null;
    onClear?.();
  };

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 'calc(14px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1200,
        width: 'min(calc(100% - 20px), 420px)',
        paddingLeft: 'var(--safe-left, 0px)',
        paddingRight: 'var(--safe-right, 0px)',
        pointerEvents: 'none',
      }}
    >
      <Motion.div
        layout
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        className="rq-sheet"
        style={{
          pointerEvents: 'auto',
          overflow: 'hidden',
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isNavigating ? (
            <Motion.div
              key="searching"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              role="status"
              aria-live="polite"
            >
              {/* Barra radar superior con marcas de paraderos y haz animado */}
              <div
                style={{
                  position: 'relative',
                  height: 4,
                  background: 'var(--bg-surface)',
                  overflow: 'hidden',
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    left: '25%',
                    top: 0,
                    bottom: 0,
                    width: 1.5,
                    background: 'var(--border-color)',
                    zIndex: 1,
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: 0,
                    bottom: 0,
                    width: 1.5,
                    background: 'var(--border-color)',
                    zIndex: 1,
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    left: '75%',
                    top: 0,
                    bottom: 0,
                    width: 1.5,
                    background: 'var(--border-color)',
                    zIndex: 1,
                  }}
                />
                <div
                  className="rq-radar-sweep-bar"
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    borderRadius: 999,
                    background: 'linear-gradient(90deg, var(--mangle), var(--brand), var(--carnaval))',
                    zIndex: 2,
                  }}
                />
              </div>

              {/* Cuerpo compacto de Cápsula Radar */}
              <div
                style={{
                  padding: '10px 12px 11px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                {/* Emblema del bus con onda expansiva */}
                <div
                  style={{
                    position: 'relative',
                    width: 38,
                    height: 38,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <span
                    className="rq-radar-ring-out"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 12,
                      background: 'var(--brand)',
                    }}
                  />
                  <div
                    className="rq-plate-shine"
                    style={{
                      position: 'relative',
                      width: 38,
                      height: 38,
                      borderRadius: 11,
                      background: 'var(--brand)',
                      color: 'var(--brand-ink)',
                      boxShadow: 'var(--shadow-sm)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    <Bus size={18} strokeWidth={2.3} className="rq-radar-bus-bob" />
                  </div>
                </div>

                {/* Columna central de telemetría */}
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {/* Resumen Origen -> Destino en 1 línea */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 5,
                      minWidth: 0,
                      fontSize: 12,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, flex: '1 1 0%' }}>
                      <span
                        className="rq-radar-pin-pulse"
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: 'var(--mangle)',
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          minWidth: 0,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {originName || 'Origen'}
                      </span>
                    </div>

                    <ArrowRight size={11} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />

                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, flex: '1 1 0%' }}>
                      <span
                        className="rq-radar-pin-pulse"
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 2,
                          background: 'var(--carnaval)',
                          flexShrink: 0,
                          animationDelay: '0.45s',
                        }}
                      />
                      <span
                        style={{
                          minWidth: 0,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {destName || 'Destino'}
                      </span>
                    </div>
                  </div>

                  {/* Mensaje rotativo + indicador de señal en vivo */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      minWidth: 0,
                      minHeight: 16,
                    }}
                  >
                    <AnimatePresence mode="wait">
                      <Motion.span
                        key={RADAR_MESSAGES[msgIdx]}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18 }}
                        className="font-mono"
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: 'var(--text-secondary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          minWidth: 0,
                        }}
                      >
                        {RADAR_MESSAGES[msgIdx]}
                      </Motion.span>
                    </AnimatePresence>

                    <div
                      aria-hidden="true"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        flexShrink: 0,
                      }}
                    >
                      {[0, 0.18, 0.36].map((delay) => (
                        <span
                          key={delay}
                          className="rq-signal-dot"
                          style={{
                            width: 4,
                            height: 4,
                            borderRadius: '50%',
                            background: 'var(--fare-fg)',
                            animationDelay: `${delay}s`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Botón cancelar búsqueda */}
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Cancelar búsqueda"
                  className="rq-icon-btn rq-pressable"
                  style={{ width: 32, height: 32, flexShrink: 0 }}
                >
                  <X size={14} />
                </button>
              </div>
            </Motion.div>
          ) : (
            <Motion.div
              key="idle"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="sheet-handle" />

              <div style={{ padding: '4px 12px 11px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
                    {effectiveOrigin && (
                      <div
                        style={{
                          flex: 1,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 7,
                          padding: '6px 10px',
                          borderRadius: 8,
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border-color)',
                          borderLeft: '3px solid var(--mangle)',
                          minWidth: 0,
                        }}
                      >
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            flexShrink: 0,
                            background: 'var(--mangle)',
                          }}
                        />
                        <span
                          style={{
                            fontSize: 11.5,
                            color: 'var(--text-primary)',
                            fontWeight: 600,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {originName || 'Cargando origen...'}
                        </span>
                      </div>
                    )}

                    {effectiveOrigin && effectiveDest && (
                      <Navigation size={12} className="hidden sm:block" style={{ color: 'var(--text-muted)', flexShrink: 0, transform: 'rotate(90deg)' }} />
                    )}

                    {effectiveDest && (
                      <div
                        style={{
                          flex: 1,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 7,
                          padding: '6px 10px',
                          borderRadius: 8,
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border-color)',
                          borderLeft: '3px solid var(--carnaval)',
                          minWidth: 0,
                        }}
                      >
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: 2,
                            flexShrink: 0,
                            background: 'var(--carnaval)',
                          }}
                        />
                        <span
                          style={{
                            fontSize: 11.5,
                            color: 'var(--text-primary)',
                            fontWeight: 600,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {destName || 'Cargando destino...'}
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Limpiar puntos"
                    className="rq-icon-btn rq-pressable"
                    style={{ width: 30, height: 30, flexShrink: 0 }}
                  >
                    <X size={13} />
                  </button>
                </div>

                {!hasBothPoints && (() => {
                  const missingRole = !effectiveOrigin ? 'origin' : 'destination';
                  const isPickingMissing = pinMode === missingRole;
                  if (onRequestPinMode && !isPickingMissing) {
                    const accentColor = missingRole === 'origin' ? 'var(--mangle)' : 'var(--carnaval)';
                    return (
                      <button
                        type="button"
                        onClick={() => onRequestPinMode(missingRole)}
                        className="rq-btn-ghost rq-pressable"
                        style={{
                          width: '100%',
                          padding: '8px 12px',
                          fontSize: 12,
                          fontWeight: 600,
                          justifyContent: 'center',
                          borderColor: `color-mix(in srgb, ${accentColor} 38%, var(--border-color))`,
                          color: 'var(--text-primary)',
                        }}
                      >
                        <MapPin size={13} color={accentColor} />
                        <span>
                          {missingRole === 'origin'
                            ? 'Marcar origen en el mapa'
                            : 'Marcar destino en el mapa'}
                        </span>
                      </button>
                    );
                  }
                  return (
                    <p style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', margin: 0 }}>
                      {!effectiveOrigin
                        ? 'Toca el mapa para fijar el punto de origen'
                        : isTouchDevice || isPickingMissing
                          ? 'Ahora toca el mapa para fijar el destino'
                          : 'Ahora toca o haz clic derecho en el mapa para fijar el destino'}
                    </p>
                  );
                })()}

                {hasBothPoints && (
                  <button
                    type="button"
                    onClick={handleSearch}
                    disabled={isNavigating}
                    className="rq-btn-primary rq-pressable"
                    style={{ width: '100%', padding: '10px 14px', fontSize: 13 }}
                  >
                    <Search size={14} /> Buscar ruta
                  </button>
                )}
              </div>
            </Motion.div>
          )}
        </AnimatePresence>
      </Motion.div>
    </div>
  );
}

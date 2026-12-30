/**
 * ============================================
 * RutaQuilla - BusPhotoLightbox
 * ============================================
 *
 * Modal portal (zIndex: 1450) para inspeccionar en grande la foto o librea
 * del bus, con Zoom 1× / 2× para leer la tablilla frontal, ficha de ruta,
 * atribución de crédito y tabs Bus 1 / Bus 2 en transbordos.
 */

import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, ZoomIn, ZoomOut, Bus, ExternalLink, CheckCircle2, Info } from 'lucide-react';
import OperatorBadge from './OperatorBadge';
import { getLiveryBackground } from '../utils/operatorBrand';
import { resolveBusPhoto, markBusPhotoFailed } from '../utils/busPhotoResolver';
import { fxTap } from '../utils/soundAndHaptics';

export default function BusPhotoLightbox({
  isOpen,
  route,
  secondaryRoute = null,
  onClose,
}) {
  const [activeBusIdx, setActiveBusIdx] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [loadedUrl, setLoadedUrl] = useState(null);
  const [failedUrls, setFailedUrls] = useState(() => new Set());

  const buses = useMemo(() => {
    const list = [];
    if (route) list.push(route);
    if (secondaryRoute) list.push(secondaryRoute);
    return list;
  }, [route, secondaryRoute]);

  const safeIdx = activeBusIdx < buses.length ? activeBusIdx : 0;
  const activeRoute = buses[safeIdx] || null;
  const photo = useMemo(() => (activeRoute ? resolveBusPhoto(activeRoute) : null), [activeRoute]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !activeRoute || !photo || typeof document === 'undefined') {
    return null;
  }

  const activeUrl = photo.url && !failedUrls.has(photo.url) ? photo.url : null;
  const isLoaded = Boolean(activeUrl && loadedUrl === activeUrl);
  const showFallback = !activeUrl;
  const liveryBg = getLiveryBackground(photo.brand);
  const isExactRoutePhoto = !showFallback && photo.source === 'route';

  const handleSwitchBus = (idx) => {
    fxTap();
    setActiveBusIdx(idx);
    setIsZoomed(false);
  };

  const handleToggleZoom = () => {
    if (showFallback) return;
    fxTap();
    setIsZoomed((z) => !z);
  };

  const handleClose = () => {
    fxTap();
    setIsZoomed(false);
    setActiveBusIdx(0);
    onClose?.();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Vista ampliada del bus ${photo.routeCode || photo.routeName}`}
      onClick={handleClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1450,
        width: '100vw',
        height: '100dvh',
        background: 'rgba(9, 12, 16, 0.88)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        paddingTop: 'max(12px, env(safe-area-inset-top, 12px))',
        paddingRight: 'max(14px, env(safe-area-inset-right, 14px))',
        paddingBottom: 'max(14px, env(safe-area-inset-bottom, 14px))',
        paddingLeft: 'max(14px, env(safe-area-inset-left, 14px))',
        boxSizing: 'border-box',
        touchAction: 'manipulation',
      }}
    >
      {/* Barra superior: Tabs de transbordo + Zoom + Cerrar */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          width: '100%',
          maxWidth: 680,
          margin: '0 auto',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexWrap: 'wrap' }}>
          {buses.length > 1 ? (
            buses.map((b, idx) => {
              const selected = idx === safeIdx;
              const code = b?.codigo || b?.name || b?.nombre || `Bus ${idx + 1}`;
              return (
                <button
                  key={`${idx}-${code}`}
                  type="button"
                  onClick={() => handleSwitchBus(idx)}
                  style={{
                    minHeight: 40,
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: `1px solid ${selected ? '#FFC21A' : 'rgba(255,255,255,0.22)'}`,
                    background: selected ? '#FFC21A' : 'rgba(255,255,255,0.08)',
                    color: selected ? '#14171C' : '#F4F1EA',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    touchAction: 'manipulation',
                  }}
                >
                  <span>Bus {idx + 1}</span>
                  {b?.codigo && (
                    <span
                      className="font-mono"
                      style={{
                        fontSize: 10.5,
                        padding: '1px 5px',
                        borderRadius: 4,
                        background: selected ? 'rgba(20,23,28,0.14)' : 'rgba(0,0,0,0.35)',
                      }}
                    >
                      {b.codigo}
                    </span>
                  )}
                </button>
              );
            })
          ) : (
            <span
              className="font-mono"
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: 'rgba(255,255,255,0.72)',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Referencia de bus
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {!showFallback && (
            <button
              type="button"
              onClick={handleToggleZoom}
              aria-label={isZoomed ? 'Reducir zoom a 1×' : 'Ampliar zoom a 2× para leer la tablilla'}
              style={{
                minWidth: 44,
                minHeight: 44,
                padding: '0 12px',
                borderRadius: 12,
                border: `1px solid ${isZoomed ? '#FFC21A' : 'rgba(255,255,255,0.22)'}`,
                background: isZoomed ? 'rgba(255, 194, 26, 0.2)' : 'rgba(255,255,255,0.1)',
                color: isZoomed ? '#FFC21A' : '#FFFFFF',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                touchAction: 'manipulation',
              }}
            >
              {isZoomed ? <ZoomOut size={16} /> : <ZoomIn size={16} />}
              <span className="font-mono">{isZoomed ? '2×' : '1×'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar vista ampliada"
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              border: '1px solid rgba(255,255,255,0.24)',
              background: 'rgba(255,255,255,0.12)',
              color: '#FFFFFF',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              touchAction: 'manipulation',
            }}
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Escenario central: Foto del bus (con Zoom 1×/2×) o tarjeta ampliada de librea */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          maxWidth: 'min(94vw, 680px)',
          margin: '10px auto',
        }}
      >
        {!showFallback ? (
          <div
            style={{
              position: 'relative',
              width: '100%',
              maxHeight: '62dvh',
              borderRadius: 14,
              overflow: isZoomed ? 'auto' : 'hidden',
              background: '#0D1014',
              border: '1px solid rgba(255,255,255,0.14)',
              boxShadow: '0 20px 50px rgba(0,0,0,0.55)',
              display: 'flex',
              alignItems: isZoomed ? 'flex-start' : 'center',
              justifyContent: isZoomed ? 'flex-start' : 'center',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {!isLoaded && (
              <div
                className="skeleton"
                style={{
                  position: 'absolute',
                  inset: 0,
                  minHeight: 220,
                  borderRadius: 0,
                }}
              />
            )}
            <img
              src={activeUrl}
              alt={`Bus ${photo.routeCode ? `${photo.routeCode} ` : ''}${photo.routeName}`}
              onClick={handleToggleZoom}
              onLoad={() => setLoadedUrl(activeUrl)}
              onError={() => {
                markBusPhotoFailed(activeUrl);
                setFailedUrls((prev) => {
                  const next = new Set(prev);
                  next.add(activeUrl);
                  return next;
                });
              }}
              style={{
                display: 'block',
                width: isZoomed ? '200%' : '100%',
                maxWidth: isZoomed ? 'none' : '100%',
                maxHeight: isZoomed ? 'none' : '62dvh',
                objectFit: 'contain',
                cursor: isZoomed ? 'zoom-out' : 'zoom-in',
                opacity: isLoaded ? 1 : 0,
                transition: 'opacity 180ms ease-out',
              }}
            />
          </div>
        ) : (
          <div
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: 460,
              aspectRatio: '16 / 10',
              borderRadius: 16,
              overflow: 'hidden',
              background: liveryBg,
              border: '1px solid rgba(255,255,255,0.22)',
              boxShadow: '0 20px 50px rgba(0,0,0,0.55)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              padding: 20,
              textAlign: 'center',
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(180deg, rgba(13,16,20,0.16) 0%, rgba(13,16,20,0.68) 100%)',
              }}
            />
            <Bus
              size={52}
              color="#FFFFFF"
              strokeWidth={1.8}
              style={{
                position: 'relative',
                zIndex: 1,
                filter: 'drop-shadow(0 3px 10px rgba(0,0,0,0.45))',
              }}
            />
            {photo.routeCode && (
              <div
                className="font-mono"
                style={{
                  position: 'relative',
                  zIndex: 1,
                  padding: '5px 14px',
                  borderRadius: 8,
                  background: 'rgba(13, 16, 20, 0.88)',
                  border: '1.5px solid rgba(255, 194, 26, 0.65)',
                  color: '#FFC21A',
                  fontSize: 18,
                  fontWeight: 800,
                  letterSpacing: '0.04em',
                }}
              >
                {photo.routeCode}
              </div>
            )}
            <p
              style={{
                position: 'relative',
                zIndex: 1,
                margin: 0,
                fontSize: 13,
                fontWeight: 600,
                color: '#F4F1EA',
                maxWidth: 320,
                textShadow: '0 1px 4px rgba(0,0,0,0.65)',
              }}
            >
              Librea oficial de {photo.operatorName || 'esta empresa'}. Verifica la tablilla frontal al abordar.
            </p>
          </div>
        )}
      </div>

      {/* Ficha inferior: código, nombre, OperatorBadge, estado de referencia y crédito */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 680,
          margin: '0 auto',
          padding: '12px 14px',
          borderRadius: 14,
          background: 'rgba(20, 24, 30, 0.94)',
          border: '1px solid rgba(255,255,255,0.14)',
          color: '#F4F1EA',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {photo.routeCode && (
            <span className="transit-code" style={{ fontSize: 11.5, padding: '2px 7px' }}>
              {photo.routeCode}
            </span>
          )}
          <h3
            className="font-display"
            style={{
              margin: 0,
              fontSize: 15,
              fontWeight: 700,
              color: '#FFFFFF',
              lineHeight: 1.25,
            }}
          >
            {photo.routeName}
          </h3>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          {photo.operatorName && (
            <OperatorBadge
              company={photo.operatorName}
              fallbackColor={photo.brand?.primary}
              size="md"
              maxWidth={220}
            />
          )}

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '3px 9px',
              borderRadius: 999,
              fontSize: 11,
              fontWeight: 600,
              background: isExactRoutePhoto
                ? 'rgba(16, 185, 129, 0.16)'
                : 'rgba(255, 194, 26, 0.16)',
              color: isExactRoutePhoto ? '#34D399' : '#FFC21A',
              border: `1px solid ${
                isExactRoutePhoto ? 'rgba(16, 185, 129, 0.35)' : 'rgba(255, 194, 26, 0.35)'
              }`,
            }}
          >
            {isExactRoutePhoto ? <CheckCircle2 size={12} /> : <Info size={12} />}
            <span>
              {isExactRoutePhoto
                ? 'Foto de esta ruta'
                : 'Referencia de empresa · Verifica la tablilla frontal'}
            </span>
          </span>
        </div>

        {!showFallback && photo.credit && (
          <div
            style={{
              marginTop: 7,
              fontSize: 10.5,
              color: 'rgba(255,255,255,0.62)',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              flexWrap: 'wrap',
            }}
          >
            <span>Crédito: {photo.credit}</span>
            {photo.creditUrl && (
              <a
                href={photo.creditUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: '#38BDF8',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  textDecoration: 'underline',
                }}
              >
                <span>Fuente</span>
                <ExternalLink size={10} />
              </a>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

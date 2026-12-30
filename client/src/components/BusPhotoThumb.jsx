/**
 * ============================================
 * RutaQuilla - BusPhotoThumb
 * ============================================
 *
 * Miniatura interactiva del bus con CLS = 0, señalización clara
 * de ampliación (pill con ZoomIn), soporte para transbordos (+2º bus)
 * y fallback silencioso inmediato a la librea cromática del operador.
 */

import { useState, useMemo } from 'react';
import { Bus, ZoomIn } from 'lucide-react';
import { getLiveryBackground } from '../utils/operatorBrand';
import { resolveBusPhoto, markBusPhotoFailed } from '../utils/busPhotoResolver';
import { fxTap } from '../utils/soundAndHaptics';

const SIZE_CONFIG = {
  xs: {
    className: 'rq-bus-thumb--xs',
    radius: 8,
    iconSize: 10,
    busIconSize: 16,
    showLabel: false,
    labelText: '',
  },
  sm: {
    className: 'rq-bus-thumb--sm',
    radius: 9,
    iconSize: 11,
    busIconSize: 20,
    showLabel: false,
    labelText: '',
  },
  md: {
    className: 'rq-bus-thumb--md',
    radius: 10,
    iconSize: 11,
    busIconSize: 22,
    showLabel: true,
    labelText: 'Ver bus',
  },
  hero: {
    className: 'rq-bus-thumb--hero',
    radius: 10,
    iconSize: 12,
    busIconSize: 30,
    showLabel: true,
    labelText: 'Toca para ampliar',
  },
};

export default function BusPhotoThumb({
  route,
  size = 'md',
  eager = false,
  onZoom,
  secondaryRoute = null,
  className = '',
  style,
}) {
  const photo = useMemo(() => resolveBusPhoto(route), [route]);
  const [loadedUrl, setLoadedUrl] = useState(null);
  const [failedUrl, setFailedUrl] = useState(null);

  if (!route) return null;

  const cfg = SIZE_CONFIG[size] || SIZE_CONFIG.md;
  const activeUrl = photo.url && photo.url !== failedUrl ? photo.url : null;
  const isLoaded = Boolean(activeUrl && loadedUrl === activeUrl);
  const showFallback = !activeUrl;
  const accentColor = photo.brand?.primary || route?.color || '#FFC21A';
  const liveryBg = getLiveryBackground(photo.brand);
  const hasSecondary = Boolean(secondaryRoute);
  const ariaName = [photo.routeCode, photo.routeName].filter(Boolean).join(' ');

  const handleClick = (e) => {
    e.stopPropagation();
    fxTap();
    onZoom?.({ route, secondaryRoute: secondaryRoute || null });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`rq-bus-thumb ${cfg.className} ${className}`.trim()}
      aria-label={`Ampliar foto del bus ${ariaName || 'de esta ruta'}`}
      title={`Ver bus ${ariaName || ''}`.trim()}
      style={{
        '--thumb-accent': accentColor,
        borderRadius: cfg.radius,
        ...style,
      }}
    >
      {/* Skeleton mientras carga la imagen real (CLS = 0) */}
      {!showFallback && !isLoaded && (
        <span
          className="skeleton"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 0,
          }}
        />
      )}

      {/* Imagen real del bus */}
      {!showFallback && (
        <img
          src={activeUrl}
          alt={`Bus ${ariaName || photo.operatorName || 'RutaQuilla'}`}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setLoadedUrl(activeUrl)}
          onError={() => {
            markBusPhotoFailed(activeUrl);
            setFailedUrl(activeUrl);
          }}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center 42%',
            opacity: isLoaded ? 1 : 0,
            transition: 'opacity 180ms ease-out',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Fallback elegante con librea cromática oficial + tablilla */}
      {showFallback && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: liveryBg,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: size === 'hero' ? 6 : 2,
            padding: size === 'xs' ? 4 : 6,
          }}
        >
          <span
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, rgba(13,16,20,0.18) 0%, rgba(13,16,20,0.52) 100%)',
            }}
          />
          <Bus
            size={cfg.busIconSize}
            color="#FFFFFF"
            strokeWidth={2}
            style={{
              position: 'relative',
              zIndex: 1,
              filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.45))',
            }}
          />
          {photo.routeCode && (
            <span
              className="font-mono"
              style={{
                position: 'relative',
                zIndex: 1,
                maxWidth: '92%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                padding: size === 'xs' ? '1px 4px' : size === 'hero' ? '2px 8px' : '1px 5px',
                borderRadius: 4,
                background: 'rgba(13, 16, 20, 0.82)',
                border: '1px solid rgba(255, 255, 255, 0.24)',
                color: '#FFC21A',
                fontSize: size === 'xs' ? 8.5 : size === 'hero' ? 12 : 9.5,
                fontWeight: 700,
                lineHeight: 1.2,
              }}
            >
              {photo.routeCode}
            </span>
          )}
          {size === 'hero' && photo.operatorName && (
            <span
              style={{
                position: 'relative',
                zIndex: 1,
                fontSize: 11,
                fontWeight: 700,
                color: '#FFFFFF',
                textShadow: '0 1px 3px rgba(0,0,0,0.65)',
                maxWidth: '90%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {photo.operatorName}
            </span>
          )}
        </span>
      )}

      {/* Chip +2º bus en transbordos */}
      {hasSecondary && size !== 'xs' && (
        <span
          className="font-mono"
          style={{
            position: 'absolute',
            top: 4,
            left: 4,
            zIndex: 2,
            padding: '1.5px 5px',
            borderRadius: 5,
            background: 'rgba(13, 16, 20, 0.82)',
            border: '1px solid rgba(255, 194, 26, 0.45)',
            color: '#FFC21A',
            fontSize: 8.5,
            fontWeight: 700,
            lineHeight: 1.25,
            pointerEvents: 'none',
          }}
        >
          +2º bus
        </span>
      )}

      {/* Pill interactiva de ampliación en esquina inferior derecha */}
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          right: size === 'xs' ? 3 : 5,
          bottom: size === 'xs' ? 3 : 5,
          zIndex: 2,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 3,
          padding: cfg.showLabel ? '2px 6px' : '3px',
          borderRadius: 999,
          background: 'rgba(13, 16, 20, 0.76)',
          border: '1px solid rgba(255, 255, 255, 0.22)',
          backdropFilter: 'blur(4px)',
          WebkitBackdropFilter: 'blur(4px)',
          color: '#FFFFFF',
          fontSize: size === 'hero' ? 10.5 : 9,
          fontWeight: 700,
          lineHeight: 1,
          pointerEvents: 'none',
        }}
      >
        <ZoomIn size={cfg.iconSize} strokeWidth={2.2} />
        {cfg.showLabel && <span>{cfg.labelText}</span>}
      </span>
    </button>
  );
}

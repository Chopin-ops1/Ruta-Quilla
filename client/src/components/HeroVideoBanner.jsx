import { useState, useEffect } from 'react';
import { motion as Motion, AnimatePresence } from 'motion/react';

const LIVE_ROUTE_TICKER = [
  { code: 'C20', street: 'Calle 72', color: '#FFC21A' },
  { code: 'R1', street: 'Murillo', color: '#3B8BF0' },
  { code: 'A8-2', street: 'Vía 40', color: '#1F9D6B' },
  { code: 'B1', street: 'Malecón', color: '#F97316' },
];

/**
 * Banner de video editorial diurno optimizado para Web escritorio, Web móvil y Android.
 * - Muestra el poster de inmediato sincronizado al fotograma 0 del loop sin cortes
 * - Prioriza WebM VP9 ligero con fallback a H.264 MP4 y movimiento Ken Burns sutil
 * - Incluye ticker opcional de corredores activos en Barranquilla
 * - Respeta prefers-reduced-motion mostrando únicamente la imagen estática
 */
export default function HeroVideoBanner({
  height = 132,
  borderRadius = 0,
  fadeTo = 'var(--bg-dark)',
  badgeText = null,
  showRouteTicker = false,
  tickerPlacement = 'top-right',
  children = null,
  className = '',
}) {
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [videoReady, setVideoReady] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [tickerIdx, setTickerIdx] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!showRouteTicker || reducedMotion) return undefined;
    const timer = setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % LIVE_ROUTE_TICKER.length);
    }, 3400);
    return () => clearInterval(timer);
  }, [showRouteTicker, reducedMotion]);

  const showVideo = !reducedMotion && !videoError;
  const activeRoute = LIVE_ROUTE_TICKER[reducedMotion ? 0 : tickerIdx];
  const tickerPosStyle =
    tickerPlacement === 'bottom-right'
      ? { bottom: 14, right: 12 }
      : { top: 10, right: 12 };

  return (
    <div
      className={`relative w-full overflow-hidden ${className}`}
      style={{
        height,
        borderRadius,
        background: 'var(--bg-surface)',
      }}
    >
      {/* Capa media con paneo lento GPU */}
      <div
        className={reducedMotion ? '' : 'rq-hero-pan'}
        style={{ position: 'absolute', inset: 0 }}
      >
        <img
          src="/media/barranquilla-hero-poster.jpg"
          alt=""
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center 52%',
            display: 'block',
          }}
        />

        {showVideo && (
          <video
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            poster="/media/barranquilla-hero-poster.jpg"
            onCanPlay={() => setVideoReady(true)}
            onError={() => setVideoError(true)}
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center 52%',
              opacity: videoReady ? 1 : 0,
              transition: 'opacity 0.35s ease',
              pointerEvents: 'none',
            }}
          >
            <source src="/media/barranquilla-hero.webm" type="video/webm" />
            <source src="/media/barranquilla-hero.mp4" type="video/mp4" />
          </video>
        )}
      </div>

      {/* Degradado superior sutil + fundido inferior limpio */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: `linear-gradient(180deg, rgba(13, 16, 20, 0.24) 0%, rgba(13, 16, 20, 0.05) 48%, ${fadeTo} 100%)`,
          pointerEvents: 'none',
        }}
      />

      {badgeText && (
        <span
          className="inline-flex items-center gap-1.5 font-mono uppercase tracking-wider"
          style={{
            position: 'absolute',
            top: 10,
            left: 12,
            zIndex: 2,
            fontSize: 9.5,
            fontWeight: 700,
            padding: '3.5px 8.5px',
            borderRadius: 999,
            background: 'rgba(13, 16, 20, 0.72)',
            border: '1px solid rgba(255, 194, 26, 0.34)',
            color: '#FFC21A',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
          }}
        >
          <span
            className={reducedMotion ? '' : 'animate-pulse'}
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: '#1F9D6B',
              boxShadow: '0 0 6px rgba(31, 157, 107, 0.85)',
            }}
          />
          {badgeText}
        </span>
      )}

      {showRouteTicker && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            ...tickerPosStyle,
            zIndex: 2,
            pointerEvents: 'none',
          }}
        >
          <AnimatePresence mode="wait">
            <Motion.div
              key={activeRoute.code}
              initial={{ opacity: 0, y: 6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center gap-1.5"
              style={{
                padding: '3.5px 9px',
                borderRadius: 999,
                background: 'rgba(13, 16, 20, 0.72)',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                backdropFilter: 'blur(8px)',
                WebkitBackdropFilter: 'blur(8px)',
                color: '#F3F1EA',
                fontSize: 10.5,
                fontWeight: 600,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: activeRoute.color,
                }}
              />
              <span className="font-mono" style={{ color: '#FFC21A', fontWeight: 700 }}>
                {activeRoute.code}
              </span>
              <span style={{ opacity: 0.7 }}>·</span>
              <span>{activeRoute.street}</span>
            </Motion.div>
          </AnimatePresence>
        </div>
      )}

      {children && <div className="relative z-10 h-full">{children}</div>}
    </div>
  );
}

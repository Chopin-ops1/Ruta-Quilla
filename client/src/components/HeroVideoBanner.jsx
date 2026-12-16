import { useState, useEffect } from 'react';

/**
 * Banner de video editorial diurno optimizado para Web escritorio, Web móvil y Android.
 * - Muestra el poster de inmediato para evitar parpadeos al cargar
 * - Prioriza WebM VP9 ligero con fallback a H.264 MP4
 * - Respeta prefers-reduced-motion mostrando únicamente la imagen estática
 */
export default function HeroVideoBanner({
  height = 132,
  borderRadius = 0,
  fadeTo = 'var(--bg-dark)',
  badgeText = null,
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

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const showVideo = !reducedMotion && !videoError;

  return (
    <div
      className={`relative w-full overflow-hidden ${className}`}
      style={{
        height,
        borderRadius,
        background: 'var(--bg-surface)',
      }}
    >
      {/* Poster inmediato */}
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

      {/* Loop de video diurno */}
      {showVideo && (
        <video
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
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

      {/* Degradado superior sutil + fundido inferior limpio */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: `linear-gradient(180deg, rgba(13, 16, 20, 0.18) 0%, rgba(13, 16, 20, 0.06) 46%, ${fadeTo} 100%)`,
          pointerEvents: 'none',
        }}
      />

      {badgeText && (
        <span
          className="transit-code"
          style={{
            position: 'absolute',
            top: 10,
            left: 12,
            zIndex: 2,
            fontSize: 9.5,
            padding: '2px 7px',
            '--route-color': '#FFC21A',
          }}
        >
          {badgeText}
        </span>
      )}

      {children && <div className="relative z-10 h-full">{children}</div>}
    </div>
  );
}

/**
 * ============================================
 * RutaQuilla - Banner de actualización PWA (iOS / Web)
 * ============================================
 *
 * Escucha el evento 'rq-sw-update-available' disparado por main.jsx
 * cuando un nuevo Service Worker queda en espera, y permite al usuario
 * aplicar la actualización sin perder sesiones ni romper chunks en vuelo.
 */

import { useState, useEffect, useRef } from 'react';
import { RefreshCw, X, Sparkles } from 'lucide-react';
import { isNativeApp } from '../utils/platform';
import { fxTap, fxRouteFound } from '../utils/soundAndHaptics';

export default function PWAUpdateBanner({ bottomOffset = 16 }) {
  const [registration, setRegistration] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const reloadedRef = useRef(false);

  useEffect(() => {
    if (isNativeApp() || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return undefined;
    }

    const handleUpdateAvailable = (event) => {
      const reg = event?.detail?.registration || null;
      if (!reg) return;
      setRegistration(reg);
      setDismissed(false);
    };

    const handleControllerChange = () => {
      if (reloadedRef.current) return;
      reloadedRef.current = true;
      window.location.reload();
    };

    window.addEventListener('rq-sw-update-available', handleUpdateAvailable);
    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    return () => {
      window.removeEventListener('rq-sw-update-available', handleUpdateAvailable);
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, []);

  if (isNativeApp() || !registration || dismissed) return null;

  const handleApplyUpdate = () => {
    fxRouteFound();
    setUpdating(true);
    const waiting = registration.waiting;
    if (waiting) {
      waiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  };

  const handleDismiss = () => {
    fxTap();
    setDismissed(true);
  };

  return (
    <div
      className="animate-slide-up rq-sheet"
      role="status"
      aria-live="polite"
      aria-label="Nueva versión de RutaQuilla disponible"
      style={{
        position: 'fixed',
        bottom: `calc(${Math.max(14, bottomOffset)}px + var(--safe-bottom))`,
        left: 12,
        right: 12,
        zIndex: 1160,
        maxWidth: 420,
        margin: '0 auto',
        borderRadius: 14,
        overflow: 'hidden',
        borderColor: 'color-mix(in srgb, var(--mangle) 42%, var(--border-color))',
      }}
    >
      <div style={{ display: 'flex', height: 3 }}>
        <div style={{ width: '50%', background: 'var(--mangle)' }} />
        <div style={{ width: '30%', background: 'var(--brand)' }} />
        <div style={{ width: '20%', background: 'var(--caribe)' }} />
      </div>

      <div className="p-3 flex items-center gap-2.5">
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 9,
            flexShrink: 0,
            background: 'var(--mangle-soft)',
            color: 'var(--mangle)',
            border: '1px solid color-mix(in srgb, var(--mangle) 30%, transparent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Sparkles size={16} />
        </div>

        <div className="min-w-0 flex-1">
          <p
            className="font-display text-[12.5px] font-bold leading-snug m-0"
            style={{ color: 'var(--text-primary)' }}
          >
            Nueva versión de RutaQuilla disponible
          </p>
          <p
            className="text-[11px] leading-snug m-0"
            style={{ color: 'var(--text-secondary)' }}
          >
            Actualiza para aplicar las últimas mejoras.
          </p>
        </div>

        <button
          type="button"
          onClick={handleApplyUpdate}
          disabled={updating}
          className="rq-btn-primary px-3 py-1.5 text-[11px] font-bold inline-flex items-center gap-1.5 flex-shrink-0"
        >
          <RefreshCw size={12} className={updating ? 'animate-spin' : ''} />
          {updating ? 'Actualizando' : 'Actualizar'}
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Cerrar aviso de actualización"
          className="w-6 h-6 rounded-md flex items-center justify-center border-0 cursor-pointer flex-shrink-0"
          style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
}

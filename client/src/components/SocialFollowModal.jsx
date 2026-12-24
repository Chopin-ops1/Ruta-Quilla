/**
 * ============================================
 * RutaQuilla - Modal de Redes Sociales (Auto 1x/día + Manual)
 * ============================================
 *
 * - En modo automático aparece máximo 1 vez al día (zona horaria Colombia UTC-5).
 * - Coordina un cooldown en sessionStorage con DailyCommunityModal para no
 *   mostrar dos popups seguidos al abrir la app.
 * - En modo manual (Header / menús / Comunidad) se abre inmediatamente.
 */

import { useState, useEffect, useRef } from 'react';
import { X, Sparkles } from 'lucide-react';
import { fxTap } from '../utils/soundAndHaptics';
import { getColombiaTodayKey } from './DailyCommunityModal';
import SocialNetworksShowcase, { resolveSocialLinks } from './SocialNetworksShowcase';

export const SOCIAL_REMINDER_KEY = 'rutaquilla_social_prompt_v1';
export const AUTO_POPUP_SESSION_KEY = 'rutaquilla_last_auto_popup_at';
const AUTO_POPUP_GAP_MS = 120 * 1000; // 2 min mínimo entre popups automáticos

function wasShownToday() {
  try {
    return localStorage.getItem(SOCIAL_REMINDER_KEY) === getColombiaTodayKey();
  } catch {
    return false;
  }
}

function markShownToday() {
  try {
    localStorage.setItem(SOCIAL_REMINDER_KEY, getColombiaTodayKey());
  } catch {
    // ignore storage errors
  }
}

function isAutoPopupCoolingDown() {
  try {
    const last = Number(sessionStorage.getItem(AUTO_POPUP_SESSION_KEY) || 0);
    return last > 0 && Date.now() - last < AUTO_POPUP_GAP_MS;
  } catch {
    return false;
  }
}

function recordAutoPopupClosed() {
  try {
    sessionStorage.setItem(AUTO_POPUP_SESSION_KEY, String(Date.now()));
  } catch {
    // ignore storage errors
  }
}

export default function SocialFollowModal({
  socialConfig,
  manualOpen = false,
  onCloseManual,
  blocked = false,
  onVisibilityChange,
}) {
  const [autoOpen, setAutoOpen] = useState(false);
  const autoOpenedRef = useRef(false);
  const links = resolveSocialLinks(socialConfig);

  const isOpen = manualOpen || autoOpen;

  useEffect(() => {
    onVisibilityChange?.(isOpen);
  }, [isOpen, onVisibilityChange]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    if (links.dailyPopupEnabled === false || blocked || isOpen) return;
    if (wasShownToday() || isAutoPopupCoolingDown()) return;

    const timer = setTimeout(() => {
      if (wasShownToday() || isAutoPopupCoolingDown()) return;
      markShownToday();
      autoOpenedRef.current = true;
      setAutoOpen(true);
    }, 2200);

    return () => clearTimeout(timer);
  }, [links.dailyPopupEnabled, blocked, isOpen]);

  const handleClose = () => {
    fxTap();
    if (autoOpenedRef.current) {
      autoOpenedRef.current = false;
      recordAutoPopupClosed();
    }
    setAutoOpen(false);
    if (manualOpen) onCloseManual?.();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[2195] flex items-center justify-center rq-modal-backdrop animate-fade-in"
      style={{ background: 'rgba(13, 16, 20, 0.72)', backdropFilter: 'blur(6px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rq-social-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className="w-full max-w-[460px] rounded-2xl rq-modal-dialog animate-slide-up"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Barra tricolor de señalética */}
        <div style={{ display: 'flex', height: 3, flexShrink: 0 }}>
          <div style={{ width: '40%', background: 'var(--brand)' }} />
          <div style={{ width: '30%', background: 'var(--mangle)' }} />
          <div style={{ width: '30%', background: 'var(--caribe)' }} />
        </div>

        {/* Cabecera */}
        <div
          className="px-5 py-4 flex items-start justify-between gap-3 flex-shrink-0"
          style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-color)' }}
        >
          <div className="min-w-0">
            <div
              className="font-mono inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider mb-1.5"
              style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
            >
              <Sparkles size={11} />
              Comunidad · Barranquilla
            </div>
            <h2
              id="rq-social-modal-title"
              className="font-display text-[17.5px] font-extrabold leading-snug m-0"
              style={{ color: 'var(--text-primary)' }}
            >
              ¡Síguenos en nuestras redes!
            </h2>
            <p className="text-[12px] leading-snug m-0 mt-1" style={{ color: 'var(--text-secondary)' }}>
              Enterate de rutas, novedades y tips pa&apos; moverte mejor por La Arenosa.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar ventana de redes sociales"
            className="rq-icon-btn"
            style={{ width: 32, height: 32 }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="p-4 sm:p-5 space-y-3.5 rq-modal-body">
          <SocialNetworksShowcase
            socialConfig={socialConfig}
            layout="stack"
            onNetworkClick={() => {
              if (autoOpenedRef.current) {
                autoOpenedRef.current = false;
                recordAutoPopupClosed();
              }
              setAutoOpen(false);
              if (manualOpen) onCloseManual?.();
            }}
          />

          <button
            type="button"
            onClick={handleClose}
            className="rq-btn-ghost w-full py-2.5 text-xs font-semibold"
          >
            Seguir explorando el mapa
          </button>
        </div>
      </div>
    </div>
  );
}

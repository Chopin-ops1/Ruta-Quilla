/**
 * ============================================
 * RutaQuilla - Anuncio Diario de Apoyo Voluntario
 * ============================================
 *
 * Se muestra automáticamente (según maxShowsPerDay, zona horaria Colombia UTC-5)
 * invitando a apoyar el proyecto con una donación voluntaria para mantener
 * los servidores 24/7. (Las redes sociales viven ahora en SocialFollowModal).
 */

import { useState, useEffect, useRef } from 'react';
import { X, Heart, Sparkles, Target } from 'lucide-react';
import { mapsAPI } from '../services/api';
import { fxTap, fxRouteFound } from '../utils/soundAndHaptics';
import { BusSolidarioSvg } from './BarranquillaIllustrations';

export const DAILY_REMINDER_KEY = 'rutaquilla_daily_prompt_v2';
const LEGACY_DAILY_KEY = 'rutaquilla_daily_prompt_date_v1';
const AUTO_POPUP_SESSION_KEY = 'rutaquilla_last_auto_popup_at';
const AUTO_POPUP_GAP_MS = 120 * 1000; // 2 min mínimo entre popups automáticos
const COOLDOWN_MS = 3 * 60 * 60 * 1000; // Mínimo 3 horas entre la 1.ª y 2.ª aparición del día

const DEFAULT_REMINDER = {
  enabled: true,
  maxShowsPerDay: 2,
  title: '¡Gracias por moverte con RutaQuilla!',
  message:
    'RutaQuilla es gratis e independiente para toda Barranquilla. Apóyanos si puedes para mantener los servidores 24/7 y seguir mejorando tus rutas.',
  donationCtaLabel: 'Apoyar con una donación',
};

export function getColombiaTodayKey(now = new Date()) {
  const ts = now instanceof Date ? now.getTime() : Date.now();
  const col = new Date(ts - 5 * 60 * 60 * 1000);
  return col.toISOString().slice(0, 10);
}

function readDailyState(todayKey) {
  try {
    const raw = localStorage.getItem(DAILY_REMINDER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.date === todayKey) {
        return {
          date: todayKey,
          count: Math.max(0, Number(parsed.count) || 0),
          lastShownAt: Number(parsed.lastShownAt) || 0,
        };
      }
    }
    const legacy = localStorage.getItem(LEGACY_DAILY_KEY);
    if (legacy === todayKey) {
      return { date: todayKey, count: 1, lastShownAt: Date.now() - COOLDOWN_MS - 1000 };
    }
  } catch {
    // ignore storage errors
  }
  return { date: todayKey, count: 0, lastShownAt: 0 };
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

function canShowToday(maxShowsPerDay = 2) {
  if (isAutoPopupCoolingDown()) return false;
  const todayKey = getColombiaTodayKey();
  const state = readDailyState(todayKey);
  if (state.count >= maxShowsPerDay) return false;
  if (state.count > 0 && Date.now() - state.lastShownAt < COOLDOWN_MS) return false;
  return true;
}

function recordShownToday() {
  const todayKey = getColombiaTodayKey();
  const state = readDailyState(todayKey);
  try {
    localStorage.setItem(
      DAILY_REMINDER_KEY,
      JSON.stringify({
        date: todayKey,
        count: state.count + 1,
        lastShownAt: Date.now(),
      })
    );
  } catch {
    // ignore storage limits
  }
}

export default function DailyCommunityModal({
  reminderConfig,
  donationConfig,
  donationEnabled = true,
  blocked = false,
  onOpenDonation,
  onVisibilityChange,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const autoOpenedRef = useRef(false);

  const cfg = {
    ...DEFAULT_REMINDER,
    ...(reminderConfig || {}),
  };

  const maxShows = Math.max(1, Math.min(6, Number(cfg.maxShowsPerDay || 2)));

  const goalEnabled = donationEnabled !== false && donationConfig?.goalEnabled !== false;
  const goalCurrent = Math.max(0, Number(donationConfig?.goalCurrent || 0));
  const goalTarget = Math.max(1, Number(donationConfig?.goalTarget || 50));
  const goalCurrency = donationConfig?.goalCurrency === 'COP' ? 'COP' : 'USD';
  const goalPct = Math.min(100, Math.round((goalCurrent / goalTarget) * 100));
  const fmtAmt = (v) =>
    goalCurrency === 'COP'
      ? `$${Math.round(v).toLocaleString('es-CO')} COP`
      : `$${Number.isInteger(v) ? v : v.toFixed(1)} USD`;

  useEffect(() => {
    onVisibilityChange?.(isOpen);
  }, [isOpen, onVisibilityChange]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (autoOpenedRef.current) {
          autoOpenedRef.current = false;
          recordAutoPopupClosed();
        }
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (donationEnabled === false || cfg.enabled === false || blocked || isOpen) return;
    if (!canShowToday(maxShows)) return;

    const timer = setTimeout(() => {
      if (!canShowToday(maxShows)) return;
      recordShownToday();
      autoOpenedRef.current = true;
      setIsOpen(true);
    }, 1200);

    return () => clearTimeout(timer);
  }, [donationEnabled, cfg.enabled, blocked, isOpen, maxShows]);

  if (!isOpen || blocked || donationEnabled === false || cfg.enabled === false) return null;

  const handleClose = () => {
    fxTap();
    if (autoOpenedRef.current) {
      autoOpenedRef.current = false;
      recordAutoPopupClosed();
    }
    setIsOpen(false);
  };

  const handleDonate = () => {
    fxRouteFound();
    mapsAPI.trackEvent('donation_click');
    if (autoOpenedRef.current) {
      autoOpenedRef.current = false;
      recordAutoPopupClosed();
    }
    setIsOpen(false);
    onOpenDonation?.();
  };

  return (
    <div
      className="fixed inset-0 z-[2190] flex items-center justify-center rq-modal-backdrop animate-fade-in"
      style={{ background: 'rgba(13, 16, 20, 0.72)', backdropFilter: 'blur(6px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rq-daily-reminder-title"
    >
      <div
        className="w-full max-w-[440px] rounded-2xl rq-modal-dialog animate-slide-up"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Barra tricolor de señalética */}
        <div style={{ display: 'flex', height: 3, flexShrink: 0 }}>
          <div style={{ width: '46%', background: 'var(--brand)' }} />
          <div style={{ width: '28%', background: 'var(--mangle)' }} />
          <div style={{ width: '26%', background: 'var(--caribe)' }} />
        </div>

        {/* Cabecera */}
        <div
          className="px-5 py-4 flex items-start justify-between gap-3 flex-shrink-0"
          style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-color)' }}
        >
          <div className="min-w-0">
            <div
              className="font-mono inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider mb-1.5"
              style={{ background: 'var(--mangle-soft)', color: 'var(--mangle)' }}
            >
              <Sparkles size={11} />
              Apoyo · Barranquilla
            </div>
            <h2
              id="rq-daily-reminder-title"
              className="font-display text-[17.5px] font-extrabold leading-snug m-0"
              style={{ color: 'var(--text-primary)' }}
            >
              {cfg.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar recordatorio diario"
            className="rq-icon-btn"
            style={{ width: 32, height: 32 }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="p-4 sm:p-5 space-y-4 rq-modal-body">
          <div
            className="rounded-xl p-3 flex flex-col sm:flex-row items-center gap-3"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
          >
            <BusSolidarioSvg />
            <p className="text-[12.5px] leading-relaxed m-0" style={{ color: 'var(--text-secondary)' }}>
              {cfg.message}
            </p>
          </div>

          {/* Tarjeta Donación */}
          <div
            className="p-3.5 rounded-xl space-y-2.5"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid color-mix(in srgb, var(--mangle) 38%, var(--border-color))',
              borderLeft: '4px solid var(--mangle)',
            }}
          >
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: 'var(--mangle-soft)', color: 'var(--mangle)' }}
              >
                <Heart size={15} />
              </div>
              <div className="min-w-0">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--mangle)' }}>
                  Apoyo voluntario
                </div>
                <div className="text-[12px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  Ayúdanos a mantener servidores y desbloquea la insignia <strong style={{ color: 'var(--text-primary)' }}>💛 Impulsor Quilla</strong>, estilos exclusivos y Quilla-Pass.
                </div>
              </div>
            </div>

            {goalEnabled && (
              <div
                className="p-2.5 rounded-lg space-y-1.5"
                style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
              >
                <div className="flex items-center justify-between gap-2 text-[10.5px]">
                  <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--caribe)' }}>
                    <Target size={11} />
                    Meta Ko-fi
                  </span>
                  <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                    {fmtAmt(goalCurrent)} / {fmtAmt(goalTarget)} ({goalPct}%)
                  </span>
                </div>
                <div
                  className="w-full rounded-full overflow-hidden"
                  style={{ height: 7, background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
                >
                  <div
                    className="rq-goal-shimmer h-full"
                    style={{
                      width: `${Math.max(goalPct > 0 ? 4 : 0, goalPct)}%`,
                      background: 'linear-gradient(90deg, var(--caribe), var(--mangle))',
                      transition: 'width 0.35s ease',
                    }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleDonate}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-90"
              style={{
                background: 'var(--mangle)',
                color: '#FFFFFF',
                border: 'none',
              }}
            >
              <Heart size={13} />
              <span>{cfg.donationCtaLabel}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="rq-btn-ghost w-full py-2 text-xs font-semibold"
          >
            Continuar al mapa
          </button>
        </div>
      </div>
    </div>
  );
}

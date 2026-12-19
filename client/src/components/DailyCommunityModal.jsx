/**
 * ============================================
 * RutaQuilla - Anuncio Diario de Comunidad y Apoyo
 * ============================================
 *
 * Se muestra automáticamente una vez al día (zona horaria Colombia UTC-5)
 * al abrir la aplicación por primera vez en el día, invitando a:
 * 1. Seguir a RutaQuilla en Instagram (@ruta.quilla)
 * 2. Apoyar el proyecto con una donación voluntaria
 */

import { useState, useEffect } from 'react';
import { X, Heart, ExternalLink, Sparkles, Target } from 'lucide-react';
import { mapsAPI } from '../services/api';
import { fxTap, fxRouteFound } from '../utils/soundAndHaptics';
import { BusSolidarioSvg } from './BarranquillaIllustrations';

export const DAILY_REMINDER_KEY = 'rutaquilla_daily_prompt_v2';
const LEGACY_DAILY_KEY = 'rutaquilla_daily_prompt_date_v1';
const COOLDOWN_MS = 3 * 60 * 60 * 1000; // Mínimo 3 horas entre la 1.ª y 2.ª aparición del día

const DEFAULT_REMINDER = {
  enabled: true,
  maxShowsPerDay: 2,
  instagramHandle: '@ruta.quilla',
  instagramUrl: 'https://instagram.com/ruta.quilla',
  title: '¡Gracias por moverte con RutaQuilla!',
  message:
    'RutaQuilla es gratis e independiente para toda Barranquilla. Síguenos en Instagram para novedades de rutas y apóyanos si puedes para mantener los servidores 24/7.',
  donationCtaLabel: 'Apoyar con una donación',
  instagramCtaLabel: 'Seguir en Instagram',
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

function canShowToday(maxShowsPerDay = 2) {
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

  const cfg = {
    ...DEFAULT_REMINDER,
    ...(reminderConfig || {}),
  };

  const maxShows = Math.max(1, Math.min(6, Number(cfg.maxShowsPerDay || 2)));
  const rawUrl = String(cfg.instagramUrl || DEFAULT_REMINDER.instagramUrl).trim();
  const safeInstagramUrl = /^https:\/\//i.test(rawUrl) ? rawUrl : DEFAULT_REMINDER.instagramUrl;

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
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (cfg.enabled === false || blocked || isOpen) return;
    if (!canShowToday(maxShows)) return;

    const timer = setTimeout(() => {
      if (!canShowToday(maxShows)) return;
      recordShownToday();
      setIsOpen(true);
    }, 1200);

    return () => clearTimeout(timer);
  }, [cfg.enabled, blocked, isOpen, maxShows]);

  if (!isOpen || blocked || cfg.enabled === false) return null;

  const handleClose = () => {
    fxTap();
    setIsOpen(false);
  };

  const handleInstagram = () => {
    fxRouteFound();
    mapsAPI.trackEvent('instagram_click');
    setIsOpen(false);
    window.open(safeInstagramUrl, '_blank', 'noopener,noreferrer');
  };

  const handleDonate = () => {
    fxRouteFound();
    mapsAPI.trackEvent('donation_click');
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
              style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
            >
              <Sparkles size={11} />
              Comunidad · Barranquilla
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

          {/* Tarjeta Instagram */}
          <div
            className="p-3.5 rounded-xl space-y-2.5"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid color-mix(in srgb, var(--brand) 36%, var(--border-color))',
              borderLeft: '4px solid var(--brand)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, #F58529 0%, #DD2A7B 55%, #8134AF 100%)',
                    color: '#FFFFFF',
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--brand)' }}>
                    Novedades y rutas al día
                  </div>
                  <div className="text-[13px] font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                    {cfg.instagramHandle}
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleInstagram}
              className="rq-btn-primary w-full py-2.5 px-4 text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              <span>{cfg.instagramCtaLabel}</span>
              <ExternalLink size={12} />
            </button>
          </div>

          {/* Tarjeta Donación */}
          {donationEnabled !== false && (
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
          )}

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

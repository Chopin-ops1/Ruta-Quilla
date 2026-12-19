/**
 * ============================================
 * RutaQuilla - Invitación Periódica App Android
 * ============================================
 *
 * Invita de forma ocasional (no en cada entrada) a quienes usan
 * la web a instalar la aplicación oficial Android con guía completa
 * para Chrome, App de Google, Archivos y Play Protect.
 */

import { useState, useEffect } from 'react';
import { Smartphone, Download, X, ShieldCheck, Check } from 'lucide-react';
import { isNativeApp, isIOSBrowser, isAndroidBrowser } from '../utils/platform';
import { fxTap, fxRouteFound } from '../utils/soundAndHaptics';

const ANDROID_INVITE_STORAGE_KEY = 'rutaquilla_android_invite_v1';
const SESSION_VISIT_KEY = 'rutaquilla_android_visit_counted_v1';
const SESSION_SHOWN_KEY = 'rutaquilla_android_invite_shown_v1';
const COOKIES_CONSENT_KEY = 'rutaquilla_cookies_accepted';

const BASE_COOLDOWN_MS = 5 * 24 * 60 * 60 * 1000; // 5 días
const EXTENDED_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000; // 14 días tras 3 descartes

function readInviteState() {
  try {
    const raw = localStorage.getItem(ANDROID_INVITE_STORAGE_KEY);
    if (!raw) {
      return { visits: 0, lastShownAt: 0, dismissCount: 0, permanentOptOut: false };
    }
    const parsed = JSON.parse(raw);
    return {
      visits: Number(parsed?.visits) || 0,
      lastShownAt: Number(parsed?.lastShownAt) || 0,
      dismissCount: Number(parsed?.dismissCount) || 0,
      permanentOptOut: Boolean(parsed?.permanentOptOut),
    };
  } catch {
    return { visits: 0, lastShownAt: 0, dismissCount: 0, permanentOptOut: false };
  }
}

function writeInviteState(nextState) {
  try {
    localStorage.setItem(ANDROID_INVITE_STORAGE_KEY, JSON.stringify(nextState));
  } catch {
    // Ignorado si el almacenamiento está restringido
  }
}

function registerSessionVisit() {
  const current = readInviteState();
  try {
    if (sessionStorage.getItem(SESSION_VISIT_KEY) === 'true') {
      return current;
    }
    sessionStorage.setItem(SESSION_VISIT_KEY, 'true');
  } catch {
    return current;
  }
  const updated = { ...current, visits: current.visits + 1 };
  writeInviteState(updated);
  return updated;
}

function isEligibleToInvite(state) {
  if (isNativeApp() || isIOSBrowser()) return false;
  if (!state || state.permanentOptOut) return false;
  if (state.visits < 2) return false;

  try {
    if (sessionStorage.getItem(SESSION_SHOWN_KEY) === 'true') return false;
    if (localStorage.getItem(COOKIES_CONSENT_KEY) !== 'true') return false;
  } catch {
    return false;
  }

  if (state.lastShownAt > 0) {
    const cooldown = state.dismissCount >= 3 ? EXTENDED_COOLDOWN_MS : BASE_COOLDOWN_MS;
    if (Date.now() - state.lastShownAt < cooldown) {
      return false;
    }
  }
  return true;
}

export default function AndroidAppInviteBanner({
  blocked = false,
  bottomOffset = 16,
  onOpenInstallGuide,
}) {
  const [visible, setVisible] = useState(false);
  const androidWeb = isAndroidBrowser();

  useEffect(() => {
    if (isNativeApp() || isIOSBrowser()) return undefined;

    const state = registerSessionVisit();
    if (blocked || visible) return undefined;
    if (!isEligibleToInvite(state)) return undefined;

    const timer = setTimeout(() => {
      const latest = readInviteState();
      if (!isEligibleToInvite(latest)) return;
      writeInviteState({ ...latest, lastShownAt: Date.now() });
      try {
        sessionStorage.setItem(SESSION_SHOWN_KEY, 'true');
      } catch {
        // Ignorado
      }
      setVisible(true);
    }, 9000);

    return () => clearTimeout(timer);
  }, [blocked, visible]);

  if (!visible || blocked || isNativeApp() || isIOSBrowser()) return null;

  const handleDismiss = () => {
    fxTap();
    const current = readInviteState();
    writeInviteState({
      ...current,
      lastShownAt: Date.now(),
      dismissCount: current.dismissCount + 1,
    });
    setVisible(false);
  };

  const handlePermanentOptOut = () => {
    fxTap();
    const current = readInviteState();
    writeInviteState({
      ...current,
      lastShownAt: Date.now(),
      permanentOptOut: true,
    });
    setVisible(false);
  };

  const handleInstall = () => {
    fxRouteFound();
    const current = readInviteState();
    writeInviteState({
      ...current,
      lastShownAt: Date.now(),
    });
    setVisible(false);
    onOpenInstallGuide?.();
  };

  return (
    <div
      className="animate-slide-up rq-sheet"
      role="region"
      aria-label="Invitación a instalar la app oficial Android de RutaQuilla"
      style={{
        position: 'fixed',
        bottom: `calc(${Math.max(14, bottomOffset)}px + var(--safe-bottom))`,
        left: 12,
        right: 12,
        zIndex: 1140,
        maxWidth: 430,
        margin: '0 auto',
        borderRadius: 16,
        overflow: 'hidden',
        borderColor: 'color-mix(in srgb, var(--brand) 38%, var(--border-color))',
      }}
    >
      {/* Barra superior de señalética */}
      <div style={{ display: 'flex', height: 3 }}>
        <div style={{ width: '48%', background: 'var(--brand)' }} />
        <div style={{ width: '28%', background: 'var(--mangle)' }} />
        <div style={{ width: '24%', background: 'var(--caribe)' }} />
      </div>

      <div className="p-3.5 sm:p-4">
        <div className="flex items-start gap-3">
          {/* Icono tipo placa */}
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              flexShrink: 0,
              background: 'var(--plate-bg)',
              color: 'var(--plate-fg)',
              border: '1px solid rgba(255, 194, 26, 0.3)',
              borderLeft: '3px solid var(--brand)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Smartphone size={18} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span
                className="font-mono inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
                style={{
                  background: 'var(--mangle-soft)',
                  color: 'var(--mangle)',
                }}
              >
                <ShieldCheck size={11} />
                App oficial · Android
              </span>

              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Cerrar invitación"
                className="w-6 h-6 rounded-md flex items-center justify-center border-0 cursor-pointer"
                style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}
              >
                <X size={13} />
              </button>
            </div>

            <h3
              className="font-display text-[14px] font-extrabold leading-snug m-0"
              style={{ color: 'var(--text-primary)' }}
            >
              {androidWeb
                ? 'Instala RutaQuilla en tu Android'
                : 'Prueba la app oficial de RutaQuilla en Android'}
            </h3>
            <p
              className="text-[11.5px] leading-snug m-0 mt-1"
              style={{ color: 'var(--text-secondary)' }}
            >
              GPS más preciso, acceso rápido con Google y actualizaciones automáticas sin usar el navegador. Te guiamos paso a paso desde Chrome o Google.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-3">
          <button
            type="button"
            onClick={handleDismiss}
            className="rq-btn-secondary px-3 py-2 text-[11.5px] font-semibold"
          >
            Ahora no
          </button>
          <button
            type="button"
            onClick={handleInstall}
            className="rq-btn-primary px-3.5 py-2 text-[11.5px] font-bold flex-1 inline-flex items-center justify-center gap-1.5"
          >
            <Download size={13} />
            Ver guía e instalar APK
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 pt-1.5" style={{ borderTop: '1px solid var(--border-color)' }}>
          <span className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
            ¿Ya la instalaste en tu teléfono?
          </span>
          <button
            type="button"
            onClick={handlePermanentOptOut}
            className="inline-flex items-center gap-1 text-[10.5px] font-semibold bg-transparent border-0 cursor-pointer p-0"
            style={{ color: 'var(--caribe)' }}
          >
            <Check size={11} />
            Ya la tengo · No recordar
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * ============================================
 * RutaQuilla - Header v5 (Señalética Editorial Responsive)
 * ============================================
 */

import { useState, useRef, useEffect } from 'react';
import {
  User,
  Crown,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Shield,
  Sun,
  Moon,
  Search,
  Layers,
  Download,
  Volume2,
  VolumeX,
  Smartphone,
  Sparkles,
  MessageSquare,
  HelpCircle,
  Heart,
  MoreHorizontal,
  Compass,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { isNativeApp } from '../utils/platform';
import { isSoundMuted, toggleSoundMuted, fxTap } from '../utils/soundAndHaptics';
import { mapsAPI } from '../services/api';

const InstagramIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
  </svg>
);

const menuRowStyle = {
  width: '100%',
  padding: '10px 14px',
  display: 'flex',
  alignItems: 'center',
  gap: 9,
  border: 'none',
  borderBottom: '1px solid var(--border-color)',
  background: 'transparent',
  color: 'var(--text-secondary)',
  fontSize: 12.5,
  fontWeight: 500,
  cursor: 'pointer',
  textAlign: 'left',
  textDecoration: 'none',
};

export default function Header({
  onLoginClick,
  onMenuToggle,
  menuOpen,
  onShowLegal,
  onAdminClick,
  routeCount = 0,
  canInstallPWA = false,
  onInstallPWA,
  onOpenChangelog,
  hasAndroidUpdate = false,
  appVersion = '2.4.2',
  onDownloadAndroid,
  onOpenCommunity,
  onOpenFaq,
  onOpenDonation,
  donationEnabled = true,
  onStartTutorial,
  onDeleteAccount,
}) {
  const { user, isAuthenticated, isPremium, logout, remainingFreeSearches, maxFreeSearches, publicConfig } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const rawInstaUrl = String(publicConfig?.dailyReminder?.instagramUrl || '').trim();
  const instagramUrl = /^https:\/\//i.test(rawInstaUrl) ? rawInstaUrl : 'https://instagram.com/ruta.quilla';
  const instagramHandle = publicConfig?.dailyReminder?.instagramHandle || '@ruta.quilla';

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showGuestMenu, setShowGuestMenu] = useState(false);
  const [soundMuted, setSoundMuted] = useState(() => isSoundMuted());
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const menuRef = useRef(null);
  const guestMenuRef = useRef(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    function handleClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowUserMenu(false);
      }
      if (guestMenuRef.current && !guestMenuRef.current.contains(e.target)) {
        setShowGuestMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const hasNotificationDot = Boolean(hasAndroidUpdate || canInstallPWA);

  return (
    <header
      className="px-3 sm:px-4"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1100,
        height: 56,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        background: 'color-mix(in srgb, var(--header-bg) 96%, transparent)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        borderBottom: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      {/* Left: Menú + Marca completa siempre visible */}
      <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
        <button
          onClick={onMenuToggle}
          id="menu-toggle-btn"
          style={{
            width: 34,
            height: 34,
            borderRadius: 9,
            border: `1px solid ${menuOpen ? 'var(--brand)' : 'var(--border-color)'}`,
            background: menuOpen ? 'var(--brand)' : 'var(--bg-card)',
            color: menuOpen ? 'var(--brand-ink)' : 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'background 0.15s ease, color 0.15s ease, border-color 0.15s ease',
            flexShrink: 0,
          }}
          aria-label="Alternar panel lateral"
        >
          {menuOpen ? <X size={16} /> : <Menu size={16} />}
        </button>

        <div className="flex items-center gap-2 flex-shrink-0">
          <div
            className="w-[26px] h-[26px] sm:w-[28px] sm:h-[28px]"
            style={{
              borderRadius: 7,
              flexShrink: 0,
              overflow: 'hidden',
              border: '1px solid var(--border-color)',
              background: 'var(--plate-bg)',
            }}
          >
            <img
              src="/logo.png"
              alt="RutaQuilla"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>
          <div className="flex-shrink-0">
            <h1
              className="font-display text-[14.5px] sm:text-[15.5px]"
              style={{
                fontWeight: 800,
                color: 'var(--text-primary)',
                lineHeight: 1.05,
                margin: 0,
                display: 'flex',
                alignItems: 'center',
                gap: 3,
                whiteSpace: 'nowrap',
              }}
            >
              <span>Ruta</span>
              <span
                className="text-[13px] sm:text-[14px]"
                style={{
                  background: 'var(--plate-bg)',
                  color: 'var(--plate-fg)',
                  padding: '1.5px 5.5px',
                  borderRadius: 5,
                  border: '1px solid rgba(255, 194, 26, 0.28)',
                }}
              >
                Quilla
              </span>
            </h1>
            <p
              className="font-mono hidden sm:block"
              style={{
                fontSize: 9,
                color: 'var(--text-muted)',
                margin: 0,
                marginTop: 2,
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
              }}
            >
              Barranquilla
            </p>
          </div>
        </div>
      </div>

      {/* Center: Tablero compacto de estado (solo desktop amplio) */}
      <div
        className="hidden lg:flex"
        style={{
          alignItems: 'center',
          gap: 10,
          padding: '5px 12px',
          borderRadius: 8,
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: isOnline ? 'var(--mangle)' : 'var(--carnaval)',
            }}
          />
          <span
            className="font-mono"
            style={{
              fontSize: 10.5,
              fontWeight: 600,
              color: isOnline ? 'var(--mangle)' : 'var(--carnaval)',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
            }}
          >
            {isOnline ? 'En línea' : 'Offline'}
          </span>
        </div>

        <div style={{ width: 1, height: 14, background: 'var(--border-color)' }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <Layers size={12} style={{ color: 'var(--text-muted)' }} />
          <span className="tabular-nums" style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>
            {routeCount > 0 ? `${routeCount} rutas` : 'Red BQ'}
          </span>
        </div>

        {!isAuthenticated && (
          <>
            <div style={{ width: 1, height: 14, background: 'var(--border-color)' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Search size={11} style={{ color: remainingFreeSearches > 0 ? 'var(--brand)' : 'var(--carnaval)' }} />
              <span
                className="tabular-nums"
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: remainingFreeSearches > 0 ? 'var(--text-secondary)' : 'var(--carnaval)',
                }}
              >
                {remainingFreeSearches}/{maxFreeSearches} gratis
              </span>
            </div>
          </>
        )}
      </div>

      {/* Right: Acciones desktop (md/lg+) + Acciones móviles cómodas y sin amontonar */}
      <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
        {/* App / Android APK (solo md+) */}
        {!isNativeApp() && (
          canInstallPWA ? (
            <button
              type="button"
              onClick={onInstallPWA}
              id="install-pwa-btn"
              aria-label="Instalar RutaQuilla como app"
              title="Instalar RutaQuilla"
              className="rq-chip hidden md:inline-flex"
              style={{
                height: 32,
                padding: '0 10px',
                borderColor: 'color-mix(in srgb, var(--brand) 45%, var(--border-color))',
                color: 'var(--brand)',
              }}
            >
              <Download size={13} />
              <span style={{ fontSize: 11.5, fontWeight: 700 }}>App</span>
            </button>
          ) : (
            <a
              href="/downloads/RutaQuilla.apk"
              download="RutaQuilla.apk"
              id="download-android-apk-btn"
              aria-label="Descargar app para Android"
              title="Descargar app Android"
              onClick={(e) => {
                if (typeof onDownloadAndroid === 'function') {
                  e.preventDefault();
                  fxTap();
                  onDownloadAndroid();
                }
              }}
              className="rq-chip hidden md:inline-flex"
              style={{
                height: 32,
                padding: '0 10px',
                textDecoration: 'none',
                borderColor: 'color-mix(in srgb, var(--brand) 42%, var(--border-color))',
                color: 'var(--brand)',
              }}
            >
              <Smartphone size={13} />
              <span style={{ fontSize: 11.5, fontWeight: 700 }}>Android</span>
            </a>
          )
        )}

        {/* Instagram (solo lg+) */}
        <a
          href={instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          id="instagram-btn"
          aria-label="Síguenos en Instagram"
          title={`Instagram ${instagramHandle}`}
          onClick={() => mapsAPI.trackEvent('instagram_click')}
          className="rq-icon-btn hidden lg:inline-flex"
          style={{ width: 32, height: 32, textDecoration: 'none' }}
        >
          <InstagramIcon size={14} />
        </a>

        {/* FAQ y Novedades para visitantes (solo md+) */}
        {!isAuthenticated && onStartTutorial && (
          <button
            type="button"
            onClick={() => {
              fxTap();
              onStartTutorial();
            }}
            id="tutorial-header-btn"
            aria-label="Iniciar tutorial interactivo"
            title="Tutorial interactivo"
            className="rq-icon-btn hidden md:inline-flex"
            style={{ width: 32, height: 32, color: 'var(--brand)' }}
          >
            <Compass size={15} />
          </button>
        )}

        {!isAuthenticated && onOpenFaq && (
          <button
            type="button"
            onClick={() => {
              fxTap();
              onOpenFaq();
            }}
            id="faq-header-btn"
            aria-label="Preguntas frecuentes"
            title="Preguntas frecuentes"
            className="rq-icon-btn hidden md:inline-flex"
            style={{ width: 32, height: 32, color: 'var(--caribe)' }}
          >
            <HelpCircle size={15} />
          </button>
        )}

        {!isAuthenticated && onOpenChangelog && (
          <button
            type="button"
            onClick={() => {
              fxTap();
              onOpenChangelog();
            }}
            id="changelog-header-btn"
            aria-label="Ver novedades de esta versión"
            title={`Novedades v${appVersion}`}
            className="rq-icon-btn hidden md:inline-flex"
            style={{ width: 32, height: 32, color: 'var(--mangle)' }}
          >
            <Sparkles size={15} />
          </button>
        )}

        {/* Comunidad y Foro (solo md+) */}
        {onOpenCommunity && (
          <button
            type="button"
            onClick={() => {
              fxTap();
              onOpenCommunity();
            }}
            id="community-header-btn"
            aria-label="Comunidad y Foro"
            title="Comunidad y Foro Quilla"
            className="rq-chip hidden md:inline-flex"
            style={{
              height: 32,
              padding: '0 10px',
              color: 'var(--text-primary)',
            }}
          >
            <MessageSquare size={13} color="var(--brand)" />
            <span style={{ fontSize: 11.5, fontWeight: 600 }}>Comunidad</span>
          </button>
        )}

        {/* Botón Tema (siempre visible, tamaño cómodo 34px) */}
        <button
          onClick={toggleTheme}
          id="theme-toggle-btn"
          aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          title={isDark ? 'Modo claro' : 'Modo oscuro'}
          className="rq-icon-btn"
          style={{
            width: 34,
            height: 34,
            borderRadius: 9,
            color: isDark ? 'var(--brand)' : 'var(--text-primary)',
          }}
        >
          {isDark ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        {/* Botón Admin (cuando es admin, 34px en móvil, chip en sm+) */}
        {onAdminClick && (
          <button
            onClick={onAdminClick}
            id="admin-btn"
            aria-label="Panel de administración"
            title="Panel de administración"
            className="rq-chip"
            style={{
              height: 34,
              borderRadius: 9,
              padding: '0 9px',
              borderColor: 'color-mix(in srgb, var(--brand) 48%, var(--border-color))',
              color: 'var(--brand)',
            }}
          >
            <Shield size={14} />
            <span className="hidden sm:inline" style={{ fontSize: 12, fontWeight: 700 }}>Admin</span>
          </button>
        )}

        {/* Menú rápido compacto [⋯] en móvil/tablet para visitantes (!isAuthenticated) */}
        {!isAuthenticated && (
          <div ref={guestMenuRef} className="md:hidden" style={{ position: 'relative' }}>
            <button
              type="button"
              id="guest-more-btn"
              onClick={() => {
                fxTap();
                setShowGuestMenu((v) => !v);
              }}
              aria-label="Más opciones y accesos"
              title="Comunidad, ayuda y app"
              className="rq-icon-btn"
              style={{
                position: 'relative',
                width: 34,
                height: 34,
                borderRadius: 9,
                borderColor: showGuestMenu ? 'var(--brand)' : 'var(--border-color)',
                color: showGuestMenu ? 'var(--brand)' : 'var(--text-primary)',
              }}
            >
              <MoreHorizontal size={16} />
              {hasNotificationDot && (
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    top: 5,
                    right: 5,
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: 'var(--mangle)',
                  }}
                />
              )}
            </button>

            {showGuestMenu && (
              <div
                className="animate-fade-in rq-sheet"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 'calc(100% + 8px)',
                  width: 248,
                  borderRadius: 12,
                  overflow: 'hidden',
                  background: 'var(--bg-card)',
                }}
              >
                {/* Estado compacto de búsquedas gratuitas */}
                <div
                  style={{
                    padding: '11px 14px',
                    borderBottom: '1px solid var(--border-color)',
                    background: 'var(--bg-surface)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                    <Search size={13} color={remainingFreeSearches > 0 ? 'var(--brand)' : 'var(--carnaval)'} />
                    Búsquedas gratis
                  </span>
                  <span
                    className="font-mono tabular-nums"
                    style={{
                      padding: '2px 7px',
                      borderRadius: 6,
                      fontSize: 11,
                      fontWeight: 700,
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      color: remainingFreeSearches > 0 ? 'var(--brand)' : 'var(--carnaval)',
                    }}
                  >
                    {remainingFreeSearches}/{maxFreeSearches}
                  </span>
                </div>

                {onOpenCommunity && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setShowGuestMenu(false);
                      onOpenCommunity();
                    }}
                    style={{ ...menuRowStyle, color: 'var(--text-primary)', fontWeight: 600 }}
                  >
                    <MessageSquare size={14} color="var(--brand)" /> Comunidad y Foro
                  </button>
                )}

                {!isNativeApp() && (
                  canInstallPWA ? (
                    <button
                      type="button"
                      onClick={() => {
                        fxTap();
                        setShowGuestMenu(false);
                        onInstallPWA?.();
                      }}
                      style={{ ...menuRowStyle, color: 'var(--brand)', fontWeight: 600 }}
                    >
                      <Download size={14} /> Instalar app
                    </button>
                  ) : (
                    <a
                      href="/downloads/RutaQuilla.apk"
                      download="RutaQuilla.apk"
                      onClick={(e) => {
                        fxTap();
                        setShowGuestMenu(false);
                        if (typeof onDownloadAndroid === 'function') {
                          e.preventDefault();
                          onDownloadAndroid();
                        }
                      }}
                      style={{ ...menuRowStyle, color: 'var(--brand)', fontWeight: 600 }}
                    >
                      <Smartphone size={14} /> Descargar App Android
                    </a>
                  )
                )}

                {onOpenChangelog && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setShowGuestMenu(false);
                      onOpenChangelog();
                    }}
                    style={{ ...menuRowStyle, color: hasAndroidUpdate ? 'var(--mangle)' : 'var(--text-secondary)' }}
                  >
                    <Sparkles size={14} color="var(--mangle)" />
                    {hasAndroidUpdate ? 'Actualizar app disponible' : `Novedades · v${appVersion}`}
                  </button>
                )}

                {onOpenFaq && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setShowGuestMenu(false);
                      onOpenFaq();
                    }}
                    style={menuRowStyle}
                  >
                    <HelpCircle size={14} color="var(--caribe)" /> Preguntas frecuentes
                  </button>
                )}

                {onStartTutorial && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setShowGuestMenu(false);
                      onStartTutorial();
                    }}
                    style={menuRowStyle}
                  >
                    <Compass size={14} color="var(--brand)" /> Tutorial interactivo
                  </button>
                )}

                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    mapsAPI.trackEvent('instagram_click');
                    setShowGuestMenu(false);
                  }}
                  style={menuRowStyle}
                >
                  <InstagramIcon size={14} /> Instagram ({instagramHandle})
                </a>

                {donationEnabled && onOpenDonation && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setShowGuestMenu(false);
                      onOpenDonation();
                    }}
                    style={{ ...menuRowStyle, color: 'var(--mangle)', fontWeight: 600 }}
                  >
                    <Heart size={14} /> Apoyar el proyecto
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowGuestMenu(false);
                    onShowLegal?.('privacy');
                  }}
                  style={{ ...menuRowStyle, borderBottom: 'none' }}
                >
                  <Shield size={14} /> Privacidad y Legal
                </button>
              </div>
            )}
          </div>
        )}

        {/* Cuenta / Botón principal Ingresar */}
        {isAuthenticated ? (
          <div ref={menuRef} style={{ position: 'relative' }}>
            <button
              onClick={() => setShowUserMenu((v) => !v)}
              id="user-menu-btn"
              className="px-2 sm:px-2.5 sm:pl-1.5"
              style={{
                height: 34,
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                borderRadius: 9,
                background: 'var(--bg-card)',
                border: `1px solid ${showUserMenu ? 'var(--brand)' : 'var(--border-color)'}`,
                cursor: 'pointer',
                transition: 'border-color 0.15s ease, background 0.15s ease',
              }}
            >
              <div
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  flexShrink: 0,
                  background: isPremium ? 'var(--brand)' : 'var(--bg-surface)',
                  border: isPremium ? 'none' : '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {isPremium ? <Crown size={12} color="var(--brand-ink)" /> : <User size={12} color="var(--text-secondary)" />}
              </div>

              {hasAndroidUpdate && (
                <span
                  aria-label="Actualización disponible"
                  style={{
                    position: 'absolute',
                    top: -3,
                    right: -3,
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    background: 'var(--mangle)',
                    border: '2px solid var(--bg-card)',
                  }}
                />
              )}

              <div className="hidden sm:block" style={{ textAlign: 'left' }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.15 }}>
                  {user?.name?.split(' ')[0]}
                </div>
                {isPremium && (
                  <div className="font-mono" style={{ fontSize: 8.5, color: 'var(--brand)', fontWeight: 700, letterSpacing: '0.05em' }}>
                    QUILLA-PASS
                  </div>
                )}
              </div>
              <ChevronDown
                size={13}
                color="var(--text-muted)"
                style={{ transition: 'transform 0.18s', transform: showUserMenu ? 'rotate(180deg)' : 'none' }}
              />
            </button>

            {showUserMenu && (
              <div
                className="animate-fade-in rq-sheet"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 'calc(100% + 8px)',
                  width: 242,
                  borderRadius: 12,
                  overflow: 'hidden',
                  background: 'var(--bg-card)',
                }}
              >
                <div style={{ padding: '14px 14px 12px', borderBottom: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 8,
                        background: isPremium ? 'var(--brand)' : 'var(--bg-surface)',
                        border: '1px solid var(--border-color)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {isPremium ? <Crown size={16} color="var(--brand-ink)" /> : <User size={16} color="var(--text-secondary)" />}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {user?.name}
                      </p>
                      <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '1px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {user?.email}
                      </p>
                    </div>
                  </div>

                  <div
                    style={{
                      marginTop: 10,
                      padding: '6px 10px',
                      borderRadius: 7,
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Contribuciones</span>
                    <span className="tabular-nums" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--mangle)' }}>
                      {user?.contributions || 0}
                    </span>
                  </div>
                </div>

                {onAdminClick && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setShowUserMenu(false);
                      onAdminClick();
                    }}
                    style={{ ...menuRowStyle, color: 'var(--brand)', fontWeight: 600 }}
                  >
                    <Shield size={14} /> Panel de administración
                  </button>
                )}

                {onOpenChangelog && (
                  <button
                    onClick={() => {
                      fxTap();
                      setShowUserMenu(false);
                      onOpenChangelog();
                    }}
                    style={{
                      ...menuRowStyle,
                      justifyContent: 'space-between',
                      background: hasAndroidUpdate ? 'var(--mangle-soft)' : 'transparent',
                      color: hasAndroidUpdate ? 'var(--mangle)' : 'var(--text-secondary)',
                      fontWeight: hasAndroidUpdate ? 700 : 500,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                      <Sparkles size={14} />
                      {hasAndroidUpdate ? 'Actualizar app disponible' : `Novedades · v${appVersion}`}
                    </span>
                    {hasAndroidUpdate && (
                      <span className="font-mono" style={{ fontSize: 9.5, fontWeight: 800 }}>
                        NUEVA
                      </span>
                    )}
                  </button>
                )}

                {onOpenCommunity && (
                  <button
                    type="button"
                    className="flex md:hidden"
                    onClick={() => {
                      fxTap();
                      setShowUserMenu(false);
                      onOpenCommunity();
                    }}
                    style={{ ...menuRowStyle, color: 'var(--text-primary)', fontWeight: 600 }}
                  >
                    <MessageSquare size={14} color="var(--brand)" />
                    Comunidad y Foro
                  </button>
                )}

                {!isNativeApp() && (
                  <a
                    href="/downloads/RutaQuilla.apk"
                    download="RutaQuilla.apk"
                    className="flex md:hidden"
                    onClick={(e) => {
                      fxTap();
                      setShowUserMenu(false);
                      if (typeof onDownloadAndroid === 'function') {
                        e.preventDefault();
                        onDownloadAndroid();
                      }
                    }}
                    style={{ ...menuRowStyle, color: 'var(--brand)', fontWeight: 600 }}
                  >
                    <Smartphone size={14} />
                    Descargar App Android
                  </a>
                )}

                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex lg:hidden"
                  onClick={() => {
                    mapsAPI.trackEvent('instagram_click');
                    setShowUserMenu(false);
                  }}
                  style={menuRowStyle}
                >
                  <InstagramIcon size={14} />
                  Instagram ({instagramHandle})
                </a>

                <button
                  onClick={() => {
                    const nextMuted = toggleSoundMuted();
                    setSoundMuted(nextMuted);
                    if (!nextMuted) fxTap();
                  }}
                  style={{ ...menuRowStyle, justifyContent: 'space-between' }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                    {soundMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    Sonidos de la app
                  </span>
                  <span className="font-mono" style={{ fontSize: 10, color: soundMuted ? 'var(--text-muted)' : 'var(--mangle)', fontWeight: 700 }}>
                    {soundMuted ? 'OFF' : 'ON'}
                  </span>
                </button>

                <button
                  onClick={() => {
                    onShowLegal?.('privacy');
                    setShowUserMenu(false);
                  }}
                  style={menuRowStyle}
                >
                  <Shield size={14} /> Privacidad y Legal
                </button>

                {onOpenFaq && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setShowUserMenu(false);
                      onOpenFaq();
                    }}
                    style={{
                      ...menuRowStyle,
                      borderBottom: onStartTutorial || (donationEnabled && onOpenDonation) ? '1px solid var(--border-color)' : 'none',
                    }}
                  >
                    <HelpCircle size={14} color="var(--caribe)" /> Preguntas frecuentes
                  </button>
                )}

                {onStartTutorial && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setShowUserMenu(false);
                      onStartTutorial();
                    }}
                    style={{
                      ...menuRowStyle,
                      borderBottom: donationEnabled && onOpenDonation ? '1px solid var(--border-color)' : 'none',
                    }}
                  >
                    <Compass size={14} color="var(--brand)" /> Tutorial interactivo
                  </button>
                )}

                {donationEnabled && onOpenDonation && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setShowUserMenu(false);
                      onOpenDonation();
                    }}
                    style={{ ...menuRowStyle, color: 'var(--mangle)', fontWeight: 600 }}
                  >
                    <Heart size={14} /> Apoyar el proyecto
                  </button>
                )}

                {user?.role !== 'admin' && onDeleteAccount && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setShowUserMenu(false);
                      onDeleteAccount();
                    }}
                    style={{ ...menuRowStyle, color: 'var(--text-muted)', borderBottom: 'none' }}
                  >
                    <Trash2 size={14} /> Eliminar mi cuenta
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setShowUserMenu(false);
                  }}
                  id="logout-btn"
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 9,
                    border: 'none',
                    borderTop: '1px solid var(--border-color)',
                    background: 'transparent',
                    color: 'var(--carnaval)',
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <LogOut size={14} /> Cerrar sesión
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            onClick={onLoginClick}
            id="login-btn"
            className="rq-btn-primary"
            style={{
              padding: '0 12px',
              fontSize: 12.5,
              fontWeight: 700,
              height: 34,
              borderRadius: 9,
              whiteSpace: 'nowrap',
            }}
          >
            <span className="sm:hidden">Ingresar</span>
            <span className="hidden sm:inline">Iniciar sesión</span>
          </button>
        )}
      </div>
    </header>
  );
}

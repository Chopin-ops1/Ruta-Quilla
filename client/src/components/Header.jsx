/**
 * ============================================
 * RutaQuilla - Header v5 (Señalética Editorial Responsive)
 * ============================================
 */

import { useState, useRef, useEffect } from 'react';
import { motion as Motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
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
  SlidersHorizontal,
  CheckCheck,
  LogOut,
  Pencil,
} from 'lucide-react';
import {
  InstagramBrandIcon,
  TikTokBrandIcon,
  FacebookBrandIcon,
} from './SocialNetworksShowcase';

const HEADER_SOCIAL_CYCLE = [
  { id: 'ig', color: '#DD2A7B', Icon: InstagramBrandIcon },
  { id: 'tt', color: '#25F4EE', Icon: TikTokBrandIcon },
  { id: 'fb', color: '#1877F2', Icon: FacebookBrandIcon },
];
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { isNativeApp, isIOSBrowser, isStandalonePWA } from '../utils/platform';
import { DEFAULT_APK_DOWNLOAD_URL } from '../config/appVersion';
import { isSoundMuted, toggleSoundMuted, fxTap } from '../utils/soundAndHaptics';
import { VOICE_OPTIONS, getVoiceProfile, setVoiceProfile, speak } from '../utils/voiceGuide';
import { UserAvatar, StyledUserName } from './UserAvatar';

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

function formatNotifAge(dateStr) {
  const diff = Math.max(0, Date.now() - new Date(dateStr).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'ahora';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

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
  onInstallIOS,
  onOpenCommunity,
  onOpenSocial,
  onOpenFaq,
  onOpenDonation,
  donationEnabled = true,
  onStartTutorial,
  onOpenProfile,
  notifications = [],
  unreadNotifications = 0,
  onMarkNotificationsRead,
  onNotificationClick,
  onRefreshNotifications,
}) {
  const { user, isAuthenticated, isPremium, logout, remainingFreeSearches, maxFreeSearches } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [openMenuCategory, setOpenMenuCategory] = useState(null);
  const [activeVoiceId, setActiveVoiceId] = useState(() => getVoiceProfile());
  const [showGuestMenu, setShowGuestMenu] = useState(false);
  const [soundMuted, setSoundMuted] = useState(() => isSoundMuted());
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [activeSocialIdx, setActiveSocialIdx] = useState(0);
  const menuRef = useRef(null);
  const notifRef = useRef(null);
  const guestMenuRef = useRef(null);

  useEffect(() => {
    if (!onOpenSocial) return undefined;
    const timer = setInterval(() => {
      setActiveSocialIdx((prev) => (prev + 1) % HEADER_SOCIAL_CYCLE.length);
    }, 2800);
    return () => clearInterval(timer);
  }, [onOpenSocial]);

  const activeSocial = HEADER_SOCIAL_CYCLE[activeSocialIdx];
  const ActiveSocialIcon = activeSocial.Icon;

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
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifs(false);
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
      className="px-2.5 sm:px-4"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1250,
        height: 'var(--header-total)',
        paddingTop: 'var(--safe-top)',
        paddingLeft: 'max(10px, var(--safe-left))',
        paddingRight: 'max(10px, var(--safe-right))',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        background: 'color-mix(in srgb, var(--header-bg) 96%, transparent)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        borderBottom: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      {/* Left: Menú + Marca completa siempre visible */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
        <button
          onClick={onMenuToggle}
          id="menu-toggle-btn"
          className="w-8 h-8 sm:w-[34px] sm:h-[34px]"
          style={{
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

        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <div
            className="w-6 h-6 sm:w-[28px] sm:h-[28px]"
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
              className="font-display text-[13.5px] sm:text-[15.5px]"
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
                className="rq-plate-shine text-[13px] sm:text-[14px]"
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
      <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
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
          ) : isStandalonePWA() ? null : isIOSBrowser() ? (
            <button
              type="button"
              onClick={() => {
                fxTap();
                onInstallIOS?.();
              }}
              id="install-ios-pwa-btn"
              aria-label="Instalar RutaQuilla en iPhone"
              title="Instalar en iPhone"
              className="rq-chip hidden md:inline-flex"
              style={{
                height: 32,
                padding: '0 10px',
                borderColor: 'color-mix(in srgb, var(--brand) 42%, var(--border-color))',
                color: 'var(--brand)',
              }}
            >
              <Smartphone size={13} />
              <span style={{ fontSize: 11.5, fontWeight: 700 }}>App iOS</span>
            </button>
          ) : (
            <a
              href={DEFAULT_APK_DOWNLOAD_URL}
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

        {/* Botón Tema (siempre visible) */}
        <button
          onClick={toggleTheme}
          id="theme-toggle-btn"
          aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          title={isDark ? 'Modo claro' : 'Modo oscuro'}
          className="rq-icon-btn w-8 h-8 sm:w-[34px] sm:h-[34px]"
          style={{
            borderRadius: 9,
            color: isDark ? 'var(--brand)' : 'var(--text-primary)',
          }}
        >
          {isDark ? (
            <Motion.span
              key="sun"
              initial={{ rotate: -65, scale: 0.7, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              style={{ display: 'inline-flex' }}
            >
              <Sun size={15} />
            </Motion.span>
          ) : (
            <Motion.span
              key="moon"
              initial={{ rotate: 65, scale: 0.7, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              style={{ display: 'inline-flex' }}
            >
              <Moon size={15} />
            </Motion.span>
          )}
        </button>

        {/* Botón Admin (cuando es admin) */}
        {onAdminClick && (
          <button
            onClick={onAdminClick}
            id="admin-btn"
            aria-label="Panel de administración"
            title="Panel de administración"
            className="rq-chip h-8 sm:h-[34px]"
            style={{
              borderRadius: 9,
              padding: '0 8px',
              borderColor: 'color-mix(in srgb, var(--brand) 48%, var(--border-color))',
              color: 'var(--brand)',
            }}
          >
            <Shield size={14} />
            <span className="hidden sm:inline" style={{ fontSize: 12, fontWeight: 700 }}>Admin</span>
          </button>
        )}

        {/* Botón Apoyar proyecto (usuarios no-admin, junto a tema y redes) */}
        {!onAdminClick && donationEnabled && onOpenDonation && (
          <button
            type="button"
            id="header-donate-btn"
            onClick={() => {
              fxTap();
              onOpenDonation();
            }}
            aria-label="Apoyar a RutaQuilla"
            title="Apoyar a RutaQuilla"
            className="rq-chip w-8 h-8 sm:w-auto sm:h-[34px] justify-center px-0 sm:px-2.5"
            style={{
              borderRadius: 9,
              borderColor: 'color-mix(in srgb, var(--mangle) 48%, var(--border-color))',
              background: 'color-mix(in srgb, var(--mangle) 10%, var(--bg-card))',
              color: 'var(--mangle)',
            }}
          >
            <Heart
              size={14}
              className="rq-heart-beat"
              fill="color-mix(in srgb, var(--mangle) 24%, transparent)"
            />
            <span className="hidden sm:inline" style={{ fontSize: 12, fontWeight: 700 }}>
              Apoyar
            </span>
          </button>
        )}

        {/* Botón Redes Sociales animado (justo al lado de Donaciones, visible en Web, móvil y Android) */}
        {onOpenSocial && (
          <button
            type="button"
            id="social-hub-btn"
            aria-label="Nuestras redes sociales"
            title="Síguenos en Instagram, TikTok y Facebook"
            onClick={() => {
              fxTap();
              onOpenSocial();
            }}
            className="rq-chip rq-pressable relative w-8 h-8 sm:w-auto sm:h-[34px] justify-center px-0 sm:px-2.5"
            style={{
              borderRadius: 9,
              gap: 6,
              borderColor: `color-mix(in srgb, ${activeSocial.color} 46%, var(--border-color))`,
              background: `color-mix(in srgb, ${activeSocial.color} 10%, var(--bg-card))`,
              color: 'var(--text-primary)',
              transition: 'border-color 0.35s ease, background 0.35s ease',
            }}
          >
            <span className="relative inline-flex items-center justify-center w-[15px] h-[15px]">
              <AnimatePresence mode="wait">
                <Motion.span
                  key={activeSocial.id}
                  initial={{ scale: 0.65, rotate: -18, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  exit={{ scale: 0.65, rotate: 18, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  style={{ display: 'inline-flex', color: activeSocial.color }}
                >
                  <ActiveSocialIcon size={14} />
                </Motion.span>
              </AnimatePresence>
            </span>
            <span className="hidden sm:inline lg:hidden xl:inline" style={{ fontSize: 12, fontWeight: 700 }}>
              Redes
            </span>
            <span
              aria-hidden="true"
              className="animate-pulse hidden sm:inline-block"
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: activeSocial.color,
                boxShadow: `0 0 0 2px color-mix(in srgb, ${activeSocial.color} 22%, transparent)`,
                transition: 'background 0.35s ease',
              }}
            />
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
              className="rq-icon-btn w-8 h-8 sm:w-[34px] sm:h-[34px]"
              style={{
                position: 'relative',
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
                  maxHeight: 'calc(100dvh - var(--header-total) - var(--safe-bottom) - 18px)',
                  overflowY: 'auto',
                  borderRadius: 12,
                  background: 'var(--bg-card)',
                  zIndex: 1260,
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

                {!isNativeApp() && !isStandalonePWA() && (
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
                  ) : isIOSBrowser() ? (
                    <button
                      type="button"
                      onClick={() => {
                        fxTap();
                        setShowGuestMenu(false);
                        onInstallIOS?.();
                      }}
                      style={{ ...menuRowStyle, color: 'var(--brand)', fontWeight: 600 }}
                    >
                      <Smartphone size={14} /> Instalar en iPhone
                    </button>
                  ) : (
                    <a
                      href={DEFAULT_APK_DOWNLOAD_URL}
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

                {onOpenSocial && (
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setShowGuestMenu(false);
                      onOpenSocial();
                    }}
                    style={menuRowStyle}
                  >
                    <ActiveSocialIcon size={14} />
                    <span className="flex-1">Redes sociales</span>
                    <span
                      className="font-mono text-[9.5px] font-bold px-1.5 py-0.5 rounded"
                      style={{ background: 'var(--subtle-bg)', color: 'var(--text-muted)' }}
                    >
                      IG · TT · FB
                    </span>
                  </button>
                )}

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

                {!isNativeApp() && (
                  <a
                    href="/rutas/"
                    style={menuRowStyle}
                  >
                    <Compass size={14} /> Directorio de rutas
                  </a>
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

        {/* Notificaciones + Cuenta / Botón principal Ingresar */}
        {isAuthenticated ? (
          <div className="flex items-center gap-1.5">
            {/* Campana compacta de notificaciones in-app */}
            <div ref={notifRef} style={{ position: 'relative' }}>
              <button
                type="button"
                id="notifications-bell-btn"
                onClick={() => {
                  fxTap();
                  setShowUserMenu(false);
                  const nextOpen = !showNotifs;
                  setShowNotifs(nextOpen);
                  if (nextOpen) onRefreshNotifications?.();
                }}
                aria-label="Notificaciones"
                title="Notificaciones"
                className="rq-icon-btn w-8 h-8 sm:w-[34px] sm:h-[34px]"
                style={{
                  position: 'relative',
                  borderRadius: 9,
                  borderColor: showNotifs ? 'var(--brand)' : 'var(--border-color)',
                  color: unreadNotifications > 0 ? 'var(--brand)' : 'var(--text-primary)',
                }}
              >
                <Bell size={15} className={unreadNotifications > 0 ? 'rq-bell-ring' : ''} />
                {unreadNotifications > 0 && (
                  <span
                    className="font-mono tabular-nums"
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: -4,
                      minWidth: 16,
                      height: 16,
                      padding: '0 4px',
                      borderRadius: 999,
                      background: 'var(--carnaval)',
                      color: '#FFFFFF',
                      border: '1.5px solid var(--bg-card)',
                      fontSize: 9.5,
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      lineHeight: 1,
                    }}
                  >
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div
                  className="animate-fade-in rq-sheet"
                  style={{
                    position: 'absolute',
                    right: -44,
                    top: 'calc(100% + 8px)',
                    width: 'min(312px, calc(100vw - 24px))',
                    maxHeight: 'calc(100dvh - var(--header-total) - var(--safe-bottom) - 18px)',
                    display: 'flex',
                    flexDirection: 'column',
                    borderRadius: 14,
                    overflow: 'hidden',
                    background: 'var(--bg-card)',
                    zIndex: 1260,
                  }}
                >
                  <div
                    style={{
                      padding: '10px 13px',
                      borderBottom: '1px solid var(--border-color)',
                      background: 'var(--bg-surface)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexShrink: 0,
                    }}
                  >
                    <span className="font-display text-[13px] font-bold" style={{ color: 'var(--text-primary)' }}>
                      Notificaciones
                    </span>
                    {unreadNotifications > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          fxTap();
                          onMarkNotificationsRead?.({ all: true });
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold"
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--caribe)',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        <CheckCheck size={12} /> Marcar leídas
                      </button>
                    )}
                  </div>

                  <div
                    style={{
                      flex: 1,
                      minHeight: 0,
                      maxHeight: 'min(320px, calc(100dvh - var(--header-total) - var(--safe-bottom) - 72px))',
                      overflowY: 'auto',
                    }}
                  >
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center">
                        <Bell size={22} color="var(--text-muted)" style={{ margin: '0 auto 6px', opacity: 0.65 }} />
                        <p className="m-0 text-[12px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                          Sin notificaciones nuevas
                        </p>
                        <p className="m-0 mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          Aquí verás respuestas en el foro, menciones y avisos importantes.
                        </p>
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n._id}
                          type="button"
                          onClick={() => {
                            fxTap();
                            setShowNotifs(false);
                            onNotificationClick?.(n);
                          }}
                          className="w-full text-left flex items-start gap-2.5 px-3 py-2.5"
                          style={{
                            border: 'none',
                            borderBottom: '1px solid var(--border-color)',
                            background: n.isRead ? 'transparent' : 'color-mix(in srgb, var(--brand) 8%, transparent)',
                            cursor: 'pointer',
                          }}
                        >
                          <UserAvatar avatar={n.actorAvatar} name={n.actorName || 'R'} size={30} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span
                                className="text-[12px] font-semibold truncate"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                {n.title}
                              </span>
                              <span className="text-[10px] font-mono flex-shrink-0" style={{ color: 'var(--text-muted)' }}>
                                {formatNotifAge(n.createdAt)}
                              </span>
                            </div>
                            {n.body && (
                              <p
                                className="m-0 mt-0.5 text-[11px] line-clamp-2"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                {n.body}
                              </p>
                            )}
                          </div>
                          {!n.isRead && (
                            <span
                              style={{
                                width: 7,
                                height: 7,
                                borderRadius: '50%',
                                background: 'var(--caribe)',
                                marginTop: 6,
                                flexShrink: 0,
                              }}
                            />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div ref={menuRef} style={{ position: 'relative' }}>
              <button
                onClick={() => {
                  fxTap();
                  setShowNotifs(false);
                  setShowUserMenu((v) => !v);
                }}
                id="user-menu-btn"
                className="px-1 sm:px-2 sm:pl-1.5 h-8 sm:h-[34px]"
                style={{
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
                <UserAvatar user={user} size={24} radius={7} />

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
                  <StyledUserName
                    name={user?.name?.split(' ')[0]}
                    color={user?.nameColor}
                    flair={user?.profileFlair}
                    flairSize={11}
                    style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.15 }}
                  />
                  {isPremium && (
                    <div className="font-mono" style={{ fontSize: 8.5, color: 'var(--brand)', fontWeight: 700, letterSpacing: '0.05em' }}>
                      QUILLA-PASS
                    </div>
                  )}
                </div>
                <ChevronDown
                  size={13}
                  color="var(--text-muted)"
                  className="hidden sm:block"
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
                    width: 266,
                    maxHeight: 'calc(100dvh - var(--header-total) - var(--safe-bottom) - 18px)',
                    overflowY: 'auto',
                    borderRadius: 14,
                    background: 'var(--bg-card)',
                    zIndex: 1260,
                  }}
                >
                  {/* Cabecera compacta de perfil */}
                  <div style={{ padding: '12px 13px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-surface)' }}>
                    <div className="flex items-center gap-2.5">
                      <UserAvatar
                        user={user}
                        size={40}
                        onClick={() => {
                          fxTap();
                          setShowUserMenu(false);
                          onOpenProfile?.();
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <StyledUserName
                          name={user?.name}
                          color={user?.nameColor}
                          flair={user?.profileFlair}
                          flairSize={12}
                          className="font-display text-[13.5px] font-bold block truncate"
                        />
                        <p className="text-[11px] m-0 truncate" style={{ color: 'var(--text-muted)' }}>
                          {user?.profileTitle ? `${user.profileTitle} · ` : ''}
                          {user?.email}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-semibold tabular-nums"
                        style={{
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        <span>Nivel {user?.level || 1}</span>
                        <span>·</span>
                        <span style={{ color: 'var(--mangle)', fontWeight: 700 }}>{user?.contributions || 0} aportes</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          fxTap();
                          setShowUserMenu(false);
                          onOpenProfile?.();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold"
                        style={{
                          background: 'color-mix(in srgb, var(--brand) 16%, transparent)',
                          border: '1px solid color-mix(in srgb, var(--brand) 38%, transparent)',
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                        }}
                      >
                        <Pencil size={10.5} color="var(--brand)" /> Mi perfil
                      </button>
                    </div>
                  </div>

                  {/* Capa 1: Accesos principales (siempre visibles, altura compacta) */}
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

                  {onOpenCommunity && (
                    <button
                      type="button"
                      onClick={() => {
                        fxTap();
                        setShowUserMenu(false);
                        onOpenCommunity();
                      }}
                      style={{ ...menuRowStyle, color: 'var(--text-primary)', fontWeight: 600 }}
                    >
                      <MessageSquare size={14} color="var(--brand)" /> Comunidad y Foro
                    </button>
                  )}

                  {onOpenChangelog && (
                    <button
                      type="button"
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

                  {/* Capa 2: Categoría Preferencias (acordeón) */}
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setOpenMenuCategory((prev) => (prev === 'prefs' ? null : 'prefs'));
                    }}
                    style={{
                      ...menuRowStyle,
                      justifyContent: 'space-between',
                      fontWeight: 600,
                      color: openMenuCategory === 'prefs' ? 'var(--text-primary)' : 'var(--text-secondary)',
                      background: openMenuCategory === 'prefs' ? 'var(--bg-surface)' : 'transparent',
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <SlidersHorizontal size={14} color="var(--caribe)" /> Preferencias y voz
                    </span>
                    <ChevronRight
                      size={14}
                      style={{
                        transition: 'transform 0.18s',
                        transform: openMenuCategory === 'prefs' ? 'rotate(90deg)' : 'none',
                      }}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {openMenuCategory === 'prefs' && (
                      <Motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18 }}
                        style={{ overflow: 'hidden', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-color)' }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const nextMuted = toggleSoundMuted();
                            setSoundMuted(nextMuted);
                            if (!nextMuted) fxTap();
                          }}
                          style={{ ...menuRowStyle, padding: '8.5px 16px', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)' }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                            {soundMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                            Sonidos de la app
                          </span>
                          <span className="font-mono" style={{ fontSize: 10, color: soundMuted ? 'var(--text-muted)' : 'var(--mangle)', fontWeight: 700 }}>
                            {soundMuted ? 'OFF' : 'ON'}
                          </span>
                        </button>

                        <div style={{ padding: '8px 14px 10px' }}>
                          <span className="block text-[10.5px] font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                            Voz de navegación
                          </span>
                          <div className="flex gap-1.5">
                            {VOICE_OPTIONS.map((v) => {
                              const active = activeVoiceId === v.id;
                              return (
                                <button
                                  key={v.id}
                                  type="button"
                                  onClick={() => {
                                    fxTap();
                                    setVoiceProfile(v.id);
                                    setActiveVoiceId(v.id);
                                    speak(`Hola, soy ${v.shortLabel}. Te guiaré en tu ruta.`, { interrupt: true, clipKey: 'voice_test' });
                                  }}
                                  className="flex-1 py-1 rounded-lg text-[11px] font-bold"
                                  style={{
                                    cursor: 'pointer',
                                    background: active ? 'var(--plate-bg)' : 'var(--bg-card)',
                                    color: active ? 'var(--plate-fg)' : 'var(--text-secondary)',
                                    border: `1px solid ${active ? 'var(--brand)' : 'var(--border-color)'}`,
                                  }}
                                >
                                  {v.shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </Motion.div>
                    )}
                  </AnimatePresence>

                  {/* Capa 2: Categoría Ayuda y Proyecto (acordeón) */}
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setOpenMenuCategory((prev) => (prev === 'help' ? null : 'help'));
                    }}
                    style={{
                      ...menuRowStyle,
                      justifyContent: 'space-between',
                      fontWeight: 600,
                      color: openMenuCategory === 'help' ? 'var(--text-primary)' : 'var(--text-secondary)',
                      background: openMenuCategory === 'help' ? 'var(--bg-surface)' : 'transparent',
                      borderBottom: 'none',
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <HelpCircle size={14} color="var(--mangle)" /> Ayuda y proyecto
                    </span>
                    <ChevronRight
                      size={14}
                      style={{
                        transition: 'transform 0.18s',
                        transform: openMenuCategory === 'help' ? 'rotate(90deg)' : 'none',
                      }}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {openMenuCategory === 'help' && (
                      <Motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18 }}
                        style={{ overflow: 'hidden', background: 'var(--bg-surface)', borderTop: '1px solid var(--border-color)' }}
                      >
                        {onStartTutorial && (
                          <button
                            type="button"
                            onClick={() => {
                              fxTap();
                              setShowUserMenu(false);
                              onStartTutorial();
                            }}
                            style={{ ...menuRowStyle, padding: '8.5px 16px', fontSize: 12 }}
                          >
                            <Compass size={13} color="var(--brand)" /> Tutorial interactivo
                          </button>
                        )}

                        {onOpenFaq && (
                          <button
                            type="button"
                            onClick={() => {
                              fxTap();
                              setShowUserMenu(false);
                              onOpenFaq();
                            }}
                            style={{ ...menuRowStyle, padding: '8.5px 16px', fontSize: 12 }}
                          >
                            <HelpCircle size={13} color="var(--caribe)" /> Preguntas frecuentes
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
                            style={{ ...menuRowStyle, padding: '8.5px 16px', fontSize: 12, color: 'var(--mangle)', fontWeight: 600 }}
                          >
                            <Heart size={13} /> Apoyar el proyecto
                          </button>
                        )}

                        {!isNativeApp() && !isStandalonePWA() && (
                          isIOSBrowser() ? (
                            <button
                              type="button"
                              className="flex md:hidden"
                              onClick={() => {
                                fxTap();
                                setShowUserMenu(false);
                                onInstallIOS?.();
                              }}
                              style={{ ...menuRowStyle, padding: '8.5px 16px', fontSize: 12, color: 'var(--brand)', fontWeight: 600 }}
                            >
                              <Smartphone size={13} /> Instalar en iPhone
                            </button>
                          ) : (
                            <a
                              href={DEFAULT_APK_DOWNLOAD_URL}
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
                              style={{ ...menuRowStyle, padding: '8.5px 16px', fontSize: 12, color: 'var(--brand)', fontWeight: 600 }}
                            >
                              <Smartphone size={13} /> Descargar App Android
                            </a>
                          )
                        )}

                        {onOpenSocial && (
                          <button
                            type="button"
                            onClick={() => {
                              fxTap();
                              setShowUserMenu(false);
                              onOpenSocial();
                            }}
                            style={{ ...menuRowStyle, padding: '8.5px 16px', fontSize: 12 }}
                          >
                            <ActiveSocialIcon size={13} />
                            <span className="flex-1">Redes sociales</span>
                            <span
                              className="font-mono text-[9.5px] font-bold px-1.5 py-0.5 rounded"
                              style={{ background: 'var(--subtle-bg)', color: 'var(--text-muted)' }}
                            >
                              IG · TT · FB
                            </span>
                          </button>
                        )}

                        {!isNativeApp() && (
                          <a
                            href="/rutas/"
                            style={{ ...menuRowStyle, padding: '8.5px 16px', fontSize: 12 }}
                          >
                            <Compass size={13} /> Directorio de rutas
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            onShowLegal?.('privacy');
                            setShowUserMenu(false);
                          }}
                          style={{ ...menuRowStyle, padding: '8.5px 16px', fontSize: 12, borderBottom: 'none' }}
                        >
                          <Shield size={13} /> Privacidad y Legal
                        </button>
                      </Motion.div>
                    )}
                  </AnimatePresence>

                  {/* Pie limpio de sesión */}
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setShowUserMenu(false);
                    }}
                    id="logout-btn"
                    style={{
                      width: '100%',
                      padding: '10.5px 14px',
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
          </div>
        ) : (
          <button
            onClick={onLoginClick}
            id="login-btn"
            className="rq-btn-primary px-2.5 sm:px-3 h-8 sm:h-[34px]"
            style={{
              fontSize: 12,
              fontWeight: 700,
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

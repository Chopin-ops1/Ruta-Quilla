/**
 * ============================================
 * RutaQuilla - App Principal v3
 * ============================================
 *
 * Orquesta la navegación tipo Google Maps:
 * - Mapa limpio al iniciar (sin rutas visibles)
 * - Estado de navegación (origen → destino)
 * - Pin-drop mode para marcar puntos en el mapa
 * - Listado de rutas para exploración individual
 * - Sistema freemium: 3 búsquedas gratis sin registro
 * - Páginas legales y banner de cookies
 */

import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { motion as Motion, AnimatePresence } from 'motion/react';
import { Trophy, Megaphone, X, WifiOff } from 'lucide-react';
import { App as CapApp } from '@capacitor/app';
import { registerPlugin } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { useAuth } from './context/AuthContext';
import { useTheme } from './context/ThemeContext';
import { useToast } from './context/ToastContext';
import { routesAPI, mapsAPI, reportAPI, usersAPI, routeCommentsAPI } from './services/api';
import { getCurrentPosition, startTracking, stopTracking, stopAllNativeTracking } from './services/gpsService';
import { reverseGeocode } from './services/routingService';
import { isNativeApp, isAndroidPlatform } from './utils/platform';
import { trackEvent } from './utils/analytics';
import { SESSION_CLEARED_EVENT } from './utils/sessionCleanup';
import { fxRouteFound, fxPinDrop } from './utils/soundAndHaptics';
import { requestNavAlertPermission } from './utils/voiceGuide';
import AndroidAppInviteBanner from './components/AndroidAppInviteBanner';
import IOSAppInviteBanner from './components/IOSAppInviteBanner';
import PWAUpdateBanner from './components/PWAUpdateBanner';
import {
  LOCAL_APP_VERSION,
  LOCAL_ANDROID_VERSION_CODE,
  DEFAULT_RELEASE_NOTES,
  DEFAULT_APK_DOWNLOAD_URL,
  getInstalledVersionInfo,
  isAndroidUpdateAvailable,
} from './config/appVersion';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import MapComponent from './components/MapComponent';
import GPSTracker from './components/GPSTracker';
import StorageNotice from './components/StorageNotice';
import MapQuickBar from './components/MapQuickBar';
import RouteResultBar from './components/RouteResultBar';
import BusPhotoLightbox from './components/BusPhotoLightbox';
import ReportActionPanel from './components/ReportActionPanel';
import TransitSplashLoader from './components/TransitSplashLoader';
import {
  hasCompletedOnboarding,
  markOnboardingDone,
} from './utils/onboarding';

// Lazy-loaded screens and secondary modals (keeps initial Web/Android bundle lean)
const AdminPanel = lazy(() => import('./components/AdminPanel'));
const UpdateChangelogModal = lazy(() => import('./components/UpdateChangelogModal'));
const AndroidInstallGuideModal = lazy(() => import('./components/AndroidInstallGuideModal'));
const IOSInstallGuideModal = lazy(() => import('./components/IOSInstallGuideModal'));
const LoginModal = lazy(() => import('./components/LoginModal'));
const AndroidAuthScreen = lazy(() => import('./components/AndroidAuthScreen'));
const LegalPages = lazy(() => import('./components/LegalPages'));
const IncidentReporter = lazy(() => import('./components/IncidentReporter'));
const CommunityHub = lazy(() => import('./components/CommunityHub'));
const LiveNavigation = lazy(() => import('./components/LiveNavigation'));
const RiskZoneModal = lazy(() => import('./components/RiskZoneModal'));
const FaqModal = lazy(() => import('./components/FaqModal'));
const DonationModal = lazy(() => import('./components/DonationModal'));
const DailyCommunityModal = lazy(() => import('./components/DailyCommunityModal'));
const ChristmasGreetingModal = lazy(() => import('./components/ChristmasGreetingModal'));
const NewYearGreetingModal = lazy(() => import('./components/NewYearGreetingModal'));
const SocialFollowModal = lazy(() => import('./components/SocialFollowModal'));
const AccountDeleteModal = lazy(() => import('./components/AccountDeleteModal'));
const ProfileModal = lazy(() => import('./components/ProfileModal'));
const OnboardingTour = lazy(() => import('./components/OnboardingTour'));
const RouteCommentsDrawer = lazy(() => import('./components/RouteCommentsDrawer'));

const INSTALL_GUIDE_SKIP_KEY = 'rutaquilla_skip_install_guide_v1';

function shouldSkipInstallGuide() {
  try {
    return localStorage.getItem(INSTALL_GUIDE_SKIP_KEY) === 'true';
  } catch {
    return false;
  }
}

function triggerApkDownload(url = DEFAULT_APK_DOWNLOAD_URL) {
  mapsAPI.trackEvent('apk_download');
  try {
    const a = document.createElement('a');
    a.href = url || DEFAULT_APK_DOWNLOAD_URL;
    a.setAttribute('download', 'RutaQuilla.apk');
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {
    window.open(url || DEFAULT_APK_DOWNLOAD_URL, '_blank', 'noopener,noreferrer');
  }
}

const NativeSystemBars = registerPlugin('NativeSystemBars');

export default function App() {
  // ---- Page routing ----
  const [currentPage, setCurrentPage] = useState(() => {
    return window.location.pathname === '/admin' ? 'admin' : 'main';
  });
  // ---- UI state ----
  const { isDark } = useTheme();
  const [menuOpen, setMenuOpen] = useState(() => window.innerWidth >= 768);
  const [isDesktop, setIsDesktop] = useState(() => window.innerWidth >= 768);
  const [showLogin, setShowLogin] = useState(false);
  const [loginReason, setLoginReason] = useState(null);
  const [showLegal, setShowLegal] = useState(null); // 'privacy' | 'terms' | null

  // Track screen size for responsive sidebar margin
  useEffect(() => {
    const handleResize = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Track browser navigation (back/forward)
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPage(window.location.pathname === '/admin' ? 'admin' : 'main');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Product analytics: app opened
  useEffect(() => {
    trackEvent('app_opened');
  }, []);

  // ---- Routes data (for the list, loaded on-demand) ----
  const [routes, setRoutes] = useState([]);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [loadingRouteId, setLoadingRouteId] = useState(null);
  const [focusedStop, setFocusedStop] = useState(null);
  const [activeOfficialVariant, setActiveOfficialVariant] = useState(null);
  const [loading, setLoading] = useState(true);

  // ---- PWA install prompt ----
  const [installPromptEvent, setInstallPromptEvent] = useState(null);

  // ---- Map extra data layers (Acciones B & C) ----
  const [showTransmetroStops, setShowTransmetroStops] = useState(false);
  const [transmetroStops, setTransmetroStops] = useState([]);
  const [loadingTransmetroStops, setLoadingTransmetroStops] = useState(false);
  const [focusedTransmetroStop, setFocusedTransmetroStop] = useState(null);

  const [showRoadSafety, setShowRoadSafety] = useState(false);
  const [roadSafetyPoints, setRoadSafetyPoints] = useState([]);
  const [loadingRoadSafety, setLoadingRoadSafety] = useState(false);

  const [showRiskZones, setShowRiskZones] = useState(false);
  const [riskZones, setRiskZones] = useState([]);
  const [loadingRiskZones, setLoadingRiskZones] = useState(false);
  const [showRiskZoneModal, setShowRiskZoneModal] = useState(false);
  const [riskZoneCoords, setRiskZoneCoords] = useState(null);

  const [showFaq, setShowFaq] = useState(false);
  const [showDonation, setShowDonation] = useState(false);
  const [dailyReminderOpen, setDailyReminderOpen] = useState(false);
  const [christmasGreetingOpen, setChristmasGreetingOpen] = useState(false);
  const [newYearGreetingOpen, setNewYearGreetingOpen] = useState(false);
  const [showSocialModal, setShowSocialModal] = useState(false);
  const [socialReminderOpen, setSocialReminderOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [requestedSidebarTab, setRequestedSidebarTab] = useState(null);
  const hasDeepLinkRef = useRef(false);
  const [isDeepLinkEntry] = useState(() => {
    if (isNativeApp() || typeof window === 'undefined') return false;
    const p = new URLSearchParams(window.location.search);
    return Boolean((p.get('destino') && p.get('dlat') && p.get('dlng')) || p.get('operador') || p.get('q'));
  });
  const prevAuthenticatedRef = useRef(false);
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);

  // ---- Contextual route report trigger ----
  const [reportTrigger, setReportTrigger] = useState(null);

  // ---- Navigation state ----
  const [navigationResult, setNavigationResult] = useState(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [selectedOptionIdx, setSelectedOptionIdx] = useState(0);
  const [navResetNonce, setNavResetNonce] = useState(0);
  const navReqIdRef = useRef(0);

  // ---- Pin-drop mode ----
  const [pinMode, setPinMode] = useState(null); // 'origin' | 'destination' | null
  const [originFromMap, setOriginFromMap] = useState(null);
  const [destFromMap, setDestFromMap] = useState(null);

  // ---- Preview markers (shown on map before navigation search) ----
  const [previewOrigin, setPreviewOrigin] = useState(null);
  const [previewDestination, setPreviewDestination] = useState(null);

  // ---- Map layer visibility ----
  const [layerVisibility, setLayerVisibility] = useState({
    official: true,
    community: true,
  });

  // ---- GPS capture state ----
  const [isCapturing, setIsCapturing] = useState(false);
  const [userPosition, setUserPosition] = useState(null);
  const userPositionRef = useRef(null);
  useEffect(() => {
    userPositionRef.current = userPosition;
  }, [userPosition]);
  const [gpsTrack, setGpsTrack] = useState([]);

  // ---- Community state ----
  const [showCommunity, setShowCommunity] = useState(false);
  const [activeReports, setActiveReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);

  // ---- Live Navigation state ----
  const [liveNavOption, setLiveNavOption] = useState(null);
  const [liveNavPhase, setLiveNavPhase] = useState(null);
  const [liveNavState, setLiveNavState] = useState(null);
  const [navFocusPoint, setNavFocusPoint] = useState(null);
  const [appVisible, setAppVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );
  const prevAppVisibleRef = useRef(appVisible);

  // ---- Capture Config state ----
  const [showCaptureConfig, setShowCaptureConfig] = useState(false);

  const {
    user,
    isAuthenticated,
    isAdmin,
    loading: authLoading,
    canNavigate,
    incrementUsage,
    publicConfig,
  } = useAuth();
  const [bannerDismissedText, setBannerDismissedText] = useState('');
  const activeBanner =
    publicConfig?.banner?.enabled &&
    publicConfig?.banner?.text &&
    bannerDismissedText !== publicConfig.banner.text
      ? publicConfig.banner
      : null;
  const toast = useToast();
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [installedVersionInfo, setInstalledVersionInfo] = useState(() => ({
    isNative: isNativeApp(),
    versionName: LOCAL_APP_VERSION,
    versionCode: LOCAL_ANDROID_VERSION_CODE,
  }));
  const [releaseModal, setReleaseModal] = useState({ open: false, mode: 'changelog' });
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [showIOSInstallGuide, setShowIOSInstallGuide] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [busPhotoLightbox, setBusPhotoLightbox] = useState(null);
  const [commentsDrawerState, setCommentsDrawerState] = useState(null);
  const [routeCommentCounts, setRouteCommentCounts] = useState({});
  const handleZoomBusPhoto = useCallback((payload) => {
    if (payload?.route) {
      setBusPhotoLightbox({
        route: payload.route,
        secondaryRoute: payload.secondaryRoute || null,
      });
    }
  }, []);
  const handleOpenRouteComments = useCallback((route, secondaryRoute = null) => {
    if (!route?._id) return;
    setCommentsDrawerState({ route, secondaryRoute: secondaryRoute || null });
  }, []);
  const handleRouteCommentCountChange = useCallback((routeId, newCount) => {
    if (!routeId) return;
    setRouteCommentCounts((prev) => ({
      ...prev,
      [routeId]: Math.max(0, Number(newCount) || 0),
    }));
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await routeCommentsAPI.getCounts();
        if (active && res?.data && typeof res.data === 'object') {
          setRouteCommentCounts(res.data);
        }
      } catch {
        // Silencioso y no bloqueante
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [communityInitialPostId, setCommunityInitialPostId] = useState(null);

  // Micro-celebración Carnaval al subir de nivel XP o ganar nueva insignia (M3)
  useEffect(() => {
    const uid = user?.id || user?._id;
    if (!isAuthenticated || !uid) return;
    const currentLevel = Number(user?.level) || 1;
    const badgeCount = Array.isArray(user?.badges) ? user.badges.length : 0;
    const levelKey = `rq_seen_level_${uid}`;
    const badgesKey = `rq_seen_badges_${uid}`;
    try {
      const prevLevelRaw = localStorage.getItem(levelKey);
      const prevBadgesRaw = localStorage.getItem(badgesKey);
      if (prevLevelRaw !== null && currentLevel > Number(prevLevelRaw)) {
        toast.celebrate(`¡Subiste al Nivel ${currentLevel} en Quilla XP! Nuevos estilos disponibles.`);
      } else if (prevBadgesRaw !== null && badgeCount > Number(prevBadgesRaw)) {
        toast.celebrate('¡Ganaste una nueva insignia en Comunidad Quilla!');
      }
      localStorage.setItem(levelKey, String(currentLevel));
      localStorage.setItem(badgesKey, String(badgeCount));
    } catch {
      // ignore storage errors
    }
  }, [isAuthenticated, user?.id, user?._id, user?.level, user?.badges, toast]);

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await usersAPI.getNotifications();
      if (res?.data) {
        setNotifications(res.data);
        setUnreadNotifications(Number(res.unreadCount) || 0);
      }
    } catch {
      // Silencioso si hay red intermitente
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const bootTimer = setTimeout(() => {
      refreshNotifications();
    }, 900);
    const interval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        refreshNotifications();
      }
    }, 90000);
    return () => {
      clearTimeout(bootTimer);
      clearInterval(interval);
    };
  }, [isAuthenticated, refreshNotifications]);

  const handleMarkNotificationsRead = useCallback(async (payload = { all: true }) => {
    try {
      if (payload?.id) {
        setNotifications((prev) => prev.map((n) => (n._id === payload.id ? { ...n, isRead: true } : n)));
        setUnreadNotifications((c) => Math.max(0, c - 1));
      } else {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadNotifications(0);
      }
      const res = await usersAPI.markNotificationsRead(payload);
      if (typeof res?.unreadCount === 'number') {
        setUnreadNotifications(res.unreadCount);
      }
    } catch {
      // Silencioso
    }
  }, []);

  const handleNotificationClick = useCallback(
    (notif) => {
      if (notif?._id && !notif.isRead) {
        handleMarkNotificationsRead({ id: notif._id });
      }
      if (notif?.linkType === 'forum_post' && notif.linkId) {
        setCommunityInitialPostId(notif.linkId);
        setShowCommunity(true);
      } else if (notif?.linkType === 'changelog') {
        setReleaseModal({ open: true, mode: 'changelog' });
      } else if (notif?.linkType === 'profile') {
        setShowProfileModal(true);
      }
    },
    [handleMarkNotificationsRead]
  );

  const activeRelease = publicConfig?.appRelease || DEFAULT_RELEASE_NOTES;
  const androidUpdateAvailable = isAndroidUpdateAvailable(installedVersionInfo, activeRelease);

  const handleRequestAndroidDownload = useCallback(() => {
    const url = activeRelease?.downloadUrl || DEFAULT_APK_DOWNLOAD_URL;
    if (shouldSkipInstallGuide()) {
      triggerApkDownload(url);
    } else {
      setShowInstallGuide(true);
    }
  }, [activeRelease?.downloadUrl]);

  const handleOpenIOSInstallGuide = useCallback(() => {
    setShowIOSInstallGuide(true);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    getInstalledVersionInfo().then(setInstalledVersionInfo);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (authLoading || !publicConfig?.appRelease) return;
    const remoteVer = String(activeRelease.versionName || LOCAL_APP_VERSION);

    if (androidUpdateAvailable) {
      let dismissedVer = '';
      try {
        dismissedVer = sessionStorage.getItem('rutaquilla_dismissed_update_v1') || '';
      } catch {
        dismissedVer = '';
      }
      if (dismissedVer !== remoteVer) {
        setReleaseModal({ open: true, mode: 'update' });
      }
      return;
    }

    if (isNativeApp() && !isAuthenticated) return;
    if (showLogin || showLegal || currentPage === 'admin') return;
    if (!hasCompletedOnboarding()) return;

    let seenVer = '';
    try {
      seenVer = localStorage.getItem('rutaquilla_seen_release_v1') || '';
    } catch {
      seenVer = '';
    }
    if (seenVer !== remoteVer) {
      setReleaseModal({ open: true, mode: 'changelog' });
    }
  }, [
    authLoading,
    publicConfig?.appRelease,
    activeRelease.versionName,
    androidUpdateAvailable,
    isAuthenticated,
    showLogin,
    showLegal,
    currentPage,
  ]);

  const handleCloseReleaseModal = () => {
    const remoteVer = String(activeRelease?.versionName || LOCAL_APP_VERSION);
    if (releaseModal.mode === 'update') {
      try {
        sessionStorage.setItem('rutaquilla_dismissed_update_v1', remoteVer);
      } catch {
        // Ignorado
      }
    } else {
      try {
        localStorage.setItem('rutaquilla_seen_release_v1', remoteVer);
      } catch {
        // Ignorado
      }
    }
    setReleaseModal((prev) => ({ ...prev, open: false }));
  };

  const handleOpenManualChangelog = () => {
    setReleaseModal({
      open: true,
      mode: androidUpdateAvailable ? 'update' : 'changelog',
    });
  };

  useEffect(() => {
    if (loading || authLoading || currentPage === 'admin') return;
    if (isNativeApp() && !isAuthenticated) return;
    if (hasCompletedOnboarding()) return;
    if (hasDeepLinkRef.current || isDeepLinkEntry) return;
    if (
      dailyReminderOpen ||
      socialReminderOpen ||
      showSocialModal ||
      showLogin ||
      showLegal ||
      showFaq ||
      showDonation ||
      showCommunity ||
      showInstallGuide ||
      showIOSInstallGuide ||
      showRiskZoneModal ||
      releaseModal.open
    ) {
      return;
    }
    const timer = setTimeout(() => {
      setShowOnboarding(true);
    }, 450);
    return () => clearTimeout(timer);
  }, [
    loading,
    authLoading,
    currentPage,
    isAuthenticated,
    dailyReminderOpen,
    socialReminderOpen,
    showSocialModal,
    showLogin,
    showLegal,
    showFaq,
    showDonation,
    showCommunity,
    showInstallGuide,
    showIOSInstallGuide,
    showRiskZoneModal,
    releaseModal.open,
    isDeepLinkEntry,
  ]);

  const handleStartTutorial = useCallback(() => {
    setShowFaq(false);
    setShowDonation(false);
    setShowSocialModal(false);
    setShowCommunity(false);
    setReleaseModal((prev) => ({ ...prev, open: false }));
    setShowOnboarding(true);
  }, []);

  const handleSelectSidebarTab = useCallback((tab) => {
    setRequestedSidebarTab({ tab, _t: Date.now() });
  }, []);

  // Deep-link desde páginas SEO (/como-llegar/... y /rutas/...) hacia el planificador o catálogo
  useEffect(() => {
    if (isNativeApp() || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const destino = (params.get('destino') || '').trim();
    const dlat = Number(params.get('dlat'));
    const dlng = Number(params.get('dlng'));
    const operador = (params.get('operador') || '').trim();
    const query = (params.get('q') || '').trim();

    if (
      destino &&
      Number.isFinite(dlat) &&
      Number.isFinite(dlng) &&
      dlat >= 10.2 &&
      dlat <= 11.4 &&
      dlng >= -75.5 &&
      dlng <= -74.5
    ) {
      hasDeepLinkRef.current = true;
      setDestFromMap({
        lat: dlat,
        lng: dlng,
        displayName: destino.slice(0, 90),
        focusOrigin: true,
        _t: Date.now(),
      });
      setRequestedSidebarTab({ tab: 'navigate', _t: Date.now() });
      setMenuOpen(true);
      try {
        window.history.replaceState({}, '', '/');
      } catch {
        // Silencioso si el navegador restringe history
      }
      return;
    }

    if (operador || query) {
      hasDeepLinkRef.current = true;
      setRequestedSidebarTab({
        tab: 'routes',
        company: operador ? operador.slice(0, 80) : 'all',
        query: query ? query.slice(0, 80) : '',
        _t: Date.now(),
      });
      setMenuOpen(true);
      try {
        window.history.replaceState({}, '', '/');
      } catch {
        // Silencioso si el navegador restringe history
      }
    }
  }, []);
  const hasQuickBar = Boolean(
    !navigationResult && (previewOrigin || previewDestination || originFromMap || destFromMap)
  );
  const hideMobileMapChrome = !isDesktop && menuOpen;
  const fabBottom = isDesktop
    ? navigationResult
      ? 224
      : hasQuickBar
      ? 156
      : selectedRoute
      ? 160
      : 34
    : navigationResult
    ? 224
    : hasQuickBar
    ? 152
    : selectedRoute
    ? 146
    : 44;

  const resetSessionAppState = useCallback(() => {
    navReqIdRef.current += 1;
    setNavigationResult(null);
    setSelectedRoute(null);
    setLoadingRouteId(null);
    setFocusedStop(null);
    setActiveOfficialVariant(null);
    setReportTrigger(null);
    setSelectedOptionIdx(0);
    setIsNavigating(false);
    setNavResetNonce((n) => n + 1);
    setGpsTrack([]);
    setIsCapturing(false);
    setShowCaptureConfig(false);
    setOriginFromMap(null);
    setDestFromMap(null);
    setPreviewOrigin(null);
    setPreviewDestination(null);
    setPinMode(null);
    setLiveNavOption(null);
    setLiveNavPhase(null);
    setLiveNavState(null);
    setNavFocusPoint(null);
    setUserPosition(null);
    setShowCommunity(false);
    setSelectedReport(null);
    setShowProfileModal(false);
    setBusPhotoLightbox(null);
    setShowDeleteAccount(false);
    setShowRiskZoneModal(false);
    setRiskZoneCoords(null);
    setNotifications([]);
    setUnreadNotifications(0);
    setCommunityInitialPostId(null);
    if (window.location.pathname === '/admin') {
      window.history.pushState({}, '', '/');
      setCurrentPage('main');
    }
  }, []);

  /**
   * Full state reset on logout or session expiration.
   */
  useEffect(() => {
    const wasAuth = prevAuthenticatedRef.current;
    prevAuthenticatedRef.current = isAuthenticated;
    if (wasAuth && !isAuthenticated) {
      resetSessionAppState();
    }
  }, [isAuthenticated, resetSessionAppState]);

  useEffect(() => {
    const handleSessionCleared = () => {
      resetSessionAppState();
    };
    window.addEventListener(SESSION_CLEARED_EVENT, handleSessionCleared);
    return () => window.removeEventListener(SESSION_CLEARED_EVENT, handleSessionCleared);
  }, [resetSessionAppState]);

  // Redirect non-admin users away from /admin once auth finishes loading
  useEffect(() => {
    if (!authLoading && currentPage === 'admin' && !isAdmin) {
      window.history.replaceState({}, '', '/');
      setCurrentPage('main');
    }
  }, [authLoading, currentPage, isAdmin]);

  // Navigate to admin panel
  const goToAdmin = useCallback(() => {
    window.history.pushState({}, '', '/admin');
    setCurrentPage('admin');
  }, []);

  const goToMain = useCallback(() => {
    window.history.pushState({}, '', '/');
    setCurrentPage('main');
  }, []);

  /**
   * Load routes list with instant stale-while-revalidate offline cache hydration.
   */
  useEffect(() => {
    let active = true;
    const cached = routesAPI.getCachedAll?.();
    if (cached && cached.length > 0) {
      setRoutes(cached);
      setLoading(false);
    }

    async function loadData() {
      try {
        if (!cached || cached.length === 0) {
          setLoading(true);
        }
        const response = await routesAPI.getAll();
        if (active && Array.isArray(response?.data)) {
          setRoutes(response.data);
        }
      } catch (err) {
        console.error('Error cargando rutas:', err);
        // Keep cached/existing routes on error — don't wipe the list
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, []);

  /**
   * Request user geolocation on mount (deferred until authenticated in native Android app).
   * Centers the map on the user's position and shows the animated blue dot.
   */
  useEffect(() => {
    if (isNativeApp() && !isAuthenticated) return;
    getCurrentPosition()
      .then((pos) => {
        setUserPosition(pos);
      })
      .catch((err) => {
        console.log('📍 Ubicación no disponible:', err.message);
      });
  }, [isAuthenticated]);

  /**
   * Track foreground/background visibility (web + Capacitor native) for GPS lifecycle.
   */
  useEffect(() => {
    const handleVisibility = () => {
      setAppVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let appStateHandle = null;
    if (isNativeApp()) {
      CapApp.addListener('appStateChange', ({ isActive }) => {
        setAppVisible(Boolean(isActive));
      })
        .then((handle) => {
          appStateHandle = handle;
        })
        .catch(() => {});
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (appStateHandle) {
        appStateHandle.remove().catch(() => {});
      }
    };
  }, []);

  /**
   * Unified GPS tracking manager:
   * - Active Live Nav: high-frequency tracking (Android Foreground Service in navigation mode, or Web/iOS watch).
   * - Ambient visible app: battery-friendly tracking so the user dot follows without pressing locate.
   * - Hidden outside Live Nav or during route capture: stopped/delegated.
   */
  const isNavTrackingActive = Boolean(liveNavOption) && liveNavPhase !== 'arrived';

  useEffect(() => {
    if (isCapturing) return undefined;
    if (isNativeApp() && !isAuthenticated) return undefined;

    if (isNavTrackingActive) {
      const navRouteName =
        liveNavOption?.route?.name ||
        liveNavOption?.route?.nombre ||
        liveNavOption?.route?.codigo ||
        'Ruta en vivo';

      const watchId = isAndroidPlatform()
        ? startTracking(
            (pos) => setUserPosition(pos),
            (err) => console.warn('LiveNav GPS:', err.message),
            {
              foregroundCapture: true,
              mode: 'navigation',
              routeName: navRouteName,
              maxAccuracy: 60,
              minInterval: 1500,
              minDistanceMeters: 3,
            }
          )
        : startTracking(
            (pos) => setUserPosition(pos),
            (err) => console.warn('LiveNav GPS:', err.message),
            {
              maxAccuracy: 60,
              minInterval: 1500,
              minDistanceMeters: 3,
              enableHighAccuracy: true,
            }
          );

      return () => {
        stopTracking(watchId);
      };
    }

    if (!appVisible) return undefined;

    const ambientWatchId = startTracking(
      (pos) => setUserPosition(pos),
      (err) => console.log('📍 Ambient GPS:', err.message),
      {
        maxAccuracy: 100,
        minInterval: 10000,
        minDistanceMeters: 15,
        maximumAge: 10000,
        enableHighAccuracy: false,
      }
    );

    return () => {
      stopTracking(ambientWatchId);
    };
  }, [isNavTrackingActive, liveNavOption, isCapturing, isAuthenticated, appVisible]);

  // Al iniciar en Android nativo sin viaje ni captura activa, limpia cualquier notificación huérfana previa
  useEffect(() => {
    if (!isAndroidPlatform() || !isNativeApp()) return undefined;
    if (!liveNavOption && !isCapturing) {
      stopAllNativeTracking();
    }
    return undefined;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    const handleAppInstalled = () => {
      setInstallPromptEvent(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallPWA = useCallback(async () => {
    if (!installPromptEvent) return;
    try {
      await installPromptEvent.prompt();
      await installPromptEvent.userChoice;
    } catch {
      // ignore dismissed prompt errors
    } finally {
      setInstallPromptEvent(null);
    }
  }, [installPromptEvent]);

  const handleRequestGPS = useCallback(async ({ notifyIfUnavailable = false } = {}) => {
    try {
      const pos = await getCurrentPosition();
      setUserPosition(pos);
      return pos;
    } catch (err) {
      console.log('📍 Ubicación no disponible:', err.message);
      if (notifyIfUnavailable) {
        toast.warning('Activa el GPS o permite el acceso a tu ubicación para centrar el mapa');
      }
      return null;
    }
  }, [toast]);

  useEffect(() => {
    const wasVisible = prevAppVisibleRef.current;
    prevAppVisibleRef.current = appVisible;
    if (!wasVisible && appVisible && !isCapturing && !(isNativeApp() && !isAuthenticated)) {
      handleRequestGPS();
    }
  }, [appVisible, isCapturing, isAuthenticated, handleRequestGPS]);

  const handleUseLocationAsOrigin = useCallback(async (pos) => {
    if (!pos || !Number.isFinite(pos.lat) || !Number.isFinite(pos.lng)) return;
    fxPinDrop();
    const initialOrigin = {
      lat: pos.lat,
      lng: pos.lng,
      displayName: 'Mi ubicación',
      _t: Date.now(),
    };
    setOriginFromMap(initialOrigin);
    setPreviewOrigin({ lat: pos.lat, lng: pos.lng, displayName: 'Mi ubicación' });
    toast.success('Ubicación fijada como punto de partida');

    try {
      const address = await reverseGeocode(pos.lat, pos.lng);
      if (address && address !== 'Ubicación en el mapa') {
        setOriginFromMap((prev) =>
          prev && prev._t === initialOrigin._t ? { ...prev, displayName: address } : prev
        );
        setPreviewOrigin((prev) =>
          prev && prev.lat === pos.lat && prev.lng === pos.lng
            ? { ...prev, displayName: address }
            : prev
        );
      }
    } catch {
      // Mantiene "Mi ubicación" como etiqueta legible
    }
  }, [toast]);

  const ensureTransmetroStopsLoaded = useCallback(async () => {
    if (transmetroStops.length > 0 || loadingTransmetroStops) return;
    const cachedStops = mapsAPI.getCachedTransmetroStops?.();
    if (cachedStops && cachedStops.length > 0) {
      setTransmetroStops(cachedStops);
    }
    setLoadingTransmetroStops(true);
    try {
      const res = await mapsAPI.getTransmetroStops();
      setTransmetroStops(res.data || []);
    } catch (err) {
      console.error('Error cargando paraderos Transmetro:', err);
      if (!cachedStops || cachedStops.length === 0) {
        toast.error('No se pudieron cargar los paraderos de Transmetro');
      }
    } finally {
      setLoadingTransmetroStops(false);
    }
  }, [transmetroStops.length, loadingTransmetroStops, toast]);

  const handleToggleTransmetroStops = useCallback((forcedValue) => {
    setShowTransmetroStops((prev) => {
      const next = typeof forcedValue === 'boolean' ? forcedValue : !prev;
      if (next) ensureTransmetroStopsLoaded();
      return next;
    });
  }, [ensureTransmetroStopsLoaded]);

  const ensureRoadSafetyLoaded = useCallback(async () => {
    if (roadSafetyPoints.length > 0 || loadingRoadSafety) return;
    setLoadingRoadSafety(true);
    try {
      const res = await mapsAPI.getRoadSafety();
      const list = res.data || [];
      setRoadSafetyPoints(list);
      if (list.length === 0) {
        toast.warning('No hay datos de seguridad vial disponibles en este momento');
      }
    } catch (err) {
      console.error('Error cargando seguridad vial:', err);
      toast.error('No se pudo cargar la capa de seguridad vial');
    } finally {
      setLoadingRoadSafety(false);
    }
  }, [roadSafetyPoints.length, loadingRoadSafety, toast]);

  const handleToggleRoadSafety = useCallback((forcedValue) => {
    setShowRoadSafety((prev) => {
      const next = typeof forcedValue === 'boolean' ? forcedValue : !prev;
      if (next) ensureRoadSafetyLoaded();
      return next;
    });
  }, [ensureRoadSafetyLoaded]);

  const loadRiskZones = useCallback(async ({ force = false } = {}) => {
    if ((!force && riskZones.length > 0) || loadingRiskZones) return;
    setLoadingRiskZones(true);
    try {
      const res = await mapsAPI.getRiskZones();
      setRiskZones(res?.data || []);
    } catch (err) {
      console.error('Error cargando zonas de riesgo:', err);
      toast.error('No se pudieron cargar las zonas de riesgo');
    } finally {
      setLoadingRiskZones(false);
    }
  }, [riskZones.length, loadingRiskZones, toast]);

  const handleToggleRiskZones = useCallback((forcedValue) => {
    setShowRiskZones((prev) => {
      const next = typeof forcedValue === 'boolean' ? forcedValue : !prev;
      if (next) loadRiskZones();
      return next;
    });
  }, [loadRiskZones]);

  const handleStartAddRiskZone = useCallback(() => {
    if (!isAuthenticated) {
      toast.warning('Inicia sesión para agregar zonas de riesgo en el mapa');
      setLoginReason(null);
      setShowLogin(true);
      return;
    }
    setShowRiskZones(true);
    loadRiskZones();
    setPinMode('riskZone');
    if (!isDesktop) setMenuOpen(false);
  }, [isAuthenticated, isDesktop, loadRiskZones, toast]);

  // Load active reports (incidents on the map)
  const loadActiveReports = useCallback(async () => {
    try {
      const pos = userPositionRef.current;
      const lat = pos?.lat || 10.9685;
      const lng = pos?.lng || -74.7813;
      const res = await reportAPI.getActive(lat, lng, 8000);
      setActiveReports(res.data || []);
    } catch (e) { console.warn('Reports load error:', e); }
  }, []);

  useEffect(() => {
    loadActiveReports();
    const interval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        loadActiveReports();
      }
    }, 60000); // Refresh every 1 min while tab is visible
    return () => clearInterval(interval);
  }, [loadActiveReports]);

  /**
   * Navigate: search for route options between origin and destination.
   * Includes freemium gate: after 3 free searches, requires login.
   */
  const handleNavigate = useCallback(async (origin, destination) => {
    // Freemium gate: check if user can navigate
    if (!canNavigate()) {
      setLoginReason('limit');
      setShowLogin(true);
      return;
    }

    const reqId = ++navReqIdRef.current;

    try {
      setMenuOpen(false);
      setPinMode(null);
      setSelectedRoute(null); // Clear single route preview
      setNavigationResult(null);
      setPreviewOrigin((prev) => prev || origin);
      setPreviewDestination((prev) => prev || destination);
      setIsNavigating(true);
      trackEvent('trip_search_submitted');

      const response = await routesAPI.navigate(origin, destination);
      if (navReqIdRef.current !== reqId) return;

      const optionsCount = Array.isArray(response?.options) ? response.options.length : 0;
      trackEvent('trip_search_result', {
        found: optionsCount > 0,
        options_count: optionsCount,
      });

      // Increment usage counter (only for non-authenticated users)
      incrementUsage();

      if (optionsCount > 0) {
        setNavigationResult(response);
        setSelectedOptionIdx(0);
        fxRouteFound();
      } else {
        setNavigationResult(null);
        setSelectedOptionIdx(0);
        toast.warning('No encontramos rutas cercanas para ese trayecto. Ajusta el origen o destino.');
      }
    } catch (err) {
      if (navReqIdRef.current !== reqId) return;
      console.error('Error en navegación:', err);
      toast.error('Error al buscar rutas. Intenta de nuevo.');
    } finally {
      if (navReqIdRef.current === reqId) {
        setIsNavigating(false);
      }
    }
  }, [canNavigate, incrementUsage, toast]);

  /**
   * Select a route option idx — updates the map display.
   */
  const handleSelectOptionIdx = useCallback((idx) => {
    setSelectedOptionIdx(idx);
    const opt = navigationResult?.options?.[idx];
    trackEvent('trip_option_selected', {
      option_idx: idx,
      is_transfer: Boolean(opt?.isTransfer),
    });
  }, [navigationResult]);

  /**
   * Clear navigation results.
   */
  const handleClearNavigation = useCallback(() => {
    navReqIdRef.current += 1;
    setIsNavigating(false);
    setNavigationResult(null);
    setSelectedOptionIdx(0);
    setOriginFromMap(null);
    setDestFromMap(null);
    setPreviewOrigin(null);
    setPreviewDestination(null);
    setPinMode(null);
    setNavResetNonce((n) => n + 1);
  }, []);

  /**
   * Toggle pin-drop mode on map — closes sidebar and clears active route results so the map is immediately usable.
   */
  const handlePinModeChange = useCallback((nextMode) => {
    setPinMode(nextMode);
    if (nextMode) {
      setNavigationResult(null);
      setMenuOpen(false);
    }
  }, []);

  /**
   * Start live navigation with a selected route option.
   */
  const handleStartLiveNav = useCallback((option) => {
    requestNavAlertPermission();
    setLiveNavOption(option);
    setLiveNavPhase(null);
    setLiveNavState(null);
    setNavFocusPoint(null);
    setMenuOpen(false);
    // GPS tracking will be handled by the unified tracking manager
  }, []);

  const handleCancelLiveNav = useCallback(() => {
    setLiveNavOption(null);
    setLiveNavPhase(null);
    setLiveNavState(null);
    setNavFocusPoint(null);
  }, []);

  /**
   * Handle map click for pin-drop.
   */
  const handleMapClick = useCallback((coords) => {
    if (pinMode === 'origin') {
      fxPinDrop();
      setNavigationResult(null);
      setOriginFromMap({ ...coords, _t: Date.now() });
      setPreviewOrigin({ ...coords });
      setPinMode(null);
    } else if (pinMode === 'destination') {
      fxPinDrop();
      setNavigationResult(null);
      setDestFromMap({ ...coords, _t: Date.now() });
      setPreviewDestination({ ...coords });
      setPinMode(null);
    } else if (pinMode === 'riskZone') {
      fxPinDrop();
      setRiskZoneCoords({ lat: coords.lat, lng: coords.lng });
      setPinMode(null);
      setShowRiskZoneModal(true);
    }
  }, [pinMode]);

  const routeSelectReqRef = useRef(0);

  const handleClearSelectedRoute = useCallback(() => {
    routeSelectReqRef.current += 1;
    setLoadingRouteId(null);
    setSelectedRoute(null);
    setFocusedStop(null);
    setActiveOfficialVariant(null);
  }, []);

  /**
   * Select a route from the list (lazy-loads full geometry & stops if omitted).
   */
  const handleRouteSelect = useCallback(async (route) => {
    setNavigationResult(null);
    setFocusedStop(null);
    setActiveOfficialVariant(null);
    if (!route) {
      handleClearSelectedRoute();
      return;
    }

    if (selectedRoute?._id === route._id && loadingRouteId !== route._id) {
      handleClearSelectedRoute();
      return;
    }

    if (route.ida?.trazado?.coordinates?.length >= 2 && (route.sistema !== 'masivo' || route.paradasOficiales)) {
      routeSelectReqRef.current += 1;
      setLoadingRouteId(null);
      setSelectedRoute(route);
      if (!isDesktop) setMenuOpen(false);
      return;
    }

    // Show summary card immediately while full geometry & stops load
    const reqId = ++routeSelectReqRef.current;
    setLoadingRouteId(route._id);
    setSelectedRoute(route);
    if (!isDesktop) setMenuOpen(false);

    try {
      const res = await routesAPI.getById(route._id);
      if (routeSelectReqRef.current !== reqId || !res?.data) return;
      const fullRoute = res.data;
      setSelectedRoute(fullRoute);
      setRoutes(prev => prev.map(r => (r._id === fullRoute._id ? fullRoute : r)));
    } catch (err) {
      if (routeSelectReqRef.current === reqId) {
        console.error('Error cargando geometría de ruta:', err);
        toast.error('No se pudo cargar el trazado completo de la ruta');
      }
    } finally {
      if (routeSelectReqRef.current === reqId) {
        setLoadingRouteId(null);
      }
    }
  }, [selectedRoute, loadingRouteId, isDesktop, toast, handleClearSelectedRoute]);

  const handleToggleLayer = useCallback((layer) => {
    setLayerVisibility(prev => ({ ...prev, [layer]: !prev[layer] }));
  }, []);

  const handleCaptureToggle = useCallback((capturing) => {
    setIsCapturing(capturing);
    if (!capturing) setGpsTrack([]);
  }, []);

  const handlePositionUpdate = useCallback((position) => {
    setUserPosition(position);
  }, []);

  const handleTrackUpdate = useCallback((track) => {
    setGpsTrack(track);
  }, []);

  const handleStartCapture = useCallback(() => {
    if (isCapturing) {
      handleCaptureToggle(false);
    } else {
      if (!isAuthenticated) {
        toast.warning('Inicia sesión para capturar rutas GPS');
        setLoginReason(null);
        setShowLogin(true);
        return;
      }
      setShowCaptureConfig(true);
    }
  }, [isCapturing, handleCaptureToggle, isAuthenticated, toast]);

  const handleOpenLogin = useCallback((reason = null) => {
    setLoginReason(reason);
    setShowLogin(true);
  }, []);

  const handleCloseLogin = useCallback(() => {
    setShowLogin(false);
    setLoginReason(null);
  }, []);

  const handleSelectRouteByCode = useCallback((codigo) => {
    if (!codigo) return;
    const match = routes.find((r) => r.codigo === codigo || r.nombre === codigo);
    if (match) {
      handleRouteSelect(match);
    } else {
      toast.info(`La ruta ${codigo} no figura en el catálogo activo`);
    }
  }, [routes, handleRouteSelect, toast]);

  const handleReportRouteChange = useCallback((route) => {
    if (!route) return;
    if (!isAuthenticated) {
      toast.warning('Inicia sesión para reportar cambios en la ruta');
      setLoginReason(null);
      setShowLogin(true);
      return;
    }
    setReportTrigger({ route, defaultType: 'desvio', _t: Date.now() });
    if (!isDesktop) setMenuOpen(false);
  }, [isAuthenticated, isDesktop, toast]);

  const nativeApp = isNativeApp();

  useEffect(() => {
    if (!nativeApp) return;
    StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
    StatusBar.setBackgroundColor({ color: isDark ? '#0D1014' : '#F4F1EA' }).catch(() => {});
    NativeSystemBars.setTheme({ dark: isDark }).catch(() => {});
  }, [nativeApp, isDark]);

  useEffect(() => {
    if (!nativeApp) return;
    SplashScreen.hide().catch(() => {});

    const backSub = CapApp.addListener('backButton', () => {
      if (busPhotoLightbox) { setBusPhotoLightbox(null); return; }
      if (showOnboarding) {
        markOnboardingDone('skipped');
        setShowOnboarding(false);
        return;
      }
      if (showDeleteAccount) { setShowDeleteAccount(false); return; }
      if (showLegal) { setShowLegal(null); return; }
      if (showRiskZoneModal) { setShowRiskZoneModal(false); return; }
      if (showFaq) { setShowFaq(false); return; }
      if (showDonation) { setShowDonation(false); return; }
      if (showLogin) { handleCloseLogin(); return; }
      if (showCommunity) { setShowCommunity(false); return; }
      if (selectedReport) { setSelectedReport(null); return; }
      if (showCaptureConfig) { setShowCaptureConfig(false); return; }
      if (liveNavOption) { handleCancelLiveNav(); return; }
      if (pinMode) { setPinMode(null); return; }
      if (!isDesktop && menuOpen) { setMenuOpen(false); return; }
      if (navigationResult) { handleClearNavigation(); return; }
      if (selectedRoute) { handleClearSelectedRoute(); return; }
      CapApp.minimizeApp();
    });

    return () => {
      backSub.then((h) => h.remove()).catch(() => {});
    };
  }, [
    nativeApp, busPhotoLightbox, showOnboarding, showDeleteAccount, showLegal, showRiskZoneModal, showFaq, showDonation, showLogin, showCommunity,
    selectedReport, showCaptureConfig, liveNavOption, pinMode, isDesktop, menuOpen,
    navigationResult, selectedRoute, handleCloseLogin, handleCancelLiveNav,
    handleClearNavigation, handleClearSelectedRoute,
  ]);

  if (nativeApp && authLoading) {
    return (
      <TransitSplashLoader
        variant="session"
        showLogo
        title="RutaQuilla"
        subtitle="Preparando tu sesión..."
      />
    );
  }

  if (nativeApp && !isAuthenticated) {
    return (
      <div className="w-full h-full" style={{ background: 'var(--bg-dark)' }}>
        <Suspense
          fallback={
            <TransitSplashLoader
              variant="session"
              showLogo
              title="RutaQuilla"
              subtitle="Preparando tu sesión..."
            />
          }
        >
          <AndroidAuthScreen onShowLegal={setShowLegal} />
          {showLegal && (
            <LegalPages
              page={showLegal}
              onClose={() => setShowLegal(null)}
              onNavigate={setShowLegal}
            />
          )}
          <UpdateChangelogModal
            isOpen={releaseModal.open && releaseModal.mode === 'update'}
            mode="update"
            release={activeRelease}
            installedVersion={installedVersionInfo.versionName}
            onClose={handleCloseReleaseModal}
          />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col" style={{ background: 'var(--bg-dark)' }}>
      {/* Admin Panel — guard against flash while verifying JWT role */}
      {currentPage === 'admin' && authLoading ? (
        <TransitSplashLoader
          variant="admin"
          title="Verificando acceso"
          subtitle="Comprobando permisos de administrador..."
        />
      ) : currentPage === 'admin' && isAdmin ? (
        <Suspense
          fallback={
            <TransitSplashLoader
              variant="admin"
              title="Cargando centro de control"
              subtitle="Preparando panel de administración..."
            />
          }
        >
          <AdminPanel onBack={goToMain} />
        </Suspense>
      ) : (
      <>
      {!liveNavOption && (
      <Header
        onLoginClick={() => handleOpenLogin()}
        onMenuToggle={() => {
          if (showCommunity) {
            setShowCommunity(false);
            setMenuOpen(true);
          } else {
            setMenuOpen((prev) => !prev);
          }
        }}
        menuOpen={menuOpen}
        onShowLegal={setShowLegal}
        onAdminClick={isAdmin ? goToAdmin : undefined}
        routeCount={routes.length}
        canInstallPWA={Boolean(installPromptEvent)}
        onOpenCommunity={() => setShowCommunity(true)}
        onOpenSocial={() => setShowSocialModal(true)}
        onInstallPWA={handleInstallPWA}
        onOpenChangelog={handleOpenManualChangelog}
        hasAndroidUpdate={androidUpdateAvailable}
        appVersion={installedVersionInfo.versionName}
        onDownloadAndroid={handleRequestAndroidDownload}
        onInstallIOS={handleOpenIOSInstallGuide}
        onOpenFaq={() => setShowFaq(true)}
        onOpenDonation={() => setShowDonation(true)}
        donationEnabled={publicConfig?.donation?.enabled !== false}
        onStartTutorial={handleStartTutorial}
        onOpenProfile={() => setShowProfileModal(true)}
        notifications={isAuthenticated ? notifications : []}
        unreadNotifications={isAuthenticated ? unreadNotifications : 0}
        onMarkNotificationsRead={handleMarkNotificationsRead}
        onNotificationClick={handleNotificationClick}
        onRefreshNotifications={refreshNotifications}
      />
      )}

      <div className="flex-1 flex relative overflow-hidden" style={{ marginTop: liveNavOption ? 0 : 'var(--header-total)' }}>
        <Sidebar
          routes={routes}
          isOpen={menuOpen}
          requestedTab={requestedSidebarTab}
          onDownloadAndroid={handleRequestAndroidDownload}
          onInstallIOS={handleOpenIOSInstallGuide}
          onOpenFaq={() => setShowFaq(true)}
          onOpenDonation={() => setShowDonation(true)}
          donationEnabled={publicConfig?.donation?.enabled !== false}
          onRouteSelect={handleRouteSelect}
          selectedRoute={selectedRoute}
          loadingRouteId={loadingRouteId}
          onClearSelectedRoute={handleClearSelectedRoute}
          onFocusStop={(stop) => {
            setFocusedStop({ ...stop, _t: Date.now() });
            if (!isDesktop) setMenuOpen(false);
          }}
          activeOfficialVariant={activeOfficialVariant}
          onSelectOfficialVariant={setActiveOfficialVariant}
          onReportRouteChange={handleReportRouteChange}
          userPosition={userPosition}
          onRequestGPS={handleRequestGPS}
          transmetroStops={transmetroStops}
          loadingTransmetroStops={loadingTransmetroStops}
          onEnsureTransmetroStops={ensureTransmetroStopsLoaded}
          showTransmetroStops={showTransmetroStops}
          onToggleTransmetroStops={handleToggleTransmetroStops}
          onFocusTransmetroStop={(stop) => {
            handleToggleTransmetroStops(true);
            setFocusedTransmetroStop({ ...stop, _t: Date.now() });
            if (!isDesktop) setMenuOpen(false);
          }}
          onSelectRouteByCode={handleSelectRouteByCode}
          onToggleLayer={handleToggleLayer}
          layerVisibility={layerVisibility}
          onStartCapture={handleStartCapture}
          isCapturing={isCapturing}
          // Navigation props
          onNavigate={handleNavigate}
          onClearNavigation={handleClearNavigation}
          navigationResetTrigger={navResetNonce}
          navigationResult={navigationResult}
          isNavigating={isNavigating}
          selectedOptionIdx={selectedOptionIdx}
          onSelectOptionIdx={handleSelectOptionIdx}
          onSetOriginFromMap={originFromMap}
          onSetDestinationFromMap={destFromMap}
          pinMode={pinMode}
          onPinModeChange={handlePinModeChange}
          onPreviewOriginChange={setPreviewOrigin}
          onPreviewDestinationChange={setPreviewDestination}
          activeReports={activeReports}
          onZoomBusPhoto={handleZoomBusPhoto}
          routeCommentCounts={routeCommentCounts}
          onOpenRouteComments={handleOpenRouteComments}
        />

        {/* Dark overlay behind sidebar on mobile */}
        {menuOpen && !isDesktop && (
          <div
            onClick={() => setMenuOpen(false)}
            style={{
              position: 'fixed', inset: 0, zIndex: 1040,
              background: 'rgba(0,0,0,0.5)',
              backdropFilter: 'blur(4px)',
              WebkitBackdropFilter: 'blur(4px)',
              transition: 'opacity 0.3s',
            }}
          />
        )}

        <main className="flex-1 min-w-0 overflow-hidden relative" style={{ marginLeft: menuOpen && isDesktop ? '22.5rem' : 0, transition: 'margin-left 0.3s ease-out' }}>
          {activeBanner && !liveNavOption && (
            <div
              className="animate-fade-in"
              style={{
                position: 'absolute',
                top: isDesktop ? 56 : 52,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 45,
                maxWidth: 'min(92vw, 560px)',
                padding: '6px 12px',
                borderRadius: 999,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 11.5,
                fontWeight: 600,
                boxShadow: 'var(--shadow-md)',
                background:
                  activeBanner.type === 'carnaval'
                    ? 'var(--carnaval)'
                    : activeBanner.type === 'warning'
                    ? 'var(--brand)'
                    : 'var(--caribe)',
                color: activeBanner.type === 'warning' ? '#14171C' : '#FFFFFF',
              }}
            >
              <Megaphone size={13} style={{ flexShrink: 0 }} />
              <span className="truncate">{activeBanner.text}</span>
              <button
                type="button"
                onClick={() => setBannerDismissedText(activeBanner.text)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'inherit',
                  cursor: 'pointer',
                  padding: 2,
                  display: 'flex',
                  flexShrink: 0,
                }}
                aria-label="Cerrar aviso"
              >
                <X size={13} />
              </button>
            </div>
          )}

          {!isOnline && (
            <div
              className="animate-fade-in"
              style={{
                position: 'absolute',
                top: activeBanner ? (isDesktop ? 92 : 88) : (isDesktop ? 56 : 52),
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 44,
                maxWidth: '90vw',
                padding: '5px 12px',
                borderRadius: 999,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 11,
                fontWeight: 600,
                background: 'var(--plate-bg)',
                color: 'var(--plate-fg)',
                border: '1px solid rgba(255, 194, 26, 0.35)',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              <WifiOff size={12} style={{ flexShrink: 0 }} />
              <span className="truncate">Sin conexión · Usando rutas guardadas</span>
            </div>
          )}

          <AnimatePresence mode="wait">
            {loading ? (
              <Motion.div
                key="routes-loader"
                initial={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="w-full h-full"
              >
                <TransitSplashLoader
                  variant="routes"
                  title="Cargando red de rutas"
                  subtitle="Sincronizando Barranquilla y área metropolitana"
                />
              </Motion.div>
            ) : (
              <Motion.div
                key="map-stage"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="w-full h-full"
              >
                <MapComponent
                  navigationResult={navigationResult}
                  selectedRoute={selectedRoute}
                  loadingRouteId={loadingRouteId}
                  focusedStop={focusedStop}
                  activeOfficialVariant={activeOfficialVariant}
                  onClearSelectedRoute={handleClearSelectedRoute}
                  onOpenSidebarRoutes={() => setMenuOpen(true)}
                  selectedOptionIdx={selectedOptionIdx}
                  gpsTrack={gpsTrack}
                  userPosition={userPosition}
                  isCapturing={isCapturing}
                  pinMode={pinMode}
                  onCancelPinMode={() => setPinMode(null)}
                  previewOrigin={previewOrigin}
                  previewDestination={previewDestination}
                  onMapClick={handleMapClick}
                  onSetOrigin={(coords) => {
                    setNavigationResult(null);
                    setOriginFromMap({ ...coords, _t: Date.now() });
                    setPreviewOrigin({ ...coords });
                  }}
                  onSetDestination={(coords) => {
                    setNavigationResult(null);
                    setDestFromMap({ ...coords, _t: Date.now() });
                    setPreviewDestination({ ...coords });
                  }}
                  activeReports={activeReports}
                  onReportClick={setSelectedReport}
                  isLiveNav={Boolean(liveNavOption)}
                  liveNavPhase={liveNavPhase}
                  liveNavState={liveNavState}
                  navFocusPoint={navFocusPoint}
                  showTransmetroStops={showTransmetroStops}
                  onToggleTransmetroStops={handleToggleTransmetroStops}
                  transmetroStops={transmetroStops}
                  loadingTransmetroStops={loadingTransmetroStops}
                  focusedTransmetroStop={focusedTransmetroStop}
                  onSelectRouteByCode={handleSelectRouteByCode}
                  showRoadSafety={showRoadSafety}
                  onToggleRoadSafety={handleToggleRoadSafety}
                  roadSafetyPoints={roadSafetyPoints}
                  loadingRoadSafety={loadingRoadSafety}
                  showRiskZones={showRiskZones}
                  onToggleRiskZones={handleToggleRiskZones}
                  riskZones={riskZones}
                  loadingRiskZones={loadingRiskZones}
                  onStartAddRiskZone={handleStartAddRiskZone}
                  locateBottomOffset={liveNavOption ? 186 : fabBottom}
                  compactLocateFab={!isDesktop}
                  hideLocateFab={hideMobileMapChrome}
                  onRequestGPS={handleRequestGPS}
                  onUseLocationAsOrigin={handleUseLocationAsOrigin}
                />
              </Motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      <GPSTracker
        isCapturing={isCapturing}
        onCaptureToggle={handleCaptureToggle}
        onPositionUpdate={handlePositionUpdate}
        onTrackUpdate={handleTrackUpdate}
        showConfigModal={showCaptureConfig}
        onCloseConfigModal={() => setShowCaptureConfig(false)}
      />

      <Suspense fallback={null}>
        {showLogin && (
          <LoginModal
            isOpen={showLogin}
            onClose={handleCloseLogin}
            reason={loginReason}
            onShowLegal={setShowLegal}
          />
        )}

        {showLegal && (
          <LegalPages
            page={showLegal}
            onClose={() => setShowLegal(null)}
            onNavigate={setShowLegal}
          />
        )}
      </Suspense>

      <StorageNotice
        blocked={Boolean(
          (isNativeApp() && !isAuthenticated) ||
          showOnboarding ||
          showLogin ||
          showLegal ||
          showDeleteAccount
        )}
        onShowPrivacy={() => setShowLegal('privacy')}
        onShowCookies={() => setShowLegal('cookies')}
      />

      <Suspense fallback={null}>
        {showProfileModal && (
          <ProfileModal
            isOpen={showProfileModal}
            onClose={() => setShowProfileModal(false)}
            onDeleteAccount={() => setShowDeleteAccount(true)}
            onShowLegal={(tab) => {
              setShowProfileModal(false);
              setShowLegal(tab || 'privacy');
            }}
          />
        )}

        {showDeleteAccount && (
          <AccountDeleteModal
            isOpen={showDeleteAccount}
            onClose={() => setShowDeleteAccount(false)}
          />
        )}
      </Suspense>

      <AndroidAppInviteBanner
        blocked={Boolean(
          loading ||
          !hasCompletedOnboarding() ||
          showLogin ||
          showLegal ||
          showFaq ||
          showDonation ||
          showProfileModal ||
          christmasGreetingOpen ||
          newYearGreetingOpen ||
          dailyReminderOpen ||
          socialReminderOpen ||
          showSocialModal ||
          showRiskZoneModal ||
          releaseModal.open ||
          showInstallGuide ||
          showIOSInstallGuide ||
          showCommunity ||
          showOnboarding ||
          liveNavOption ||
          isCapturing ||
          navigationResult ||
          selectedRoute ||
          hideMobileMapChrome ||
          currentPage === 'admin'
        )}
        bottomOffset={hasQuickBar ? 148 : 16}
        onOpenInstallGuide={() => setShowInstallGuide(true)}
      />

      <IOSAppInviteBanner
        blocked={Boolean(
          loading ||
          !hasCompletedOnboarding() ||
          showLogin ||
          showLegal ||
          showFaq ||
          showDonation ||
          showProfileModal ||
          christmasGreetingOpen ||
          newYearGreetingOpen ||
          dailyReminderOpen ||
          socialReminderOpen ||
          showSocialModal ||
          showRiskZoneModal ||
          releaseModal.open ||
          showInstallGuide ||
          showIOSInstallGuide ||
          showCommunity ||
          showOnboarding ||
          liveNavOption ||
          isCapturing ||
          navigationResult ||
          selectedRoute ||
          hideMobileMapChrome ||
          currentPage === 'admin'
        )}
        bottomOffset={hasQuickBar ? 148 : 16}
        onOpenInstallGuide={handleOpenIOSInstallGuide}
      />

      <PWAUpdateBanner bottomOffset={hasQuickBar ? 148 : 16} />

      <Suspense fallback={null}>
        {showRiskZoneModal && (
          <RiskZoneModal
            isOpen={showRiskZoneModal}
            initialCoords={riskZoneCoords}
            userPosition={userPosition}
            onPickOnMap={() => {
              setShowRiskZoneModal(false);
              setPinMode('riskZone');
            }}
            onClose={() => setShowRiskZoneModal(false)}
            onCreated={(zone) => {
              setShowRiskZones(true);
              if (zone && zone._id) {
                setRiskZones((prev) => [zone, ...prev.filter((z) => z._id !== zone._id)]);
              } else {
                loadRiskZones({ force: true });
              }
            }}
          />
        )}

        {showFaq && (
          <FaqModal
            isOpen={showFaq}
            onClose={() => setShowFaq(false)}
            onOpenInstallGuide={() => setShowInstallGuide(true)}
            onOpenIOSInstallGuide={handleOpenIOSInstallGuide}
            onShowLegal={setShowLegal}
            onOpenDonation={publicConfig?.donation?.enabled !== false ? () => setShowDonation(true) : undefined}
            onStartTutorial={handleStartTutorial}
          />
        )}

        {showDonation && (
          <DonationModal
            isOpen={showDonation}
            donationConfig={publicConfig?.donation}
            onClose={() => setShowDonation(false)}
            onShowLegal={setShowLegal}
          />
        )}

        <ChristmasGreetingModal
          blocked={Boolean(
            loading ||
            authLoading ||
            (isNativeApp() && !isAuthenticated) ||
            showLogin ||
            showLegal ||
            showFaq ||
            showDonation ||
            showProfileModal ||
            newYearGreetingOpen ||
            dailyReminderOpen ||
            socialReminderOpen ||
            showSocialModal ||
            showRiskZoneModal ||
            releaseModal.open ||
            showInstallGuide ||
            showIOSInstallGuide ||
            showCommunity ||
            showOnboarding ||
            liveNavOption ||
            isCapturing ||
            currentPage === 'admin'
          )}
          onVisibilityChange={setChristmasGreetingOpen}
        />

        <NewYearGreetingModal
          blocked={Boolean(
            loading ||
            authLoading ||
            (isNativeApp() && !isAuthenticated) ||
            showLogin ||
            showLegal ||
            showFaq ||
            showDonation ||
            showProfileModal ||
            christmasGreetingOpen ||
            dailyReminderOpen ||
            socialReminderOpen ||
            showSocialModal ||
            showRiskZoneModal ||
            releaseModal.open ||
            showInstallGuide ||
            showIOSInstallGuide ||
            showCommunity ||
            showOnboarding ||
            liveNavOption ||
            isCapturing ||
            currentPage === 'admin'
          )}
          onVisibilityChange={setNewYearGreetingOpen}
        />

        <DailyCommunityModal
          reminderConfig={publicConfig?.dailyReminder}
          donationConfig={publicConfig?.donation}
          donationEnabled={publicConfig?.donation?.enabled !== false}
          blocked={Boolean(
            loading ||
            authLoading ||
            !hasCompletedOnboarding() ||
            (isNativeApp() && !isAuthenticated) ||
            showLogin ||
            showLegal ||
            showFaq ||
            showDonation ||
            christmasGreetingOpen ||
            newYearGreetingOpen ||
            socialReminderOpen ||
            showSocialModal ||
            showRiskZoneModal ||
            releaseModal.open ||
            showInstallGuide ||
            showIOSInstallGuide ||
            showCommunity ||
            showOnboarding ||
            isDeepLinkEntry ||
            liveNavOption ||
            isCapturing ||
            currentPage === 'admin'
          )}
          onOpenDonation={() => setShowDonation(true)}
          onVisibilityChange={setDailyReminderOpen}
        />

        <SocialFollowModal
          socialConfig={publicConfig?.socialLinks}
          manualOpen={showSocialModal}
          onCloseManual={() => setShowSocialModal(false)}
          blocked={Boolean(
            loading ||
            authLoading ||
            !hasCompletedOnboarding() ||
            (isNativeApp() && !isAuthenticated) ||
            showLogin ||
            showLegal ||
            showFaq ||
            showDonation ||
            christmasGreetingOpen ||
            newYearGreetingOpen ||
            dailyReminderOpen ||
            showRiskZoneModal ||
            releaseModal.open ||
            showInstallGuide ||
            showIOSInstallGuide ||
            showCommunity ||
            showOnboarding ||
            isDeepLinkEntry ||
            liveNavOption ||
            isCapturing ||
            currentPage === 'admin'
          )}
          onVisibilityChange={setSocialReminderOpen}
        />

        {showOnboarding && (
          <OnboardingTour
            isOpen={showOnboarding}
            isDesktop={isDesktop}
            onClose={() => setShowOnboarding(false)}
            onOpenSidebar={setMenuOpen}
            onSelectSidebarTab={handleSelectSidebarTab}
          />
        )}

        {releaseModal.open && (
          <UpdateChangelogModal
            isOpen={releaseModal.open}
            mode={releaseModal.mode}
            release={activeRelease}
            installedVersion={installedVersionInfo.versionName}
            onClose={handleCloseReleaseModal}
            onOpenInstallGuide={handleRequestAndroidDownload}
            onOpenIOSInstallGuide={handleOpenIOSInstallGuide}
          />
        )}

        {showInstallGuide && (
          <AndroidInstallGuideModal
            isOpen={showInstallGuide}
            downloadUrl={activeRelease?.downloadUrl || DEFAULT_APK_DOWNLOAD_URL}
            onClose={() => setShowInstallGuide(false)}
          />
        )}

        {showIOSInstallGuide && (
          <IOSInstallGuideModal
            isOpen={showIOSInstallGuide}
            onClose={() => setShowIOSInstallGuide(false)}
          />
        )}
      </Suspense>

      {/* Floating bottom bar for map-picked points (mobile-friendly) */}
      {!hideMobileMapChrome && (
        <MapQuickBar
          originFromMap={originFromMap}
          destFromMap={destFromMap}
          previewOrigin={previewOrigin}
          previewDestination={previewDestination}
          onNavigate={handleNavigate}
          onClear={handleClearNavigation}
          isNavigating={isNavigating}
          navigationResult={navigationResult}
          pinMode={pinMode}
          onRequestPinMode={handlePinModeChange}
        />
      )}

      {/* Route result bar (replaces MapQuickBar when results exist) */}
      {!liveNavOption && !hideMobileMapChrome && (
        <RouteResultBar
          navigationResult={navigationResult}
          selectedOptionIdx={selectedOptionIdx}
          onSelectOptionIdx={handleSelectOptionIdx}
          onClear={handleClearNavigation}
          onStartLiveNav={handleStartLiveNav}
          onZoomBusPhoto={handleZoomBusPhoto}
          routeCommentCounts={routeCommentCounts}
          onOpenRouteComments={handleOpenRouteComments}
        />
      )}

      {/* Live Navigation overlay */}
      {liveNavOption && navigationResult && (
        <Suspense fallback={null}>
          <LiveNavigation
            navigationOption={liveNavOption}
            origin={navigationResult.origin}
            destination={navigationResult.destination}
            userPosition={userPosition}
            activeReports={activeReports}
            onCancel={handleCancelLiveNav}
            onPhaseChange={setLiveNavPhase}
            onNavStateChange={setLiveNavState}
            onFocusStep={setNavFocusPoint}
          />
        </Suspense>
      )}

      {/* Incident Reporter (floating button + modal) — hidden during live nav or open mobile drawer */}
      {!liveNavOption && !hideMobileMapChrome && (
        <Suspense fallback={null}>
          <IncidentReporter
            routes={routes}
            userPosition={userPosition}
            onReportCreated={loadActiveReports}
            bottomOffset={fabBottom + (isDesktop ? 56 : 50)}
            compact={!isDesktop}
            reportTrigger={reportTrigger}
            onClearReportTrigger={() => setReportTrigger(null)}
          />
        </Suspense>
      )}

      {/* Report Action Panel (confirm / dismiss) */}
      {selectedReport && (
        <ReportActionPanel
          report={selectedReport}
          onClose={() => setSelectedReport(null)}
          onActionDone={loadActiveReports}
        />
      )}

      {/* Bus Photo Lightbox (portal, zIndex 1450) */}
      {busPhotoLightbox && (
        <BusPhotoLightbox
          isOpen={true}
          route={busPhotoLightbox.route}
          secondaryRoute={busPhotoLightbox.secondaryRoute || null}
          onClose={() => setBusPhotoLightbox(null)}
        />
      )}

      {/* Per-route comments drawer (lazy-loaded) */}
      <Suspense fallback={null}>
        <RouteCommentsDrawer
          isOpen={Boolean(commentsDrawerState?.route)}
          route={commentsDrawerState?.route || null}
          secondaryRoute={commentsDrawerState?.secondaryRoute || null}
          onClose={() => setCommentsDrawerState(null)}
          onRequireLogin={(reason) => {
            setLoginReason(reason || 'Inicia sesión para comentar en las rutas');
            setShowLogin(true);
          }}
          onCountChange={handleRouteCommentCountChange}
        />
      </Suspense>

      {/* Community toggle button — hidden during live nav, open mobile drawer, or mobile navigation result */}
      {!liveNavOption && !hideMobileMapChrome && (isDesktop || !navigationResult) && (
      <button
        onClick={() => setShowCommunity(true)}
        style={{
          position: 'fixed',
          bottom: `calc(${fabBottom + (isDesktop ? 110 : 98)}px + var(--safe-bottom))`,
          right: isDesktop ? 16 : 10,
          zIndex: 1100,
          width: isDesktop ? 44 : 40,
          height: isDesktop ? 44 : 40,
          borderRadius: isDesktop ? 12 : 10,
          border: '1px solid var(--border-color)',
          background: 'var(--bg-card)',
          color: 'var(--brand)',
          boxShadow: 'var(--shadow-md)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'bottom 0.25s ease, transform 0.15s ease, border-color 0.15s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'translateY(-2px)';
          e.currentTarget.style.borderColor = 'var(--brand)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'translateY(0)';
          e.currentTarget.style.borderColor = 'var(--border-color)';
        }}
        title="Comunidad Quilla"
        aria-label="Abrir Comunidad Quilla"
      >
        <Trophy size={isDesktop ? 19 : 17} />
      </button>
      )}

      {/* Community & Forum Secondary Screen */}
      {showCommunity && (
        <Suspense fallback={null}>
          <CommunityHub
            isOpen={showCommunity}
            onClose={() => {
              setShowCommunity(false);
              setCommunityInitialPostId(null);
            }}
            routes={routes}
            initialPostId={communityInitialPostId}
            onClearInitialPost={() => setCommunityInitialPostId(null)}
            onOpenProfile={() => {
              setShowCommunity(false);
              setShowProfileModal(true);
            }}
            onRequireLogin={() => handleOpenLogin('capture')}
            onSelectRouteFromForum={(routeId) => {
              const found = routes.find((r) => r._id === routeId);
              if (found) {
                setShowCommunity(false);
                handleRouteSelect(found);
              } else {
                toast.info('Esta ruta ya no figura en el catálogo activo');
              }
            }}
          />
        </Suspense>
      )}
      </>
      )}
    </div>
  );
}

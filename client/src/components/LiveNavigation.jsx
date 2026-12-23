/**
 * ============================================
 * RutaQuilla - Live Navigation v3 (G1 + Google Maps Interactive HUD)
 * ============================================
 *
 * Navegación en tiempo real para transporte público en Barranquilla:
 * - Banner superior de maniobra con ícono de giro real, vía y distancia
 * - Cajón desplegable interactivo de pasos (tocar un paso enfoca el mapa)
 * - Cockpit inferior G1 con pista viva de 3 etapas y acciones en 1 fila
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion as Motion, AnimatePresence } from 'motion/react';
import {
  Footprints,
  Bus,
  MapPin,
  Clock,
  CheckCircle2,
  Volume2,
  VolumeX,
  BellRing,
  X,
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  CornerUpLeft,
  CornerUpRight,
  RotateCcw,
  Flag,
  ListOrdered,
  ChevronUp,
  ChevronDown,
  Check,
  Navigation,
  AlertTriangle,
} from 'lucide-react';
import { fxBoardBus, fxAlightAlert, fxArrived, fxTap } from '../utils/soundAndHaptics';
import { trackEvent } from '../utils/analytics';
import { getEffectiveRouteFare, formatCop } from '../utils/colombiaFare';
import { getWalkingRoute, reverseGeocode } from '../services/routingService';
import {
  subscribeCompass,
  requestCompassPermission,
  computeBearingDeg,
  getRelativeDirectionCue,
  shortestAngleDelta,
} from '../services/compassService';
import {
  VOICE_OPTIONS,
  getVoiceProfile,
  setVoiceProfile,
  playVoiceSample,
  isVoiceEnabled,
  setVoiceEnabled,
  speak,
  prefetchSpeech,
  notifyAlert,
  nativeOwnsAlightAlerts,
  setNativeNavTarget,
  clearNativeNavTarget,
} from '../utils/voiceGuide';

const REROUTE_COOLDOWN_MS = 12000;

// Phases enum
const PHASE = {
  WALKING_TO_BOARD: 'WALKING_TO_BOARD',
  WAITING_FOR_BUS: 'WAITING_FOR_BUS',
  RIDING_BUS: 'RIDING_BUS',
  ALERT_ALIGHT: 'ALERT_ALIGHT',
  WALKING_TO_DEST: 'WALKING_TO_DEST',
  ARRIVED: 'ARRIVED',
};

// Haversine distance (meters)
function haversineM(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Proyecta (lat, lng) sobre una polilínea [[lat, lng], ...] usando proyección equirectangular local.
 * Devuelve { distToLine, index, along, totalLength }.
 */
function projectOnPolyline(lat, lng, coordsLatLng) {
  if (!Array.isArray(coordsLatLng) || coordsLatLng.length === 0) {
    return { distToLine: Infinity, index: 0, along: 0, totalLength: 0 };
  }
  if (coordsLatLng.length === 1) {
    const d = haversineM(lat, lng, coordsLatLng[0][0], coordsLatLng[0][1]);
    return { distToLine: d, index: 0, along: 0, totalLength: 0 };
  }

  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * Math.cos((lat * Math.PI) / 180);

  const toXY = (pt) => ({
    x: (pt[1] - lng) * mPerDegLng,
    y: (pt[0] - lat) * mPerDegLat,
  });

  let cumulative = 0;
  let bestDist = Infinity;
  let bestIndex = 0;
  let bestAlong = 0;

  for (let i = 0; i < coordsLatLng.length - 1; i++) {
    const a = toXY(coordsLatLng[i]);
    const b = toXY(coordsLatLng[i + 1]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLenSq = dx * dx + dy * dy;
    const segLen = Math.sqrt(segLenSq);

    let t = 0;
    if (segLenSq > 0) {
      t = Math.max(0, Math.min(1, (-a.x * dx - a.y * dy) / segLenSq));
    }

    const px = a.x + t * dx;
    const py = a.y + t * dy;
    const dist = Math.hypot(px, py);

    if (dist < bestDist) {
      bestDist = dist;
      bestIndex = i;
      bestAlong = cumulative + t * segLen;
    }

    cumulative += segLen;
  }

  return {
    distToLine: bestDist,
    index: bestIndex,
    along: bestAlong,
    totalLength: cumulative,
  };
}

function remainingAlong(proj) {
  if (!proj || !Number.isFinite(proj.totalLength)) return 0;
  return Math.max(0, proj.totalLength - proj.along);
}

function lowerFirst(str) {
  const s = String(str || '').trim();
  if (!s) return '';
  return s.charAt(0).toLowerCase() + s.slice(1);
}

function formatMetricMeters(meters) {
  if (!Number.isFinite(meters)) return null;
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.max(0, Math.round(meters))} m`;
}

function getManeuverIcon(maneuver, size = 20) {
  switch (maneuver) {
    case 'left':
    case 'sharp-left':
      return <CornerUpLeft size={size} />;
    case 'slight-left':
      return <ArrowUpLeft size={size} />;
    case 'right':
    case 'sharp-right':
      return <CornerUpRight size={size} />;
    case 'slight-right':
      return <ArrowUpRight size={size} />;
    case 'uturn':
    case 'roundabout':
      return <RotateCcw size={size} />;
    case 'arrive':
      return <Flag size={size} />;
    case 'depart':
    case 'straight':
    default:
      return <ArrowUp size={size} />;
  }
}

// Request wake lock to keep screen on
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      return await navigator.wakeLock.request('screen');
    }
  } catch { /* ignore */ }
  return null;
}

export default function LiveNavigation({
  navigationOption,   // The selected route option from navigateRoute
  origin,             // {lat, lng}
  destination,        // {lat, lng}
  userPosition,       // {lat, lng, accuracy, speed?, heading?, timestamp?}
  activeReports = [], // Community incidents for corridor awareness
  onCancel,           // Callback to exit live nav
  onPhaseChange,      // Callback when phase changes (for MapComponent)
  onNavStateChange,   // Callback con { phase, walkCoords, activeStep, targetPoint } para cámara 3D
  onFocusStep,        // Callback cuando el usuario toca un paso para inspeccionarlo en el mapa
}) {
  const [phase, setPhase] = useState(PHASE.WALKING_TO_BOARD);
  const [soundEnabled, setSoundEnabled] = useState(() => isVoiceEnabled());
  const [voiceProfile, setVoiceProfileState] = useState(() => getVoiceProfile());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [stepsOpen, setStepsOpen] = useState(false);
  const [compassHeading, setCompassHeading] = useState(null);
  const [dismissedAlertIds, setDismissedAlertIds] = useState(() => new Set());

  // Active walking guide (used in WALKING_TO_BOARD or WALKING_TO_DEST)
  const [walkGuide, setWalkGuide] = useState({ coords: [], steps: [], distance: null, phaseKey: null });
  const [nextStepIdx, setNextStepIdx] = useState(0);
  const [boardWalkRealDist, setBoardWalkRealDist] = useState(null);
  const [destWalkRealDist, setDestWalkRealDist] = useState(null);
  const [alightFirstWalkStep, setAlightFirstWalkStep] = useState(null);
  const [alightWalkSteps, setAlightWalkSteps] = useState([]);
  const [boardLabel, setBoardLabel] = useState(() => navigationOption?.boardPoint?.nearestStop?.nombre || '');
  const [alightLabel, setAlightLabel] = useState(() => navigationOption?.alightPoint?.nearestStop?.nombre || 'tu parada');
  const [isRerouting, setIsRerouting] = useState(false);

  const wakeLockRef = useRef(null);
  const timerRef = useRef(null);
  const soundEnabledRef = useRef(soundEnabled);
  const phaseRef = useRef(phase);
  const navEndedTrackedRef = useRef(false);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Detection & alert state refs
  const posHistoryRef = useRef([]);
  const fastBusCountRef = useRef(0);
  const slowAlightCountRef = useRef(0);
  const offBusLineCountRef = useRef(0);
  const offWalkCountRef = useRef(0);
  const lastRerouteAtRef = useRef(0);
  const walkReqSeqRef = useRef(0);
  const walkAbortRef = useRef(null);
  const rerouteInFlightRef = useRef(false);
  const announceFirstStepOnLoadRef = useRef(false);
  const preAnnouncedStepsRef = useRef(new Set());
  const firedAlightThresholdsRef = useRef(new Set());
  const lastAlightDistRef = useRef(Infinity);
  const missedStopCountRef = useRef(0);
  const missedStopFiredRef = useRef(false);
  const alightLabelRef = useRef('tu parada');
  const alightWalkPrefetchRef = useRef(null);
  const ridingInitDoneRef = useRef(false);
  const announcedAlertIdsRef = useRef(new Set());

  const boardLat = navigationOption?.boardPoint?.coordinates?.[1];
  const boardLng = navigationOption?.boardPoint?.coordinates?.[0];
  const alightLat = navigationOption?.alightPoint?.coordinates?.[1];
  const alightLng = navigationOption?.alightPoint?.coordinates?.[0];
  const routeColor = navigationOption?.route?.color || '#F59E0B';
  const routeName = navigationOption?.route?.name || navigationOption?.route?.nombre || 'Ruta';
  const isTransfer = Boolean(navigationOption?.isTransfer);

  const busSegmentLatLng = useMemo(() => {
    const first = (navigationOption?.busSegment || []).map((c) => [c[1], c[0]]);
    if (isTransfer && Array.isArray(navigationOption?.transfer?.secondBusSegment)) {
      const second = navigationOption.transfer.secondBusSegment.map((c) => [c[1], c[0]]);
      return [...first, ...second];
    }
    return first;
  }, [navigationOption, isTransfer]);

  // Wake lock on mount + cleanup native target / speech / pending walk on unmount
  useEffect(() => {
    trackEvent('live_nav_started', {
      voice_enabled: Boolean(soundEnabledRef.current),
      voice_profile: getVoiceProfile(),
    });
    requestWakeLock().then((lock) => {
      wakeLockRef.current = lock;
    });
    return () => {
      if (walkAbortRef.current) {
        try {
          walkAbortRef.current.abort();
        } catch { /* ignore */ }
        walkAbortRef.current = null;
      }
      rerouteInFlightRef.current = false;
      clearNativeNavTarget();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch { /* ignore */ }
      }
      if (wakeLockRef.current) {
        try {
          wakeLockRef.current.release();
        } catch { /* ignore */ }
      }
    };
  }, []);

  // Elapsed timer + reloj ETA en vivo
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, []);

  // Brújula en vivo para indicar orientación peatonal relativa al objetivo
  useEffect(() => {
    const needsCompass =
      phase === PHASE.WALKING_TO_BOARD ||
      phase === PHASE.WAITING_FOR_BUS ||
      phase === PHASE.WALKING_TO_DEST;
    if (!needsCompass) {
      return undefined;
    }

    let lastUiUpdateAt = 0;
    let lastHeading = null;
    const unsubscribe = subscribeCompass((reading) => {
      const h = Number(reading?.heading);
      if (!Number.isFinite(h)) return;
      const now = Date.now();
      if (
        lastHeading !== null &&
        now - lastUiUpdateAt < 90 &&
        Math.abs(shortestAngleDelta(lastHeading, h)) < 2
      ) {
        return;
      }
      lastHeading = h;
      lastUiUpdateAt = now;
      setCompassHeading(h);
    });

    return () => unsubscribe();
  }, [phase]);

  // Notify parent on phase change (single source of truth)
  useEffect(() => {
    onPhaseChange?.(phase);
  }, [phase, onPhaseChange]);

  // Resolver nombres de calles reales para abordaje y descenso
  useEffect(() => {
    let cancelled = false;
    if (Number.isFinite(boardLat) && Number.isFinite(boardLng)) {
      reverseGeocode(boardLat, boardLng)
        .then((resolved) => {
          if (!cancelled && resolved && resolved !== 'Ubicación en el mapa') {
            setBoardLabel((prev) => prev || resolved);
          }
        })
        .catch(() => {});
    }
    if (Number.isFinite(alightLat) && Number.isFinite(alightLng)) {
      reverseGeocode(alightLat, alightLng)
        .then((resolved) => {
          if (!cancelled && resolved && resolved !== 'Ubicación en el mapa') {
            alightLabelRef.current = resolved;
            setAlightLabel((prev) => (prev && prev !== 'tu parada' ? prev : resolved));
          }
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [boardLat, boardLng, alightLat, alightLng]);

  // Sincronizar contexto activo con MapComponent para cámara 3D estilo Google Maps
  useEffect(() => {
    if (!onNavStateChange) return;
    const hasActiveWalk = walkGuide.phaseKey === phase;
    const activeStep =
      hasActiveWalk && walkGuide.steps.length > 0
        ? walkGuide.steps[nextStepIdx] || walkGuide.steps[walkGuide.steps.length - 1]
        : null;
    const targetPoint =
      phase === PHASE.WALKING_TO_BOARD || phase === PHASE.WAITING_FOR_BUS
        ? Number.isFinite(boardLat) && Number.isFinite(boardLng)
          ? { lat: boardLat, lng: boardLng }
          : null
        : phase === PHASE.RIDING_BUS || phase === PHASE.ALERT_ALIGHT
        ? Number.isFinite(alightLat) && Number.isFinite(alightLng)
          ? { lat: alightLat, lng: alightLng }
          : null
        : phase === PHASE.WALKING_TO_DEST && Number.isFinite(destination?.lat) && Number.isFinite(destination?.lng)
        ? { lat: destination.lat, lng: destination.lng }
        : null;

    onNavStateChange({
      phase,
      walkCoords: hasActiveWalk ? walkGuide.coords : [],
      walkDistance: hasActiveWalk ? walkGuide.distance : null,
      isRerouting: hasActiveWalk ? isRerouting : false,
      activeStep,
      targetPoint,
    });
  }, [
    onNavStateChange,
    phase,
    walkGuide,
    isRerouting,
    nextStepIdx,
    boardLat,
    boardLng,
    alightLat,
    alightLng,
    destination?.lat,
    destination?.lng,
  ]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      setVoiceEnabled(next);
      return next;
    });
  }, []);

  // Fetch walking route with turn-by-turn steps when entering WALKING_TO_BOARD or WALKING_TO_DEST
  useEffect(() => {
    const isPedestrianPhase = phase === PHASE.WALKING_TO_BOARD || phase === PHASE.WALKING_TO_DEST;
    if (!isPedestrianPhase) {
      if (walkAbortRef.current) {
        try {
          walkAbortRef.current.abort();
        } catch { /* ignore */ }
        walkAbortRef.current = null;
      }
      rerouteInFlightRef.current = false;
      announceFirstStepOnLoadRef.current = false;
      setIsRerouting(false);
      return undefined;
    }

    let cancelled = false;
    const targetPhase = phase;
    const isToBoard = targetPhase === PHASE.WALKING_TO_BOARD;
    const toLat = isToBoard ? boardLat : destination?.lat;
    const toLng = isToBoard ? boardLng : destination?.lng;
    const fromLat = userPosition?.lat ?? (isToBoard ? origin?.lat : alightLat);
    const fromLng = userPosition?.lng ?? (isToBoard ? origin?.lng : alightLng);

    if (!Number.isFinite(fromLat) || !Number.isFinite(fromLng) || !Number.isFinite(toLat) || !Number.isFinite(toLng)) {
      return undefined;
    }

    const reqSeq = ++walkReqSeqRef.current;
    if (walkAbortRef.current) {
      try {
        walkAbortRef.current.abort();
      } catch { /* ignore */ }
    }
    const controller = new AbortController();
    walkAbortRef.current = controller;
    rerouteInFlightRef.current = false;

    async function loadWalk() {
      try {
        const res = await getWalkingRoute(fromLat, fromLng, toLat, toLng, {
          signal: controller.signal,
        });
        if (
          cancelled ||
          !res ||
          reqSeq !== walkReqSeqRef.current ||
          controller.signal.aborted ||
          phaseRef.current !== targetPhase
        ) {
          return;
        }
        preAnnouncedStepsRef.current = new Set();
        offWalkCountRef.current = 0;
        setNextStepIdx(0);
        setWalkGuide({
          coords: res.coordinates || [],
          steps: res.steps || [],
          distance: res.distance ?? null,
          phaseKey: targetPhase,
        });
        const steps = res.steps || [];
        prefetchSpeech([
          ...steps.map((s) => s.verbal || s.instruction),
          ...steps.slice(0, 4).map((s) => `En 50 metros, ${lowerFirst(s.instruction)}`),
        ]);
        if (isToBoard && Number.isFinite(res.distance)) {
          setBoardWalkRealDist(Math.round(res.distance));
        } else if (!isToBoard && Number.isFinite(res.distance)) {
          setDestWalkRealDist(Math.round(res.distance));
        }
        if (announceFirstStepOnLoadRef.current) {
          announceFirstStepOnLoadRef.current = false;
          const firstStep = steps[0];
          if (soundEnabledRef.current && firstStep) {
            speak(firstStep.verbal || firstStep.instruction);
          }
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          console.warn('Walk guide fetch error:', err?.message || err);
        }
      } finally {
        if (reqSeq === walkReqSeqRef.current) {
          walkAbortRef.current = null;
          setIsRerouting(false);
        }
      }
    }

    loadWalk();
    return () => {
      cancelled = true;
      if (walkAbortRef.current === controller) {
        controller.abort();
        walkAbortRef.current = null;
      }
    };
  }, [phase, boardLat, boardLng, alightLat, alightLng, origin?.lat, origin?.lng, destination?.lat, destination?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Helper called when entering RIDING_BUS (both automatic & manual)
  const enterRidingBus = useCallback(() => {
    if (ridingInitDoneRef.current) return;
    ridingInitDoneRef.current = true;

    firedAlightThresholdsRef.current = new Set();
    lastAlightDistRef.current = Infinity;
    missedStopCountRef.current = 0;
    missedStopFiredRef.current = false;
    slowAlightCountRef.current = 0;
    offBusLineCountRef.current = 0;

    if (Number.isFinite(alightLat) && Number.isFinite(alightLng)) {
      setNativeNavTarget({
        lat: alightLat,
        lng: alightLng,
        label: alightLabelRef.current,
        routeName,
      });

      reverseGeocode(alightLat, alightLng)
        .then((resolved) => {
          if (resolved && resolved !== 'Ubicación en el mapa') {
            alightLabelRef.current = resolved;
            setNativeNavTarget({
              lat: alightLat,
              lng: alightLng,
              label: resolved,
              routeName,
            });
          }
        })
        .catch(() => {});

      if (Number.isFinite(destination?.lat) && Number.isFinite(destination?.lng)) {
        getWalkingRoute(alightLat, alightLng, destination.lat, destination.lng)
          .then((res) => {
            alightWalkPrefetchRef.current = res;
            const prefSteps = res?.steps || [];
            setAlightWalkSteps(prefSteps);
            const firstStep = prefSteps?.[0]?.verbal || null;
            setAlightFirstWalkStep(firstStep);
            if (Number.isFinite(res?.distance)) {
              setDestWalkRealDist(Math.round(res.distance));
            }
            const distApprox = Number.isFinite(res?.distance) ? Math.round(res.distance) : null;
            prefetchSpeech([
              firstStep ? `Solicita la parada ahora. Al bajar, ${lowerFirst(firstStep)}` : null,
              `Bajaste del bus.${firstStep ? ` ${firstStep}.` : ''}${distApprox ? ` Tu destino está a ${distApprox} metros.` : ''}`,
              ...(res?.steps || []).slice(0, 5).map((s) => s.verbal || s.instruction),
            ].filter(Boolean));
          })
          .catch(() => {});
      }
    }
  }, [alightLat, alightLng, destination, routeName]);

  const enterWalkingToDest = useCallback(
    (currentDistToDest) => {
      clearNativeNavTarget();
      const dFromAlight =
        userPosition && Number.isFinite(alightLat) && Number.isFinite(alightLng)
          ? haversineM(userPosition.lat, userPosition.lng, alightLat, alightLng)
          : 0;
      const alightedOffStop = dFromAlight > 40 || missedStopFiredRef.current;
      announceFirstStepOnLoadRef.current = alightedOffStop;
      setPhase(PHASE.WALKING_TO_DEST);
      if (alightedOffStop) {
        if (soundEnabledRef.current) {
          speak('Bajaste del bus. Calculando la mejor ruta a pie desde tu ubicación.', { interrupt: true });
        }
        return;
      }
      const distNum = Number.isFinite(currentDistToDest)
        ? Math.round(currentDistToDest)
        : destWalkRealDist ?? navigationOption?.alightPoint?.walkDistance;
      const distClause = Number.isFinite(distNum) ? ` Tu destino está a ${distNum} metros.` : '';
      const stepClause = alightFirstWalkStep ? ` ${alightFirstWalkStep}.` : '';
      if (soundEnabledRef.current) {
        speak(`Bajaste del bus.${stepClause}${distClause}`, { interrupt: true });
      }
    },
    [alightFirstWalkStep, alightLat, alightLng, destWalkRealDist, navigationOption, userPosition]
  );

  // Derived along-route distances for UI & navigation engine
  const distances = useMemo(() => {
    if (!userPosition || !Number.isFinite(boardLat) || !Number.isFinite(alightLat) || !destination) {
      return {
        distToBoard: null,
        distToAlight: null,
        distToDest: null,
        dBoardStraight: null,
        dAlightStraight: null,
        dDestStraight: null,
        walkProj: null,
        busProj: null,
      };
    }

    const dBoardStraight = haversineM(userPosition.lat, userPosition.lng, boardLat, boardLng);
    const dAlightStraight = haversineM(userPosition.lat, userPosition.lng, alightLat, alightLng);
    const dDestStraight = haversineM(userPosition.lat, userPosition.lng, destination.lat, destination.lng);

    const hasActiveWalk = walkGuide.phaseKey === phase && walkGuide.coords.length >= 2;
    const walkProj = hasActiveWalk
      ? projectOnPolyline(userPosition.lat, userPosition.lng, walkGuide.coords)
      : null;

    const boardRem =
      phase === PHASE.WALKING_TO_BOARD && walkProj
        ? Math.round(remainingAlong(walkProj))
        : Math.round(dBoardStraight);
    const destRem =
      phase === PHASE.WALKING_TO_DEST && walkProj
        ? Math.round(remainingAlong(walkProj))
        : Math.round(dDestStraight);

    const busProj =
      busSegmentLatLng.length >= 2
        ? projectOnPolyline(userPosition.lat, userPosition.lng, busSegmentLatLng)
        : null;
    const alightRem =
      !isTransfer && busProj
        ? Math.round(remainingAlong(busProj))
        : Math.round(dAlightStraight);

    return {
      distToBoard: boardRem,
      distToAlight: alightRem,
      distToDest: destRem,
      dBoardStraight,
      dAlightStraight,
      dDestStraight,
      walkProj,
      busProj,
    };
  }, [userPosition, phase, boardLat, boardLng, alightLat, alightLng, destination, walkGuide, busSegmentLatLng, isTransfer]);

  const { distToBoard, distToAlight, distToDest } = distances;

  // Main GPS-driven navigation engine
  useEffect(() => {
    if (!userPosition || !Number.isFinite(boardLat) || !Number.isFinite(alightLat) || !destination) return;

    const nowTs = typeof userPosition.timestamp === 'number' ? userPosition.timestamp : Date.now();
    const history = posHistoryRef.current;
    const prevFix = history.length > 0 ? history[history.length - 1] : null;
    if (!prevFix || prevFix.lat !== userPosition.lat || prevFix.lng !== userPosition.lng || prevFix.ts !== nowTs) {
      history.push({ lat: userPosition.lat, lng: userPosition.lng, ts: nowTs });
      if (history.length > 3) history.shift();
    }

    // Derive speed in m/s
    let speed = 0;
    if (typeof userPosition.speed === 'number' && Number.isFinite(userPosition.speed) && userPosition.speed >= 0) {
      speed = userPosition.speed;
    } else if (prevFix && nowTs > prevFix.ts) {
      const dtSec = (nowTs - prevFix.ts) / 1000;
      if (dtSec >= 1 && dtSec <= 60) {
        const moved = haversineM(prevFix.lat, prevFix.lng, userPosition.lat, userPosition.lng);
        speed = moved / dtSec;
      }
    }

    const {
      distToAlight: alightRem,
      distToDest: destRem,
      dBoardStraight,
      dAlightStraight,
      dDestStraight,
      walkProj,
      busProj,
    } = distances;

    // 1) Turn-by-turn walking guidance & off-route rerouting (ONLY on pedestrian phases, NEVER on bus)
    const isPedestrianPhase = phase === PHASE.WALKING_TO_BOARD || phase === PHASE.WALKING_TO_DEST;
    if (isPedestrianPhase) {
      if (walkGuide.phaseKey === phase && walkGuide.steps.length > 0 && nextStepIdx < walkGuide.steps.length) {
        const currentStep = walkGuide.steps[nextStepIdx];
        const dStep = haversineM(userPosition.lat, userPosition.lng, currentStep.lat, currentStep.lng);
        if (dStep <= 25 && !preAnnouncedStepsRef.current.has(`done:${nextStepIdx}`)) {
          preAnnouncedStepsRef.current.add(`done:${nextStepIdx}`);
          if (soundEnabledRef.current) {
            speak(currentStep.verbal || currentStep.instruction);
          }
          queueMicrotask(() => {
            setNextStepIdx((idx) => Math.min(idx + 1, walkGuide.steps.length));
          });
        } else if (dStep <= 60 && !preAnnouncedStepsRef.current.has(nextStepIdx)) {
          preAnnouncedStepsRef.current.add(nextStepIdx);
          if (soundEnabledRef.current) {
            speak(`En ${Math.round(dStep)} metros, ${lowerFirst(currentStep.instruction)}`);
          }
        }
      }

      const accuracy = Number(userPosition.accuracy);
      const hasReliableAccuracy = !Number.isFinite(accuracy) || accuracy <= 50;
      const offRouteThresholdM = Math.max(30, Math.min(55, (Number.isFinite(accuracy) ? accuracy : 0) * 1.2));
      const requiredOffReadings = Number.isFinite(accuracy) && accuracy > 30 ? 3 : 2;

      if (hasReliableAccuracy && walkProj && walkProj.distToLine > offRouteThresholdM) {
        offWalkCountRef.current += 1;
        const nowMsReroute = Date.now();
        if (
          offWalkCountRef.current >= requiredOffReadings &&
          !rerouteInFlightRef.current &&
          nowMsReroute - lastRerouteAtRef.current >= REROUTE_COOLDOWN_MS
        ) {
          offWalkCountRef.current = 0;
          lastRerouteAtRef.current = nowMsReroute;
          rerouteInFlightRef.current = true;
          const targetPhase = phase;
          const targetLat = targetPhase === PHASE.WALKING_TO_BOARD ? boardLat : destination?.lat;
          const targetLng = targetPhase === PHASE.WALKING_TO_BOARD ? boardLng : destination?.lng;
          const reqSeq = ++walkReqSeqRef.current;
          if (walkAbortRef.current) {
            try {
              walkAbortRef.current.abort();
            } catch { /* ignore */ }
          }
          const controller = new AbortController();
          walkAbortRef.current = controller;
          queueMicrotask(() => {
            if (phaseRef.current === targetPhase && reqSeq === walkReqSeqRef.current) {
              setIsRerouting(true);
            }
          });
          if (soundEnabledRef.current) {
            speak('Recalculando tu ruta a pie.', { clipKey: 'rerouting' });
          }
          getWalkingRoute(userPosition.lat, userPosition.lng, targetLat, targetLng, {
            signal: controller.signal,
            bypassCache: true,
          })
            .then((res) => {
              if (
                !res ||
                reqSeq !== walkReqSeqRef.current ||
                controller.signal.aborted ||
                phaseRef.current !== targetPhase
              ) {
                return;
              }
              preAnnouncedStepsRef.current = new Set();
              setNextStepIdx(0);
              setWalkGuide({
                coords: res.coordinates || [],
                steps: res.steps || [],
                distance: res.distance ?? null,
                phaseKey: targetPhase,
              });
              const newSteps = res.steps || [];
              prefetchSpeech([
                ...newSteps.slice(0, 5).map((s) => s.verbal || s.instruction),
                ...newSteps.slice(0, 3).map((s) => `En 50 metros, ${lowerFirst(s.instruction)}`),
              ]);
              if (Number.isFinite(res.distance)) {
                if (targetPhase === PHASE.WALKING_TO_BOARD) {
                  setBoardWalkRealDist(Math.round(res.distance));
                } else {
                  setDestWalkRealDist(Math.round(res.distance));
                }
              }
              const firstStep = newSteps[0];
              if (soundEnabledRef.current && firstStep) {
                speak(firstStep.verbal || firstStep.instruction);
              }
            })
            .catch(() => {})
            .finally(() => {
              if (reqSeq === walkReqSeqRef.current) {
                rerouteInFlightRef.current = false;
                walkAbortRef.current = null;
                setIsRerouting(false);
              }
            });
        }
      } else if (hasReliableAccuracy) {
        offWalkCountRef.current = 0;
      }
    }

    // 2) Auto-detect boarding when moving fast along the bus corridor
    if (phase === PHASE.WALKING_TO_BOARD || phase === PHASE.WAITING_FOR_BUS) {
      if (speed > 4.5 && busProj && busProj.distToLine < 60) {
        fastBusCountRef.current += 1;
      } else {
        fastBusCountRef.current = 0;
      }

      if (fastBusCountRef.current >= 2 && !ridingInitDoneRef.current) {
        fastBusCountRef.current = 0;
        enterRidingBus();
        queueMicrotask(() => setPhase(PHASE.RIDING_BUS));
        if (soundEnabledRef.current) {
          fxBoardBus();
          speak(`Viaje iniciado en ${routeName}. Te avisaré antes de bajarte.`, { interrupt: true, clipKey: 'boarded' });
        }
        return;
      }
    }

    // 3) Walking -> Waiting transition
    if (phase === PHASE.WALKING_TO_BOARD && dBoardStraight < 50 && !preAnnouncedStepsRef.current.has('phase:waiting')) {
      preAnnouncedStepsRef.current.add('phase:waiting');
      queueMicrotask(() => setPhase(PHASE.WAITING_FOR_BUS));
      if (soundEnabledRef.current) {
        fxBoardBus();
        speak(`Llegaste al punto de abordaje. Espera el bus ${routeName}.`, { clipKey: 'waiting_bus' });
      }
      return;
    }

    // 4) Progressive alight alerts & missed-stop detection while riding
    if (phase === PHASE.RIDING_BUS || phase === PHASE.ALERT_ALIGHT) {
      const fired = firedAlightThresholdsRef.current;
      const prepThreshold = Math.max(1000, Math.round(speed * 120));
      const ownsNative = nativeOwnsAlightAlerts();

      if (alightRem <= 150) {
        fired.add('prep');
        fired.add('400');
        if (!fired.has('150')) {
          fired.add('150');
          queueMicrotask(() => setPhase(PHASE.ALERT_ALIGHT));
          if (soundEnabledRef.current) {
            fxAlightAlert();
          }
          if (!ownsNative) {
            const firstWalkStep = alightWalkPrefetchRef.current?.steps?.[0]?.verbal;
            const text150 = firstWalkStep
              ? `Solicita la parada ahora. Al bajar, ${lowerFirst(firstWalkStep)}`
              : `Solicita la parada ahora. Bájate cerca de ${alightLabelRef.current}`;
            if (soundEnabledRef.current) {
              speak(text150, { interrupt: true, clipKey: firstWalkStep ? null : 'alight_150' });
            }
            notifyAlert('¡Solicita la parada ahora!', text150);
          }
        }
      } else if (alightRem <= 400) {
        fired.add('prep');
        if (!fired.has('400')) {
          fired.add('400');
          const text400 = 'En 400 metros te bajas. Ve acercándote a la puerta.';
          if (!ownsNative) {
            if (soundEnabledRef.current) {
              speak(text400, { clipKey: 'alight_400' });
            }
            notifyAlert('Prepárate para bajar', text400);
          }
        }
      } else if (alightRem <= prepThreshold) {
        if (!fired.has('prep')) {
          fired.add('prep');
          const isOneKm = prepThreshold <= 1050;
          const textPrep = isOneKm
            ? 'Tu parada está a un kilómetro. Ve preparándote.'
            : `Tu parada está a ${prepThreshold} metros. Prepárate.`;
          if (!ownsNative) {
            if (soundEnabledRef.current) {
              speak(textPrep, { clipKey: isOneKm ? 'alight_1000' : null });
            }
            notifyAlert('Parada próxima', textPrep);
          }
        }
      }

      // Missed stop detection
      const atEndOfBusSeg =
        busSegmentLatLng.length >= 2 &&
        busProj &&
        busProj.index >= busSegmentLatLng.length - 2;
      if (atEndOfBusSeg && dAlightStraight > 120 && dAlightStraight > lastAlightDistRef.current) {
        missedStopCountRef.current += 1;
        if (missedStopCountRef.current >= 2 && !missedStopFiredRef.current) {
          missedStopFiredRef.current = true;
          const missedMsg = 'Te pasaste de tu parada. Bájate lo antes posible.';
          if (soundEnabledRef.current) {
            fxAlightAlert();
            speak(missedMsg, { interrupt: true, clipKey: 'missed_stop' });
          }
          notifyAlert('¡Te pasaste de tu parada!', missedMsg);
        }
      } else {
        missedStopCountRef.current = 0;
      }
      lastAlightDistRef.current = dAlightStraight;

      // Auto-detect getting off in ALERT_ALIGHT
      if (phase === PHASE.ALERT_ALIGHT) {
        if (speed < 1.8 && dAlightStraight < 150) {
          slowAlightCountRef.current += 1;
        } else {
          slowAlightCountRef.current = 0;
        }

        if (busProj && busProj.distToLine > 50) {
          offBusLineCountRef.current += 1;
        } else {
          offBusLineCountRef.current = 0;
        }

        if (slowAlightCountRef.current >= 3 || offBusLineCountRef.current >= 2) {
          slowAlightCountRef.current = 0;
          offBusLineCountRef.current = 0;
          if (!fired.has('alighted_dest')) {
            fired.add('alighted_dest');
            queueMicrotask(() => enterWalkingToDest(dDestStraight));
          }
          return;
        }
      }
    }

    // 5) Arrival detection
    if (
      phase === PHASE.WALKING_TO_DEST &&
      (destRem < 25 || dDestStraight < 25) &&
      !firedAlightThresholdsRef.current.has('arrived')
    ) {
      firedAlightThresholdsRef.current.add('arrived');
      clearNativeNavTarget();
      queueMicrotask(() => setPhase(PHASE.ARRIVED));
      if (soundEnabledRef.current) {
        fxArrived();
        speak('Has llegado a tu destino. Que tengas un excelente día.', { interrupt: true, clipKey: 'arrived' });
      }
    }
  }, [
    userPosition,
    phase,
    boardLat,
    boardLng,
    alightLat,
    alightLng,
    destination,
    routeName,
    busSegmentLatLng,
    distances,
    walkGuide,
    nextStepIdx,
    enterRidingBus,
    enterWalkingToDest,
  ]);

  const handleConfirmArrivedAtStop = () => {
    fxTap();
    setPhase(PHASE.WAITING_FOR_BUS);
    if (soundEnabled) {
      fxBoardBus();
      speak(`Llegaste al punto de abordaje. Espera el bus ${routeName}.`, { interrupt: true, clipKey: 'waiting_bus' });
    }
  };

  const handleConfirmBoarded = () => {
    fxTap();
    setPhase(PHASE.RIDING_BUS);
    enterRidingBus();
    if (soundEnabled) {
      fxBoardBus();
      speak(`Viaje iniciado en ${routeName}. Te avisaré antes de bajarte.`, { interrupt: true, clipKey: 'boarded' });
    }
  };

  const handleConfirmAlighted = () => {
    fxTap();
    clearNativeNavTarget();
    const dFromAlight =
      userPosition && Number.isFinite(alightLat) && Number.isFinite(alightLng)
        ? haversineM(userPosition.lat, userPosition.lng, alightLat, alightLng)
        : 0;
    const alightedOffStop = dFromAlight > 40 || missedStopFiredRef.current;
    announceFirstStepOnLoadRef.current = alightedOffStop;
    setPhase(PHASE.WALKING_TO_DEST);
    if (alightedOffStop) {
      if (soundEnabled) {
        speak('Bajaste del bus. Calculando la mejor ruta a pie desde tu ubicación.', { interrupt: true });
      }
      return;
    }
    const distNum = Number.isFinite(distToDest)
      ? Math.round(distToDest)
      : destWalkRealDist ?? navigationOption?.alightPoint?.walkDistance;
    const distClause = Number.isFinite(distNum) ? ` Tu destino está a ${distNum} metros.` : '';
    const stepClause = alightFirstWalkStep ? ` ${alightFirstWalkStep}.` : '';
    if (soundEnabled) {
      speak(`Bajaste del bus.${stepClause}${distClause}`, { interrupt: true });
    }
  };

  const handleConfirmArrivedDest = () => {
    fxTap();
    clearNativeNavTarget();
    setPhase(PHASE.ARRIVED);
    if (!navEndedTrackedRef.current) {
      navEndedTrackedRef.current = true;
      trackEvent('live_nav_ended', {
        reason: 'arrived',
        last_phase: PHASE.ARRIVED,
        elapsed_sec: elapsedSeconds,
      });
    }
    if (soundEnabled) {
      fxArrived();
      speak('Has llegado a tu destino. Que tengas un excelente día.', { interrupt: true, clipKey: 'arrived' });
    }
  };

  const handleCancelClick = () => {
    fxTap();
    if (!navEndedTrackedRef.current) {
      navEndedTrackedRef.current = true;
      trackEvent('live_nav_ended', {
        reason: phaseRef.current === PHASE.ARRIVED ? 'arrived' : 'cancelled',
        last_phase: phaseRef.current,
        elapsed_sec: elapsedSeconds,
      });
    }
    clearNativeNavTarget();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch { /* ignore */ }
    }
    onCancel?.();
  };

  const formatTime = (s) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  const hasActiveWalkSteps = walkGuide.phaseKey === phase && walkGuide.steps.length > 0;
  const activeWalkStep = hasActiveWalkSteps
    ? walkGuide.steps[nextStepIdx] || walkGuide.steps[walkGuide.steps.length - 1]
    : null;
  const upcomingWalkStep =
    hasActiveWalkSteps && nextStepIdx + 1 < walkGuide.steps.length
      ? walkGuide.steps[nextStepIdx + 1]
      : null;

  const distToTurnMeters = (() => {
    if (!activeWalkStep) {
      return phase === PHASE.WALKING_TO_BOARD ? distToBoard : distToDest;
    }
    if (userPosition && Number.isFinite(activeWalkStep.lat) && Number.isFinite(activeWalkStep.lng)) {
      const straightToStep = haversineM(
        userPosition.lat,
        userPosition.lng,
        activeWalkStep.lat,
        activeWalkStep.lng
      );
      if (straightToStep <= 12 && Number(activeWalkStep.distance) > 10) {
        return Math.round(activeWalkStep.distance);
      }
      return Math.round(straightToStep);
    }
    if (Number.isFinite(activeWalkStep.distance) && activeWalkStep.distance > 0) {
      return Math.round(activeWalkStep.distance);
    }
    return phase === PHASE.WALKING_TO_BOARD ? distToBoard : distToDest;
  })();

  const getPhaseConfig = () => {
    switch (phase) {
      case PHASE.WALKING_TO_BOARD:
        return {
          badge: 'A PIE AL PARADERO',
          icon: getManeuverIcon(activeWalkStep?.maneuver || 'depart', 22),
          color: 'var(--caribe)',
          bgColor: 'var(--caribe-soft)',
          borderColor: 'color-mix(in srgb, var(--caribe) 52%, var(--border-color))',
          gantryBg: '#1D5FD6',
          gantryInk: '#FFFFFF',
          gantrySubInk: 'rgba(255, 255, 255, 0.86)',
          gantryWellBg: 'rgba(255, 255, 255, 0.16)',
          title: activeWalkStep?.instruction || 'Dirígete al punto de abordaje',
          subtitle: boardLabel
            ? `Hacia ${boardLabel}${distToBoard !== null ? ` · ${formatMetricMeters(distToBoard)} totales` : ''}`
            : distToBoard !== null
            ? `${formatMetricMeters(distToBoard)} totales · ~${Math.max(1, Math.ceil(distToBoard / 80))} min`
            : `Rumbo a ruta ${routeName}`,
          nextLine: upcomingWalkStep
            ? `Luego: ${upcomingWalkStep.instruction}`
            : `Aborda ${routeName} al llegar al punto marcado`,
          heroMetric: formatMetricMeters(distToTurnMeters),
          actionLabel: 'Ya estoy en el paradero',
          actionType: 'arrivedStop',
          actionTone: 'caribe',
        };
      case PHASE.WAITING_FOR_BUS:
        return {
          badge: 'ESPERA EL BUS',
          icon: <Bus size={21} />,
          color: 'var(--brand)',
          bgColor: 'var(--brand-soft)',
          borderColor: 'color-mix(in srgb, var(--brand) 60%, var(--border-color))',
          gantryBg: '#14171C',
          gantryInk: '#FFC21A',
          gantrySubInk: 'rgba(242, 239, 232, 0.84)',
          gantryWellBg: 'rgba(255, 194, 26, 0.16)',
          title: `Espera ${routeName}`,
          subtitle: boardLabel ? `Paradero: ${boardLabel}` : 'Ya estás en el punto de abordaje',
          nextLine: 'Confirma cuando subas o se detectará al avanzar',
          heroMetric: 'Aquí',
          actionLabel: 'Ya subí al bus',
          actionType: 'board',
          actionTone: 'brand',
        };
      case PHASE.RIDING_BUS:
        return {
          badge: 'EN RUTA',
          icon: <Bus size={21} />,
          color: 'var(--mangle)',
          bgColor: 'var(--mangle-soft)',
          borderColor: 'color-mix(in srgb, var(--mangle) 52%, var(--border-color))',
          gantryBg: '#157A52',
          gantryInk: '#FFFFFF',
          gantrySubInk: 'rgba(255, 255, 255, 0.86)',
          gantryWellBg: 'rgba(255, 255, 255, 0.16)',
          title: distToAlight !== null && distToAlight < 500
            ? 'Prepárate para solicitar parada'
            : `Viajando en ${routeName}`,
          subtitle: alightLabel && alightLabel !== 'tu parada'
            ? `Descenso en ${alightLabel}`
            : 'Te avisaremos por voz antes de bajar',
          nextLine: distToAlight !== null
            ? `Faltan ${formatMetricMeters(distToAlight)} (~${Math.max(1, Math.ceil(distToAlight / 250))} min)`
            : 'Siguiendo recorrido del bus...',
          heroMetric: distToAlight !== null ? formatMetricMeters(distToAlight) : '~' + (navigationOption?.busMinutes || '?') + 'm',
          actionLabel: 'Ya me bajé del bus',
          actionType: 'alight',
          actionTone: 'ghost',
        };
      case PHASE.ALERT_ALIGHT:
        return {
          badge: 'SOLICITA PARADA',
          icon: <BellRing size={21} />,
          color: 'var(--carnaval)',
          bgColor: 'var(--carnaval-soft)',
          borderColor: 'var(--carnaval)',
          gantryBg: '#D63B40',
          gantryInk: '#FFFFFF',
          gantrySubInk: 'rgba(255, 255, 255, 0.9)',
          gantryWellBg: 'rgba(255, 255, 255, 0.18)',
          title: '¡Solicita la parada ahora!',
          subtitle: alightLabel && alightLabel !== 'tu parada'
            ? `Baja en ${alightLabel}`
            : 'Toca el timbre o avisa al conductor',
          nextLine: alightFirstWalkStep
            ? `Al bajar: ${lowerFirst(alightFirstWalkStep)}`
            : 'Confirma cuando estés en el andén',
          heroMetric: distToAlight !== null ? formatMetricMeters(distToAlight) : 'Ahora',
          actionLabel: 'Ya me bajé',
          actionType: 'alight',
          actionTone: 'carnaval',
          pulse: true,
        };
      case PHASE.WALKING_TO_DEST:
        return {
          badge: 'CAMINO AL DESTINO',
          icon: getManeuverIcon(activeWalkStep?.maneuver || 'straight', 22),
          color: 'var(--carnaval)',
          bgColor: 'var(--carnaval-soft)',
          borderColor: 'color-mix(in srgb, var(--carnaval) 52%, var(--border-color))',
          gantryBg: '#C83232',
          gantryInk: '#FFFFFF',
          gantrySubInk: 'rgba(255, 255, 255, 0.88)',
          gantryWellBg: 'rgba(255, 255, 255, 0.16)',
          title: activeWalkStep?.instruction || 'Camina hacia tu destino',
          subtitle: distToDest !== null
            ? `${formatMetricMeters(distToDest)} restantes · ~${Math.max(1, Math.ceil(distToDest / 80))} min`
            : 'Calculando ruta peatonal...',
          nextLine: upcomingWalkStep
            ? `Luego: ${upcomingWalkStep.instruction}`
            : 'Sigue el trazado punteado rojo hasta la meta',
          heroMetric: formatMetricMeters(distToTurnMeters),
          actionLabel: 'Ya llegué',
          actionType: 'arrivedDest',
          actionTone: 'mangle-outline',
        };
      case PHASE.ARRIVED:
        return {
          badge: 'VIAJE COMPLETADO',
          icon: <CheckCircle2 size={21} />,
          color: 'var(--mangle)',
          bgColor: 'var(--mangle-soft)',
          borderColor: 'var(--mangle)',
          gantryBg: '#158A5B',
          gantryInk: '#FFFFFF',
          gantrySubInk: 'rgba(255, 255, 255, 0.9)',
          gantryWellBg: 'rgba(255, 255, 255, 0.18)',
          title: '¡Llegaste a tu destino!',
          subtitle: `Duración total: ${formatTime(elapsedSeconds)}`,
          nextLine: 'Gracias por viajar con RutaQuilla',
          heroMetric: 'Meta',
          actionLabel: 'Finalizar viaje',
          actionType: 'finish',
          actionTone: 'mangle',
        };
      default:
        return {
          badge: 'NAVEGACIÓN',
          icon: null,
          color: 'var(--text-muted)',
          bgColor: 'transparent',
          borderColor: 'var(--border-color)',
          gantryBg: '#14171C',
          gantryInk: '#F2EFE8',
          gantrySubInk: 'rgba(242, 239, 232, 0.78)',
          gantryWellBg: 'rgba(255, 255, 255, 0.1)',
          title: '',
          subtitle: '',
          nextLine: '',
          heroMetric: null,
        };
    }
  };

  const config = getPhaseConfig();
  const boardChipDist = boardWalkRealDist ?? navigationOption?.boardPoint?.walkDistance;
  const destChipDist = destWalkRealDist ?? navigationOption?.alightPoint?.walkDistance;

  // Indicación relativa por brújula en fases peatonales / abordaje
  const orientationCue = (() => {
    const isWalkOrWait =
      phase === PHASE.WALKING_TO_BOARD ||
      phase === PHASE.WAITING_FOR_BUS ||
      phase === PHASE.WALKING_TO_DEST;
    if (!isWalkOrWait || compassHeading === null || !userPosition) return null;

    let targetLat = null;
    let targetLng = null;
    let targetKindLabel = '';

    if (phase === PHASE.WALKING_TO_BOARD || phase === PHASE.WAITING_FOR_BUS) {
      if (
        phase === PHASE.WALKING_TO_BOARD &&
        activeWalkStep &&
        Number.isFinite(activeWalkStep.lat) &&
        Number.isFinite(activeWalkStep.lng) &&
        haversineM(userPosition.lat, userPosition.lng, activeWalkStep.lat, activeWalkStep.lng) > 10
      ) {
        targetLat = activeWalkStep.lat;
        targetLng = activeWalkStep.lng;
        targetKindLabel = 'siguiente giro';
      } else if (Number.isFinite(boardLat) && Number.isFinite(boardLng)) {
        targetLat = boardLat;
        targetLng = boardLng;
        targetKindLabel = 'al paradero';
      }
    } else if (phase === PHASE.WALKING_TO_DEST) {
      if (
        activeWalkStep &&
        Number.isFinite(activeWalkStep.lat) &&
        Number.isFinite(activeWalkStep.lng) &&
        haversineM(userPosition.lat, userPosition.lng, activeWalkStep.lat, activeWalkStep.lng) > 10
      ) {
        targetLat = activeWalkStep.lat;
        targetLng = activeWalkStep.lng;
        targetKindLabel = 'siguiente giro';
      } else if (Number.isFinite(destination?.lat) && Number.isFinite(destination?.lng)) {
        targetLat = destination.lat;
        targetLng = destination.lng;
        targetKindLabel = 'al destino';
      }
    }

    if (!Number.isFinite(targetLat) || !Number.isFinite(targetLng)) return null;
    const dist = haversineM(userPosition.lat, userPosition.lng, targetLat, targetLng);
    if (dist < 4) return null;

    const targetBearing = computeBearingDeg(userPosition.lat, userPosition.lng, targetLat, targetLng);
    const cue = getRelativeDirectionCue(compassHeading, targetBearing);
    if (!cue) return null;

    return {
      ...cue,
      distMetric: formatMetricMeters(dist),
      targetKindLabel,
    };
  })();

  // ETA estimado de llegada estilo Waze / Google Maps
  const etaInfo = (() => {
    if (phase === PHASE.ARRIVED) {
      return { remainingMin: 0, clock: 'Llegaste' };
    }
    const baseBusMin = Number(navigationOption?.busMinutes) || 14;
    const walkToDestMin = Math.round((Number(destChipDist) || 0) / 78);
    let remainingMin = baseBusMin;

    if (phase === PHASE.WALKING_TO_BOARD) {
      const remBoard = distToBoard ?? (Number(boardChipDist) || 0);
      remainingMin = Math.max(1, Math.round(remBoard / 78 + baseBusMin + walkToDestMin));
    } else if (phase === PHASE.WAITING_FOR_BUS) {
      remainingMin = Math.max(1, Math.round(baseBusMin + walkToDestMin));
    } else if (phase === PHASE.RIDING_BUS || phase === PHASE.ALERT_ALIGHT) {
      const totalBusMeters = distances.busProj?.totalLength || 0;
      const busRemMin =
        totalBusMeters > 100 && distToAlight !== null
          ? Math.round((distToAlight / totalBusMeters) * baseBusMin)
          : Math.round((distToAlight ?? 0) / 260);
      remainingMin = Math.max(1, busRemMin + walkToDestMin);
    } else if (phase === PHASE.WALKING_TO_DEST) {
      remainingMin = Math.max(1, Math.ceil((distToDest ?? (Number(destChipDist) || 0)) / 78));
    }

    const etaDate = new Date(nowMs + remainingMin * 60000);
    const clock = etaDate.toLocaleTimeString('es-CO', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return { remainingMin, clock };
  })();

  const iconMotionClass =
    phase === PHASE.WALKING_TO_BOARD || phase === PHASE.WALKING_TO_DEST
      ? 'rq-walk-bob'
      : phase === PHASE.RIDING_BUS
      ? 'rq-bus-cruise'
      : phase === PHASE.ALERT_ALIGHT
      ? 'rq-bell-alert'
      : '';

  const stageIdx =
    phase === PHASE.WALKING_TO_BOARD
      ? 0
      : phase === PHASE.WAITING_FOR_BUS || phase === PHASE.RIDING_BUS || phase === PHASE.ALERT_ALIGHT
      ? 1
      : phase === PHASE.WALKING_TO_DEST
      ? 2
      : 3;

  const boardStepPct = (() => {
    if (stageIdx > 0) return 100;
    const total = Number(boardChipDist) || 0;
    if (total <= 0 || distToBoard === null) return 22;
    return Math.max(15, Math.min(100, Math.round(((total - distToBoard) / total) * 100)));
  })();

  const busStepPct = (() => {
    if (stageIdx > 1) return 100;
    if (stageIdx < 1) return 0;
    if (phase === PHASE.WAITING_FOR_BUS) return 18;
    if (phase === PHASE.ALERT_ALIGHT) return 92;
    return 56;
  })();

  const destStepPct = (() => {
    if (stageIdx > 2) return 100;
    if (stageIdx < 2) return 0;
    const total = Number(destChipDist) || 0;
    if (total <= 0 || distToDest === null) return 25;
    return Math.max(15, Math.min(100, Math.round(((total - distToDest) / total) * 100)));
  })();

  const timelineSteps = useMemo(() => {
    const items = [];
    if (phase === PHASE.WALKING_TO_BOARD && walkGuide.phaseKey === PHASE.WALKING_TO_BOARD && walkGuide.steps.length > 0) {
      walkGuide.steps.forEach((st, idx) => {
        items.push({
          key: `walk-board-${idx}`,
          kind: 'walk',
          maneuver: st.maneuver,
          title: st.instruction,
          sub: st.streetName || (idx === 0 ? 'Tramo inicial a pie' : ''),
          dist: formatMetricMeters(st.distance),
          done: idx < nextStepIdx,
          active: idx === nextStepIdx,
          lat: st.lat,
          lng: st.lng,
          color: 'var(--caribe)',
        });
      });
    } else {
      items.push({
        key: 'stage-walk-board',
        kind: 'walk',
        maneuver: 'depart',
        title:
          (boardChipDist ?? 999) < 35
            ? 'Camina unos pasos al punto de abordaje'
            : `Camina ${formatMetricMeters(boardChipDist)} al punto de abordaje`,
        sub: boardLabel || '',
        dist: boardChipDist != null ? formatMetricMeters(boardChipDist) : null,
        done: stageIdx > 0,
        active: false,
        lat: boardLat,
        lng: boardLng,
        color: 'var(--caribe)',
      });
    }

    items.push({
      key: 'stage-board',
      kind: 'bus',
      title: `Aborda ${navigationOption?.route?.codigo ? `[${navigationOption.route.codigo}] ` : ''}${routeName}`,
      sub: boardLabel ? `Paradero: ${boardLabel}` : 'Punto de subida marcado',
      dist: `~${navigationOption?.busMinutes || '?'} min`,
      done: stageIdx > 1,
      active: phase === PHASE.WAITING_FOR_BUS || phase === PHASE.RIDING_BUS || phase === PHASE.ALERT_ALIGHT,
      lat: boardLat,
      lng: boardLng,
      color: routeColor,
    });

    items.push({
      key: 'stage-alight',
      kind: 'alight',
      title: 'Baja del bus',
      sub: alightLabel && alightLabel !== 'tu parada' ? alightLabel : 'Punto de descenso marcado',
      dist: 'Parada',
      done: stageIdx > 1 && phase !== PHASE.ALERT_ALIGHT,
      active: phase === PHASE.ALERT_ALIGHT,
      lat: alightLat,
      lng: alightLng,
      color: 'var(--carnaval)',
    });

    const destSteps =
      phase === PHASE.WALKING_TO_DEST && walkGuide.phaseKey === PHASE.WALKING_TO_DEST && walkGuide.steps.length > 0
        ? walkGuide.steps
        : alightWalkSteps;

    if (destSteps.length > 0) {
      destSteps.forEach((st, idx) => {
        const inDestWalk = phase === PHASE.WALKING_TO_DEST;
        items.push({
          key: `walk-dest-${idx}`,
          kind: 'walk',
          maneuver: st.maneuver,
          title: st.instruction,
          sub: st.streetName || '',
          dist: formatMetricMeters(st.distance),
          done: stageIdx > 2 || (inDestWalk && idx < nextStepIdx),
          active: inDestWalk && idx === nextStepIdx,
          lat: st.lat,
          lng: st.lng,
          color: 'var(--carnaval)',
        });
      });
    } else {
      items.push({
        key: 'stage-walk-dest',
        kind: 'arrive',
        maneuver: 'arrive',
        title:
          destChipDist != null && destChipDist < 45
            ? 'El bus te deja frente a tu destino'
            : `Camina ${formatMetricMeters(destChipDist ?? 0)} hasta tu destino`,
        sub: '',
        dist: destChipDist != null ? formatMetricMeters(destChipDist) : null,
        done: phase === PHASE.ARRIVED,
        active: phase === PHASE.WALKING_TO_DEST,
        lat: destination?.lat,
        lng: destination?.lng,
        color: 'var(--mangle)',
      });
    }

    return items;
  }, [
    phase,
    walkGuide,
    nextStepIdx,
    boardChipDist,
    boardLabel,
    boardLat,
    boardLng,
    stageIdx,
    navigationOption,
    routeName,
    routeColor,
    alightLabel,
    alightLat,
    alightLng,
    alightWalkSteps,
    destChipDist,
    destination,
  ]);

  // Novedades Waze activas sobre la ruta o corredor del bus
  const corridorAlerts = useMemo(() => {
    if (!Array.isArray(activeReports) || activeReports.length === 0 || !navigationOption) {
      return [];
    }
    const r1 = String(navigationOption?.route?._id || navigationOption?.route?.id || '');
    const r2 = String(navigationOption?.transfer?.secondRoute?._id || navigationOption?.transfer?.secondRoute?.id || '');
    const out = [];

    for (const rep of activeReports) {
      const id = String(rep?._id || rep?.id || '');
      if (!id || dismissedAlertIds.has(id)) continue;
      const coords = rep?.location?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const lng = Number(coords[0]);
      const lat = Number(coords[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const repRouteId = String(rep?.routeId?._id || rep?.routeId || '');
      const matchesRoute = Boolean(repRouteId && (repRouteId === r1 || repRouteId === r2));
      const proj = busSegmentLatLng.length >= 2 ? projectOnPolyline(lat, lng, busSegmentLatLng) : null;
      const nearCorridor = Boolean(proj && proj.distToLine <= 240);

      if (!matchesRoute && !nearCorridor) continue;

      const distToUser =
        userPosition && Number.isFinite(userPosition.lat) && Number.isFinite(userPosition.lng)
          ? Math.round(haversineM(userPosition.lat, userPosition.lng, lat, lng))
          : null;

      out.push({
        id,
        type: rep.type || 'otro',
        label: rep.label || 'Alerta en el corredor',
        description: rep.description || '',
        color: rep.color || '#FFC21A',
        routeName: rep.routeName || '',
        lat,
        lng,
        distToUser,
        distToLine: proj ? Math.round(proj.distToLine) : 0,
      });
    }

    out.sort((a, b) => (a.distToUser ?? a.distToLine) - (b.distToUser ?? b.distToLine));
    return out;
  }, [activeReports, navigationOption, busSegmentLatLng, userPosition, dismissedAlertIds]);

  const primaryCorridorAlert = corridorAlerts[0] || null;

  useEffect(() => {
    if (!primaryCorridorAlert) return;
    if (phase !== PHASE.WAITING_FOR_BUS && phase !== PHASE.RIDING_BUS) return;
    const highPriorityTypes = new Set(['desvio', 'inundacion', 'accidente', 'cancelada']);
    if (!highPriorityTypes.has(primaryCorridorAlert.type)) return;
    if (announcedAlertIdsRef.current.has(primaryCorridorAlert.id)) return;
    announcedAlertIdsRef.current.add(primaryCorridorAlert.id);

    if (soundEnabledRef.current) {
      speak(
        `${primaryCorridorAlert.label} reportado más adelante en tu ruta.`,
        { clipKey: 'corridor_alert' }
      );
    }
  }, [primaryCorridorAlert, phase]);

  const fareFormatted = formatCop(
    navigationOption?.isTransfer
      ? navigationOption?.route?.fare || getEffectiveRouteFare(navigationOption?.route)
      : getEffectiveRouteFare(navigationOption?.route)
  );

  const triggerPrimaryAction = () => {
    requestCompassPermission();
    if (config.actionType === 'arrivedStop') handleConfirmArrivedAtStop();
    else if (config.actionType === 'board') handleConfirmBoarded();
    else if (config.actionType === 'alight') handleConfirmAlighted();
    else if (config.actionType === 'arrivedDest') handleConfirmArrivedDest();
    else if (config.actionType === 'finish') handleCancelClick();
  };

  const primaryActionStyle = (() => {
    switch (config.actionTone) {
      case 'brand':
        return {
          background: 'var(--brand)',
          color: 'var(--brand-ink)',
          border: '1px solid rgba(255,255,255,0.12)',
        };
      case 'carnaval':
        return {
          background: 'var(--carnaval)',
          color: '#FFFFFF',
          border: '1px solid rgba(255,255,255,0.14)',
        };
      case 'mangle':
        return {
          background: 'var(--mangle)',
          color: '#FFFFFF',
          border: '1px solid rgba(255,255,255,0.14)',
        };
      case 'caribe':
        return {
          background: 'var(--caribe-soft)',
          color: 'var(--caribe)',
          border: '1px solid color-mix(in srgb, var(--caribe) 40%, var(--border-color))',
        };
      case 'mangle-outline':
        return {
          background: 'var(--mangle-soft)',
          color: 'var(--mangle)',
          border: '1px solid color-mix(in srgb, var(--mangle) 42%, var(--border-color))',
        };
      default:
        return {
          background: 'var(--bg-card)',
          color: 'var(--text-primary)',
          border: '1px solid var(--border-color)',
        };
    }
  })();

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 1300,
        pointerEvents: 'none',
      }}
    >
      {/* Banner superior interactivo estilo Waze / Google Maps + Señalética v4 */}
      <div
        style={{
          position: 'fixed',
          top: 'calc(10px + env(safe-area-inset-top, 0px))',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1300,
          width: 'calc(100% - 16px)',
          maxWidth: 448,
          pointerEvents: 'auto',
        }}
      >
        <Motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          className={`rq-sheet ${config.pulse ? 'animate-pulse-border' : ''}`}
          style={{
            borderRadius: 15,
            border: `1.5px solid ${config.borderColor}`,
            overflow: 'hidden',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          {/* Cabecera semántica de alto contraste (Gantry Waze/Google Maps) */}
          <div style={{ padding: '10px 12px', background: config.gantryBg, color: config.gantryInk }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {/* Caja de ícono de maniobra real / fase */}
              <div
                style={{
                  position: 'relative',
                  width: 44,
                  height: 44,
                  borderRadius: 11,
                  flexShrink: 0,
                  background: config.gantryWellBg,
                  border: '1px solid rgba(255, 255, 255, 0.22)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: config.gantryInk,
                }}
              >
                {phase === PHASE.WAITING_FOR_BUS && (
                  <span
                    className="rq-radar-ring"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 11,
                      border: `2px solid ${config.gantryInk}`,
                      pointerEvents: 'none',
                    }}
                  />
                )}
                {phase === PHASE.ARRIVED ? (
                  <Motion.span
                    key="arrived-icon"
                    initial={{ scale: 0.7 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    {config.icon}
                  </Motion.span>
                ) : (
                  <span
                    className={iconMotionClass}
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', position: 'relative', zIndex: 1 }}
                  >
                    {config.icon}
                  </span>
                )}
              </div>

              {/* Bloque central de maniobra */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, rowGap: 2, marginBottom: 2 }}>
                  <span
                    className="font-mono"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 9,
                      fontWeight: 700,
                      letterSpacing: '0.07em',
                      color: config.gantryInk,
                      opacity: 0.92,
                      textTransform: 'uppercase',
                    }}
                  >
                    <span
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: '50%',
                        background: phase === PHASE.WAITING_FOR_BUS ? '#FFC21A' : '#FFFFFF',
                      }}
                    />
                    {config.badge}
                  </span>
                  {config.heroMetric && (
                    <span
                      className="tabular-nums font-mono"
                      style={{
                        fontSize: 10.5,
                        fontWeight: 800,
                        padding: '1px 6px',
                        borderRadius: 5,
                        background: 'rgba(0, 0, 0, 0.24)',
                        color: config.gantryInk,
                      }}
                    >
                      {config.heroMetric}
                    </span>
                  )}
                  {isRerouting && (phase === PHASE.WALKING_TO_BOARD || phase === PHASE.WALKING_TO_DEST) && (
                    <span
                      className="font-mono"
                      style={{
                        fontSize: 9.5,
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: 5,
                        background: 'rgba(255, 255, 255, 0.22)',
                        color: config.gantryInk,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Recalculando...
                    </span>
                  )}
                </div>

                <AnimatePresence mode="wait">
                  <Motion.div
                    key={`${phase}-${config.title}`}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                  >
                    <p
                      className="font-display"
                      style={{
                        fontSize: 15,
                        fontWeight: 700,
                        color: config.gantryInk,
                        margin: 0,
                        lineHeight: 1.18,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {config.title}
                    </p>
                    <p
                      style={{
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: config.gantrySubInk,
                        margin: '2px 0 0',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {config.subtitle}
                    </p>
                  </Motion.div>
                </AnimatePresence>
              </div>

              {/* Botones compactos Pasos y Voz */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => {
                    fxTap();
                    setStepsOpen((v) => !v);
                  }}
                  aria-label="Ver pasos del recorrido"
                  aria-expanded={stepsOpen}
                  title="Ver pasos e indicaciones"
                  className="rq-pressable"
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9,
                    background: stepsOpen ? '#FFFFFF' : 'rgba(255, 255, 255, 0.16)',
                    border: '1px solid rgba(255, 255, 255, 0.22)',
                    color: stepsOpen ? '#14171C' : config.gantryInk,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  {stepsOpen ? <ChevronUp size={15} /> : <ListOrdered size={15} />}
                </button>

                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={soundEnabled ? 'Silenciar voz y alertas' : 'Activar voz y alertas'}
                  className="rq-pressable"
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9,
                    background: 'rgba(255, 255, 255, 0.16)',
                    border: '1px solid rgba(255, 255, 255, 0.22)',
                    color: soundEnabled ? (phase === PHASE.WAITING_FOR_BUS ? '#FFC21A' : '#FFFFFF') : 'rgba(255, 255, 255, 0.52)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                </button>
              </div>
            </div>
          </div>

          {/* Franja secundaria: Señal viva de brújula relativa ("Gira a tu derecha · 17 m") o Luego */}
          {(orientationCue || config.nextLine) && (
            <div
              style={{
                padding: '7px 12px',
                background: 'var(--bg-card)',
                borderTop: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              {orientationCue ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, flex: 1 }}>
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      flexShrink: 0,
                      background: `var(--${orientationCue.tone}-soft)`,
                      color: orientationCue.tone === 'brand' ? 'var(--fare-fg)' : `var(--${orientationCue.tone})`,
                      border: `1px solid color-mix(in srgb, var(--${orientationCue.tone}) 38%, transparent)`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <ArrowUp
                      size={13}
                      style={{
                        transform: `rotate(${orientationCue.arrowDeg}deg)`,
                        transition: 'transform 0.1s linear',
                      }}
                    />
                  </span>
                  <span
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      color: orientationCue.aligned ? 'var(--mangle)' : 'var(--text-primary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {orientationCue.label}
                    {orientationCue.distMetric ? ` · ${orientationCue.distMetric}` : ''}
                  </span>
                </div>
              ) : (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: 'var(--text-secondary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {config.nextLine}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  fxTap();
                  setStepsOpen((v) => !v);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  fontSize: 11,
                  fontWeight: 700,
                  color: 'var(--caribe)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 2,
                  flexShrink: 0,
                }}
              >
                <span>{stepsOpen ? 'Ocultar' : 'Pasos'}</span>
                {stepsOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            </div>
          )}

          {/* Cajón interactivo de pasos paso a paso */}
          <AnimatePresence initial={false}>
            {stepsOpen && (
              <Motion.div
                key="nav-steps-drawer"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  overflow: 'hidden',
                  borderTop: '1px solid var(--border-color)',
                  background: 'var(--bg-surface)',
                }}
              >
                <div className="rq-nav-steps-list" style={{ padding: '8px 10px 10px', display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div className="rq-section-label" style={{ padding: '0 2px 2px' }}>
                    Toca un paso para verlo en el mapa
                  </div>
                  {timelineSteps.map((st) => {
                    const hasCoords = Number.isFinite(st.lat) && Number.isFinite(st.lng);
                    return (
                      <button
                        key={st.key}
                        type="button"
                        disabled={!hasCoords}
                        onClick={() => {
                          if (!hasCoords) return;
                          fxTap();
                          onFocusStep?.({
                            lat: st.lat,
                            lng: st.lng,
                            label: st.title,
                            subtitle: st.sub || st.dist || '',
                            _t: Date.now(),
                          });
                          setStepsOpen(false);
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 9,
                          padding: '7px 9px',
                          borderRadius: 9,
                          background: st.active ? 'var(--bg-card)' : 'transparent',
                          border: st.active
                            ? `1px solid ${st.color}`
                            : '1px solid var(--border-color)',
                          opacity: st.done ? 0.56 : 1,
                          cursor: hasCoords ? 'pointer' : 'default',
                        }}
                      >
                        <div
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 7,
                            flexShrink: 0,
                            background: st.done ? 'var(--mangle-soft)' : 'var(--bg-card)',
                            border: '1px solid var(--border-color)',
                            color: st.done ? 'var(--mangle)' : st.color,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {st.done ? (
                            <Check size={13} />
                          ) : st.kind === 'bus' ? (
                            <Bus size={13} />
                          ) : st.kind === 'alight' ? (
                            <BellRing size={13} />
                          ) : (
                            getManeuverIcon(st.maneuver, 14)
                          )}
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 12,
                              fontWeight: st.active ? 700 : 600,
                              color: 'var(--text-primary)',
                              lineHeight: 1.25,
                            }}
                          >
                            {st.title}
                          </div>
                          {st.sub && (
                            <div
                              style={{
                                fontSize: 10.5,
                                color: 'var(--text-muted)',
                                marginTop: 1,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {st.sub}
                            </div>
                          )}
                        </div>

                        {st.dist && (
                          <span
                            className="tabular-nums"
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              color: st.active ? st.color : 'var(--text-secondary)',
                              flexShrink: 0,
                            }}
                          >
                            {st.dist}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {/* Selector de Voz Colombiana Natural */}
                  <div
                    style={{
                      marginTop: 4,
                      paddingTop: 7,
                      borderTop: '1px solid var(--border-color)',
                    }}
                  >
                    <div className="rq-section-label" style={{ padding: '0 2px 5px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span>Voz de navegación colombiana</span>
                      <Volume2 size={11} color="var(--brand)" />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 5 }}>
                      {VOICE_OPTIONS.map((v) => {
                        const active = voiceProfile === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              fxTap();
                              const selected = setVoiceProfile(v.id);
                              setVoiceProfileState(selected);
                              setSoundEnabled(true);
                              playVoiceSample(selected);
                            }}
                            className="rq-pressable"
                            style={{
                              padding: '6px 7px',
                              borderRadius: 8,
                              textAlign: 'left',
                              background: active ? 'var(--brand-soft)' : 'var(--bg-card)',
                              border: active ? '1px solid var(--brand)' : '1px solid var(--border-color)',
                              cursor: 'pointer',
                            }}
                          >
                            <div style={{ fontSize: 11.5, fontWeight: 700, color: active ? 'var(--fare-fg)' : 'var(--text-primary)' }}>
                              {v.name}
                            </div>
                            <div style={{ fontSize: 9.5, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {v.subtitle}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </Motion.div>
            )}
          </AnimatePresence>
        </Motion.div>

        {/* Píldora interactiva Waze de novedades sobre el corredor del bus */}
        <AnimatePresence>
          {primaryCorridorAlert && phase !== PHASE.ARRIVED && (
            <Motion.div
              key={primaryCorridorAlert.id}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="rq-sheet"
              style={{
                marginTop: 7,
                padding: '7px 10px',
                borderRadius: 11,
                border: `1px solid color-mix(in srgb, ${primaryCorridorAlert.color} 45%, var(--border-color))`,
                borderLeft: `4px solid ${primaryCorridorAlert.color}`,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <button
                type="button"
                onClick={() => {
                  fxTap();
                  onFocusStep?.({
                    lat: primaryCorridorAlert.lat,
                    lng: primaryCorridorAlert.lng,
                    label: primaryCorridorAlert.label,
                    subtitle: primaryCorridorAlert.description || primaryCorridorAlert.routeName || '',
                    _t: Date.now(),
                  });
                }}
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 7,
                    flexShrink: 0,
                    background: `color-mix(in srgb, ${primaryCorridorAlert.color} 16%, var(--bg-card))`,
                    color: primaryCorridorAlert.color,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <AlertTriangle size={13} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {primaryCorridorAlert.label}{primaryCorridorAlert.distToUser != null ? ` · ${formatMetricMeters(primaryCorridorAlert.distToUser)}` : ''}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {primaryCorridorAlert.description || 'Novedad reportada cerca de tu recorrido'}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  fxTap();
                  setDismissedAlertIds((prev) => new Set(prev).add(primaryCorridorAlert.id));
                }}
                aria-label="Ocultar aviso de ruta"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  padding: 3,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <X size={13} />
              </button>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Cockpit Inferior G1 (Pista Viva + Acciones en 1 Fila) */}
      <div
        style={{
          width: '100%',
          maxWidth: 480,
          margin: '0 auto',
          pointerEvents: 'auto',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <Motion.div
          initial={{ opacity: 0, y: 34 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 340, damping: 30 }}
          className="rq-sheet"
          style={{
            borderRadius: '16px 16px 0 0',
            borderBottom: 'none',
            padding: '7px 14px 12px',
          }}
        >
          <div className="sheet-handle" style={{ marginBottom: 7 }} />

          {/* Fila 1: Placa + Nombre de ruta + ETA Waze + Tarifa legible */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
            <span className="transit-code flex-shrink-0" style={{ '--route-color': routeColor }}>
              {navigationOption?.route?.codigo || routeName}
            </span>
            {navigationOption?.route?.codigo && (
              <span className="font-display text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                {routeName}
              </span>
            )}

            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <span className="tabular-nums" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--fare-fg)' }}>
                {fareFormatted}
              </span>
              <div
                title={`En viaje: ${formatTime(elapsedSeconds)}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '3px 7px',
                  borderRadius: 7,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <Clock size={10} style={{ color: 'var(--mangle)' }} />
                <span className="tabular-nums" style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {phase === PHASE.ARRIVED ? formatTime(elapsedSeconds) : `~${etaInfo.remainingMin}m · ${etaInfo.clock}`}
                </span>
              </div>
            </div>
          </div>

          {/* Fila 2: Pista Viva de 3 tarjetas separadas (cero colisión en móvil 360px) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.15fr) minmax(0, 1fr)',
              gap: 7,
              marginBottom: 9,
            }}
          >
            {/* Etapa 1: Subir */}
            <div
              style={{
                padding: '6px 8px',
                borderRadius: 9,
                background: 'var(--bg-card)',
                border: stageIdx === 0 ? '1px solid color-mix(in srgb, var(--caribe) 45%, var(--border-color))' : '1px solid var(--border-color)',
                opacity: stageIdx === 0 ? 1 : 0.72,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginBottom: 4 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 700, color: 'var(--caribe)', whiteSpace: 'nowrap' }}>
                  <Footprints size={10} /> Subir
                </span>
                <span className="tabular-nums" style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                  {boardChipDist != null ? formatMetricMeters(boardChipDist) : '?'}
                </span>
              </div>
              <div style={{ height: 4, borderRadius: 999, background: 'var(--bg-surface)', overflow: 'hidden' }}>
                <Motion.div
                  animate={{ width: `${boardStepPct}%` }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  style={{ height: '100%', background: stageIdx > 0 ? 'var(--mangle)' : 'var(--caribe)', borderRadius: 999 }}
                />
              </div>
            </div>

            {/* Etapa 2: Bus */}
            <div
              style={{
                padding: '6px 8px',
                borderRadius: 9,
                background: 'var(--bg-card)',
                border: stageIdx === 1 ? `1px solid color-mix(in srgb, ${routeColor} 50%, var(--border-color))` : '1px solid var(--border-color)',
                opacity: stageIdx === 1 ? 1 : 0.72,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginBottom: 4 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 700, color: routeColor, whiteSpace: 'nowrap' }}>
                  <Bus size={10} /> En bus
                </span>
                <span className="tabular-nums" style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                  ~{navigationOption?.busMinutes || '?'}m
                </span>
              </div>
              <div style={{ height: 4, borderRadius: 999, background: 'var(--bg-surface)', overflow: 'hidden' }}>
                <Motion.div
                  animate={{ width: `${busStepPct}%` }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    height: '100%',
                    background: stageIdx > 1 ? 'var(--mangle)' : phase === PHASE.ALERT_ALIGHT ? 'var(--carnaval)' : routeColor,
                    borderRadius: 999,
                  }}
                />
              </div>
            </div>

            {/* Etapa 3: Destino */}
            <div
              style={{
                padding: '6px 8px',
                borderRadius: 9,
                background: 'var(--bg-card)',
                border: stageIdx >= 2 ? '1px solid color-mix(in srgb, var(--carnaval) 45%, var(--border-color))' : '1px solid var(--border-color)',
                opacity: stageIdx >= 2 ? 1 : 0.68,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginBottom: 4 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 700, color: stageIdx >= 3 ? 'var(--mangle)' : 'var(--carnaval)', whiteSpace: 'nowrap' }}>
                  <MapPin size={10} /> Llegada
                </span>
                <span className="tabular-nums" style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                  {destChipDist != null && destChipDist < 50 ? 'Directo' : formatMetricMeters(destChipDist) || '?'}
                </span>
              </div>
              <div style={{ height: 4, borderRadius: 999, background: 'var(--bg-surface)', overflow: 'hidden' }}>
                <Motion.div
                  animate={{ width: `${destStepPct}%` }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  style={{ height: '100%', background: stageIdx >= 3 ? 'var(--mangle)' : 'var(--carnaval)', borderRadius: 999 }}
                />
              </div>
            </div>
          </div>

          {/* Fila 3: Acción contextual + Salir en 1 fila */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {config.actionLabel && (
              <button
                type="button"
                onClick={triggerPrimaryAction}
                className="rq-pressable"
                style={{
                  flex: 1,
                  height: 36,
                  padding: '0 12px',
                  borderRadius: 9,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  boxShadow: 'var(--shadow-sm)',
                  ...primaryActionStyle,
                }}
              >
                <Navigation size={13} />
                <span>{config.actionLabel}</span>
              </button>
            )}

            {phase !== PHASE.ARRIVED && (
              <button
                type="button"
                onClick={handleCancelClick}
                className="rq-btn-ghost rq-pressable"
                style={{
                  height: 36,
                  padding: '0 12px',
                  borderRadius: 9,
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: 'var(--carnaval)',
                  borderColor: 'color-mix(in srgb, var(--carnaval) 32%, var(--border-color))',
                  flexShrink: 0,
                }}
              >
                <X size={13} />
                <span>Salir</span>
              </button>
            )}
          </div>
        </Motion.div>
      </div>
    </div>
  );
}

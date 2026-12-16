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
} from 'lucide-react';
import { fxBoardBus, fxAlightAlert, fxArrived, fxTap } from '../utils/soundAndHaptics';
import { getEffectiveRouteFare, formatCop } from '../utils/colombiaFare';
import { getWalkingRoute, reverseGeocode } from '../services/routingService';
import {
  isVoiceEnabled,
  setVoiceEnabled,
  speak,
  prefetchSpeech,
  notifyAlert,
  nativeOwnsAlightAlerts,
  setNativeNavTarget,
  clearNativeNavTarget,
} from '../utils/voiceGuide';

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
  onCancel,           // Callback to exit live nav
  onPhaseChange,      // Callback when phase changes (for MapComponent)
  onNavStateChange,   // Callback con { phase, walkCoords, activeStep, targetPoint } para cámara 3D
  onFocusStep,        // Callback cuando el usuario toca un paso para inspeccionarlo en el mapa
}) {
  const [phase, setPhase] = useState(PHASE.WALKING_TO_BOARD);
  const [soundEnabled, setSoundEnabled] = useState(() => isVoiceEnabled());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [stepsOpen, setStepsOpen] = useState(false);

  // Active walking guide (used in WALKING_TO_BOARD or WALKING_TO_DEST)
  const [walkGuide, setWalkGuide] = useState({ coords: [], steps: [], distance: null, phaseKey: null });
  const [nextStepIdx, setNextStepIdx] = useState(0);
  const [boardWalkRealDist, setBoardWalkRealDist] = useState(null);
  const [destWalkRealDist, setDestWalkRealDist] = useState(null);
  const [alightFirstWalkStep, setAlightFirstWalkStep] = useState(null);
  const [alightWalkSteps, setAlightWalkSteps] = useState([]);
  const [boardLabel, setBoardLabel] = useState(() => navigationOption?.boardPoint?.nearestStop?.nombre || '');
  const [alightLabel, setAlightLabel] = useState(() => navigationOption?.alightPoint?.nearestStop?.nombre || 'tu parada');

  const wakeLockRef = useRef(null);
  const timerRef = useRef(null);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // Detection & alert state refs
  const posHistoryRef = useRef([]);
  const fastBusCountRef = useRef(0);
  const slowAlightCountRef = useRef(0);
  const offBusLineCountRef = useRef(0);
  const offWalkCountRef = useRef(0);
  const lastRerouteAtRef = useRef(0);
  const preAnnouncedStepsRef = useRef(new Set());
  const firedAlightThresholdsRef = useRef(new Set());
  const lastAlightDistRef = useRef(Infinity);
  const missedStopCountRef = useRef(0);
  const missedStopFiredRef = useRef(false);
  const alightLabelRef = useRef('tu parada');
  const alightWalkPrefetchRef = useRef(null);
  const ridingInitDoneRef = useRef(false);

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

  // Wake lock on mount + cleanup native target / speech on unmount
  useEffect(() => {
    requestWakeLock().then((lock) => {
      wakeLockRef.current = lock;
    });
    return () => {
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

  // Elapsed timer
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, []);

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
      activeStep,
      targetPoint,
    });
  }, [
    onNavStateChange,
    phase,
    walkGuide,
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
    if (phase !== PHASE.WALKING_TO_BOARD && phase !== PHASE.WALKING_TO_DEST) return undefined;

    let cancelled = false;
    const isToBoard = phase === PHASE.WALKING_TO_BOARD;
    const toLat = isToBoard ? boardLat : destination?.lat;
    const toLng = isToBoard ? boardLng : destination?.lng;
    const fromLat = userPosition?.lat ?? (isToBoard ? origin?.lat : alightLat);
    const fromLng = userPosition?.lng ?? (isToBoard ? origin?.lng : alightLng);

    if (!Number.isFinite(fromLat) || !Number.isFinite(fromLng) || !Number.isFinite(toLat) || !Number.isFinite(toLng)) {
      return undefined;
    }

    async function loadWalk() {
      try {
        const res = await getWalkingRoute(fromLat, fromLng, toLat, toLng);
        if (cancelled || !res) return;
        preAnnouncedStepsRef.current = new Set();
        offWalkCountRef.current = 0;
        setNextStepIdx(0);
        setWalkGuide({
          coords: res.coordinates || [],
          steps: res.steps || [],
          distance: res.distance ?? null,
          phaseKey: phase,
        });
        prefetchSpeech((res.steps || []).map((s) => s.verbal || s.instruction));
        if (isToBoard && Number.isFinite(res.distance)) {
          setBoardWalkRealDist(Math.round(res.distance));
        } else if (!isToBoard && Number.isFinite(res.distance)) {
          setDestWalkRealDist(Math.round(res.distance));
        }
      } catch (err) {
        console.warn('Walk guide fetch error:', err?.message || err);
      }
    }

    loadWalk();
    return () => {
      cancelled = true;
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
      setPhase(PHASE.WALKING_TO_DEST);
      const distNum = Number.isFinite(currentDistToDest)
        ? Math.round(currentDistToDest)
        : destWalkRealDist ?? navigationOption?.alightPoint?.walkDistance;
      const distClause = Number.isFinite(distNum) ? ` Tu destino está a ${distNum} metros.` : '';
      const stepClause = alightFirstWalkStep ? ` ${alightFirstWalkStep}.` : '';
      if (soundEnabledRef.current) {
        speak(`Bajaste del bus.${stepClause}${distClause}`, { interrupt: true });
      }
    },
    [alightFirstWalkStep, destWalkRealDist, navigationOption]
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

    // 1) Turn-by-turn walking guidance & off-route rerouting
    if (phase === PHASE.WALKING_TO_BOARD || phase === PHASE.WALKING_TO_DEST) {
      if (walkGuide.phaseKey === phase && walkGuide.steps.length > 0 && nextStepIdx < walkGuide.steps.length) {
        const currentStep = walkGuide.steps[nextStepIdx];
        const dStep = haversineM(userPosition.lat, userPosition.lng, currentStep.lat, currentStep.lng);
        if (dStep <= 25) {
          if (soundEnabledRef.current) {
            speak(currentStep.verbal || currentStep.instruction);
          }
          setNextStepIdx((idx) => Math.min(idx + 1, walkGuide.steps.length));
        } else if (dStep <= 60 && !preAnnouncedStepsRef.current.has(nextStepIdx)) {
          preAnnouncedStepsRef.current.add(nextStepIdx);
          if (soundEnabledRef.current) {
            speak(`En ${Math.round(dStep)} metros, ${lowerFirst(currentStep.instruction)}`);
          }
        }
      }

      if (walkProj && walkProj.distToLine > 40) {
        offWalkCountRef.current += 1;
        const nowMs = Date.now();
        if (offWalkCountRef.current >= 2 && nowMs - lastRerouteAtRef.current >= 20000) {
          offWalkCountRef.current = 0;
          lastRerouteAtRef.current = nowMs;
          const targetLat = phase === PHASE.WALKING_TO_BOARD ? boardLat : destination.lat;
          const targetLng = phase === PHASE.WALKING_TO_BOARD ? boardLng : destination.lng;
          if (soundEnabledRef.current) {
            speak('Recalculando tu ruta a pie.', { clipKey: 'rerouting' });
          }
          getWalkingRoute(userPosition.lat, userPosition.lng, targetLat, targetLng)
            .then((res) => {
              if (!res) return;
              preAnnouncedStepsRef.current = new Set();
              setNextStepIdx(0);
              setWalkGuide({
                coords: res.coordinates || [],
                steps: res.steps || [],
                distance: res.distance ?? null,
                phaseKey: phase,
              });
            })
            .catch(() => {});
        }
      } else {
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

      if (fastBusCountRef.current >= 2) {
        fastBusCountRef.current = 0;
        setPhase(PHASE.RIDING_BUS);
        enterRidingBus();
        if (soundEnabledRef.current) {
          fxBoardBus();
          speak(`Viaje iniciado en ${routeName}. Te avisaré antes de bajarte.`, { interrupt: true, clipKey: 'boarded' });
        }
        return;
      }
    }

    // 3) Walking -> Waiting transition
    if (phase === PHASE.WALKING_TO_BOARD && dBoardStraight < 50) {
      setPhase(PHASE.WAITING_FOR_BUS);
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
          setPhase(PHASE.ALERT_ALIGHT);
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
          enterWalkingToDest(dDestStraight);
          return;
        }
      }
    }

    // 5) Arrival detection
    if (phase === PHASE.WALKING_TO_DEST && (destRem < 25 || dDestStraight < 25)) {
      clearNativeNavTarget();
      setPhase(PHASE.ARRIVED);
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
    setPhase(PHASE.WALKING_TO_DEST);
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
    if (soundEnabled) {
      fxArrived();
      speak('Has llegado a tu destino. Que tengas un excelente día.', { interrupt: true, clipKey: 'arrived' });
    }
  };

  const handleCancelClick = () => {
    fxTap();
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
          icon: getManeuverIcon(activeWalkStep?.maneuver || 'depart', 21),
          color: 'var(--caribe)',
          bgColor: 'var(--caribe-soft)',
          borderColor: 'color-mix(in srgb, var(--caribe) 45%, var(--border-color))',
          title: activeWalkStep?.instruction || `Dirígete al punto de abordaje`,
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
          icon: <Bus size={20} />,
          color: routeColor,
          bgColor: 'var(--brand-soft)',
          borderColor: routeColor,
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
          icon: <Bus size={20} />,
          color: routeColor,
          bgColor: 'var(--mangle-soft)',
          borderColor: 'color-mix(in srgb, var(--mangle) 45%, var(--border-color))',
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
          icon: <BellRing size={20} />,
          color: 'var(--carnaval)',
          bgColor: 'var(--carnaval-soft)',
          borderColor: 'var(--carnaval)',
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
          icon: getManeuverIcon(activeWalkStep?.maneuver || 'straight', 21),
          color: 'var(--carnaval)',
          bgColor: 'var(--carnaval-soft)',
          borderColor: 'color-mix(in srgb, var(--carnaval) 45%, var(--border-color))',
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
          icon: <CheckCircle2 size={20} />,
          color: 'var(--mangle)',
          bgColor: 'var(--mangle-soft)',
          borderColor: 'var(--mangle)',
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

  const fareFormatted = formatCop(
    navigationOption?.isTransfer
      ? navigationOption?.route?.fare || getEffectiveRouteFare(navigationOption?.route)
      : getEffectiveRouteFare(navigationOption?.route)
  );

  const triggerPrimaryAction = () => {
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
      {/* Banner superior interactivo estilo Google Maps + Señalética v4 */}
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
            borderRadius: 14,
            border: `1.5px solid ${config.borderColor}`,
            borderLeft: `5px solid ${config.color}`,
            overflow: 'hidden',
          }}
        >
          <div style={{ padding: '10px 12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {/* Caja de ícono de maniobra real / fase */}
              <div
                style={{
                  position: 'relative',
                  width: 42,
                  height: 42,
                  borderRadius: 11,
                  flexShrink: 0,
                  background: config.bgColor,
                  border: `1px solid color-mix(in srgb, ${config.color} 32%, var(--border-color))`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: config.color,
                }}
              >
                {phase === PHASE.WAITING_FOR_BUS && (
                  <span
                    className="rq-radar-ring"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 11,
                      border: `2px solid ${config.color}`,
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                  <span
                    className="font-mono"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 9,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: config.color,
                      textTransform: 'uppercase',
                    }}
                  >
                    <span
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: '50%',
                        background: 'var(--mangle)',
                      }}
                    />
                    {config.badge}
                  </span>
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
                        fontSize: 14.5,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        margin: 0,
                        lineHeight: 1.2,
                      }}
                    >
                      {config.title}
                    </p>
                    <p
                      style={{
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: 'var(--text-secondary)',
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

              {/* Lectura numérica heroica + botones Voz y Pasos */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                {config.heroMetric && (
                  <div
                    className="tabular-nums"
                    style={{
                      padding: '4px 8px',
                      borderRadius: 8,
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: config.color,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {config.heroMetric}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    fxTap();
                    setStepsOpen((v) => !v);
                  }}
                  aria-label="Ver pasos del recorrido"
                  aria-expanded={stepsOpen}
                  title="Ver pasos e indicaciones"
                  className="rq-icon-btn rq-pressable"
                  style={{
                    width: 32,
                    height: 32,
                    color: stepsOpen ? 'var(--fare-fg)' : 'var(--text-primary)',
                    borderColor: stepsOpen ? 'var(--brand)' : 'var(--border-color)',
                  }}
                >
                  {stepsOpen ? <ChevronUp size={15} /> : <ListOrdered size={15} />}
                </button>

                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={soundEnabled ? 'Silenciar voz y alertas' : 'Activar voz y alertas'}
                  className="rq-icon-btn rq-pressable"
                  style={{
                    width: 32,
                    height: 32,
                    color: soundEnabled ? 'var(--fare-fg)' : 'var(--text-muted)',
                  }}
                >
                  {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                </button>
              </div>
            </div>

            {config.nextLine && (
              <div
                style={{
                  marginTop: 7,
                  paddingTop: 6,
                  borderTop: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span
                  style={{
                    fontSize: 11,
                    color: 'var(--text-secondary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {config.nextLine}
                </span>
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
                    fontSize: 10.5,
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
                  {stepsOpen ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                </button>
              </div>
            )}
          </div>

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
                </div>
              </Motion.div>
            )}
          </AnimatePresence>
        </Motion.div>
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

          {/* Fila 1: Placa + Nombre de ruta + Cronómetro + Tarifa legible */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
            <span className="transit-code flex-shrink-0" style={{ '--route-color': routeColor }}>
              {navigationOption?.route?.codigo || routeName}
            </span>
            {navigationOption?.route?.codigo && (
              <span className="font-display text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                {routeName}
              </span>
            )}

            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
              <span className="tabular-nums" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--fare-fg)' }}>
                {fareFormatted}
              </span>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '3px 7px',
                  borderRadius: 6,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <Clock size={10} style={{ color: 'var(--text-muted)' }} />
                <span className="tabular-nums" style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {formatTime(elapsedSeconds)}
                </span>
              </div>
            </div>
          </div>

          {/* Fila 2: Pista Viva de 3 etapas */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1.25fr 1fr',
              gap: 6,
              padding: '6px 8px',
              borderRadius: 9,
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              marginBottom: 8,
            }}
          >
            {/* Etapa 1: Subir */}
            <div style={{ opacity: stageIdx === 0 ? 1 : 0.72 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginBottom: 4 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 700, color: 'var(--caribe)' }}>
                  <Footprints size={10} /> Subir
                </span>
                <span className="tabular-nums" style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-primary)' }}>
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
            <div style={{ opacity: stageIdx === 1 ? 1 : 0.72 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginBottom: 4 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 700, color: routeColor }}>
                  <Bus size={10} /> En bus
                </span>
                <span className="tabular-nums" style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-primary)' }}>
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
            <div style={{ opacity: stageIdx >= 2 ? 1 : 0.68 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginBottom: 4 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 700, color: stageIdx >= 3 ? 'var(--mangle)' : 'var(--carnaval)' }}>
                  <MapPin size={10} /> Llegada
                </span>
                <span className="tabular-nums" style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-primary)' }}>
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

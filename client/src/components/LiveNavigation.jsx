/**
 * ============================================
 * RutaQuilla - Live Navigation v2 (Waze-style)
 * ============================================
 *
 * Navegación en tiempo real para transporte público
 * en Barranquilla (buses sin paradas fijas).
 *
 * Fases:
 * 1. WALKING_TO_BOARD — Caminando al punto de subida (paso a paso por calles)
 * 2. WAITING_FOR_BUS  — Esperando el bus en el punto
 * 3. RIDING_BUS       — Viajando en el bus (detección automática + alertas progresivas)
 * 4. ALERT_ALIGHT     — ¡Hora de bajarse! (notificación + voz + vibración)
 * 5. WALKING_TO_DEST  — Caminando al destino final (paso a paso por calles)
 * 6. ARRIVED          — ¡Llegaste!
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Footprints, Bus, MapPin,
  Clock, CheckCircle2,
  Volume2, VolumeX, BellRing,
  CornerDownRight, X,
} from 'lucide-react';
import { fxBoardBus, fxAlightAlert, fxArrived } from '../utils/soundAndHaptics';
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
  userPosition,       // {lat, lng, accuracy, speed?, timestamp?}
  onCancel,           // Callback to exit live nav
  onPhaseChange,      // Callback when phase changes (for MapComponent)
}) {
  const [phase, setPhase] = useState(PHASE.WALKING_TO_BOARD);
  const [soundEnabled, setSoundEnabled] = useState(() => isVoiceEnabled());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Active walking guide (used in WALKING_TO_BOARD or WALKING_TO_DEST)
  const [walkGuide, setWalkGuide] = useState({ coords: [], steps: [], distance: null, phaseKey: null });
  const [nextStepIdx, setNextStepIdx] = useState(0);
  const [boardWalkRealDist, setBoardWalkRealDist] = useState(null);
  const [destWalkRealDist, setDestWalkRealDist] = useState(null);
  const [alightFirstWalkStep, setAlightFirstWalkStep] = useState(null);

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
            const firstStep = res?.steps?.[0]?.verbal || null;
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

  const handleConfirmBoarded = () => {
    setPhase(PHASE.RIDING_BUS);
    enterRidingBus();
    if (soundEnabled) {
      fxBoardBus();
      speak(`Viaje iniciado en ${routeName}. Te avisaré antes de bajarte.`, { interrupt: true, clipKey: 'boarded' });
    }
  };

  const handleConfirmAlighted = () => {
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

  const handleCancelClick = () => {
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

  const activeWalkInstruction =
    walkGuide.phaseKey === phase && walkGuide.steps.length > 0
      ? (walkGuide.steps[nextStepIdx] || walkGuide.steps[walkGuide.steps.length - 1])?.instruction
      : null;

  const getPhaseConfig = () => {
    switch (phase) {
      case PHASE.WALKING_TO_BOARD:
        return {
          icon: <Footprints size={18} />,
          color: 'var(--caribe)',
          bgColor: 'var(--caribe-soft)',
          borderColor: 'color-mix(in srgb, var(--caribe) 40%, var(--border-color))',
          title: 'Camina al punto de subida',
          subtitle: distToBoard !== null ? `${distToBoard} m restantes · ~${Math.max(1, Math.ceil(distToBoard / 80))} min` : 'Calculando...',
          instruction: activeWalkInstruction || `Dirígete hacia la ruta ${routeName}`,
        };
      case PHASE.WAITING_FOR_BUS:
        return {
          icon: <Bus size={18} />,
          color: routeColor,
          bgColor: 'var(--brand-soft)',
          borderColor: routeColor,
          title: `Espera el bus ${routeName}`,
          subtitle: 'Ya estás en el punto de abordaje',
          instruction: 'Confirma abajo cuando subas al vehículo (o se detectará al avanzar)',
          actionLabel: 'Ya subí al bus',
          actionType: 'board',
        };
      case PHASE.RIDING_BUS:
        return {
          icon: <Bus size={18} />,
          color: routeColor,
          bgColor: 'var(--mangle-soft)',
          borderColor: 'color-mix(in srgb, var(--mangle) 45%, var(--border-color))',
          title: `En ruta ${routeName}`,
          subtitle: distToAlight !== null
            ? distToAlight > 500
              ? `Baja en ~${Math.max(1, Math.ceil(distToAlight / 250))} min (${distToAlight} m)`
              : `Casi llegas · ${distToAlight} m al descenso`
            : 'Viajando...',
          instruction: distToAlight !== null && distToAlight < 500
            ? 'Prepárate para solicitar la parada'
            : 'Te avisaremos por voz y notificación antes de tu parada',
        };
      case PHASE.ALERT_ALIGHT:
        return {
          icon: <BellRing size={18} />,
          color: 'var(--carnaval)',
          bgColor: 'var(--carnaval-soft)',
          borderColor: 'var(--carnaval)',
          title: '¡Solicita la parada ahora!',
          subtitle: `Estás a ${distToAlight ?? '?'} m del punto de descenso`,
          instruction: 'Toca el timbre o avisa al conductor para bajar',
          actionLabel: 'Ya me bajé',
          actionType: 'alight',
          pulse: true,
        };
      case PHASE.WALKING_TO_DEST:
        return {
          icon: <MapPin size={18} />,
          color: 'var(--carnaval)',
          bgColor: 'var(--carnaval-soft)',
          borderColor: 'color-mix(in srgb, var(--carnaval) 40%, var(--border-color))',
          title: 'Camina hacia tu destino',
          subtitle: distToDest !== null ? `${distToDest} m restantes · ~${Math.max(1, Math.ceil(distToDest / 80))} min` : 'Calculando...',
          instruction: activeWalkInstruction || 'Sigue el trazado peatonal hasta tu llegada',
        };
      case PHASE.ARRIVED:
        return {
          icon: <CheckCircle2 size={18} />,
          color: 'var(--mangle)',
          bgColor: 'var(--mangle-soft)',
          borderColor: 'var(--mangle)',
          title: 'Llegaste a tu destino',
          subtitle: `Tiempo total: ${formatTime(elapsedSeconds)}`,
          instruction: 'Recorrido finalizado',
          actionLabel: 'Finalizar navegación',
          actionType: 'finish',
        };
      default:
        return { icon: null, color: 'var(--text-muted)', bgColor: 'transparent', borderColor: 'var(--border-color)', title: '', subtitle: '', instruction: '' };
    }
  };

  const config = getPhaseConfig();
  const boardChipDist = boardWalkRealDist ?? navigationOption?.boardPoint?.walkDistance;
  const destChipDist = destWalkRealDist ?? navigationOption?.alightPoint?.walkDistance;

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
      {/* Banner superior Modo GO */}
      <div
        style={{
          position: 'fixed',
          top: 62,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1300,
          width: 'calc(100% - 16px)',
          maxWidth: 440,
          pointerEvents: 'auto',
        }}
      >
        <div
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
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  flexShrink: 0,
                  background: config.bgColor,
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: config.color,
                }}
              >
                {config.icon}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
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
                <p className="tabular-nums" style={{ fontSize: 11.5, fontWeight: 600, color: config.color, margin: '2px 0 0' }}>
                  {config.subtitle}
                </p>
              </div>

              <button
                onClick={toggleSound}
                aria-label={soundEnabled ? 'Silenciar voz y alertas' : 'Activar voz y alertas'}
                className="rq-icon-btn"
                style={{
                  width: 30,
                  height: 30,
                  color: soundEnabled ? 'var(--brand)' : 'var(--text-muted)',
                }}
              >
                {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              </button>
            </div>

            <p style={{ fontSize: 11.5, color: 'var(--text-secondary)', margin: '6px 0 0', paddingLeft: 0 }}>
              {config.instruction}
            </p>
          </div>
        </div>
      </div>

      {/* Hoja inferior Modo GO */}
      <div
        style={{
          width: '100%',
          maxWidth: 480,
          margin: '0 auto',
          pointerEvents: 'auto',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <div
          className="rq-sheet"
          style={{
            borderRadius: '16px 16px 0 0',
            borderBottom: 'none',
            padding: '6px 14px 12px',
          }}
        >
          <div className="sheet-handle" style={{ marginBottom: 8 }} />

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span className="transit-code" style={{ '--route-color': routeColor }}>
              {navigationOption?.route?.codigo || routeName}
            </span>
            {navigationOption?.route?.codigo && (
              <span className="font-display text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                {routeName}
              </span>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 8px',
                borderRadius: 6,
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                marginLeft: 'auto',
              }}
            >
              <Clock size={10} style={{ color: 'var(--text-muted)' }} />
              <span className="tabular-nums" style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>
                {formatTime(elapsedSeconds)}
              </span>
            </div>

            {/* Segmentos de progreso */}
            <div style={{ display: 'flex', gap: 3 }}>
              {[
                PHASE.WALKING_TO_BOARD,
                PHASE.WAITING_FOR_BUS,
                PHASE.RIDING_BUS,
                PHASE.ALERT_ALIGHT,
                PHASE.WALKING_TO_DEST,
                PHASE.ARRIVED,
              ].map((p, i) => (
                <div
                  key={i}
                  style={{
                    width: 10,
                    height: 4,
                    borderRadius: 2,
                    background:
                      phase === p
                        ? config.color
                        : Object.values(PHASE).indexOf(phase) > i
                        ? 'var(--mangle)'
                        : 'var(--border-color)',
                    transition: 'background 0.25s',
                  }}
                />
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 10px',
              borderRadius: 8,
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              marginBottom: config.actionLabel ? 10 : 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 3, opacity: phase === PHASE.WALKING_TO_BOARD ? 1 : 0.45 }}>
              <Footprints size={11} color="var(--caribe)" />
              <span className="tabular-nums" style={{ fontSize: 10.5, color: 'var(--caribe)', fontWeight: 600 }}>
                {boardChipDist ?? '?'} m
              </span>
            </div>
            <CornerDownRight size={9} style={{ color: 'var(--text-muted)' }} />

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 3,
                opacity: [PHASE.WAITING_FOR_BUS, PHASE.RIDING_BUS, PHASE.ALERT_ALIGHT].includes(phase) ? 1 : 0.45,
              }}
            >
              <Bus size={11} color={routeColor} />
              <span className="tabular-nums" style={{ fontSize: 10.5, color: 'var(--text-primary)', fontWeight: 600 }}>
                ~{navigationOption?.busMinutes || '?'} min
              </span>
            </div>
            <CornerDownRight size={9} style={{ color: 'var(--text-muted)' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: 3, opacity: phase === PHASE.WALKING_TO_DEST ? 1 : 0.45 }}>
              <MapPin size={11} color="var(--carnaval)" />
              <span className="tabular-nums" style={{ fontSize: 10.5, color: 'var(--carnaval)', fontWeight: 600 }}>
                {destChipDist !== undefined && destChipDist !== null && destChipDist < 50
                  ? 'Directo'
                  : `${destChipDist ?? '?'} m`}
              </span>
            </div>

            <div style={{ flex: 1 }} />
            <span className="tabular-nums" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--brand)' }}>
              {formatCop(
                navigationOption?.isTransfer
                  ? (navigationOption?.route?.fare || getEffectiveRouteFare(navigationOption?.route))
                  : getEffectiveRouteFare(navigationOption?.route)
              )}
            </span>
          </div>

          {config.actionLabel && (
            <button
              onClick={() => {
                if (config.actionType === 'board') handleConfirmBoarded();
                else if (config.actionType === 'alight') handleConfirmAlighted();
                else if (config.actionType === 'finish') handleCancelClick();
              }}
              style={{
                width: '100%',
                padding: '11px 14px',
                borderRadius: 9,
                border: '1px solid rgba(255,255,255,0.1)',
                background:
                  phase === PHASE.ALERT_ALIGHT
                    ? 'var(--carnaval)'
                    : phase === PHASE.ARRIVED
                    ? 'var(--mangle)'
                    : 'var(--brand)',
                color: phase === PHASE.WAITING_FOR_BUS ? 'var(--brand-ink)' : '#FFFFFF',
                fontSize: 13.5,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              {config.actionLabel}
            </button>
          )}

          {phase !== PHASE.ARRIVED && (
            <button
              onClick={handleCancelClick}
              className="rq-btn-ghost"
              style={{
                width: '100%',
                marginTop: 7,
                padding: '8px 12px',
                fontSize: 11.5,
                color: 'var(--carnaval)',
                borderColor: 'color-mix(in srgb, var(--carnaval) 30%, var(--border-color))',
              }}
            >
              <X size={12} /> Cancelar navegación
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

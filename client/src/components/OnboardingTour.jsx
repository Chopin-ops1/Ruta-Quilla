/**
 * ============================================
 * RutaQuilla - Tutorial Interactivo de Bienvenida
 * ============================================
 *
 * Guía paso a paso con spotlight dinámico sobre los controles reales de la app.
 * Funciona de forma adaptativa sin cortes en:
 * - Web escritorio (>= 768px)
 * - Web móvil (< 768px)
 * - App Android (Capacitor + Safe Area)
 *
 * Incluye botón "Saltar tutorial" en todos los pasos y opción de repetirlo
 * desde el menú principal o Preguntas Frecuentes.
 */

import { useState, useEffect, useCallback, useLayoutEffect, useRef, useId } from 'react';
import { motion as Motion } from 'motion/react';
import {
  Compass,
  Menu,
  Navigation,
  Route,
  Star,
  LocateFixed,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  X,
  SkipForward,
  Check,
} from 'lucide-react';
import { fxTap, fxRouteFound } from '../utils/soundAndHaptics';
import { markOnboardingDone } from '../utils/onboarding';
import { trackEvent } from '../utils/analytics';

const TOUR_WELCOME_PATH = 'M 22 114 C 74 88, 226 88, 278 114';

const FRONT_MOSAIC_PALETTE = [
  ['#E5484D', '#EF4444', '#F97316', '#E5484D', '#DC2626'],
  ['#F97316', '#EF4444', '#FB923C', '#F97316', '#E5484D'],
  ['#FB923C', '#F59E0B', '#FBBF24', '#F97316', '#EF4444'],
  ['#FBBF24', '#FFC21A', '#FACC15', '#FB923C', '#F97316'],
  ['#FFC21A', '#FACC15', '#FDE047', '#FBBF24', '#F59E0B'],
  ['#FDE047', '#FFC21A', '#EAB308', '#FACC15', '#FBBF24'],
  ['#A3E635', '#FDE047', '#FFC21A', '#84CC16', '#FACC15'],
  ['#4ADE80', '#A3E635', '#84CC16', '#22C55E', '#A3E635'],
  ['#1F9D6B', '#4ADE80', '#22C55E', '#10B981', '#4ADE80'],
  ['#10B981', '#1F9D6B', '#14B8A6', '#1F9D6B', '#22C55E'],
  ['#0EA5E9', '#14B8A6', '#1F9D6B', '#38BDF8', '#14B8A6'],
  ['#3B8BF0', '#0EA5E9', '#2563EB', '#1D4ED8', '#0EA5E9'],
  ['#2563EB', '#3B8BF0', '#1D4ED8', '#3B8BF0', '#2563EB'],
  ['#1D4ED8', '#1E40AF', '#2563EB', '#1D4ED8', '#1E3A8A'],
];

const BACK_MOSAIC_PALETTE = [
  ['#1E3A8A', '#1D4ED8', '#2563EB'],
  ['#1D4ED8', '#2563EB', '#1E40AF'],
  ['#2563EB', '#3B8BF0', '#1D4ED8'],
  ['#3B8BF0', '#0EA5E9', '#2563EB'],
  ['#0EA5E9', '#14B8A6', '#3B8BF0'],
  ['#14B8A6', '#1F9D6B', '#0EA5E9'],
  ['#1F9D6B', '#22C55E', '#14B8A6'],
  ['#22C55E', '#84CC16', '#1F9D6B'],
  ['#84CC16', '#FACC15', '#22C55E'],
  ['#FACC15', '#FFC21A', '#84CC16'],
  ['#FFC21A', '#F97316', '#FBBF24'],
  ['#F97316', '#EF4444', '#F59E0B'],
  ['#EF4444', '#E5484D', '#F97316'],
  ['#E5484D', '#DC2626', '#EF4444'],
];

function MosaicGrid({ cols, rows, x0, y0, w, h, palette, clipId }) {
  const cw = w / cols;
  const ch = h / rows;
  const cells = [];
  for (let r = 0; r < rows; r += 1) {
    const palRow = palette[Math.min(palette.length - 1, Math.floor((r / rows) * palette.length))];
    for (let c = 0; c < cols; c += 1) {
      cells.push(
        <rect
          key={`${r}-${c}`}
          x={Number((x0 + c * cw).toFixed(1))}
          y={Number((y0 + r * ch).toFixed(1))}
          width={Number((cw + 0.35).toFixed(1))}
          height={Number((ch + 0.35).toFixed(1))}
          fill={palRow[c % palRow.length]}
        />
      );
    }
  }
  return <g clipPath={`url(#${clipId})`}>{cells}</g>;
}

function VentanaAlMundoSvg({ compact = false }) {
  const rawId = useId();
  const uid = `rq-ventana-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const monumentBody = (
    <>
      <defs>
        <clipPath id={`${uid}-back-clip`}>
          <polygon points="148,25 177,8 171,100 148,100" />
        </clipPath>
        <clipPath id={`${uid}-front-clip`}>
          <path
            fillRule="evenodd"
            d="M 111 22 L 151 26 L 143 100 L 121 100 Z M 123 32 L 140 33 L 138 55 L 124 54 Z"
          />
        </clipPath>
        <clipPath id={`${uid}-all-clip`}>
          <polygon points="148,25 177,8 171,100 148,100" />
          <path
            fillRule="evenodd"
            d="M 111 22 L 151 26 L 143 100 L 121 100 Z M 123 32 L 140 33 L 138 55 L 124 54 Z"
          />
        </clipPath>
        <linearGradient id={`${uid}-sweep-grad`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      <circle cx="147" cy="56" r="42" fill="var(--brand-soft)" className="rq-window-glow" />

      {/* Volumen lateral 3D de torre trasera */}
      <polygon points="177,8 182,11 175,100 171,100" fill="#0F172A" fillOpacity="0.75" />

      <MosaicGrid
        cols={3}
        rows={14}
        x0={146}
        y0={8}
        w={33}
        h={92}
        palette={BACK_MOSAIC_PALETTE}
        clipId={`${uid}-back-clip`}
      />

      {/* Volumen lateral 3D de torre frontal */}
      <polygon points="151,26 155,28 147,100 143,100" fill="#7F1D1D" fillOpacity="0.65" />

      {/* Paredes interiores 3D visibles dentro del hueco de la ventana */}
      <polygon points="123,32 140,33 137,37 125,36" fill="var(--window-shade)" />
      <polygon points="123,32 125,36 126,52 124,54" fill="var(--window-inner)" />
      <polygon points="140,33 138,55 136,52 137,37" fill="var(--window-shade)" fillOpacity="0.7" />

      <MosaicGrid
        cols={5}
        rows={14}
        x0={111}
        y0={21}
        w={41}
        h={79}
        palette={FRONT_MOSAIC_PALETTE}
        clipId={`${uid}-front-clip`}
      />

      {/* Contornos finos nítidos */}
      <polygon
        points="148,25 177,8 171,100 148,100"
        fill="none"
        stroke="var(--border-color)"
        strokeOpacity="0.6"
        strokeWidth="0.9"
      />
      <path
        fillRule="evenodd"
        d="M 111 22 L 151 26 L 143 100 L 121 100 Z M 123 32 L 140 33 L 138 55 L 124 54 Z"
        fill="none"
        stroke="var(--border-color)"
        strokeOpacity="0.75"
        strokeWidth="1"
      />

      {/* Barrido diagonal de luces LED Tecnoglass */}
      <g clipPath={`url(#${uid}-all-clip)`}>
        <polygon
          points="80,20 128,20 210,115 162,115"
          fill={`url(#${uid}-sweep-grad)`}
          className="rq-led-sweep"
        />
      </g>
    </>
  );

  if (compact) {
    return (
      <svg viewBox="96 4 100 104" width="58" height="60" aria-hidden="true" style={{ flexShrink: 0 }}>
        {monumentBody}
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 300 126"
      width="100%"
      height="112"
      role="img"
      aria-label="Monumento Ventana al Mundo y corredor de bus en Barranquilla"
      style={{ display: 'block' }}
    >
      {/* Terrazas verdes de la glorieta Vía 40 / Circunvalar */}
      <ellipse
        cx="148"
        cy="102"
        rx="74"
        ry="12"
        fill="var(--mangle)"
        fillOpacity="0.16"
        stroke="var(--mangle)"
        strokeOpacity="0.32"
        strokeWidth="1"
      />
      <path
        d="M 86 101 Q 112 96 132 103 M 162 103 Q 186 96 212 101"
        fill="none"
        stroke="var(--mangle)"
        strokeOpacity="0.45"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {monumentBody}

      {/* Rotonda y corredor RutaQuilla */}
      <path
        d={TOUR_WELCOME_PATH}
        fill="none"
        stroke="var(--border-color)"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <path
        d={TOUR_WELCOME_PATH}
        fill="none"
        stroke="var(--brand)"
        strokeWidth="2.6"
        strokeLinecap="round"
        className="rq-route-trace"
      />
      <circle cx="22" cy="114" r="4.5" fill="var(--mangle)" stroke="var(--bg-card)" strokeWidth="1.5" />
      <circle cx="278" cy="114" r="4.5" fill="var(--carnaval)" stroke="var(--bg-card)" strokeWidth="1.5" />
      <g>
        <rect
          x="-9"
          y="-5"
          width="18"
          height="10"
          rx="3.5"
          fill="var(--plate-bg)"
          stroke="var(--brand)"
          strokeWidth="1.6"
        />
        <rect x="-4" y="-2" width="8" height="4" rx="1" fill="var(--brand)" />
        <animateMotion
          dur="2.9s"
          repeatCount="indefinite"
          rotate="auto"
          path={TOUR_WELCOME_PATH}
        />
      </g>
    </svg>
  );
}

function TourHeroBanner({ stepId }) {
  if (stepId === 'welcome') {
    return (
      <div
        className="rounded-xl overflow-hidden mb-1"
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-color)',
          padding: '8px 10px',
        }}
      >
        <div className="flex items-center justify-between mb-1.5 px-0.5">
          <span className="transit-code" style={{ '--route-color': '#FFC21A', fontSize: 9.5, padding: '1px 6px' }}>
            VÍA 40
          </span>
          <span
            className="font-mono text-[9.5px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            Ventana al Mundo
          </span>
          <span className="transit-code" style={{ '--route-color': '#1F9D6B', fontSize: 9.5, padding: '1px 6px' }}>
            A1
          </span>
        </div>
        <VentanaAlMundoSvg />
      </div>
    );
  }

  return (
    <div
      className="rounded-xl overflow-hidden mb-1 flex items-center justify-between gap-3"
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-color)',
        padding: '10px 12px',
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Motion.div
          initial={{ scale: 0.55, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 20, delay: 0.08 }}
          className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{
            background: 'var(--mangle-soft)',
            border: '1px solid color-mix(in srgb, var(--mangle) 42%, transparent)',
            color: 'var(--mangle)',
          }}
        >
          <Check size={18} strokeWidth={2.7} />
        </Motion.div>
        <div className="min-w-0">
          <span className="transit-code mb-1" style={{ '--route-color': '#1F9D6B', fontSize: 9.5, padding: '1px 6px' }}>
            QUILLA · LISTO
          </span>
          <div className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
            Corredores listos para viajar
          </div>
        </div>
      </div>
      <VentanaAlMundoSvg compact />
    </div>
  );
}

const TOUR_STEPS = [
  {
    id: 'welcome',
    badge: 'Bienvenida',
    title: '¡Bienvenido a RutaQuilla!',
    description:
      'Tu guía de buses urbanos, Transmetro y rutas intermunicipales en Barranquilla. En 1 minuto te mostramos cómo sacarle el máximo provecho.',
    tip: 'Puedes avanzar paso a paso o saltar este tutorial cuando quieras.',
    icon: Compass,
    accent: 'var(--brand)',
    selector: null,
    heroVisual: true,
    prepare: ({ isDesktop, onOpenSidebar }) => {
      if (!isDesktop) onOpenSidebar?.(false);
    },
  },
  {
    id: 'menu-toggle',
    badge: 'Paso 1 · Panel principal',
    title: 'Abre o cierra el panel de rutas',
    description:
      'Con este botón muestras u ocultas el panel lateral donde buscas viajes, revisas rutas y guardas favoritos. En celular te permite despejar el mapa por completo.',
    tip: 'Tócalo en cualquier momento para ver más mapa o volver al menú.',
    icon: Menu,
    accent: 'var(--caribe)',
    selector: '#menu-toggle-btn',
    padding: 8,
    prepare: ({ isDesktop, onOpenSidebar }) => {
      if (!isDesktop) onOpenSidebar?.(false);
    },
  },
  {
    id: 'navigate-tab',
    badge: 'Paso 2 · Planificar viaje',
    title: 'Calcula tu ruta Origen → Destino',
    description:
      'En "Navegar" escribes tu punto de partida y destino, usas tu GPS o tocas el mapa. RutaQuilla te muestra qué bus o Transmetro tomar, dónde caminar y guía por voz en vivo.',
    tip: 'Incluye opciones directas y con transbordo según tu ubicación.',
    icon: Navigation,
    accent: 'var(--brand)',
    selector: '#tab-navigate',
    padding: 6,
    prepare: ({ onOpenSidebar, onSelectSidebarTab }) => {
      onOpenSidebar?.(true);
      onSelectSidebarTab?.('navigate');
    },
  },
  {
    id: 'routes-tab',
    badge: 'Paso 3 · Catálogo completo',
    title: 'Explora rutas, horarios y Transmetro',
    description:
      'En "Rutas" encuentras todas las líneas por empresa, frecuencia, tarifa vigente, rutas cercanas a ti y los paraderos oficiales de Transmetro.',
    tip: 'Toca cualquier ruta para ver su trazado completo de ida y regreso en el mapa.',
    icon: Route,
    accent: 'var(--mangle)',
    selector: '#tab-routes',
    padding: 6,
    prepare: ({ onOpenSidebar, onSelectSidebarTab }) => {
      onOpenSidebar?.(true);
      onSelectSidebarTab?.('routes');
    },
  },
  {
    id: 'favorites-tab',
    badge: 'Paso 4 · Accesos rápidos',
    title: 'Guarda tus rutas favoritas',
    description:
      'Marca tus buses diarios con la estrella para tenerlos siempre a un toque en "Favoritos", incluso cuando consultas rutas frecuentes rápido.',
    tip: 'Ideal para tus trayectos habituales de trabajo, estudio o casa.',
    icon: Star,
    accent: 'var(--brand)',
    selector: '#tab-favorites',
    padding: 6,
    prepare: ({ onOpenSidebar, onSelectSidebarTab }) => {
      onOpenSidebar?.(true);
      onSelectSidebarTab?.('favorites');
    },
  },
  {
    id: 'map-gps',
    badge: 'Paso 5 · GPS y mapa en vivo',
    title: 'Ubícate al instante en el mapa',
    description:
      'Usa este botón flotante para centrar el mapa en tu posición actual. Si lo mantienes presionado, puedes fijar tu ubicación directamente como origen del viaje.',
    tip: 'También puedes tocar cualquier punto del mapa para elegir origen o destino.',
    icon: LocateFixed,
    accent: 'var(--caribe)',
    selector: '[data-tour="map-gps-btn"]',
    padding: 10,
    prepare: ({ isDesktop, onOpenSidebar }) => {
      if (!isDesktop) onOpenSidebar?.(false);
    },
  },
  {
    id: 'finish',
    badge: '¡Listo para viajar!',
    title: 'Ya dominas lo esencial de RutaQuilla',
    description:
      'Cuando necesites ayuda, consulta "Preguntas frecuentes" o entra al foro de Comunidad desde el menú superior. Allí también podrás repetir este tutorial cuando quieras.',
    tip: '¡Buen viaje por Barranquilla y su área metropolitana!',
    icon: Sparkles,
    accent: 'var(--mangle)',
    selector: null,
    heroVisual: true,
    prepare: ({ isDesktop, onOpenSidebar, onSelectSidebarTab }) => {
      onSelectSidebarTab?.('navigate');
      if (isDesktop) onOpenSidebar?.(true);
    },
  },
];

function computeAnchoredStyle({ targetRect, viewport, cardHeight }) {
  const vw = viewport.width;
  const vh = viewport.height;
  const isMobile = vw < 768;

  if (isMobile) {
    const targetCenterY = targetRect.top + targetRect.height / 2;
    const placeTop = targetCenterY > vh * 0.5;
    return {
      position: 'fixed',
      left: 12,
      right: 12,
      margin: '0 auto',
      maxWidth: 410,
      maxHeight: 'calc(100vh - 28px)',
      ...(placeTop
        ? { top: 'calc(12px + env(safe-area-inset-top, 0px))' }
        : { bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))' }),
    };
  }

  const cardWidth = Math.min(390, vw - 32);
  const estHeight = Math.max(230, cardHeight || 270);
  const gap = 16;

  // En escritorio, ubicar a la derecha si el objetivo está en el panel izquierdo
  if (targetRect.left < vw * 0.45 && targetRect.right + gap + cardWidth <= vw - 16) {
    const clampedTop = Math.max(70, Math.min(vh - estHeight - 16, targetRect.top - 10));
    return {
      position: 'fixed',
      left: Math.round(targetRect.right + gap),
      top: Math.round(clampedTop),
      width: cardWidth,
    };
  }

  const spaceBelow = vh - targetRect.bottom - gap;
  const placeBelow = spaceBelow >= estHeight + 16 || targetRect.top < vh * 0.4;
  const left = Math.max(
    16,
    Math.min(vw - cardWidth - 16, targetRect.left + targetRect.width / 2 - cardWidth / 2)
  );
  const top = placeBelow
    ? Math.min(vh - estHeight - 16, targetRect.bottom + gap)
    : Math.max(70, targetRect.top - estHeight - gap);

  return {
    position: 'fixed',
    left: Math.round(left),
    top: Math.round(top),
    width: cardWidth,
  };
}

export default function OnboardingTour({
  isOpen,
  isDesktop,
  onClose,
  onOpenSidebar,
  onSelectSidebarTab,
}) {
  if (!isOpen) return null;
  return (
    <OnboardingTourContent
      isDesktop={isDesktop}
      onClose={onClose}
      onOpenSidebar={onOpenSidebar}
      onSelectSidebarTab={onSelectSidebarTab}
    />
  );
}

function OnboardingTourContent({
  isDesktop,
  onClose,
  onOpenSidebar,
  onSelectSidebarTab,
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));
  const [cardHeight, setCardHeight] = useState(270);
  const cardRef = useRef(null);

  const step = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const progressPct = Math.round(((stepIndex + 1) / TOUR_STEPS.length) * 100);

  useEffect(() => {
    trackEvent('onboarding_started');
  }, []);

  const finishTour = useCallback(
    (status) => {
      markOnboardingDone(status);
      if (status === 'completed') {
        trackEvent('onboarding_completed');
        fxRouteFound();
      } else {
        trackEvent('onboarding_skipped', { step: stepIndex });
        fxTap();
      }
      onClose?.(status);
    },
    [onClose, stepIndex]
  );

  const measureTarget = useCallback(() => {
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    if (!step.selector) {
      setTargetRect(null);
      return;
    }
    const el = document.querySelector(step.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      setTargetRect(null);
      return;
    }
    const pad = step.padding ?? 8;
    setTargetRect({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      right: Math.min(window.innerWidth - 4, r.right + pad),
      bottom: Math.min(window.innerHeight - 4, r.bottom + pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
    });
  }, [step]);

  useEffect(() => {
    step.prepare?.({ isDesktop, onOpenSidebar, onSelectSidebarTab });
    const t1 = setTimeout(measureTarget, 70);
    const t2 = setTimeout(measureTarget, 340);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [stepIndex, isDesktop, step, onOpenSidebar, onSelectSidebarTab, measureTarget]);

  useEffect(() => {
    const onUpdate = () => measureTarget();
    window.addEventListener('resize', onUpdate);
    window.addEventListener('orientationchange', onUpdate);
    window.addEventListener('scroll', onUpdate, true);
    return () => {
      window.removeEventListener('resize', onUpdate);
      window.removeEventListener('orientationchange', onUpdate);
      window.removeEventListener('scroll', onUpdate, true);
    };
  }, [measureTarget]);

  useLayoutEffect(() => {
    if (!cardRef.current) return;
    const h = cardRef.current.getBoundingClientRect().height;
    if (h > 0) setCardHeight(h);
  }, [stepIndex, targetRect]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishTour('skipped');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isLast) finishTour('completed');
        else {
          fxTap();
          setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
        }
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        e.preventDefault();
        fxTap();
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFirst, isLast, finishTour]);

  const StepIcon = step.icon || Compass;
  const maskId = 'rq-onboarding-spotlight-mask';
  const isCentered = !targetRect;
  const anchoredStyle = targetRect
    ? computeAnchoredStyle({ targetRect, viewport, cardHeight })
    : undefined;

  const cardElement = (
    <div
      ref={cardRef}
      className={`rounded-2xl overflow-hidden rq-tour-card-enter ${
        isCentered ? 'w-full max-w-[420px] pointer-events-auto' : ''
      }`}
      style={{
        ...(anchoredStyle || {}),
        zIndex: 3,
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        boxShadow: '0 22px 54px rgba(0, 0, 0, 0.56)',
        transition: isCentered
          ? undefined
          : 'top 0.28s cubic-bezier(0.22, 1, 0.36, 1), left 0.28s cubic-bezier(0.22, 1, 0.36, 1), bottom 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {/* Barra superior tricolor de señalética */}
      <div style={{ display: 'flex', height: 3 }}>
        <div style={{ width: '46%', background: 'var(--brand)' }} />
        <div style={{ width: '28%', background: 'var(--mangle)' }} />
        <div style={{ width: '26%', background: 'var(--caribe)' }} />
      </div>

      {/* Barra de progreso animada */}
      <div style={{ height: 3, width: '100%', background: 'var(--bg-surface)' }}>
        <div
          style={{
            height: '100%',
            width: `${progressPct}%`,
            background: step.accent || 'var(--brand)',
            transition: 'width 0.32s cubic-bezier(0.22, 1, 0.36, 1), background 0.25s ease',
          }}
        />
      </div>

      <div className="p-4 sm:p-5 space-y-3">
        {/* Cabecera: Badge + Saltar + Cerrar */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span
            className="font-mono inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
            style={{
              background: `color-mix(in srgb, ${step.accent || 'var(--brand)'} 16%, transparent)`,
              color: step.accent || 'var(--brand)',
            }}
          >
            <StepIcon size={11} />
            {step.badge}
          </span>

          <div className="flex items-center gap-1.5">
            {!isLast && (
              <button
                type="button"
                onClick={() => finishTour('skipped')}
                className="rq-pressable inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-secondary)',
                }}
              >
                <SkipForward size={11} />
                Saltar tutorial
              </button>
            )}
            <button
              type="button"
              onClick={() => finishTour('skipped')}
              aria-label="Cerrar tutorial"
              className="rq-icon-btn rq-pressable"
              style={{ width: 28, height: 28 }}
            >
              <X size={13} />
            </button>
          </div>
        </div>

        {/* Contenido animado por paso */}
        <div key={step.id} className="rq-tour-step-content space-y-2.5">
          {step.heroVisual && <TourHeroBanner stepId={step.id} />}
          {step.heroVisual && (
            <div className="flex items-center gap-3 pt-0.5">
              <div
                className="rq-tour-icon-float w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{
                  background: `color-mix(in srgb, ${step.accent || 'var(--brand)'} 16%, var(--bg-surface))`,
                  border: `1px solid color-mix(in srgb, ${step.accent || 'var(--brand)'} 38%, var(--border-color))`,
                  color: step.accent || 'var(--brand)',
                }}
              >
                <StepIcon size={21} />
              </div>
              <h2
                id="rq-tour-title"
                className="font-display text-[17px] sm:text-[18px] font-extrabold leading-snug m-0"
                style={{ color: 'var(--text-primary)' }}
              >
                {step.title}
              </h2>
            </div>
          )}

          {!step.heroVisual && (
            <h2
              id="rq-tour-title"
              className="font-display text-[16px] sm:text-[17px] font-extrabold leading-snug m-0"
              style={{ color: 'var(--text-primary)' }}
            >
              {step.title}
            </h2>
          )}

          <p className="text-[12.5px] sm:text-[13px] leading-relaxed m-0" style={{ color: 'var(--text-secondary)' }}>
            {step.description}
          </p>

          {step.tip && (
            <div
              className="px-2.5 py-1.5 rounded-lg text-[11px] leading-snug"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-muted)',
              }}
            >
              {step.tip}
            </div>
          )}
        </div>

        {/* Puntos indicadores + botones de navegación */}
        <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
          <div className="flex items-center gap-1.5" aria-label={`Paso ${stepIndex + 1} de ${TOUR_STEPS.length}`}>
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  fxTap();
                  setStepIndex(idx);
                }}
                aria-label={`Ir al paso ${idx + 1}`}
                style={{
                  width: idx === stepIndex ? 16 : 6,
                  height: 6,
                  borderRadius: 999,
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  background: idx === stepIndex ? step.accent || 'var(--brand)' : 'var(--border-color)',
                  transition: 'width 0.22s ease, background 0.22s ease',
                }}
              />
            ))}
            <span className="font-mono text-[10px] font-semibold ml-1" style={{ color: 'var(--text-muted)' }}>
              {stepIndex + 1}/{TOUR_STEPS.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            {!isFirst && (
              <button
                type="button"
                onClick={() => {
                  fxTap();
                  setStepIndex((i) => Math.max(0, i - 1));
                }}
                className="rq-btn-secondary rq-pressable px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
              >
                <ChevronLeft size={13} />
                Atrás
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  finishTour('completed');
                } else {
                  fxTap();
                  setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
                }
              }}
              className="rq-btn-primary rq-pressable px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
            >
              {isFirst ? (
                <>
                  Empezar tutorial
                  <ChevronRight size={13} />
                </>
              ) : isLast ? (
                <>
                  <Check size={13} />
                  ¡Empezar!
                </>
              ) : (
                <>
                  Siguiente
                  <ChevronRight size={13} />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[2600] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rq-tour-title"
      style={{ pointerEvents: 'auto' }}
    >
      {/* Backdrop SVG con recorte limpio (sin blur para mantener nítido el elemento destacado) */}
      <svg
        width={viewport.width}
        height={viewport.height}
        viewBox={`0 0 ${viewport.width} ${viewport.height}`}
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width={viewport.width} height={viewport.height} fill="white" />
            {targetRect && (
              <rect
                x={targetRect.left}
                y={targetRect.top}
                width={targetRect.width}
                height={targetRect.height}
                rx={12}
                ry={12}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={viewport.width}
          height={viewport.height}
          fill="rgba(10, 13, 18, 0.74)"
          mask={`url(#${maskId})`}
        />
      </svg>

      <div
        style={{ position: 'fixed', inset: 0, zIndex: 1, background: 'transparent' }}
        onClick={(e) => e.stopPropagation()}
      />

      {/* Halo animado alrededor del elemento objetivo */}
      {targetRect && (
        <div
          aria-hidden="true"
          className="rq-tour-spotlight-ring"
          style={{
            '--tour-accent': step.accent || 'var(--brand)',
            position: 'fixed',
            left: targetRect.left,
            top: targetRect.top,
            width: targetRect.width,
            height: targetRect.height,
            borderRadius: 12,
            border: `2px solid ${step.accent || 'var(--brand)'}`,
            zIndex: 2,
            pointerEvents: 'none',
            transition: 'all 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
      )}

      {isCentered ? (
        <div
          className="fixed inset-0 z-[3] flex items-center justify-center p-3 sm:p-4 pointer-events-none"
          style={{
            paddingTop: 'max(16px, env(safe-area-inset-top, 0px))',
            paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
          }}
        >
          {cardElement}
        </div>
      ) : (
        cardElement
      )}
    </div>
  );
}

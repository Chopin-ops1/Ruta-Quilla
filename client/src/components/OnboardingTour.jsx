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

import { useState, useEffect, useCallback, useLayoutEffect, useRef } from 'react';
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

  const finishTour = useCallback(
    (status) => {
      markOnboardingDone(status);
      if (status === 'completed') fxRouteFound();
      else fxTap();
      onClose?.(status);
    },
    [onClose]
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

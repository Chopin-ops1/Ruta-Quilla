/**
 * ============================================
 * RutaQuilla - Saludo Navideño de Barranquilla (25–27 Dic 2026)
 * ============================================
 *
 * Postal animada especial que celebra la Navidad al estilo barranquillero:
 * - Ventana al Mundo con mosaico multicolor y barrido LED dorado
 * - Árbol de Navidad gigante iluminado junto a la glorieta
 * - Gran Malecón del Río Magdalena con farolitos cálidos
 * - Brisa decembrina y bus navideño de RutaQuilla
 * - Visible una sola vez por usuario entre el 25 y el 27 de diciembre (UTC-5)
 * - Modo vista previa opcional con ?preview_navidad=1
 */

import { useState, useEffect, useRef, useId, useCallback } from 'react';
import { motion as Motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { X, Sparkles, Bus } from 'lucide-react';
import { fxChristmasChime, fxRouteFound, fxTap } from '../utils/soundAndHaptics';

const CHRISTMAS_SEEN_KEY = 'rutaquilla_xmas_greeting_2026_v1';
const AUTO_POPUP_SESSION_KEY = 'rutaquilla_last_auto_popup_at';
const CHRISTMAS_START = '2026-12-25';
const CHRISTMAS_END = '2026-12-27';

const VENTANA_FRONT_MOSAIC = [
  ['#E5484D', '#F97316', '#FFC21A', '#1F9D6B'],
  ['#DC2626', '#FFC21A', '#3B8BF0', '#F97316'],
  ['#F97316', '#1F9D6B', '#E5484D', '#FFC21A'],
  ['#FFC21A', '#E5484D', '#06B6D4', '#1F9D6B'],
  ['#3B8BF0', '#F97316', '#FFC21A', '#E5484D'],
  ['#1F9D6B', '#FFC21A', '#E5484D', '#3B8BF0'],
];

const VENTANA_BACK_MOSAIC = [
  ['#0EA5E9', '#3B8BF0', '#1F9D6B'],
  ['#1D4ED8', '#FFC21A', '#06B6D4'],
  ['#06B6D4', '#1F9D6B', '#3B8BF0'],
  ['#3B8BF0', '#0EA5E9', '#FFC21A'],
  ['#1F9D6B', '#3B8BF0', '#06B6D4'],
];

const SKY_STARS = [
  { x: 34, y: 24, r: 1.4, delay: '0s' },
  { x: 78, y: 42, r: 1.1, delay: '0.7s' },
  { x: 118, y: 18, r: 1.6, delay: '1.3s' },
  { x: 162, y: 36, r: 1.0, delay: '0.4s' },
  { x: 205, y: 20, r: 1.5, delay: '1.9s' },
  { x: 256, y: 34, r: 1.2, delay: '0.9s' },
  { x: 312, y: 19, r: 1.4, delay: '1.6s' },
  { x: 368, y: 30, r: 1.5, delay: '0.2s' },
  { x: 408, y: 50, r: 1.2, delay: '1.1s' },
  { x: 52, y: 74, r: 1.0, delay: '2.0s' },
  { x: 190, y: 68, r: 1.1, delay: '0.5s' },
  { x: 392, y: 84, r: 1.0, delay: '1.4s' },
];

const TREE_LIGHTS = [
  // Fila 1 (superior)
  { cx: 120, cy: 66, color: '#FFC21A', delay: '0s' },
  { cx: 129, cy: 71, color: '#E5484D', delay: '0.4s' },
  // Fila 2
  { cx: 111, cy: 86, color: '#3B8BF0', delay: '0.8s' },
  { cx: 124, cy: 89, color: '#FFC21A', delay: '0.2s' },
  { cx: 136, cy: 93, color: '#1F9D6B', delay: '1.1s' },
  // Fila 3
  { cx: 103, cy: 108, color: '#E5484D', delay: '0.5s' },
  { cx: 117, cy: 111, color: '#FFFFFF', delay: '1.3s' },
  { cx: 131, cy: 113, color: '#FFC21A', delay: '0.7s' },
  { cx: 143, cy: 117, color: '#3B8BF0', delay: '0.1s' },
  // Fila 4 (inferior)
  { cx: 96, cy: 131, color: '#FFC21A', delay: '0.9s' },
  { cx: 111, cy: 133, color: '#E5484D', delay: '0.3s' },
  { cx: 126, cy: 135, color: '#1F9D6B', delay: '1.0s' },
  { cx: 140, cy: 136, color: '#FFC21A', delay: '0.6s' },
  { cx: 152, cy: 139, color: '#FFFFFF', delay: '1.4s' },
];

const BURST_SPARKS = [
  { x: 124, y: 40, c: '#FFC21A', delay: '0s', r: 3.2 },
  { x: 102, y: 58, c: '#F8FAFC', delay: '0.06s', r: 2.5 },
  { x: 148, y: 54, c: '#E5484D', delay: '0.1s', r: 2.8 },
  { x: 86, y: 82, c: '#FFC21A', delay: '0.14s', r: 2.6 },
  { x: 162, y: 78, c: '#3B8BF0', delay: '0.08s', r: 2.8 },
  { x: 294, y: 46, c: '#FFC21A', delay: '0.12s', r: 3.0 },
  { x: 326, y: 38, c: '#4ADE80', delay: '0.16s', r: 2.5 },
  { x: 266, y: 64, c: '#F8FAFC', delay: '0.05s', r: 2.3 },
];

function getColombiaTodayKey(now = new Date()) {
  const ts = now instanceof Date ? now.getTime() : Date.now();
  const col = new Date(ts - 5 * 60 * 60 * 1000);
  return col.toISOString().slice(0, 10);
}

function isChristmasWindowActive(now = new Date()) {
  const todayKey = getColombiaTodayKey(now);
  return todayKey >= CHRISTMAS_START && todayKey <= CHRISTMAS_END;
}

function isPreviewMode() {
  try {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('preview_navidad') === '1';
  } catch {
    return false;
  }
}

function hasSeenGreeting() {
  try {
    return localStorage.getItem(CHRISTMAS_SEEN_KEY) === 'seen';
  } catch {
    return false;
  }
}

function markGreetingSeen() {
  try {
    localStorage.setItem(CHRISTMAS_SEEN_KEY, 'seen');
  } catch {
    // ignore storage errors
  }
}

function recordAutoPopupClosed() {
  try {
    sessionStorage.setItem(AUTO_POPUP_SESSION_KEY, String(Date.now()));
  } catch {
    // ignore storage errors
  }
}

function MosaicGrid({ cols, rows, x0, y0, w, h, palette, clipId }) {
  const cw = w / cols;
  const ch = h / rows;
  const rects = [];
  for (let r = 0; r < rows; r += 1) {
    const pal = palette[r % palette.length];
    for (let c = 0; c < cols; c += 1) {
      rects.push(
        <rect
          key={`${r}-${c}`}
          x={(x0 + c * cw).toFixed(1)}
          y={(y0 + r * ch).toFixed(1)}
          width={(cw - 0.5).toFixed(1)}
          height={(ch - 0.5).toFixed(1)}
          fill={pal[c % pal.length]}
          fillOpacity="0.94"
        />
      );
    }
  }
  return <g clipPath={`url(#${clipId})`}>{rects}</g>;
}

function NavidadBarranquillaSvg({ burstKey, onSparkle }) {
  const rawId = useId();
  const uid = `rq-xmas-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <button
      type="button"
      onClick={onSparkle}
      aria-label="Encender destellos navideños sobre Barranquilla"
      className="block w-full p-0 m-0 border-0 bg-transparent cursor-pointer focus-visible:outline-none"
      style={{ display: 'block', position: 'relative' }}
    >
      <svg
        viewBox="0 0 440 205"
        preserveAspectRatio="xMidYMid slice"
        width="100%"
        className="block w-full h-auto"
        role="img"
        aria-label="Ilustración navideña de Barranquilla con la Ventana al Mundo, el árbol gigante de Navidad, el Gran Malecón, la brisa decembrina y un bus de RutaQuilla"
      >
        <defs>
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#071021" />
            <stop offset="56%" stopColor="#102342" />
            <stop offset="100%" stopColor="#1B2A4A" />
          </linearGradient>
          <radialGradient id={`${uid}-tree-glow`} cx="50%" cy="55%" r="52%">
            <stop offset="0%" stopColor="#FFC21A" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#1F9D6B" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#102342" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-ventana-glow`} cx="50%" cy="50%" r="52%">
            <stop offset="0%" stopColor="#FFC21A" stopOpacity="0.28" />
            <stop offset="60%" stopColor="#E5484D" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#102342" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}-river`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0F2A4D" />
            <stop offset="100%" stopColor="#08162B" />
          </linearGradient>
          <linearGradient id={`${uid}-tree-body`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#158A5B" />
            <stop offset="55%" stopColor="#0E6B47" />
            <stop offset="100%" stopColor="#0B4F37" />
          </linearGradient>
          <linearGradient id={`${uid}-sweep`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFC21A" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFF7D6" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#FFC21A" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`${uid}-back-clip`}>
            <polygon points="304,52 342,30 335,148 304,148" />
          </clipPath>
          <clipPath id={`${uid}-front-clip`}>
            <path
              fillRule="evenodd"
              d="M 260 48 L 309 53 L 299 148 L 272 148 Z M 274 62 L 295 64 L 292 94 L 275 93 Z"
            />
          </clipPath>
          <clipPath id={`${uid}-both`}>
            <polygon points="304,52 342,30 335,148 304,148" />
            <path
              fillRule="evenodd"
              d="M 260 48 L 309 53 L 299 148 L 272 148 Z M 274 62 L 295 64 L 292 94 L 275 93 Z"
            />
          </clipPath>
        </defs>

        {/* Cielo nocturno caribeño */}
        <rect width="440" height="205" fill={`url(#${uid}-sky)`} />

        {/* Resplandores cálidos detrás de los monumentos */}
        <circle cx="124" cy="108" r="68" fill={`url(#${uid}-tree-glow)`} />
        <circle cx="300" cy="96" r="70" fill={`url(#${uid}-ventana-glow)`} />

        {/* Estrellas parpadeantes */}
        {SKY_STARS.map((s, idx) => (
          <circle
            key={idx}
            cx={s.x}
            cy={s.y}
            r={s.r}
            fill={idx % 3 === 0 ? '#FFE599' : '#E2E8F0'}
            className="rq-xmas-twinkle"
            style={{ animationDelay: s.delay }}
          />
        ))}

        {/* Brisa decembrina (3 estelas curvas dorado-caribe) */}
        <g fill="none" strokeLinecap="round">
          <path
            d="M 18 54 Q 90 36 168 50 T 308 42"
            stroke="#6AA8F5"
            strokeOpacity="0.34"
            strokeWidth="1.6"
            strokeDasharray="34 18"
            className="rq-xmas-breeze"
          />
          <path
            d="M 60 76 Q 152 56 238 72 T 410 60"
            stroke="#FFC21A"
            strokeOpacity="0.28"
            strokeWidth="1.3"
            strokeDasharray="28 22"
            className="rq-xmas-breeze"
            style={{ animationDelay: '1.4s' }}
          />
          <path
            d="M -10 98 Q 84 84 180 96 T 360 88"
            stroke="#E2E8F0"
            strokeOpacity="0.2"
            strokeWidth="1.1"
            strokeDasharray="20 24"
            className="rq-xmas-breeze"
            style={{ animationDelay: '2.7s' }}
          />
        </g>

        {/* Horizonte urbano suave de Barranquilla */}
        <path
          d="M 0 150 L 28 150 L 28 134 L 46 134 L 46 142 L 68 142 L 68 128 L 84 128 L 84 150 L 182 150 L 182 132 L 200 132 L 200 144 L 222 144 L 222 126 L 238 126 L 238 150 L 368 150 L 368 136 L 392 136 L 392 145 L 418 145 L 418 130 L 440 130 L 440 156 L 0 156 Z"
          fill="#091529"
          fillOpacity="0.72"
        />

        {/* Árbol de Navidad gigante de la Ventana al Mundo */}
        <g>
          {/* Base circular iluminada */}
          <ellipse cx="124" cy="150" rx="44" ry="8" fill="#FFC21A" fillOpacity="0.18" stroke="#FFC21A" strokeOpacity="0.45" strokeWidth="1" />
          {/* Estructura cónica en niveles */}
          <polygon
            points="124,42 84,148 164,148"
            fill={`url(#${uid}-tree-body)`}
            stroke="#34D399"
            strokeOpacity="0.38"
            strokeWidth="1"
          />
          {/* Bandas diagonales de guirnalda LED */}
          <path d="M 111 74 Q 125 80 138 72" fill="none" stroke="#FFC21A" strokeWidth="2" strokeOpacity="0.82" />
          <path d="M 102 97 Q 124 106 146 95" fill="none" stroke="#E5484D" strokeWidth="2" strokeOpacity="0.85" />
          <path d="M 94 120 Q 124 131 154 118" fill="none" stroke="#3B8BF0" strokeWidth="2" strokeOpacity="0.85" />
          <path d="M 88 141 Q 124 150 160 139" fill="none" stroke="#FFC21A" strokeWidth="2.2" strokeOpacity="0.9" />
          {/* Bombillos animados */}
          {TREE_LIGHTS.map((l, idx) => (
            <circle
              key={idx}
              cx={l.cx}
              cy={l.cy}
              r="2.4"
              fill={l.color}
              className="rq-xmas-garland"
              style={{ animationDelay: l.delay }}
            />
          ))}
          {/* Estrella superior de Barranquilla */}
          <g transform="translate(124, 38)" className="rq-xmas-star">
            <circle cx="0" cy="0" r="11" fill="#FFC21A" fillOpacity="0.22" />
            <polygon
              points="0,-9 2.6,-2.8 9.2,-2.2 4.1,2.2 5.6,8.8 0,5.2 -5.6,8.8 -4.1,2.2 -9.2,-2.2 -2.6,-2.8"
              fill="#FFC21A"
              stroke="#FFF7D6"
              strokeWidth="0.8"
            />
          </g>
        </g>

        {/* Ventana al Mundo */}
        <g>
          <ellipse cx="300" cy="150" rx="64" ry="9" fill="#1F9D6B" fillOpacity="0.24" stroke="#34D399" strokeOpacity="0.38" strokeWidth="1" />
          <polygon points="342,30 348,34 340,148 335,148" fill="#0A1220" fillOpacity="0.85" />
          <MosaicGrid cols={3} rows={10} x0={304} y0={30} w={39} h={118} palette={VENTANA_BACK_MOSAIC} clipId={`${uid}-back-clip`} />

          <polygon points="309,53 314,56 304,148 299,148" fill="#7F1D1D" fillOpacity="0.72" />
          <polygon points="274,62 295,64 291,68 276,67" fill="#94A3B8" />
          <polygon points="274,62 276,67 277,91 275,93" fill="#E2E8F0" />
          <polygon points="295,64 292,94 289,90 291,68" fill="#64748B" />
          <MosaicGrid cols={4} rows={10} x0={260} y0={48} w={49} h={100} palette={VENTANA_FRONT_MOSAIC} clipId={`${uid}-front-clip`} />

          <polygon points="304,52 342,30 335,148 304,148" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="0.85" />
          <path
            fillRule="evenodd"
            d="M 260 48 L 309 53 L 299 148 L 272 148 Z M 274 62 L 295 64 L 292 94 L 275 93 Z"
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="0.95"
          />

          {/* Barrido de luz dorado */}
          <g clipPath={`url(#${uid}-both)`}>
            <polygon points="236,26 276,26 356,158 316,158" fill={`url(#${uid}-sweep)`} className="rq-led-sweep" />
          </g>
        </g>

        {/* Paseo del Gran Malecón + farolitos cálidos */}
        <rect x="0" y="150" width="440" height="12" fill="#172235" />
        <line x1="0" y1="150" x2="440" y2="150" stroke="#FFC21A" strokeOpacity="0.48" strokeWidth="1.2" />
        {[24, 68, 174, 218, 376, 416].map((lx, idx) => (
          <g key={idx}>
            <line x1={lx} y1="138" x2={lx} y2="150" stroke="#94A3B8" strokeWidth="1.2" />
            <circle cx={lx} cy="136" r="5" fill="#FFC21A" fillOpacity="0.2" />
            <circle cx={lx} cy="136" r="2.2" fill="#FFE07D" className="rq-xmas-twinkle" style={{ animationDelay: `${idx * 0.35}s` }} />
          </g>
        ))}

        {/* Río Magdalena con reflejos navideños ondulantes */}
        <rect x="0" y="162" width="440" height="43" fill={`url(#${uid}-river)`} />
        <g className="rq-wave-drift" fill="none" strokeWidth="1.6" strokeLinecap="round">
          <path
            d="M 0 175 Q 14 171 28 175 T 56 175 T 84 175 T 112 175 T 140 175 T 168 175 T 196 175 T 224 175 T 252 175 T 280 175 T 308 175 T 336 175 T 364 175 T 392 175 T 420 175 T 448 175"
            stroke="#3B8BF0"
            strokeOpacity="0.48"
          />
          <path
            d="M -10 187 Q 4 183 18 187 T 46 187 T 74 187 T 102 187 T 130 187 T 158 187 T 186 187 T 214 187 T 242 187 T 270 187 T 298 187 T 326 187 T 354 187 T 382 187 T 410 187 T 438 187"
            stroke="#FFC21A"
            strokeOpacity="0.26"
          />
        </g>

        {/* Bus navideño de RutaQuilla circulando sobre el Malecón */}
        <g className="rq-xmas-bus" transform="translate(198, 134)">
          {/* Rastro punteado de ruta */}
          <line x1="-58" y1="16" x2="-4" y2="16" stroke="#FFC21A" strokeOpacity="0.55" strokeWidth="1.6" strokeDasharray="4 4" />
          {/* Luz de faro delantero */}
          <polygon points="56,14 82,8 82,21" fill="#FFE599" fillOpacity="0.22" />
          {/* Carrocería amarilla bus */}
          <rect x="0" y="3" width="56" height="19" rx="5" fill="#FFC21A" stroke="#14171C" strokeWidth="1.1" />
          {/* Franja verde festiva */}
          <rect x="0" y="14" width="56" height="3.5" fill="#1F9D6B" />
          {/* Ventanas */}
          <rect x="5" y="6" width="11" height="6.5" rx="1.5" fill="#0F172A" />
          <rect x="19" y="6" width="11" height="6.5" rx="1.5" fill="#0F172A" />
          <rect x="33" y="6" width="11" height="6.5" rx="1.5" fill="#0F172A" />
          {/* Letrero LED frontal */}
          <rect x="46" y="6" width="8" height="4.5" rx="1" fill="#14171C" />
          <rect x="47.2" y="7.5" width="5.6" height="1.5" rx="0.5" fill="#FFC21A" />
          {/* Gorrito navideño en el techo */}
          <path d="M 10 3 L 18 -7 L 26 3 Z" fill="#E5484D" stroke="#FFFFFF" strokeWidth="0.6" />
          <rect x="8.5" y="1.2" width="19" height="2.6" rx="1.3" fill="#FFFFFF" />
          <circle cx="18" cy="-7.2" r="2.2" fill="#FFFFFF" />
          {/* Ruedas */}
          <circle cx="13" cy="22" r="4" fill="#14171C" stroke="#94A3B8" strokeWidth="1" />
          <circle cx="43" cy="22" r="4" fill="#14171C" stroke="#94A3B8" strokeWidth="1" />
          {/* Faro */}
          <circle cx="55" cy="14" r="2" fill="#FFF7D6" />
        </g>

        {/* Ráfaga extra de destellos al tocar la postal */}
        {burstKey > 0 && (
          <g key={burstKey}>
            {BURST_SPARKS.map((sp, i) => (
              <circle
                key={i}
                cx={sp.x}
                cy={sp.y}
                r={sp.r}
                fill={sp.c}
                className="rq-xmas-spark-burst"
                style={{ animationDelay: sp.delay }}
              />
            ))}
          </g>
        )}

        {/* Etiqueta sutil en esquina inferior izquierda */}
        <g transform="translate(14, 182)">
          <rect x="0" y="-10" width="174" height="17" rx="8.5" fill="rgba(7, 16, 33, 0.72)" stroke="rgba(255, 194, 26, 0.35)" strokeWidth="0.8" />
          <text
            x="10"
            y="1.5"
            fontFamily="var(--font-mono)"
            fontSize="7.6"
            fontWeight="700"
            fill="#FFE07D"
            letterSpacing="0.06em"
          >
            TOCA PARA ENCENDER LUCES ✦
          </text>
        </g>
      </svg>
    </button>
  );
}

export default function ChristmasGreetingModal({ blocked = false, onVisibilityChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const reduceMotion = useReducedMotion();
  const openedInSessionRef = useRef(false);
  const previewRef = useRef(false);

  useEffect(() => {
    onVisibilityChange?.(isOpen);
  }, [isOpen, onVisibilityChange]);

  useEffect(() => {
    if (blocked || isOpen || openedInSessionRef.current) return;

    const preview = isPreviewMode();
    previewRef.current = preview;

    if (!preview && (!isChristmasWindowActive() || hasSeenGreeting())) return;

    const timer = setTimeout(() => {
      if (!preview && (!isChristmasWindowActive() || hasSeenGreeting())) return;
      openedInSessionRef.current = true;
      if (!preview) {
        markGreetingSeen();
      }
      setIsOpen(true);
      fxChristmasChime();
    }, 650);

    return () => clearTimeout(timer);
  }, [blocked, isOpen]);

  const handleClose = useCallback((isPrimary = false) => {
    if (isPrimary) {
      fxRouteFound();
    } else {
      fxTap();
    }
    recordAutoPopupClosed();
    setIsOpen(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleClose]);

  const handleSparkle = () => {
    setBurstKey((prev) => prev + 1);
    fxChristmasChime();
  };

  const dialogInitial = reduceMotion
    ? { opacity: 0 }
    : { opacity: 0, scale: 0.94, y: 14 };
  const dialogAnimate = reduceMotion
    ? { opacity: 1 }
    : { opacity: 1, scale: 1, y: 0 };
  const dialogExit = reduceMotion
    ? { opacity: 0, transition: { duration: 0.16 } }
    : { opacity: 0, scale: 0.96, y: 10, transition: { duration: 0.2, ease: [0.23, 1, 0.32, 1] } };
  const dialogTransition = reduceMotion
    ? { duration: 0.2 }
    : { type: 'spring', duration: 0.45, bounce: 0.18 };

  return (
    <AnimatePresence>
      {isOpen && !blocked && (
        <Motion.div
          key="rq-xmas-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          className="fixed inset-0 z-[2210] flex items-center justify-center rq-modal-backdrop"
          style={{ background: 'rgba(6, 10, 18, 0.78)', backdropFilter: 'blur(7px)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="rq-xmas-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose(false);
          }}
        >
          <Motion.div
            key="rq-xmas-dialog"
            initial={dialogInitial}
            animate={dialogAnimate}
            exit={dialogExit}
            transition={dialogTransition}
            className="w-full max-w-[440px] rounded-2xl overflow-hidden rq-modal-dialog"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid rgba(255, 194, 26, 0.32)',
              boxShadow: 'var(--shadow-lg), 0 0 0 1px rgba(255, 194, 26, 0.08)',
            }}
          >
            {/* Barra tricolor festiva de Barranquilla */}
            <div style={{ display: 'flex', height: 4, flexShrink: 0 }}>
              <div style={{ width: '40%', background: '#E5484D' }} />
              <div style={{ width: '30%', background: '#FFC21A' }} />
              <div style={{ width: '30%', background: '#1F9D6B' }} />
            </div>

            {/* Escena SVG animada de Navidad en Barranquilla */}
            <div className="relative flex-shrink-0" style={{ background: '#071021' }}>
              <NavidadBarranquillaSvg burstKey={burstKey} onSparkle={handleSparkle} />
              <button
                type="button"
                onClick={() => handleClose(false)}
                aria-label="Cerrar saludo de Navidad"
                className="rq-icon-btn"
                style={{
                  position: 'absolute',
                  top: 10,
                  right: 10,
                  width: 32,
                  height: 32,
                  background: 'rgba(7, 16, 33, 0.72)',
                  color: '#F2EFE8',
                  border: '1px solid rgba(255, 255, 255, 0.22)',
                }}
              >
                <X size={15} />
              </button>
            </div>

            {/* Cuerpo editorial del mensaje */}
            <div className="p-5 sm:p-6 space-y-3.5 rq-modal-body text-center">
              <Motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08, duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider"
                style={{
                  background: 'rgba(229, 72, 77, 0.14)',
                  color: 'var(--carnaval)',
                  border: '1px solid rgba(229, 72, 77, 0.28)',
                }}
              >
                <Sparkles size={11} />
                25 – 27 DIC · BARRANQUILLA
              </Motion.div>

              <Motion.h2
                id="rq-xmas-title"
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.13, duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="font-display text-[22px] sm:text-[24px] font-extrabold leading-tight m-0"
                style={{ color: 'var(--text-primary)' }}
              >
                ¡Feliz Navidad, Barranquilla!
              </Motion.h2>

              <Motion.p
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.19, duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="text-[13.5px] sm:text-[14px] leading-relaxed m-0"
                style={{ color: 'var(--text-secondary)' }}
              >
                Que la brisa decembrina te lleve siempre por la mejor ruta, entre las luces de la Ventana al Mundo, el Gran Malecón y el abrazo de los tuyos. Gracias por rodar con RutaQuilla este año — ¡que nunca falte buen camino, buñuelos ni alegría!
              </Motion.p>

              <Motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.24, duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
                className="pt-1 flex flex-col gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => handleClose(true)}
                  className="rq-xmas-cta w-full py-2.5 px-4 rounded-xl font-display font-bold text-[14.5px] inline-flex items-center justify-center gap-2 cursor-pointer"
                  style={{
                    background: 'var(--brand)',
                    color: 'var(--brand-ink)',
                    border: 'none',
                  }}
                >
                  <Bus size={16} />
                  ¡A rodar en Navidad!
                </button>

                <button
                  type="button"
                  onClick={handleSparkle}
                  className="w-full py-1.5 px-3 rounded-lg text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    background: 'transparent',
                    color: 'var(--text-muted)',
                    border: 'none',
                  }}
                >
                  <Sparkles size={12} />
                  Encender luces · Con cariño, Equipo RutaQuilla
                </button>
              </Motion.div>
            </div>
          </Motion.div>
        </Motion.div>
      )}
    </AnimatePresence>
  );
}

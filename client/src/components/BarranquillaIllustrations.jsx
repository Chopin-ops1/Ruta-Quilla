/**
 * ============================================
 * RutaQuilla - Ilustraciones SVG Arquitectónicas de Barranquilla
 * ============================================
 * - Fieles a los monumentos y escenarios reales de Barranquilla
 * - 100% vectoriales (0 KB de video), GPU-friendly y adaptables a móvil/escritorio/Android
 * - Respetan modo claro ("Arena") y oscuro ("Noche de Malecón") y prefers-reduced-motion
 */

import { useId } from 'react';

const VENTANA_FRONT_MOSAIC = [
  ['#E5484D', '#F97316', '#FFC21A', '#1F9D6B'],
  ['#DC2626', '#FFC21A', '#3B8BF0', '#F97316'],
  ['#F97316', '#1F9D6B', '#E5484D', '#FFC21A'],
  ['#FFC21A', '#E5484D', '#06B6D4', '#1F9D6B'],
  ['#3B8BF0', '#F97316', '#FFC21A', '#E5484D'],
  ['#1F9D6B', '#FFC21A', '#E5484D', '#3B8BF0'],
  ['#E5484D', '#06B6D4', '#F97316', '#FFC21A'],
];

const VENTANA_BACK_MOSAIC = [
  ['#0EA5E9', '#3B8BF0', '#1F9D6B'],
  ['#1D4ED8', '#FFC21A', '#06B6D4'],
  ['#06B6D4', '#1F9D6B', '#3B8BF0'],
  ['#3B8BF0', '#0EA5E9', '#FFC21A'],
  ['#1F9D6B', '#3B8BF0', '#06B6D4'],
  ['#0284C7', '#FFC21A', '#1F9D6B'],
];

function BannerMosaic({ cols, rows, x0, y0, w, h, palette, clipId }) {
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
          fillOpacity="0.92"
        />
      );
    }
  }
  return <g clipPath={`url(#${clipId})`}>{rects}</g>;
}

/**
 * Cabecera SVG arquitectónica de la Ventana de Campeones (Aleta del Tiburón)
 * en el Gran Malecón del Río Magdalena (A2).
 */
export function AletaTiburonBannerSvg({ compact = false }) {
  const rawId = useId();
  const uid = `rq-aleta-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      viewBox="0 0 420 96"
      preserveAspectRatio="xMidYMid slice"
      width="100%"
      height={compact ? 64 : 76}
      role="img"
      aria-label="Ventana de Campeones Aleta del Tiburón en el Gran Malecón del Río Magdalena"
      style={{ display: 'block' }}
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--bg-surface)" />
          <stop offset="55%" stopColor="color-mix(in srgb, var(--caribe) 14%, var(--bg-surface))" />
          <stop offset="100%" stopColor="color-mix(in srgb, var(--brand) 12%, var(--bg-surface))" />
        </linearGradient>
        <linearGradient id={`${uid}-fin-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="44%" stopColor="#E11D48" />
          <stop offset="48%" stopColor="#F8FAFC" />
          <stop offset="58%" stopColor="#F8FAFC" />
          <stop offset="62%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <clipPath id={`${uid}-fin-clip`}>
          <path d="M 278 73 C 283 41, 297 19, 326 9 C 314 31, 315 53, 322 73 Z" />
        </clipPath>
        <linearGradient id={`${uid}-sweep`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Cielo editorial sutil */}
      <rect width="420" height="96" fill={`url(#${uid}-sky)`} />

      {/* Silueta Isla Salamanca / orilla oriental */}
      <path
        d="M 0 74 Q 70 67 145 72 T 290 71 T 420 68 L 420 78 L 0 78 Z"
        fill="var(--mangle)"
        fillOpacity="0.14"
      />

      {/* Sol suave sobre el río */}
      <circle cx="308" cy="40" r="28" fill="var(--brand)" fillOpacity="0.12" />

      {/* Baranda y paseo del Gran Malecón */}
      <rect x="0" y="72" width="420" height="5" fill="var(--bg-card)" stroke="var(--border-color)" strokeWidth="0.8" />
      <line x1="20" y1="67" x2="255" y2="67" stroke="var(--border-color)" strokeWidth="1" />
      {[36, 86, 136, 186, 236].map((x) => (
        <g key={x}>
          <line x1={x} y1="67" x2={x} y2="72" stroke="var(--text-muted)" strokeOpacity="0.55" strokeWidth="1" />
          <line x1={x} y1="53" x2={x} y2="67" stroke="var(--text-muted)" strokeOpacity="0.45" strokeWidth="1.2" />
          <circle cx={x} cy="52" r="1.8" fill="var(--brand)" fillOpacity="0.85" />
        </g>
      ))}

      {/* Pedestal escalonado de la Ventana de Campeones */}
      <polygon points="262,73 338,73 333,67 267,67" fill="var(--plate-bg)" stroke="var(--brand)" strokeOpacity="0.5" strokeWidth="0.8" />
      <rect x="272" y="70" width="56" height="2" rx="1" fill="var(--brand)" fillOpacity="0.8" />

      {/* Sombra / profundidad estructural 3D de la Aleta */}
      <path
        d="M 326 9 C 320 30, 320 52, 326 71 L 322 73 C 315 53, 314 31, 326 9 Z"
        fill="#0F172A"
        fillOpacity="0.55"
      />

      {/* Cuerpo principal curvo de la Aleta del Tiburón */}
      <path
        d="M 278 73 C 283 41, 297 19, 326 9 C 314 31, 315 53, 322 73 Z"
        fill={`url(#${uid}-fin-glass)`}
        stroke="var(--border-color)"
        strokeWidth="1"
      />

      {/* Costillas metálicas internas de los paneles de vidrio + barrido LED */}
      <g clipPath={`url(#${uid}-fin-clip)`}>
        {[22, 32, 42, 52, 62].map((y) => (
          <line key={y} x1="274" y1={y} x2="332" y2={y - 3} stroke="#0F172A" strokeOpacity="0.28" strokeWidth="1.1" />
        ))}
        <path
          d="M 296 14 Q 299 42 301 73"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.32"
          strokeWidth="1.1"
        />
        <rect x="250" y="6" width="22" height="72" transform="skewX(-16)" fill={`url(#${uid}-sweep)`}>
          <animateTransform
            attributeName="transform"
            type="translate"
            additive="sum"
            values="-20 0; 110 0; 110 0"
            dur="4.2s"
            repeatCount="indefinite"
          />
        </rect>
      </g>

      {/* Borde dorsal iluminado */}
      <path
        d="M 278 73 C 283 41, 297 19, 326 9"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.65"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Río Magdalena con olas continuas */}
      <rect x="0" y="77" width="420" height="19" fill="var(--caribe)" fillOpacity="0.16" />
      <g className="rq-wave-drift" fill="none" stroke="var(--caribe)" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.7">
        <path d="M 0 83 Q 10 79 20 83 T 40 83 T 60 83 T 80 83 T 100 83 T 120 83 T 140 83 T 160 83 T 180 83 T 200 83 T 220 83 T 240 83 T 260 83 T 280 83 T 300 83 T 320 83 T 340 83 T 360 83 T 380 83 T 400 83 T 420 83 T 440 83 T 460 83" />
        <path
          d="M -12 90 Q -2 87 8 90 T 28 90 T 48 90 T 68 90 T 88 90 T 108 90 T 128 90 T 148 90 T 168 90 T 188 90 T 208 90 T 228 90 T 248 90 T 268 90 T 288 90 T 308 90 T 328 90 T 348 90 T 368 90 T 388 90 T 408 90 T 428 90 T 448 90"
          strokeOpacity="0.45"
        />
      </g>

      {/* Etiqueta editorial limpia a la izquierda */}
      <g transform="translate(14, 18)">
        <rect x="0" y="0" width="8" height="8" rx="2" fill="var(--brand)" />
        <text
          x="13"
          y="7"
          fontFamily="var(--font-mono)"
          fontSize="8.5"
          fontWeight="700"
          fill="var(--fare-fg)"
          letterSpacing="0.08em"
        >
          GRAN MALECÓN · RÍO MAGDALENA
        </text>
        <text
          x="0"
          y="25"
          fontFamily="var(--font-display)"
          fontSize="13.5"
          fontWeight="800"
          fill="var(--text-primary)"
        >
          Red Ciudadana de Barranquilla
        </text>
        <text
          x="0"
          y="39"
          fontFamily="var(--font-ui)"
          fontSize="9.5"
          fill="var(--text-secondary)"
        >
          Reportes de rutas, desvíos y ranking Quilla XP
        </text>
      </g>
    </svg>
  );
}

/**
 * Banners SVG detallados y arquitectónicamente fieles de Barranquilla (P3)
 * para tarjetas públicas ("Passport Quilla") y vista previa de perfil.
 */
export function ProfileBannerSvg({ bannerId = 'none', height = 84 }) {
  const rawId = useId();
  const uid = `rq-banner-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (!bannerId || bannerId === 'none') {
    return (
      <div
        style={{
          height: Math.max(48, Math.round(height * 0.68)),
          width: '100%',
          background: 'linear-gradient(135deg, color-mix(in srgb, var(--brand) 14%, var(--bg-surface)) 0%, var(--bg-surface) 100%)',
          borderBottom: '1px solid var(--border-color)',
        }}
      />
    );
  }

  return (
    <div style={{ position: 'relative', height, width: '100%', overflow: 'hidden', background: 'var(--bg-surface)' }}>
      {bannerId === 'ventana' && (
        <svg viewBox="0 0 400 96" preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="58%" stopColor="#31102F" />
              <stop offset="100%" stopColor="#7C2D12" />
            </linearGradient>
            <clipPath id={`${uid}-back-clip`}>
              <polygon points="304,22 332,6 326,86 304,86" />
            </clipPath>
            <clipPath id={`${uid}-front-clip`}>
              <path
                fillRule="evenodd"
                d="M 270 19 L 308 23 L 300 86 L 280 86 Z M 281 28 L 297 29 L 295 49 L 282 48 Z"
              />
            </clipPath>
            <clipPath id={`${uid}-both`}>
              <polygon points="304,22 332,6 326,86 304,86" />
              <path
                fillRule="evenodd"
                d="M 270 19 L 308 23 L 300 86 L 280 86 Z M 281 28 L 297 29 L 295 49 L 282 48 Z"
              />
            </clipPath>
            <linearGradient id={`${uid}-sweep`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.68" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="400" height="96" fill={`url(#${uid}-sky)`} />
          {/* Horizonte urbano distante */}
          <path d="M 0 82 L 42 82 L 42 68 L 62 68 L 62 76 L 105 76 L 105 64 L 122 64 L 122 82 L 400 82 L 400 96 L 0 96 Z" fill="#090D16" fillOpacity="0.55" />
          {/* Resplandor detrás del monumento */}
          <circle cx="301" cy="48" r="42" fill="#FFC21A" fillOpacity="0.14" className="rq-window-glow" />
          {/* Terrazas concéntricas de la glorieta Vía 40 */}
          <ellipse cx="302" cy="86" rx="68" ry="11" fill="#1F9D6B" fillOpacity="0.28" stroke="#34D399" strokeOpacity="0.4" strokeWidth="1" />
          <ellipse cx="302" cy="86" rx="46" ry="7" fill="#0F172A" fillOpacity="0.5" stroke="#FFC21A" strokeOpacity="0.35" strokeWidth="0.9" />
          {/* Espesor 3D torre trasera */}
          <polygon points="332,6 337,9 330,86 326,86" fill="#0F172A" fillOpacity="0.82" />
          <BannerMosaic cols={3} rows={12} x0={303} y0={6} w={30} h={80} palette={VENTANA_BACK_MOSAIC} clipId={`${uid}-back-clip`} />
          {/* Espesor 3D torre frontal + paredes interiores de la ventana */}
          <polygon points="308,23 312,25 304,86 300,86" fill="#7F1D1D" fillOpacity="0.72" />
          <polygon points="281,28 297,29 294,33 283,32" fill="#94A3B8" />
          <polygon points="281,28 283,32 284,46 282,48" fill="#E2E8F0" />
          <polygon points="297,29 295,49 293,46 294,33" fill="#64748B" />
          <BannerMosaic cols={4} rows={12} x0={270} y0={19} w={38} h={67} palette={VENTANA_FRONT_MOSAIC} clipId={`${uid}-front-clip`} />
          {/* Contornos arquitectónicos */}
          <polygon points="304,22 332,6 326,86 304,86" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="0.8" />
          <path fillRule="evenodd" d="M 270 19 L 308 23 L 300 86 L 280 86 Z M 281 28 L 297 29 L 295 49 L 282 48 Z" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" />
          {/* Barrido LED Tecnoglass */}
          <g clipPath={`url(#${uid}-both)`}>
            <polygon points="245,10 285,10 355,95 315,95" fill={`url(#${uid}-sweep)`} className="rq-led-sweep" />
          </g>
          {/* Vía 40 curva frontal */}
          <path d="M 0 90 Q 145 78 260 91 T 400 85" fill="none" stroke="#FFC21A" strokeOpacity="0.6" strokeWidth="1.6" className="rq-route-dash" />
        </svg>
      )}

      {bannerId === 'malecon' && (
        <svg viewBox="0 0 400 96" preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="52%" stopColor="#075985" />
              <stop offset="100%" stopColor="#0D9488" />
            </linearGradient>
            <linearGradient id={`${uid}-river`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284C7" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0.9" />
            </linearGradient>
          </defs>
          <rect width="400" height="96" fill={`url(#${uid}-sky)`} />
          {/* Sol dorado caribeño */}
          <circle cx="332" cy="27" r="15" fill="#FFC21A" fillOpacity="0.92" />
          <circle cx="332" cy="27" r="24" fill="#FFC21A" fillOpacity="0.18" />
          {/* Cubierta ondulada Puerta de Oro al fondo */}
          <path d="M 190 56 Q 218 42 246 53 Q 266 59 282 54 L 282 62 L 190 62 Z" fill="#E2E8F0" fillOpacity="0.22" stroke="#F8FAFC" strokeOpacity="0.35" strokeWidth="0.9" />
          {/* Orilla verde Isla Salamanca */}
          <path d="M 0 60 Q 110 54 220 59 T 400 56 L 400 63 L 0 63 Z" fill="#1F9D6B" fillOpacity="0.28" />
          {/* Paseo peatonal y baranda del Malecón */}
          <rect x="0" y="61" width="400" height="6" fill="#1E293B" />
          <line x1="0" y1="57" x2="400" y2="57" stroke="#CBD5E1" strokeOpacity="0.55" strokeWidth="1" />
          {/* Faroles modernos inclinados + palmeras del Malecón */}
          {[70, 150, 230, 310, 372].map((x) => (
            <g key={x}>
              <path d={`M ${x} 61 L ${x + 3} 41 L ${x + 9} 39`} fill="none" stroke="#E2E8F0" strokeOpacity="0.7" strokeWidth="1.2" />
              <circle cx={x + 9} cy="39" r="2" fill="#FFC21A" />
              <circle cx={x + 9} cy="39" r="5.5" fill="#FFC21A" fillOpacity="0.22" />
            </g>
          ))}
          {/* Palmeras silueteando en el sector derecho */}
          {[268, 355].map((px) => (
            <g key={px} stroke="#0F172A" strokeOpacity="0.65" fill="none">
              <path d={`M ${px} 61 Q ${px - 2} 44 ${px + 3} 32`} strokeWidth="2" />
              <path d={`M ${px + 3} 32 Q ${px - 7} 27 ${px - 12} 33`} strokeWidth="1.4" />
              <path d={`M ${px + 3} 32 Q ${px + 11} 26 ${px + 16} 33`} strokeWidth="1.4" />
              <path d={`M ${px + 3} 32 Q ${px + 3} 22 ${px + 10} 23`} strokeWidth="1.3" />
            </g>
          ))}
          {/* Río Magdalena y reflejo solar */}
          <rect x="0" y="67" width="400" height="29" fill={`url(#${uid}-river)`} />
          <ellipse cx="332" cy="78" rx="18" ry="2.2" fill="#FFC21A" fillOpacity="0.35" />
          <ellipse cx="332" cy="84" rx="12" ry="1.6" fill="#FFC21A" fillOpacity="0.25" />
          <g className="rq-wave-drift" fill="none" stroke="#38BDF8" strokeOpacity="0.5" strokeWidth="1.4" strokeLinecap="round">
            <path d="M 0 75 Q 10 72 20 75 T 40 75 T 60 75 T 80 75 T 100 75 T 120 75 T 140 75 T 160 75 T 180 75 T 200 75 T 220 75 T 240 75 T 260 75 T 280 75 T 300 75 T 320 75 T 340 75 T 360 75 T 380 75 T 400 75 T 420 75 T 440 75" />
            <path d="M -14 86 Q -4 83 6 86 T 26 86 T 46 86 T 66 86 T 86 86 T 106 86 T 126 86 T 146 86 T 166 86 T 186 86 T 206 86 T 226 86 T 246 86 T 266 86 T 286 86 T 306 86 T 326 86 T 346 86 T 366 86 T 386 86 T 406 86 T 426 86" strokeOpacity="0.35" />
          </g>
        </svg>
      )}

      {bannerId === 'pumarejo' && (
        <svg viewBox="0 0 400 96" preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="56%" stopColor="#1E3A8A" />
              <stop offset="100%" stopColor="#9A3412" />
            </linearGradient>
          </defs>
          <rect width="400" height="96" fill={`url(#${uid}-sky)`} />
          {/* Manglares orientales del Parque Isla Salamanca */}
          <path d="M 0 70 Q 95 64 200 68 T 400 65 L 400 74 L 0 74 Z" fill="#15803D" fillOpacity="0.28" />
          {/* Río Magdalena */}
          <rect x="0" y="72" width="400" height="24" fill="#0369A1" fillOpacity="0.48" />
          <g className="rq-wave-drift" fill="none" stroke="#7DD3FC" strokeOpacity="0.4" strokeWidth="1.2">
            <path d="M 0 80 Q 10 78 20 80 T 40 80 T 60 80 T 80 80 T 100 80 T 120 80 T 140 80 T 160 80 T 180 80 T 200 80 T 220 80 T 240 80 T 260 80 T 280 80 T 300 80 T 320 80 T 340 80 T 360 80 T 380 80 T 400 80 T 420 80 T 440 80" />
          </g>

          {/* Pilas submarinas de soporte en el río */}
          {[58, 132, 224, 326, 376].map((x) => (
            <rect key={x} x={x - 3} y="59" width="6" height="20" fill="#CBD5E1" fillOpacity="0.72" />
          ))}

          {/* Abanico de tirantes atirantados (Pilono izquierdo cx=224, Pilono derecho cx=326) */}
          <g stroke="#F8FAFC" strokeOpacity="0.62" strokeWidth="0.75">
            {[154, 168, 182, 196, 210, 240, 254, 268, 275].map((tx) => (
              <line key={`l-${tx}`} x1="224" y1="15" x2={tx} y2="57" />
            ))}
            {[275, 286, 298, 312, 340, 354, 368, 382, 394].map((tx) => (
              <line key={`r-${tx}`} x1="326" y1="15" x2={tx} y2="57" />
            ))}
          </g>

          {/* Dos pilonos centrales en diamante / Y invertida del Nuevo Puente Pumarejo */}
          {[224, 326].map((px) => (
            <g key={px}>
              <path
                d={`M ${px} 10 L ${px - 6} 44 L ${px - 4} 78 M ${px} 10 L ${px + 6} 44 L ${px + 4} 78`}
                fill="none"
                stroke="#F8FAFC"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              {/* Travesaños del pilono */}
              <line x1={px - 5} y1="36" x2={px + 5} y2="36" stroke="#F8FAFC" strokeWidth="1.8" />
              <line x1={px - 5} y1="57" x2={px + 5} y2="57" stroke="#F8FAFC" strokeWidth="2.2" />
              {/* Baliza roja aérea en la cima */}
              <circle cx={px} cy="9" r="1.8" fill="#E5484D" />
            </g>
          ))}

          {/* Tablero vial principal con pendiente suave hacia el vano central */}
          <path d="M 0 64 Q 140 58 275 56 Q 345 56 400 61" fill="none" stroke="#F8FAFC" strokeWidth="3.2" />
          <path d="M 0 64 Q 140 58 275 56 Q 345 56 400 61" fill="none" stroke="#FFC21A" strokeWidth="1" strokeDasharray="5 5" strokeOpacity="0.85" />
          {/* Luminarias del tablero */}
          {[176, 204, 248, 275, 302, 352].map((lx) => (
            <circle key={lx} cx={lx} cy="54.5" r="1.2" fill="#FFC21A" />
          ))}
        </svg>
      )}

      {bannerId === 'aleta' && (
        <svg viewBox="0 0 400 96" preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#14181E" />
              <stop offset="52%" stopColor="#450A0A" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>
            <linearGradient id={`${uid}-fin`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#DC2626" />
              <stop offset="44%" stopColor="#E11D48" />
              <stop offset="48%" stopColor="#F8FAFC" />
              <stop offset="58%" stopColor="#F8FAFC" />
              <stop offset="62%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
            <clipPath id={`${uid}-clip`}>
              <path d="M 276 74 C 282 40, 297 16, 329 6 C 316 30, 317 53, 324 74 Z" />
            </clipPath>
            <linearGradient id={`${uid}-sweep`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="400" height="96" fill={`url(#${uid}-sky)`} />
          <circle cx="312" cy="40" r="30" fill="#FFC21A" fillOpacity="0.16" />
          {/* Plaza Gran Malecón */}
          <rect x="0" y="74" width="400" height="5" fill="#1E293B" />
          <polygon points="262,74 342,74 336,68 268,68" fill="#0F172A" stroke="#FFC21A" strokeOpacity="0.55" strokeWidth="0.9" />
          <rect x="275" y="71" width="54" height="2" rx="1" fill="#FFC21A" />
          {/* Sombra 3D dorsal */}
          <path d="M 329 6 C 322 29, 322 52, 328 72 L 324 74 C 317 53, 316 30, 329 6 Z" fill="#020617" fillOpacity="0.65" />
          {/* Aleta */}
          <path d="M 276 74 C 282 40, 297 16, 329 6 C 316 30, 317 53, 324 74 Z" fill={`url(#${uid}-fin)`} stroke="rgba(255,255,255,0.35)" strokeWidth="0.9" />
          <g clipPath={`url(#${uid}-clip)`}>
            {[20, 31, 42, 53, 64].map((y) => (
              <line key={y} x1="270" y1={y} x2="334" y2={y - 3} stroke="#0F172A" strokeOpacity="0.28" strokeWidth="1.1" />
            ))}
            <rect x="252" y="4" width="22" height="74" transform="skewX(-16)" fill={`url(#${uid}-sweep)`}>
              <animateTransform attributeName="transform" type="translate" additive="sum" values="-20 0; 110 0; 110 0" dur="3.8s" repeatCount="indefinite" />
            </rect>
          </g>
          {/* Agua del Magdalena */}
          <rect x="0" y="79" width="400" height="17" fill="#0284C7" fillOpacity="0.34" />
          <g className="rq-wave-drift" fill="none" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="1.3">
            <path d="M 0 85 Q 10 82 20 85 T 40 85 T 60 85 T 80 85 T 100 85 T 120 85 T 140 85 T 160 85 T 180 85 T 200 85 T 220 85 T 240 85 T 260 85 T 280 85 T 300 85 T 320 85 T 340 85 T 360 85 T 380 85 T 400 85 T 420 85 T 440 85" />
          </g>
        </svg>
      )}

      {bannerId === 'carnaval' && (
        <svg viewBox="0 0 400 96" preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="0.8">
              <stop offset="0%" stopColor="#1E1418" />
              <stop offset="48%" stopColor="#7F1D1D" />
              <stop offset="80%" stopColor="#B45309" />
              <stop offset="100%" stopColor="#065F46" />
            </linearGradient>
          </defs>
          <rect width="400" height="96" fill={`url(#${uid}-bg)`} />
          {/* Franjas sutiles de bandera barranquillera */}
          <path d="M 205 0 L 400 0 L 400 96 L 160 96 Z" fill="#000000" fillOpacity="0.16" />
          {/* Silueta geométrica estilizada de Marimonda */}
          <g transform="translate(328, 48)">
            {/* Orejas grandes características */}
            <ellipse cx="-24" cy="-6" rx="11" ry="18" fill="#1F9D6B" stroke="#FFC21A" strokeWidth="1.4" />
            <ellipse cx="24" cy="-6" rx="11" ry="18" fill="#1F9D6B" stroke="#FFC21A" strokeWidth="1.4" />
            {/* Capucha roja */}
            <path d="M -18 22 C -20 -26, 20 -26, 18 22 Z" fill="#E5484D" stroke="#FFC21A" strokeWidth="1.4" />
            {/* Ojos grandes con aros */}
            <circle cx="-7" cy="-9" r="5.5" fill="#FFC21A" />
            <circle cx="7" cy="-9" r="5.5" fill="#FFC21A" />
            <circle cx="-7" cy="-9" r="2.2" fill="#14171C" />
            <circle cx="7" cy="-9" r="2.2" fill="#14171C" />
            {/* Nariz tubular característica */}
            <rect x="-4.5" y="-4" width="9" height="19" rx="4.5" fill="#3B8BF0" stroke="#FFC21A" strokeWidth="1.2" />
            {/* Corbata / cuello */}
            <polygon points="-12,22 12,22 0,32" fill="#FFC21A" />
          </g>
          {/* Flor de Cayena decorativa */}
          <g transform="translate(262, 52)">
            {[0, 72, 144, 216, 288].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-10"
                rx="6.5"
                ry="10"
                fill="#FB7185"
                fillOpacity="0.88"
                transform={`rotate(${deg})`}
              />
            ))}
            <circle cx="0" cy="0" r="3.5" fill="#FFC21A" />
          </g>
          {/* Serpentina y puntos festivos suaves */}
          <circle cx="235" cy="22" r="3.2" fill="#FFC21A" className="rq-confetti-spark" />
          <circle cx="288" cy="18" r="2.6" fill="#38BDF8" className="rq-confetti-spark" style={{ animationDelay: '0.5s' }} />
          <circle cx="372" cy="24" r="3" fill="#34D399" className="rq-confetti-spark" style={{ animationDelay: '1s' }} />
        </svg>
      )}

      {bannerId === 'rutas' && (
        <svg viewBox="0 0 400 96" preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
          <rect width="400" height="96" fill="#0D131C" />
          {/* Rejilla cartográfica */}
          <g stroke="#1E293B" strokeWidth="1">
            {[20, 44, 68].map((y) => <line key={y} x1="0" y1={y} x2="400" y2={y} />)}
            {[60, 130, 200, 270, 340].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="96" />)}
          </g>
          {/* Etiquetas viales de Barranquilla */}
          <g fontFamily="var(--font-mono)" fontSize="6.5" fill="#64748B" fontWeight="700">
            <text x="136" y="15">CLL 72</text>
            <text x="276" y="15">VÍA 40</text>
            <text x="206" y="88">CRA 46</text>
          </g>
          {/* Curva del Río Magdalena al borde derecho */}
          <path d="M 366 0 Q 348 48 378 96 L 400 96 L 400 0 Z" fill="#0284C7" fillOpacity="0.24" />
          {/* Troncal Transmetro + Corredor Bus */}
          <path d="M 40 74 C 120 70, 180 28, 255 34 S 332 62, 370 26" fill="none" stroke="#1E293B" strokeWidth="6" strokeLinecap="round" />
          <path d="M 40 74 C 120 70, 180 28, 255 34 S 332 62, 370 26" fill="none" stroke="#FFC21A" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="255" cy="34" r="4" fill="#1F9D6B" stroke="#0D131C" strokeWidth="1.5" />
          <circle cx="370" cy="26" r="4" fill="#E5484D" stroke="#0D131C" strokeWidth="1.5" />
          <g>
            <rect x="-8" y="-4.5" width="16" height="9" rx="2.5" fill="#FFC21A" stroke="#14171C" strokeWidth="1.2" />
            <rect x="2" y="-3" width="4" height="6" rx="1" fill="#3B8BF0" />
            <animateMotion dur="3.6s" repeatCount="indefinite" rotate="auto" path="M 40 74 C 120 70, 180 28, 255 34 S 332 62, 370 26" />
          </g>
        </svg>
      )}

      {/* Degradado suave inferior para integrar avatar y texto sin pérdida de contraste */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(180deg, rgba(13, 16, 20, 0.08) 0%, rgba(13, 16, 20, 0.14) 55%, rgba(13, 16, 20, 0.56) 100%)',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}

/**
 * Mini-recorrido SVG animado para RouteResultBar (A3):
 * Muestra de forma compacta y precisa el tramo a pie, bus(es) y llegada al destino.
 */
export function MiniRouteJourneySvg({
  routeColor = '#FFC21A',
  isTransfer = false,
  secondRouteColor = '#8B7CF6',
  walk1Label = 'Sube',
  walk2Label = 'Baja',
  compact = false,
}) {
  if (compact) {
    const compactPath = isTransfer ? 'M 52 10 L 118 10' : 'M 52 10 L 208 10';
    return (
      <svg
        viewBox="0 0 260 20"
        width="100%"
        height="20"
        role="img"
        aria-label="Animación de recorrido desde origen hasta destino"
        style={{ display: 'block', marginBottom: 4 }}
      >
        {/* Tramo inicial a pie */}
        <line
          x1="12"
          y1="10"
          x2="52"
          y2="10"
          stroke="var(--caribe)"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="rq-route-dash"
        />

        {isTransfer ? (
          <>
            <line x1="52" y1="10" x2="118" y2="10" stroke={routeColor} strokeWidth="3" strokeLinecap="round" />
            <line
              x1="118"
              y1="10"
              x2="142"
              y2="10"
              stroke="var(--brand)"
              strokeWidth="2"
              strokeLinecap="round"
              className="rq-route-dash"
            />
            <line x1="142" y1="10" x2="208" y2="10" stroke={secondRouteColor} strokeWidth="3" strokeLinecap="round" />
            <circle cx="130" cy="10" r="3" fill="var(--brand)" stroke="var(--bg-card)" strokeWidth="1.1" />
          </>
        ) : (
          <line x1="52" y1="10" x2="208" y2="10" stroke={routeColor} strokeWidth="3.2" strokeLinecap="round" />
        )}

        {/* Tramo final a pie */}
        <line
          x1="208"
          y1="10"
          x2="248"
          y2="10"
          stroke="var(--mangle)"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="rq-route-dash"
        />

        {/* Puntos clave */}
        <circle cx="12" cy="10" r="3.6" fill="var(--mangle)" stroke="var(--bg-card)" strokeWidth="1.2" />
        <circle cx="52" cy="10" r="3.1" fill={routeColor} stroke="var(--bg-card)" strokeWidth="1.1" />
        <circle cx="208" cy="10" r="3.1" fill={isTransfer ? secondRouteColor : routeColor} stroke="var(--bg-card)" strokeWidth="1.1" />
        <circle cx="248" cy="10" r="6" fill="var(--carnaval)" fillOpacity="0.22">
          <animate attributeName="r" values="4.2;7.2;4.2" dur="1.9s" repeatCount="indefinite" />
        </circle>
        <circle cx="248" cy="10" r="3.6" fill="var(--carnaval)" stroke="var(--bg-card)" strokeWidth="1.2" />

        {/* Mini bus recorriendo el tramo */}
        <g>
          <rect x="-8" y="-4.2" width="16" height="8.4" rx="2.4" fill={routeColor} stroke="var(--plate-bg)" strokeWidth="1.1" />
          <rect x="-5.5" y="-2.2" width="7" height="4.4" rx="0.9" fill="var(--plate-bg)" />
          <rect x="2.2" y="-2.4" width="3.6" height="4.8" rx="0.8" fill="var(--caribe)" />
          <animateMotion dur="2.6s" repeatCount="indefinite" path={compactPath} />
        </g>

        {isTransfer && (
          <g>
            <rect x="-7" y="-3.8" width="14" height="7.6" rx="2.2" fill={secondRouteColor} stroke="var(--plate-bg)" strokeWidth="1.1" />
            <rect x="1.8" y="-2.2" width="3" height="4.4" rx="0.7" fill="#FFFFFF" fillOpacity="0.85" />
            <animateMotion dur="2.6s" begin="1.1s" repeatCount="indefinite" path="M 142 10 L 208 10" />
          </g>
        )}
      </svg>
    );
  }

  const path = isTransfer ? 'M 64 17 L 136 17' : 'M 64 17 L 236 17';

  return (
    <div
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-color)',
        borderRadius: 10,
        padding: '4px 8px',
        marginBottom: 8,
      }}
    >
      <svg
        viewBox="0 0 300 34"
        width="100%"
        height="34"
        role="img"
        aria-label="Animación de recorrido desde origen hasta destino"
        style={{ display: 'block' }}
      >
        {/* Tramo inicial a pie */}
        <line
          x1="20"
          y1="17"
          x2="64"
          y2="17"
          stroke="var(--caribe)"
          strokeWidth="2.4"
          strokeLinecap="round"
          className="rq-route-dash"
        />

        {isTransfer ? (
          <>
            <line x1="64" y1="17" x2="136" y2="17" stroke={routeColor} strokeWidth="3.2" strokeLinecap="round" />
            <line
              x1="136"
              y1="17"
              x2="164"
              y2="17"
              stroke="var(--brand)"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="rq-route-dash"
            />
            <line x1="164" y1="17" x2="236" y2="17" stroke={secondRouteColor} strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="150" cy="17" r="3.5" fill="var(--brand)" stroke="var(--bg-card)" strokeWidth="1.2" />
          </>
        ) : (
          <line x1="64" y1="17" x2="236" y2="17" stroke={routeColor} strokeWidth="3.4" strokeLinecap="round" />
        )}

        {/* Tramo final a pie */}
        <line
          x1="236"
          y1="17"
          x2="280"
          y2="17"
          stroke="var(--mangle)"
          strokeWidth="2.4"
          strokeLinecap="round"
          className="rq-route-dash"
        />

        {/* Puntos clave */}
        <circle cx="20" cy="17" r="4.2" fill="var(--mangle)" stroke="var(--bg-card)" strokeWidth="1.4" />
        <circle cx="64" cy="17" r="3.6" fill={routeColor} stroke="var(--bg-card)" strokeWidth="1.3" />
        <circle cx="236" cy="17" r="3.6" fill={isTransfer ? secondRouteColor : routeColor} stroke="var(--bg-card)" strokeWidth="1.3" />
        <circle cx="280" cy="17" r="7" fill="var(--carnaval)" fillOpacity="0.22">
          <animate attributeName="r" values="5;8.5;5" dur="1.9s" repeatCount="indefinite" />
        </circle>
        <circle cx="280" cy="17" r="4.2" fill="var(--carnaval)" stroke="var(--bg-card)" strokeWidth="1.4" />

        {/* Mini bus detallado recorriendo el tramo */}
        <g>
          <rect x="-9" y="-5" width="18" height="10" rx="2.8" fill={routeColor} stroke="var(--plate-bg)" strokeWidth="1.3" />
          <rect x="-6.5" y="-2.8" width="8" height="5.6" rx="1" fill="var(--plate-bg)" />
          <rect x="2.5" y="-3" width="4.2" height="6" rx="1" fill="var(--caribe)" />
          <animateMotion dur="2.6s" repeatCount="indefinite" path={path} />
        </g>

        {isTransfer && (
          <g>
            <rect x="-8" y="-4.5" width="16" height="9" rx="2.5" fill={secondRouteColor} stroke="var(--plate-bg)" strokeWidth="1.2" />
            <rect x="2" y="-2.8" width="3.5" height="5.6" rx="0.8" fill="#FFFFFF" fillOpacity="0.85" />
            <animateMotion dur="2.6s" begin="1.1s" repeatCount="indefinite" path="M 164 17 L 236 17" />
          </g>
        )}

        {/* Etiquetas compactas */}
        <text x="20" y="31" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="6.5" fontWeight="700" fill="var(--text-muted)">
          TÚ
        </text>
        <text x="64" y="31" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="6.5" fontWeight="700" fill="var(--fare-fg)">
          {walk1Label.toUpperCase()}
        </text>
        <text x="236" y="31" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="6.5" fontWeight="700" fill="var(--fare-fg)">
          {walk2Label.toUpperCase()}
        </text>
        <text x="280" y="31" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="6.5" fontWeight="700" fill="var(--carnaval)">
          META
        </text>
      </svg>
    </div>
  );
}

/**
 * Ilustración SVG de Paradero Caribeño para estados vacíos (A4).
 */
export function ParaderoEmptySvg({ title = 'Sin novedades por aquí', subtitle = '' }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-4 px-3">
      <svg
        viewBox="0 0 240 78"
        width="210"
        height="68"
        role="img"
        aria-label={title}
        style={{ display: 'block', marginBottom: 6 }}
      >
        {/* Suelo de andén */}
        <line x1="22" y1="64" x2="218" y2="64" stroke="var(--border-color)" strokeWidth="2.2" strokeLinecap="round" />

        {/* Estructura del paradero cubierto */}
        <line x1="76" y1="24" x2="76" y2="64" stroke="var(--text-muted)" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="142" y1="24" x2="142" y2="64" stroke="var(--text-muted)" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="64" y="16" width="90" height="9" rx="3" fill="var(--plate-bg)" stroke="var(--brand)" strokeWidth="1.4" />
        <line x1="74" y1="20.5" x2="144" y2="20.5" stroke="var(--brand)" strokeOpacity="0.6" strokeWidth="1.2" strokeLinecap="round" />

        {/* Banca del paradero */}
        <rect x="86" y="49" width="46" height="5" rx="2" fill="var(--caribe)" fillOpacity="0.85" />
        <line x1="92" y1="54" x2="92" y2="64" stroke="var(--text-muted)" strokeWidth="1.8" />
        <line x1="126" y1="54" x2="126" y2="64" stroke="var(--text-muted)" strokeWidth="1.8" />

        {/* Poste y letrero LED de parada */}
        <line x1="178" y1="36" x2="178" y2="64" stroke="var(--text-muted)" strokeWidth="2.2" />
        <g className="rq-blink-sign">
          <rect x="160" y="18" width="36" height="18" rx="4.5" fill="var(--plate-bg)" stroke="var(--mangle)" strokeWidth="1.4" />
          <text
            x="178"
            y="30"
            textAnchor="middle"
            fontFamily="var(--font-mono)"
            fontSize="8.5"
            fontWeight="800"
            fill="var(--plate-fg)"
          >
            BUS
          </text>
        </g>

        {/* Palmera minimalista detrás */}
        <path d="M 46 64 Q 44 45 48 30" fill="none" stroke="var(--mangle)" strokeOpacity="0.55" strokeWidth="2" />
        <path d="M 48 30 Q 38 25 32 32 M 48 30 Q 56 24 62 31 M 48 30 Q 48 19 54 20" fill="none" stroke="var(--mangle)" strokeOpacity="0.65" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <p className="text-[12.5px] font-semibold m-0" style={{ color: 'var(--text-secondary)' }}>
        {title}
      </p>
      {subtitle && (
        <p className="text-[11px] m-0 mt-1" style={{ color: 'var(--text-muted)' }}>
          {subtitle}
        </p>
      )}
    </div>
  );
}

/**
 * Escena SVG del Bus Solidario RutaQuilla con corazón pulsante (A5).
 */
export function BusSolidarioSvg() {
  return (
    <svg
      viewBox="0 0 180 68"
      width="156"
      height="58"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {/* Calzada */}
      <line x1="16" y1="56" x2="164" y2="56" stroke="var(--border-color)" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="34" y1="60" x2="138" y2="60" stroke="var(--brand)" strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="5 5" />

      {/* Bus urbano RutaQuilla con suspensión suave */}
      <g className="rq-float-bus">
        <rect x="34" y="21" width="76" height="30" rx="6.5" fill="var(--brand)" stroke="var(--plate-bg)" strokeWidth="2" />
        <rect x="40" y="27" width="14" height="11" rx="2" fill="var(--plate-bg)" />
        <rect x="57" y="27" width="14" height="11" rx="2" fill="var(--plate-bg)" />
        <rect x="74" y="27" width="14" height="11" rx="2" fill="var(--plate-bg)" />
        {/* Parabrisas frontal */}
        <path d="M 92 26 L 105 28 Q 108 33 105 40 L 92 40 Z" fill="var(--caribe)" stroke="var(--plate-bg)" strokeWidth="1" />
        {/* Ruteador frontal */}
        <rect x="94" y="22.5" width="9" height="3" rx="1" fill="var(--plate-bg)" />
        {/* Franja inferior */}
        <rect x="36" y="42" width="72" height="3" rx="1" fill="var(--plate-bg)" fillOpacity="0.85" />
        {/* Ruedas */}
        <circle cx="52" cy="51.5" r="5.5" fill="var(--plate-bg)" stroke="var(--bg-card)" strokeWidth="1.6" />
        <circle cx="52" cy="51.5" r="2" fill="var(--text-muted)" />
        <circle cx="92" cy="51.5" r="5.5" fill="var(--plate-bg)" stroke="var(--bg-card)" strokeWidth="1.6" />
        <circle cx="92" cy="51.5" r="2" fill="var(--text-muted)" />
      </g>

      {/* Corazón solidario Carnaval (transform externo separado de la animación CSS scale) */}
      <g transform="translate(135, 22)">
        <g className="rq-heart-beat">
          <circle cx="0" cy="7" r="14" fill="var(--carnaval)" fillOpacity="0.16" />
          <path
            d="M 0 4.5 C 0 -2.5 -10 -2.5 -10 4.5 C -10 10.5 0 16 0 16 C 0 16 10 10.5 10 4.5 C 10 -2.5 0 -2.5 0 4.5 Z"
            fill="var(--carnaval)"
          />
        </g>
      </g>
    </svg>
  );
}

/**
 * Chispas SVG en colores de Carnaval para micro-celebraciones (M3).
 */
export function CarnavalCelebrationBurst() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="4" fill="#FFC21A" />
      <circle cx="5" cy="6" r="2" fill="#E5484D" className="rq-confetti-spark" />
      <circle cx="19" cy="6" r="2" fill="#1F9D6B" className="rq-confetti-spark" style={{ animationDelay: '0.3s' }} />
      <circle cx="19" cy="18" r="2" fill="#3B8BF0" className="rq-confetti-spark" style={{ animationDelay: '0.6s' }} />
      <circle cx="5" cy="18" r="2" fill="#FFC21A" className="rq-confetti-spark" style={{ animationDelay: '0.9s' }} />
    </svg>
  );
}

/**
 * Escena animada Instagram: Ventana al Mundo y Atardecer Caribeño.
 * Mosaico de vitrales de colores con barrido de luz prismático y chispas de carnaval.
 */
export function SocialInstagramSceneSvg({ compact = false }) {
  const rawId = useId();
  const uid = `rq-soc-ig-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      viewBox="0 0 360 112"
      preserveAspectRatio="xMidYMid slice"
      width="100%"
      height={compact ? 84 : 104}
      role="img"
      aria-label="Ventana al Mundo al atardecer en Barranquilla"
      style={{ display: 'block' }}
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="color-mix(in srgb, #F58529 22%, var(--bg-surface))" />
          <stop offset="52%" stopColor="color-mix(in srgb, #DD2A7B 20%, var(--bg-surface))" />
          <stop offset="100%" stopColor="color-mix(in srgb, #8134AF 22%, var(--bg-surface))" />
        </linearGradient>
        <radialGradient id={`${uid}-sun`} cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#FFC21A" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#F58529" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#DD2A7B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-gleam`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${uid}-tower-left`}>
          <path d="M 142 96 L 154 20 L 176 20 L 166 96 Z" />
        </clipPath>
        <clipPath id={`${uid}-tower-right`}>
          <path d="M 184 20 L 206 20 L 222 96 L 194 96 Z" />
        </clipPath>
        <clipPath id={`${uid}-arch`}>
          <path d="M 142 96 L 154 20 L 206 20 L 222 96 L 194 96 L 190 66 Q 180 48 170 66 L 166 96 Z" />
        </clipPath>
      </defs>

      {/* Cielo atardecer caribeño */}
      <rect width="360" height="112" fill={`url(#${uid}-sky)`} />
      <circle cx="180" cy="68" r="68" fill={`url(#${uid}-sun)`} />

      {/* Nubes estilizadas */}
      <path d="M 28 32 Q 48 24 68 31 Q 84 22 100 32 Z" fill="var(--bg-card)" fillOpacity="0.45" />
      <path d="M 252 28 Q 272 20 294 28 Q 312 19 332 29 Z" fill="var(--bg-card)" fillOpacity="0.4" />

      {/* Skyline suave al fondo */}
      <path
        d="M 0 96 L 0 78 L 28 78 L 28 66 L 44 66 L 44 82 L 72 82 L 72 72 L 96 72 L 96 86 L 264 86 L 264 74 L 288 74 L 288 64 L 308 64 L 308 80 L 336 80 L 336 72 L 360 72 L 360 96 Z"
        fill="var(--text-primary)"
        fillOpacity="0.08"
      />

      {/* Base / glorieta de la Ventana al Mundo */}
      <ellipse cx="182" cy="97" rx="88" ry="8" fill="var(--mangle)" fillOpacity="0.22" />
      <rect x="0" y="96" width="360" height="16" fill="var(--bg-card)" fillOpacity="0.65" />
      <line x1="0" y1="96" x2="360" y2="96" stroke="var(--border-color)" strokeWidth="1" />

      {/* Palmeras laterales */}
      {[92, 272].map((px, i) => (
        <g key={px} opacity="0.62">
          <path d={`M ${px} 96 Q ${px + (i === 0 ? -4 : 4)} 78 ${px + (i === 0 ? 2 : -2)} 62`} stroke="var(--text-secondary)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d={`M ${px + (i === 0 ? 2 : -2)} 62 Q ${px - 12} 54 ${px - 18} 64`} stroke="var(--mangle)" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d={`M ${px + (i === 0 ? 2 : -2)} 62 Q ${px + 14} 52 ${px + 20} 63`} stroke="var(--mangle)" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d={`M ${px + (i === 0 ? 2 : -2)} 62 Q ${px + 2} 47 ${px - 6} 52`} stroke="var(--mangle)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </g>
      ))}

      {/* Ventana al Mundo: torres de vitral multicolor */}
      <path d="M 154 20 L 206 20 L 222 96 L 194 96 L 190 66 Q 180 48 170 66 L 166 96 L 142 96 Z" fill="var(--bg-card)" stroke="var(--border-color)" strokeWidth="1.2" />
      <BannerMosaic cols={3} rows={6} x0={142} y0={20} w={34} h={76} palette={VENTANA_FRONT_MOSAIC} clipId={`${uid}-tower-left`} />
      <BannerMosaic cols={3} rows={6} x0={184} y0={20} w={38} h={76} palette={VENTANA_BACK_MOSAIC} clipId={`${uid}-tower-right`} />
      {/* Viga superior de unión */}
      <rect x="154" y="18" width="52" height="9" rx="2" fill="#F58529" fillOpacity="0.92" />
      <rect x="154" y="21" width="52" height="3" fill="#FFC21A" />
      {/* Abertura interior luminosa */}
      <path d="M 166 96 L 170 66 Q 180 48 190 66 L 194 96 Z" fill="var(--window-inner)" fillOpacity="0.45" stroke="var(--window-shade)" strokeWidth="0.9" />

      {/* Barrido de luz prismático sobre el vitral */}
      <g clipPath={`url(#${uid}-arch)`}>
        <rect className="rq-social-ig-gleam" x="120" y="10" width="26" height="96" transform="skewX(-18)" fill={`url(#${uid}-gleam)`} />
      </g>

      {/* Destellos carnavaleros animados */}
      <circle className="rq-social-spark" cx="126" cy="34" r="3" fill="#FFC21A" />
      <circle className="rq-social-spark" cx="242" cy="30" r="2.6" fill="#DD2A7B" style={{ animationDelay: '0.55s' }} />
      <circle className="rq-social-spark" cx="114" cy="54" r="2" fill="#1F9D6B" style={{ animationDelay: '1.1s' }} />
      <circle className="rq-social-spark" cx="250" cy="52" r="2.2" fill="#3B8BF0" style={{ animationDelay: '1.5s' }} />
      <path className="rq-social-spark" d="M 228 18 l 1.6 3.6 3.6 1.6 -3.6 1.6 -1.6 3.6 -1.6 -3.6 -3.6 -1.6 3.6 -1.6 z" fill="#FFFFFF" style={{ animationDelay: '0.8s' }} />
    </svg>
  );
}

/**
 * Escena animada TikTok: Ritmo del Carnaval — Sombrero Vueltiao y Comparsa.
 * Trenzado geométrico con barras ecualizadoras cian/coral y notas flotantes.
 */
export function SocialTikTokSceneSvg({ compact = false }) {
  const rawId = useId();
  const uid = `rq-soc-tt-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const eqBars = [
    { x: 56, h: 24, delay: '0s', color: '#25F4EE' },
    { x: 66, h: 42, delay: '0.18s', color: '#FE2C55' },
    { x: 76, h: 30, delay: '0.32s', color: '#FFC21A' },
    { x: 86, h: 48, delay: '0.12s', color: '#25F4EE' },
    { x: 96, h: 28, delay: '0.42s', color: '#FE2C55' },
    { x: 256, h: 28, delay: '0.26s', color: '#FE2C55' },
    { x: 266, h: 46, delay: '0.08s', color: '#25F4EE' },
    { x: 276, h: 32, delay: '0.38s', color: '#FFC21A' },
    { x: 286, h: 40, delay: '0.2s', color: '#FE2C55' },
    { x: 296, h: 24, delay: '0.48s', color: '#25F4EE' },
  ];

  return (
    <svg
      viewBox="0 0 360 112"
      preserveAspectRatio="xMidYMid slice"
      width="100%"
      height={compact ? 84 : 104}
      role="img"
      aria-label="Sombrero Vueltiao y ritmo del Carnaval de Barranquilla"
      style={{ display: 'block' }}
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="color-mix(in srgb, #25F4EE 16%, var(--bg-surface))" />
          <stop offset="50%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="color-mix(in srgb, #FE2C55 18%, var(--bg-surface))" />
        </linearGradient>
        <pattern id={`${uid}-weave`} width="10" height="8" patternUnits="userSpaceOnUse">
          <rect width="10" height="8" fill="#F4EDE0" />
          <polygon points="0,4 5,0 10,4 5,8" fill="#18181B" />
          <circle cx="5" cy="4" r="1.1" fill="#F4EDE0" />
        </pattern>
      </defs>

      <rect width="360" height="112" fill={`url(#${uid}-bg)`} />

      {/* Aros cromáticos de pulso de bajo */}
      <circle cx="180" cy="60" r="46" fill="none" stroke="#25F4EE" strokeWidth="1.2" strokeOpacity="0.28" className="rq-social-tt-beat" />
      <circle cx="180" cy="60" r="38" fill="none" stroke="#FE2C55" strokeWidth="1.2" strokeOpacity="0.28" className="rq-social-tt-beat" style={{ animationDelay: '0.35s' }} />

      {/* Piso sutil */}
      <rect x="0" y="96" width="360" height="16" fill="var(--bg-card)" fillOpacity="0.6" />
      <line x1="0" y1="96" x2="360" y2="96" stroke="var(--border-color)" strokeWidth="1" />

      {/* Barras ecualizadoras a ritmo de cumbia/champeta */}
      {eqBars.map((b, i) => (
        <rect
          key={i}
          className="rq-social-eq-bar"
          x={b.x}
          y={94 - b.h}
          width="6"
          height={b.h}
          rx="3"
          fill={b.color}
          fillOpacity="0.86"
          style={{ animationDelay: b.delay }}
        />
      ))}

      {/* Sombrero Vueltiao detallado */}
      <g className="rq-social-tt-beat" style={{ transformOrigin: '180px 62px' }}>
        {/* Sombra proyectada */}
        <ellipse cx="180" cy="86" rx="54" ry="8" fill="#000000" fillOpacity="0.2" />
        {/* Ala inferior con borde negro/dorado */}
        <ellipse cx="180" cy="68" rx="60" ry="15" fill="#18181B" />
        <ellipse cx="180" cy="66.5" rx="55" ry="12.5" fill={`url(#${uid}-weave)`} stroke="#18181B" strokeWidth="1.5" />
        {/* Anillo interior dorado del ala */}
        <ellipse cx="180" cy="65.5" rx="37" ry="8.5" fill="none" stroke="#FFC21A" strokeWidth="2.2" />
        {/* Copa del sombrero */}
        <path d="M 148 64 C 149 38, 160 28, 180 28 C 200 28, 211 38, 212 64 Z" fill="#F4EDE0" stroke="#18181B" strokeWidth="1.8" />
        {/* Cinta geométrica tradicional */}
        <path d="M 149 54 Q 180 61 211 54 L 212 63 Q 180 70 148 63 Z" fill="#18181B" />
        <path d="M 150 56.5 Q 180 63 210 56.5" stroke="#FFC21A" strokeWidth="1.8" fill="none" strokeDasharray="5 4" />
        {/* Trencilla superior */}
        <path d="M 156 42 Q 180 48 204 42" stroke="#18181B" strokeWidth="2.4" fill="none" strokeDasharray="4 3" />
        <ellipse cx="180" cy="29" rx="14" ry="3.5" fill="#18181B" />
        <ellipse cx="180" cy="29" rx="8" ry="1.8" fill="#FFC21A" />
        {/* Destello sutil estilo TikTok en el borde */}
        <path d="M 122 67 Q 124 72 132 76" stroke="#25F4EE" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.7" />
        <path d="M 238 67 Q 236 72 228 76" stroke="#FE2C55" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.7" />
      </g>

      {/* Notas musicales flotantes */}
      <g className="rq-social-note" transform="translate(122, 26)" fill="#25F4EE">
        <path d="M 6 0 L 6 10.5 A 3 3 0 1 1 4 7.7 L 4 2.5 L 11 0.8 L 11 8.5 A 3 3 0 1 1 9 5.7 L 9 0 Z" />
      </g>
      <g className="rq-social-note" transform="translate(230, 20)" fill="#FE2C55" style={{ animationDelay: '0.8s' }}>
        <path d="M 5 0 L 5 9.5 A 2.6 2.6 0 1 1 3 7 L 3 0 Z" />
      </g>
      <circle className="rq-social-spark" cx="152" cy="18" r="2.2" fill="#FFC21A" style={{ animationDelay: '0.4s' }} />
      <circle className="rq-social-spark" cx="212" cy="18" r="2" fill="#25F4EE" style={{ animationDelay: '1.0s' }} />
    </svg>
  );
}

/**
 * Escena animada Facebook: Gran Malecón del Río Magdalena y Aleta del Tiburón.
 * Olas animadas del río, farolas cálidas y balizas comunitarias en azul Caribe.
 */
export function SocialFacebookSceneSvg({ compact = false }) {
  const rawId = useId();
  const uid = `rq-soc-fb-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      viewBox="0 0 360 112"
      preserveAspectRatio="xMidYMid slice"
      width="100%"
      height={compact ? 84 : 104}
      role="img"
      aria-label="Gran Malecón del Río Magdalena y Ventana de Campeones"
      style={{ display: 'block' }}
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="color-mix(in srgb, #1877F2 18%, var(--bg-surface))" />
          <stop offset="60%" stopColor="color-mix(in srgb, var(--caribe) 14%, var(--bg-surface))" />
          <stop offset="100%" stopColor="color-mix(in srgb, var(--mangle) 14%, var(--bg-surface))" />
        </linearGradient>
        <linearGradient id={`${uid}-fin`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="46%" stopColor="#E11D48" />
          <stop offset="50%" stopColor="#F8FAFC" />
          <stop offset="58%" stopColor="#F8FAFC" />
          <stop offset="62%" stopColor="#1877F2" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={`${uid}-river`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1877F2" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0E4AA3" stopOpacity="0.65" />
        </linearGradient>
      </defs>

      {/* Cielo del malecón */}
      <rect width="360" height="112" fill={`url(#${uid}-sky)`} />

      {/* Orilla oriental / Isla Salamanca */}
      <path d="M 0 76 Q 72 68 148 74 T 292 72 T 360 69 L 360 80 L 0 80 Z" fill="var(--mangle)" fillOpacity="0.18" />

      {/* Balizas comunitarias con onda expansiva */}
      <g transform="translate(86, 36)">
        <circle className="rq-social-fb-beacon" cx="0" cy="0" r="8" fill="none" stroke="#1877F2" strokeWidth="1.4" />
        <circle cx="0" cy="0" r="4" fill="#1877F2" />
        <circle cx="0" cy="0" r="1.6" fill="#FFFFFF" />
      </g>
      <g transform="translate(274, 32)">
        <circle className="rq-social-fb-beacon" cx="0" cy="0" r="8" fill="none" stroke="#3B8BF0" strokeWidth="1.4" style={{ animationDelay: '0.9s' }} />
        <circle cx="0" cy="0" r="3.6" fill="#3B8BF0" />
        <circle cx="0" cy="0" r="1.4" fill="#FFFFFF" />
      </g>

      {/* Puente / línea sutil conectando comunidad */}
      <path d="M 90 36 Q 180 12 270 32" fill="none" stroke="#3B8BF0" strokeWidth="1" strokeDasharray="4 4" opacity="0.5" />

      {/* Paseo del Gran Malecón y farolas */}
      <rect x="0" y="75" width="360" height="7" fill="var(--bg-card)" stroke="var(--border-color)" strokeWidth="0.8" />
      {[34, 78, 122, 238, 282, 326].map((x) => (
        <g key={x}>
          <line x1={x} y1="58" x2={x} y2="75" stroke="var(--text-muted)" strokeWidth="1.2" strokeOpacity="0.65" />
          <circle cx={x} cy="56" r="2.2" fill="var(--brand)" />
          <circle cx={x} cy="56" r="5" fill="var(--brand)" fillOpacity="0.2" />
        </g>
      ))}

      {/* Ventana de Campeones — Aleta del Tiburón */}
      <g>
        <rect x="150" y="70" width="60" height="6" rx="1.5" fill="var(--bg-card)" stroke="var(--border-color)" strokeWidth="0.9" />
        <path
          d="M 158 70 C 164 36, 178 16, 204 8 C 194 31, 195 51, 202 70 Z"
          fill={`url(#${uid}-fin)`}
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        <path
          d="M 172 70 C 176 48, 184 31, 198 18"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.35"
          strokeWidth="0.9"
        />
      </g>

      {/* Río Magdalena con olas animadas */}
      <rect x="0" y="82" width="360" height="30" fill={`url(#${uid}-river)`} />
      <g className="rq-wave-drift">
        <path
          d="M -40 89 Q -20 84 0 89 T 40 89 T 80 89 T 120 89 T 160 89 T 200 89 T 240 89 T 280 89 T 320 89 T 360 89 T 400 89"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.34"
          strokeWidth="1.4"
        />
        <path
          d="M -20 99 Q 0 94 20 99 T 60 99 T 100 99 T 140 99 T 180 99 T 220 99 T 260 99 T 300 99 T 340 99 T 380 99 T 420 99"
          fill="none"
          stroke="#93C5FD"
          strokeOpacity="0.38"
          strokeWidth="1.2"
        />
      </g>
    </svg>
  );
}

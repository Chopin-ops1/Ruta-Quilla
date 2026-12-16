import { useState, useEffect } from 'react';
import { motion as Motion, AnimatePresence } from 'motion/react';

const TERMINAL_PLATES = [
  { code: 'C20', color: '#FFC21A', label: 'Calle 72' },
  { code: 'A1', color: '#1F9D6B', label: 'Corredor Norte' },
  { code: 'B2', color: '#3B8BF0', label: 'Vía 40 · Centro' },
  { code: 'S1', color: '#0EA5E9', label: 'Transmetro' },
  { code: 'R1', color: '#E5484D', label: 'Circunvalar' },
];

const ROUTE_CURVE_PATH = 'M 28 58 C 72 20, 118 64, 150 42 S 218 46, 252 34';

/**
 * Pantalla de carga animada "Tablero de Ruta Caribeño".
 * Comparte lenguaje visual entre Web escritorio, Web móvil y Android Capacitor,
 * respetando temas claro/oscuro mediante variables CSS.
 */
export default function TransitSplashLoader({
  title = 'Cargando red de rutas',
  subtitle = 'Sincronizando Barranquilla y área metropolitana',
  variant = 'routes',
  showLogo = false,
}) {
  const [plateIdx, setPlateIdx] = useState(0);
  const showPlates = variant !== 'admin';

  useEffect(() => {
    if (!showPlates) return undefined;
    const timer = setInterval(() => {
      setPlateIdx((prev) => (prev + 1) % TERMINAL_PLATES.length);
    }, 1150);
    return () => clearInterval(timer);
  }, [showPlates]);

  const activePlate = TERMINAL_PLATES[plateIdx];

  return (
    <div
      className="w-full h-full flex items-center justify-center"
      style={{
        background: 'var(--bg-dark)',
        padding:
          'calc(20px + env(safe-area-inset-top, 0px)) 20px calc(20px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <Motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="rq-card"
        style={{
          width: '100%',
          maxWidth: 344,
          padding: '22px 20px 20px',
          textAlign: 'center',
          overflow: 'hidden',
        }}
      >
        {/* Cabecera: Logo nativo o placa RQ / ADMIN */}
        <div className="flex items-center justify-center mb-3">
          {showLogo ? (
            <div
              className="overflow-hidden"
              style={{
                width: 52,
                height: 52,
                borderRadius: 14,
                border: '1px solid rgba(255, 194, 26, 0.35)',
                background: 'var(--plate-bg)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <img
                src="/logo.png"
                alt="RutaQuilla"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
          ) : variant === 'admin' ? (
            <div
              className="font-mono inline-flex items-center justify-center px-3 py-1.5 rounded-md font-bold"
              style={{
                background: 'var(--plate-bg)',
                color: 'var(--plate-fg)',
                border: '1px solid rgba(255, 194, 26, 0.35)',
                borderLeft: '4px solid var(--brand)',
                fontSize: 12,
                letterSpacing: '0.08em',
              }}
            >
              ADMIN
            </div>
          ) : (
            <div
              className="font-display flex items-center justify-center"
              style={{
                width: 48,
                height: 48,
                borderRadius: 10,
                background: 'var(--plate-bg)',
                color: 'var(--plate-fg)',
                border: '1px solid rgba(255, 194, 26, 0.3)',
                borderLeft: '4px solid var(--brand)',
                fontSize: 18,
                fontWeight: 800,
              }}
            >
              RQ
            </div>
          )}
        </div>

        <p
          className="font-display text-base font-bold m-0"
          style={{ color: 'var(--text-primary)' }}
        >
          {title}
        </p>
        <p
          className="text-xs mt-1 mb-3.5"
          style={{ color: 'var(--text-muted)' }}
        >
          {subtitle}
        </p>

        {/* Visual SVG "Tablero de Ruta Caribeño" */}
        <div
          className="mb-3.5 rounded-xl overflow-hidden"
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            padding: '4px 6px',
          }}
        >
          <svg
            viewBox="0 0 280 84"
            width="100%"
            height="84"
            role="img"
            aria-label="Animación de recorrido de ruta urbana"
            style={{ display: 'block' }}
          >
            {/* Rejilla urbana sutil */}
            <g stroke="var(--border-color)" strokeOpacity="0.45" strokeWidth="1">
              <line x1="0" y1="22" x2="280" y2="22" />
              <line x1="0" y1="44" x2="280" y2="44" />
              <line x1="0" y1="66" x2="280" y2="66" />
              <line x1="56" y1="0" x2="56" y2="84" />
              <line x1="112" y1="0" x2="112" y2="84" />
              <line x1="168" y1="0" x2="168" y2="84" />
              <line x1="224" y1="0" x2="224" y2="84" />
            </g>

            {/* Códigos viales discretos de referencia urbana */}
            <g
              fontFamily="var(--font-mono)"
              fontSize="6.5"
              fontWeight="600"
              fill="var(--text-muted)"
              fillOpacity="0.72"
            >
              <text x="8" y="16">VÍA 40</text>
              <text x="128" y="16">CLL 72</text>
              <text x="228" y="16">CRA 46</text>
            </g>

            {/* Trazado base tenue */}
            <path
              d={ROUTE_CURVE_PATH}
              fill="none"
              stroke="var(--border-color)"
              strokeWidth="5"
              strokeLinecap="round"
            />

            {/* Trazado animado en amarillo bus */}
            <path
              d={ROUTE_CURVE_PATH}
              fill="none"
              stroke="var(--brand)"
              strokeWidth="3"
              strokeLinecap="round"
              className="rq-route-trace"
            />

            {/* Parada 1: Origen (Mangle) */}
            <g transform="translate(28, 58)">
              <circle r="9" fill="var(--mangle)" fillOpacity="0.2">
                <animate
                  attributeName="r"
                  values="7;11;7"
                  dur="2.2s"
                  repeatCount="indefinite"
                />
              </circle>
              <circle
                r="5"
                fill="var(--mangle)"
                stroke="var(--bg-card)"
                strokeWidth="1.8"
              />
              <text
                y="16"
                textAnchor="middle"
                fontFamily="var(--font-mono)"
                fontSize="6.5"
                fontWeight="700"
                fill="var(--text-muted)"
              >
                ORIGEN
              </text>
            </g>

            {/* Parada 2: Paradero cubierto intermedio */}
            <g transform="translate(150, 42)">
              {/* Techo minimalista de paradero */}
              <g transform="translate(0, -14)">
                <line x1="-6" y1="2" x2="-6" y2="9" stroke="var(--text-muted)" strokeWidth="1.1" />
                <line x1="6" y1="2" x2="6" y2="9" stroke="var(--text-muted)" strokeWidth="1.1" />
                <rect x="-10" y="-1" width="20" height="4" rx="1.6" fill="var(--plate-bg)" stroke="var(--brand)" strokeWidth="0.9" />
                <line x1="-7" y1="1" x2="7" y2="1" stroke="var(--brand)" strokeWidth="1.2" strokeLinecap="round" />
              </g>
              <circle r="7.5" fill="var(--brand)" fillOpacity="0.18">
                <animate
                  attributeName="r"
                  values="6;9.5;6"
                  dur="2.2s"
                  begin="0.5s"
                  repeatCount="indefinite"
                />
              </circle>
              <circle
                r="4.2"
                fill="var(--brand)"
                stroke="var(--bg-card)"
                strokeWidth="1.6"
              />
              <text
                y="15"
                textAnchor="middle"
                fontFamily="var(--font-mono)"
                fontSize="6.5"
                fontWeight="700"
                fill="var(--text-muted)"
              >
                PARADERO
              </text>
            </g>

            {/* Parada 3: Destino (Carnaval) */}
            <g transform="translate(252, 34)">
              <circle r="9" fill="var(--carnaval)" fillOpacity="0.2">
                <animate
                  attributeName="r"
                  values="7;11;7"
                  dur="2.2s"
                  begin="1s"
                  repeatCount="indefinite"
                />
              </circle>
              <circle
                r="5"
                fill="var(--carnaval)"
                stroke="var(--bg-card)"
                strokeWidth="1.8"
              />
              <text
                y="16"
                textAnchor="middle"
                fontFamily="var(--font-mono)"
                fontSize="6.5"
                fontWeight="700"
                fill="var(--text-muted)"
              >
                DESTINO
              </text>
            </g>

            {/* Bus urbano detallado de Barranquilla recorriendo la curva */}
            <g>
              {/* Sombra sutil del chasis */}
              <rect
                x="-11.5"
                y="-4.5"
                width="24"
                height="12"
                rx="3.4"
                fill="#000000"
                fillOpacity="0.24"
              />
              {/* Carrocería amarillo bus con contorno nítido */}
              <rect
                x="-12"
                y="-6"
                width="24"
                height="12"
                rx="3.2"
                fill="var(--brand)"
                stroke="var(--plate-bg)"
                strokeWidth="1.4"
              />
              {/* Franja lateral oscura */}
              <rect
                x="-9.5"
                y="-4.3"
                width="14.5"
                height="8.6"
                rx="1.6"
                fill="var(--plate-bg)"
              />
              {/* Ventanas laterales */}
              <rect x="-8.5" y="-3.6" width="4" height="1.4" rx="0.5" fill="var(--caribe)" fillOpacity="0.85" />
              <rect x="-3.5" y="-3.6" width="4" height="1.4" rx="0.5" fill="var(--caribe)" fillOpacity="0.85" />
              <rect x="1.5" y="-3.6" width="3" height="1.4" rx="0.5" fill="var(--caribe)" fillOpacity="0.85" />
              <rect x="-8.5" y="2.2" width="4" height="1.4" rx="0.5" fill="var(--caribe)" fillOpacity="0.85" />
              <rect x="-3.5" y="2.2" width="4" height="1.4" rx="0.5" fill="var(--caribe)" fillOpacity="0.85" />
              <rect x="1.5" y="2.2" width="3" height="1.4" rx="0.5" fill="var(--caribe)" fillOpacity="0.85" />
              {/* Unidad A/C en el techo */}
              <rect x="-5.5" y="-1.8" width="6.5" height="3.6" rx="0.9" fill="#DCE3EC" stroke="var(--plate-bg)" strokeWidth="0.6" />
              <line x1="-3.5" y1="-1.1" x2="-3.5" y2="1.1" stroke="#6E7581" strokeWidth="0.6" />
              <line x1="-1" y1="-1.1" x2="-1" y2="1.1" stroke="#6E7581" strokeWidth="0.6" />
              {/* Parabrisas panorámico frontal (+X) */}
              <path
                d="M 5.6 -4.2 L 9.8 -3.4 Q 10.7 0 9.8 3.4 L 5.6 4.2 Z"
                fill="var(--caribe)"
                stroke="var(--plate-bg)"
                strokeWidth="0.8"
              />
              {/* Ruteador LED frontal */}
              <rect x="6.3" y="-2.2" width="1.2" height="4.4" rx="0.4" fill="var(--brand)" />
              {/* Luces delanteras */}
              <circle cx="11.2" cy="-3.4" r="0.9" fill="#FFF8D6" />
              <circle cx="11.2" cy="3.4" r="0.9" fill="#FFF8D6" />
              {/* Pilotos traseros */}
              <rect x="-11.7" y="-4" width="0.9" height="2" rx="0.4" fill="var(--carnaval)" />
              <rect x="-11.7" y="2" width="0.9" height="2" rx="0.4" fill="var(--carnaval)" />
              <animateMotion
                dur="2.8s"
                repeatCount="indefinite"
                rotate="auto"
                path={ROUTE_CURVE_PATH}
              />
            </g>
          </svg>
        </div>

        {/* Tablero split-flap rotativo de placas */}
        {showPlates && (
          <div
            className="mb-3.5 flex items-center justify-center"
            style={{ minHeight: 28 }}
          >
            <AnimatePresence mode="wait">
              <Motion.div
                key={activePlate.code}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <span
                  className="transit-code"
                  style={{ '--route-color': activePlate.color }}
                >
                  {activePlate.code}
                </span>
                <span
                  className="font-mono text-[11px] font-semibold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {activePlate.label}
                </span>
              </Motion.div>
            </AnimatePresence>
          </div>
        )}

        {/* Barra de progreso limpia */}
        <div
          style={{
            height: 3,
            borderRadius: 999,
            background: 'var(--bg-surface)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: '55%',
              height: '100%',
              borderRadius: 999,
              background: 'var(--brand)',
              animation: 'rqProgress 1.2s ease-in-out infinite',
            }}
          />
        </div>
      </Motion.div>
    </div>
  );
}

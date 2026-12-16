import { useState, useEffect } from 'react';
import { motion as Motion, AnimatePresence } from 'motion/react';
import { Bus } from 'lucide-react';

const SCAN_MESSAGES = [
  'Escaneando corredores urbanos...',
  'Evaluando buses y Transmetro...',
  'Calculando la combinación más rápida...',
];

/**
 * Indicador animado de cálculo de rutas entre Origen (Mangle) y Destino (Carnaval).
 */
export default function RouteSearchScanner({ resolving = false }) {
  const [msgIdx, setMsgIdx] = useState(0);

  useEffect(() => {
    if (resolving) return undefined;
    const timer = setInterval(() => {
      setMsgIdx((prev) => (prev + 1) % SCAN_MESSAGES.length);
    }, 1300);
    return () => clearInterval(timer);
  }, [resolving]);

  const activeMessage = resolving
    ? 'Ubicando dirección en Barranquilla...'
    : SCAN_MESSAGES[msgIdx];

  return (
    <Motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.98 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="rq-card"
      style={{
        padding: '12px 13px',
        overflow: 'hidden',
        background: 'var(--bg-card)',
      }}
      role="status"
      aria-live="polite"
    >
      {/* Pista visual Origen -> Destino con pulso viajando */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 9,
        }}
      >
        {/* Nodo Origen (Mangle) */}
        <div
          style={{
            position: 'relative',
            width: 18,
            height: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <span
            className="rq-radar-ring"
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              background: 'var(--mangle)',
            }}
          />
          <span
            style={{
              position: 'relative',
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: 'var(--mangle)',
              border: '2px solid var(--bg-card)',
            }}
          />
        </div>

        {/* Pista horizontal con marcas de paraderos y pulso amarillo */}
        <div
          style={{
            position: 'relative',
            flex: 1,
            height: 6,
            borderRadius: 999,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            overflow: 'hidden',
          }}
        >
          {/* Ticks discretos de paraderos urbanos */}
          <span
            style={{
              position: 'absolute',
              left: '25%',
              top: 0,
              bottom: 0,
              width: 1.5,
              background: 'var(--border-color)',
              zIndex: 1,
            }}
          />
          <span
            style={{
              position: 'absolute',
              left: '50%',
              top: 0,
              bottom: 0,
              width: 1.5,
              background: 'var(--border-color)',
              zIndex: 1,
            }}
          />
          <span
            style={{
              position: 'absolute',
              left: '75%',
              top: 0,
              bottom: 0,
              width: 1.5,
              background: 'var(--border-color)',
              zIndex: 1,
            }}
          />
          <Motion.div
            animate={{ x: ['-8%', '202%'] }}
            transition={{
              duration: 1.35,
              repeat: Infinity,
              repeatType: 'reverse',
              ease: 'easeInOut',
            }}
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              width: '34%',
              borderRadius: 999,
              background: 'var(--brand)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              paddingRight: 2,
              zIndex: 2,
            }}
          >
            <Bus size={7} color="#14171C" strokeWidth={2.6} />
          </Motion.div>
        </div>

        {/* Nodo Destino (Carnaval) */}
        <div
          style={{
            position: 'relative',
            width: 18,
            height: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <span
            className="rq-radar-ring"
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              background: 'var(--carnaval)',
              animationDelay: '0.65s',
            }}
          />
          <span
            style={{
              position: 'relative',
              width: 10,
              height: 10,
              borderRadius: 3,
              background: 'var(--carnaval)',
              border: '2px solid var(--bg-card)',
            }}
          />
        </div>
      </div>

      {/* Mensaje de estado rotativo */}
      <div style={{ minHeight: 17, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <AnimatePresence mode="wait">
          <Motion.span
            key={activeMessage}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="font-mono"
            style={{
              fontSize: 10.5,
              fontWeight: 600,
              color: 'var(--text-secondary)',
              letterSpacing: '0.01em',
            }}
          >
            {activeMessage}
          </Motion.span>
        </AnimatePresence>

        <span
          className="font-mono"
          style={{
            fontSize: 9.5,
            fontWeight: 700,
            color: 'var(--fare-fg)',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            flexShrink: 0,
          }}
        >
          RutaQuilla
        </span>
      </div>
    </Motion.div>
  );
}

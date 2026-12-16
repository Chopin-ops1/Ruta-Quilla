/**
 * ============================================
 * RutaQuilla - Aviso de Almacenamiento y Privacidad
 * ============================================
 *
 * Banner no invasivo con elección granular:
 * - "Solo esenciales": sesión, favoritos y preferencias (desactiva analítica anónima).
 * - "Aceptar": incluye métricas anónimas para mejorar rutas y rendimiento.
 */

import { useState, useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
import { isNativeApp } from '../utils/platform';
import { getStorageConsent, setStorageConsent } from '../utils/privacyConsent';

export default function StorageNotice({ blocked = false, onShowPrivacy, onShowCookies }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isNativeApp() || blocked) return;
    if (!getStorageConsent()) {
      const timer = setTimeout(() => setVisible(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [blocked]);

  const handleChoice = (mode) => {
    setStorageConsent(mode);
    setVisible(false);
  };

  if (!visible || blocked) return null;

  return (
    <div
      className="animate-slide-up rq-sheet"
      role="region"
      aria-label="Preferencias de almacenamiento y privacidad"
      style={{
        position: 'fixed',
        bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
        left: 12,
        right: 12,
        zIndex: 1500,
        width: 'auto',
        maxWidth: 620,
        margin: '0 auto',
        borderRadius: 14,
        padding: '10px 12px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        flexWrap: 'wrap',
      }}
    >
      <div className="flex items-center gap-2.5 flex-1 min-w-[210px]">
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 9,
            flexShrink: 0,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--brand)',
          }}
        >
          <ShieldCheck size={17} />
        </div>

        <p style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.4, margin: 0 }}>
          Usamos almacenamiento local esencial para tu sesión y métricas anónimas opcionales.{' '}
          <button
            type="button"
            onClick={() => (onShowCookies ? onShowCookies() : onShowPrivacy?.())}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--caribe)',
              fontSize: 11.5,
              fontWeight: 600,
              textDecoration: 'underline',
              padding: 0,
            }}
          >
            Cookies y Privacidad
          </button>
        </p>
      </div>

      <div className="flex items-center gap-1.5 ml-auto flex-shrink-0">
        <button
          type="button"
          onClick={() => handleChoice('essential')}
          className="rq-btn-secondary rq-pressable"
          style={{
            padding: '7px 10px',
            fontSize: 11,
            fontWeight: 600,
            whiteSpace: 'nowrap',
          }}
        >
          Solo esenciales
        </button>
        <button
          type="button"
          onClick={() => handleChoice('all')}
          className="rq-btn-primary rq-pressable"
          style={{
            padding: '7px 12px',
            fontSize: 11.5,
            whiteSpace: 'nowrap',
          }}
        >
          Aceptar
        </button>
      </div>
    </div>
  );
}

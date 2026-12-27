/**
 * ============================================
 * RutaQuilla - Guía de instalación para iPhone (iOS PWA)
 * ============================================
 *
 * Guía paso a paso con el mismo lenguaje visual que AndroidInstallGuideModal,
 * optimizada para instalar RutaQuilla en la pantalla de inicio desde Safari
 * (sin descargas externas ni App Store).
 */

import { useState, useEffect } from 'react';
import { motion as Motion, AnimatePresence } from 'motion/react';
import {
  X,
  ShieldCheck,
  Smartphone,
  Compass,
  ExternalLink,
  Copy,
  Check,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { fxRouteFound, fxTap } from '../utils/soundAndHaptics';
import { isIOSInAppBrowser, isIOSSafari } from '../utils/platform';
import { trackEvent } from '../utils/analytics';

function IOSShareIcon({ size = 16, color = 'currentColor' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M6 12H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1" />
    </svg>
  );
}

function IOSAddHomeIcon({ size = 16, color = 'currentColor' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M12 8v8" />
      <path d="M8 12h8" />
    </svg>
  );
}

const SAFARI_STEPS = [
  {
    num: 1,
    iconType: 'share',
    title: 'Toca el botón Compartir en Safari',
    desc: 'Lo encontrarás en la barra inferior de Safari (un cuadrado con una flecha hacia arriba).',
  },
  {
    num: 2,
    iconType: 'add',
    title: 'Elige "Agregar a pantalla de inicio"',
    desc: 'Desliza un poco el menú hacia abajo y toca la opción "Agregar a pantalla de inicio".',
  },
  {
    num: 3,
    iconType: 'check',
    title: 'Toca "Agregar" arriba a la derecha',
    desc: 'RutaQuilla quedará con su propio ícono en tu iPhone, en pantalla completa y con actualizaciones automáticas.',
  },
];

const OTHER_BROWSER_STEPS = [
  {
    num: 1,
    iconType: 'external',
    title: 'Abre RutaQuilla en Safari',
    desc: 'Si entraste desde Instagram, WhatsApp, TikTok o Facebook, el visor interno no permite instalar apps. Toca el ícono de Safari o el menú ⋯ → "Abrir en Safari".',
    showCopyAction: true,
  },
  {
    num: 2,
    iconType: 'share',
    title: 'Toca Compartir → "Agregar a pantalla de inicio"',
    desc: 'Ya en Safari (o en Chrome para iOS 16.4+), toca el botón Compartir y selecciona "Agregar a pantalla de inicio".',
  },
  {
    num: 3,
    iconType: 'check',
    title: 'Confirma tocando "Agregar"',
    desc: '¡Listo! Desde ahora ábrela directo desde tu pantalla de inicio como cualquier otra app.',
  },
];

function StepIcon({ type }) {
  if (type === 'share') return <IOSShareIcon size={16} />;
  if (type === 'add') return <IOSAddHomeIcon size={16} />;
  if (type === 'external') return <ExternalLink size={15} />;
  return <CheckCircle2 size={15} />;
}

export default function IOSInstallGuideModal({ isOpen, onClose }) {
  if (!isOpen) return null;
  return <IOSInstallGuideContent onClose={onClose} />;
}

function IOSInstallGuideContent({ onClose }) {
  const [activeTab, setActiveTab] = useState(() => (isIOSInAppBrowser() ? 'other' : 'safari'));
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    trackEvent('ios_guide_opened', {
      in_app_browser: isIOSInAppBrowser(),
      is_safari: isIOSSafari(),
    });
  }, []);

  const steps = activeTab === 'other' ? OTHER_BROWSER_STEPS : SAFARI_STEPS;
  const shareUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://rutaquilla.me';

  const handleCopyUrl = async () => {
    fxTap();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement('input');
        input.value = shareUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2600);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <AnimatePresence>
      <div
        className="rq-modal-backdrop"
        style={{ zIndex: 1300 }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            fxTap();
            onClose?.();
          }
        }}
      >
        <Motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Cómo instalar RutaQuilla en tu iPhone"
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="rq-sheet rq-modal-panel"
          style={{
            width: '100%',
            maxWidth: 460,
            borderRadius: 18,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            borderColor: 'color-mix(in srgb, var(--brand) 34%, var(--border-color))',
          }}
        >
          {/* Barra superior de señalética */}
          <div style={{ display: 'flex', height: 3, flexShrink: 0 }}>
            <div style={{ width: '48%', background: 'var(--brand)' }} />
            <div style={{ width: '28%', background: 'var(--mangle)' }} />
            <div style={{ width: '24%', background: 'var(--caribe)' }} />
          </div>

          {/* Header */}
          <div
            className="flex items-start justify-between gap-3 px-4 pt-4 pb-3"
            style={{ borderBottom: '1px solid var(--border-color)', flexShrink: 0 }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 11,
                  flexShrink: 0,
                  background: 'var(--plate-bg)',
                  color: 'var(--plate-fg)',
                  border: '1px solid rgba(255, 194, 26, 0.3)',
                  borderLeft: '3px solid var(--brand)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Smartphone size={19} />
              </div>
              <div className="min-w-0">
                <div
                  className="font-mono inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider mb-1"
                  style={{
                    background: 'var(--mangle-soft)',
                    color: 'var(--mangle)',
                  }}
                >
                  <ShieldCheck size={11} />
                  App para iPhone · Safari
                </div>
                <h2
                  className="font-display text-[17px] font-extrabold leading-tight m-0"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Instala RutaQuilla en tu iPhone
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                fxTap();
                onClose?.();
              }}
              aria-label="Cerrar guía"
              className="w-8 h-8 rounded-lg flex items-center justify-center border-0 cursor-pointer flex-shrink-0"
              style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}
            >
              <X size={16} />
            </button>
          </div>

          {/* Contenido con scroll interno */}
          <div className="p-4 overflow-y-auto rq-modal-scroll" style={{ flex: 1 }}>
            {/* Aviso de confianza */}
            <div
              className="p-3 rounded-xl mb-3.5 flex items-start gap-2.5"
              style={{
                background: 'var(--mangle-soft)',
                border: '1px solid color-mix(in srgb, var(--mangle) 28%, transparent)',
              }}
            >
              <Sparkles size={15} style={{ color: 'var(--mangle)', flexShrink: 0, marginTop: 2 }} />
              <p className="text-[11.5px] leading-relaxed m-0" style={{ color: 'var(--text-primary)' }}>
                <strong>100% gratis, oficial y segura:</strong> se agrega directamente desde Safari en 3 toques. No descarga archivos externos, no pide permisos extraños y se actualiza automáticamente.
              </p>
            </div>

            {/* Selector de pestañas */}
            <div
              className="grid grid-cols-2 gap-1.5 p-1 rounded-xl mb-4"
              role="tablist"
              aria-label="Navegador en iPhone"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'safari'}
                onClick={() => {
                  fxTap();
                  setActiveTab('safari');
                }}
                className="py-2 px-2.5 rounded-lg text-[11.5px] font-bold flex items-center justify-center gap-1.5 border-0 cursor-pointer transition-colors"
                style={{
                  background: activeTab === 'safari' ? 'var(--bg-card)' : 'transparent',
                  color: activeTab === 'safari' ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: activeTab === 'safari' ? 'var(--shadow-sm)' : 'none',
                }}
              >
                <Compass size={13} />
                Estoy en Safari
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'other'}
                onClick={() => {
                  fxTap();
                  setActiveTab('other');
                }}
                className="py-2 px-2.5 rounded-lg text-[11.5px] font-bold flex items-center justify-center gap-1.5 border-0 cursor-pointer transition-colors"
                style={{
                  background: activeTab === 'other' ? 'var(--bg-card)' : 'transparent',
                  color: activeTab === 'other' ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: activeTab === 'other' ? 'var(--shadow-sm)' : 'none',
                }}
              >
                <ExternalLink size={13} />
                WhatsApp / IG / Otro
              </button>
            </div>

            {/* Lista de pasos */}
            <ol className="list-none p-0 m-0 space-y-2.5">
              {steps.map((step) => (
                <li
                  key={`${activeTab}-${step.num}`}
                  className="p-3 rounded-xl flex items-start gap-3"
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 9,
                      flexShrink: 0,
                      background: 'var(--brand-soft)',
                      color: 'var(--fare-fg)',
                      border: '1px solid color-mix(in srgb, var(--brand) 30%, transparent)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <StepIcon type={step.iconType} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span
                        className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded"
                        style={{
                          background: 'var(--bg-surface)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        Paso {step.num}
                      </span>
                      <h3
                        className="text-[12.5px] font-bold m-0 leading-snug"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {step.title}
                      </h3>
                    </div>
                    <p
                      className="text-[11.5px] leading-relaxed m-0 mt-1"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {step.desc}
                    </p>

                    {step.showCopyAction && (
                      <button
                        type="button"
                        onClick={handleCopyUrl}
                        className="rq-btn-secondary mt-2.5 px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5"
                      >
                        {copiedLink ? (
                          <>
                            <Check size={13} style={{ color: 'var(--mangle)' }} />
                            Enlace copiado: rutaquilla.me
                          </>
                        ) : (
                          <>
                            <Copy size={13} />
                            Copiar enlace (rutaquilla.me)
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ol>

            {/* Vista rápida de la barra de Safari */}
            {activeTab === 'safari' && (
              <div
                className="mt-3.5 p-3 rounded-xl flex items-center justify-between gap-2"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px dashed var(--border-color)',
                }}
              >
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Busca este ícono en la barra inferior de Safari:
                </span>
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex-shrink-0"
                  style={{
                    background: 'var(--caribe-soft)',
                    color: 'var(--caribe)',
                    border: '1px solid color-mix(in srgb, var(--caribe) 28%, transparent)',
                  }}
                >
                  <IOSShareIcon size={14} color="var(--caribe)" />
                  Compartir
                </span>
              </div>
            )}
          </div>

          {/* Footer */}
          <div
            className="px-4 py-3 flex items-center justify-between gap-2"
            style={{
              borderTop: '1px solid var(--border-color)',
              background: 'var(--bg-surface)',
              flexShrink: 0,
            }}
          >
            <span className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
              Sin descargas · Pantalla completa
            </span>
            <button
              type="button"
              onClick={() => {
                fxRouteFound();
                onClose?.();
              }}
              className="rq-btn-primary px-4 py-2 text-[12px] font-bold"
            >
              Entendido
            </button>
          </div>
        </Motion.div>
      </div>
    </AnimatePresence>
  );
}

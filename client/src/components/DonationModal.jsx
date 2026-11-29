/**
 * ============================================
 * RutaQuilla - Modal de Donaciones y Apoyo
 * ============================================
 *
 * Permite a los usuarios apoyar voluntariamente el mantenimiento
 * de servidores, mapas y desarrollo de RutaQuilla mediante enlace
 * de pago (Wompi, Mercado Pago, Ko-fi, PayPal) o transferencias
 * en Colombia (Nequi, Daviplata, Llave Bre-B).
 */

import { useState } from 'react';
import {
  X,
  Heart,
  ExternalLink,
  Copy,
  Check,
  Server,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { fxTap, fxRouteFound } from '../utils/soundAndHaptics';
import { useToast } from '../context/ToastContext';

const DEFAULT_DONATION = {
  enabled: true,
  title: 'Apoya a RutaQuilla',
  message:
    'RutaQuilla es gratuita e independiente. Tu aporte voluntario nos ayuda a cubrir servidores, mapas y mantener la plataforma funcionando para toda Barranquilla.',
  primaryUrl: '',
  primaryLabel: 'Realizar donación',
  nequiNumber: '',
  daviplataNumber: '',
  llaveBreB: '',
  accountHolder: '',
};

export default function DonationModal({
  isOpen,
  donationConfig,
  onClose,
  onShowLegal,
}) {
  if (!isOpen) return null;
  return (
    <DonationModalContent
      donationConfig={donationConfig}
      onClose={onClose}
      onShowLegal={onShowLegal}
    />
  );
}

function DonationModalContent({ donationConfig, onClose, onShowLegal }) {
  const toast = useToast();
  const [copiedKey, setCopiedKey] = useState(null);

  const cfg = { ...DEFAULT_DONATION, ...(donationConfig || {}) };
  const safeUrl = /^https:\/\//i.test(String(cfg.primaryUrl || '').trim())
    ? String(cfg.primaryUrl).trim()
    : '';

  const transferMethods = [
    cfg.nequiNumber && { id: 'nequi', label: 'Nequi', value: cfg.nequiNumber, accent: '#E5484D' },
    cfg.daviplataNumber && { id: 'daviplata', label: 'Daviplata', value: cfg.daviplataNumber, accent: '#FFC21A' },
    cfg.llaveBreB && { id: 'breb', label: 'Llave Bre-B / Banco', value: cfg.llaveBreB, accent: '#3B8BF0' },
  ].filter(Boolean);

  const hasAnyMethod = Boolean(safeUrl || transferMethods.length > 0);

  const handleCopy = async (id, label, value) => {
    fxTap();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      }
      setCopiedKey(id);
      toast.success(`${label} copiado al portapapeles`);
      setTimeout(() => setCopiedKey(null), 2400);
    } catch {
      toast.info(`${label}: ${value}`);
    }
  };

  const handleOpenExternal = () => {
    if (!safeUrl) return;
    fxRouteFound();
    window.open(safeUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="fixed inset-0 z-[2200] flex items-center justify-center p-3 sm:p-4 animate-fade-in"
      style={{ background: 'rgba(13, 16, 20, 0.72)', backdropFilter: 'blur(6px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rq-donation-title"
    >
      <div
        className="w-full max-w-[450px] rounded-2xl overflow-hidden animate-slide-up"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Barra superior de señalética */}
        <div style={{ display: 'flex', height: 3 }}>
          <div style={{ width: '46%', background: 'var(--brand)' }} />
          <div style={{ width: '28%', background: 'var(--mangle)' }} />
          <div style={{ width: '26%', background: 'var(--caribe)' }} />
        </div>

        {/* Cabecera */}
        <div
          className="px-5 py-4 flex items-start justify-between gap-3"
          style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-color)' }}
        >
          <div className="min-w-0">
            <div
              className="font-mono inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider mb-1.5"
              style={{ background: 'var(--mangle-soft)', color: 'var(--mangle)' }}
            >
              <Heart size={11} />
              Apoyo voluntario · Barranquilla
            </div>
            <h2
              id="rq-donation-title"
              className="font-display text-[17.5px] font-extrabold leading-snug m-0"
              style={{ color: 'var(--text-primary)' }}
            >
              {cfg.title || 'Apoya a RutaQuilla'}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              fxTap();
              onClose?.();
            }}
            aria-label="Cerrar ventana de donación"
            className="rq-icon-btn"
            style={{ width: 32, height: 32 }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="p-4 sm:p-5 space-y-3.5 max-h-[68vh] overflow-y-auto">
          <p className="text-[13px] leading-relaxed m-0" style={{ color: 'var(--text-secondary)' }}>
            {cfg.message}
          </p>

          {/* Destino del apoyo */}
          <div
            className="grid grid-cols-2 gap-2"
          >
            <div
              className="p-2.5 rounded-xl flex items-center gap-2"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            >
              <Server size={14} color="var(--brand)" className="flex-shrink-0" />
              <span className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Servidores 24/7 y mapas
              </span>
            </div>
            <div
              className="p-2.5 rounded-xl flex items-center gap-2"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            >
              <Smartphone size={14} color="var(--mangle)" className="flex-shrink-0" />
              <span className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Mejoras web y Android
              </span>
            </div>
          </div>

          {/* Medios de transferencia Colombia */}
          {transferMethods.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="rq-section-label">Transferencia directa (Colombia)</span>
                {cfg.accountHolder && (
                  <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--text-secondary)' }}>
                    Titular: {cfg.accountHolder}
                  </span>
                )}
              </div>

              {transferMethods.map((m) => {
                const isCopied = copiedKey === m.id;
                return (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-xl flex items-center justify-between gap-2"
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                      borderLeft: `3px solid ${m.accent}`,
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-bold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                        {m.label}
                      </div>
                      <div className="font-mono text-[13px] font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {m.value}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(m.id, m.label, m.value)}
                      className="rq-chip"
                      style={{
                        padding: '5px 10px',
                        fontSize: 11,
                        color: isCopied ? 'var(--mangle)' : 'var(--brand)',
                      }}
                    >
                      {isCopied ? <Check size={12} /> : <Copy size={12} />}
                      {isCopied ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {!hasAnyMethod && (
            <div
              className="p-3 rounded-xl text-[12px] leading-relaxed"
              style={{
                background: 'var(--brand-soft)',
                border: '1px solid color-mix(in srgb, var(--brand) 35%, transparent)',
                color: 'var(--text-primary)',
              }}
            >
              Aún no se han configurado los medios de aporte desde el panel administrativo. Muy pronto podrás apoyarnos por Nequi, Daviplata o enlace de pago seguro.
            </div>
          )}

          <div className="flex items-start gap-2 text-[10.5px] leading-snug" style={{ color: 'var(--text-muted)' }}>
            <ShieldCheck size={13} color="var(--mangle)" className="flex-shrink-0 mt-0.5" />
            <span>
              Aporte 100% voluntario y no obligatorio para usar RutaQuilla.{' '}
              {onShowLegal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onShowLegal('terms');
                  }}
                  className="bg-transparent border-0 p-0 underline cursor-pointer font-semibold"
                  style={{ color: 'var(--caribe)', fontSize: 'inherit' }}
                >
                  Ver condiciones legales
                </button>
              )}
            </span>
          </div>
        </div>

        {/* Acciones */}
        <div
          className="px-5 py-3.5 flex items-center justify-between gap-2.5"
          style={{ background: 'var(--bg-surface)', borderTop: '1px solid var(--border-color)' }}
        >
          <button
            type="button"
            onClick={() => {
              fxTap();
              onClose?.();
            }}
            className="rq-btn-secondary px-3.5 py-2 text-xs font-semibold"
          >
            Cerrar
          </button>

          {safeUrl ? (
            <button
              type="button"
              onClick={handleOpenExternal}
              className="rq-btn-primary px-4 py-2 text-xs font-bold flex-1 inline-flex items-center justify-center gap-1.5"
            >
              <Heart size={13} />
              {cfg.primaryLabel || 'Realizar donación'}
              <ExternalLink size={12} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                fxTap();
                onClose?.();
              }}
              className="rq-btn-primary px-4 py-2 text-xs font-bold flex-1 inline-flex items-center justify-center gap-1.5"
            >
              <Heart size={13} />
              Gracias por apoyar el proyecto
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

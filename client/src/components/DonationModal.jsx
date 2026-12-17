/**
 * ============================================
 * RutaQuilla - Modal de Donaciones y Apoyo
 * ============================================
 *
 * Presenta de forma clara, interactiva y elegante:
 * 1. Meta interactiva de Ko-fi (progreso en vivo + simulador de impacto por aporte)
 * 2. Ko-fi (tarjeta débito/crédito o PayPal)
 * 3. Llave Bre-B / Nequi Negocios (si está configurada en Admin)
 * 4. Otras cuentas directas (Nequi / Daviplata, si están configuradas)
 */

import { useState, useEffect } from 'react';
import {
  X,
  Heart,
  ExternalLink,
  Copy,
  Check,
  Server,
  ShieldCheck,
  Smartphone,
  QrCode,
  KeyRound,
  Coffee,
  Target,
  Sparkles,
  Award,
  Crown,
} from 'lucide-react';
import { fxTap, fxRouteFound } from '../utils/soundAndHaptics';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { mapsAPI } from '../services/api';
import { BusSolidarioSvg } from './BarranquillaIllustrations';

const DEFAULT_DONATION = {
  enabled: true,
  title: 'Apoya a RutaQuilla',
  message:
    'RutaQuilla es gratuita e independiente. Tu aporte voluntario nos ayuda a cubrir servidores, mapas y mantener la plataforma funcionando para toda Barranquilla.',
  primaryUrl: '',
  primaryLabel: 'Apoyar en Ko-fi',
  nequiNumber: '',
  daviplataNumber: '',
  llaveBreB: '',
  accountHolder: '',
  goalEnabled: true,
  goalTitle: 'Meta Ko-fi · Servidores y dominio',
  goalDescription:
    'Ayúdanos a cubrir el alojamiento del servidor, el dominio rutaquilla.me, las bases de datos y las nuevas funciones de la web y app Android para toda Barranquilla.',
  goalCurrent: 0,
  goalTarget: 50,
  goalCurrency: 'USD',
};

const IMPACT_TIERS_USD = [
  { id: 'coffee', amount: 1, label: '$1 USD', sub: 'Un café' },
  { id: 'pass', amount: 3, label: '$3 USD', sub: 'Recomendado', badge: true },
  { id: 'boost', amount: 5, label: '$5 USD', sub: 'Impulsor' },
];

const IMPACT_TIERS_COP = [
  { id: 'coffee', amount: 5000, label: '$5.000', sub: 'Un tinto' },
  { id: 'pass', amount: 12000, label: '$12.000', sub: 'Recomendado', badge: true },
  { id: 'boost', amount: 25000, label: '$25.000', sub: 'Impulsor' },
];

function formatGoalAmount(val, currency) {
  const num = Number(val) || 0;
  if (currency === 'COP') {
    return `$${Math.round(num).toLocaleString('es-CO')} COP`;
  }
  const formatted = Number.isInteger(num) ? num.toLocaleString('es-CO') : num.toFixed(1);
  return `$${formatted} USD`;
}

export default function DonationModal({
  isOpen,
  donationConfig,
  onClose,
  onShowLegal,
}) {
  const { refreshPublicConfig } = useAuth();

  useEffect(() => {
    if (isOpen) {
      refreshPublicConfig?.({ force: true });
    }
  }, [isOpen, refreshPublicConfig]);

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
  const [showQr, setShowQr] = useState(false);
  const [selectedTierId, setSelectedTierId] = useState('pass');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const hasServer = Boolean(donationConfig && typeof donationConfig === 'object');
  const cfg = {
    ...DEFAULT_DONATION,
    ...(hasServer ? donationConfig : {}),
    nequiNumber: hasServer ? String(donationConfig.nequiNumber || '').trim() : '',
    daviplataNumber: hasServer ? String(donationConfig.daviplataNumber || '').trim() : '',
    llaveBreB: hasServer ? String(donationConfig.llaveBreB || '').trim() : '',
    accountHolder: hasServer ? String(donationConfig.accountHolder || '').trim() : '',
    primaryUrl: hasServer ? String(donationConfig.primaryUrl || '').trim() : '',
    primaryLabel: hasServer
      ? String(donationConfig.primaryLabel || '').trim() || DEFAULT_DONATION.primaryLabel
      : DEFAULT_DONATION.primaryLabel,
    goalEnabled: hasServer ? donationConfig.goalEnabled !== false : true,
    goalTitle: hasServer
      ? String(donationConfig.goalTitle || '').trim() || DEFAULT_DONATION.goalTitle
      : DEFAULT_DONATION.goalTitle,
    goalDescription: hasServer
      ? String(donationConfig.goalDescription || '').trim() || DEFAULT_DONATION.goalDescription
      : DEFAULT_DONATION.goalDescription,
    goalCurrent: hasServer ? Math.max(0, Number(donationConfig.goalCurrent || 0)) : 0,
    goalTarget: hasServer ? Math.max(1, Number(donationConfig.goalTarget || 50)) : 50,
    goalCurrency: hasServer && donationConfig.goalCurrency === 'COP' ? 'COP' : 'USD',
  };

  const safeUrl = /^https:\/\//i.test(String(cfg.primaryUrl || '').trim())
    ? String(cfg.primaryUrl).trim()
    : '';

  const transferMethods = [
    cfg.nequiNumber && { id: 'nequi', label: 'Nequi', value: cfg.nequiNumber, accent: '#E5484D' },
    cfg.daviplataNumber && { id: 'daviplata', label: 'Daviplata', value: cfg.daviplataNumber, accent: '#FFC21A' },
  ].filter(Boolean);

  const hasBreB = Boolean(String(cfg.llaveBreB || '').trim());
  const hasAnyMethod = Boolean(safeUrl || hasBreB || transferMethods.length > 0);
  const showOfficialQr = hasBreB && String(cfg.llaveBreB).trim() === '0093752088';

  const tiers = cfg.goalCurrency === 'COP' ? IMPACT_TIERS_COP : IMPACT_TIERS_USD;
  const selectedTier = tiers.find((t) => t.id === selectedTierId) || tiers[1];
  const basePct = Math.min(100, Math.round((cfg.goalCurrent / cfg.goalTarget) * 100));
  const projectedTotal = cfg.goalCurrent + (selectedTier?.amount || 0);
  const projectedPct = Math.min(100, Math.round((projectedTotal / cfg.goalTarget) * 100));
  const boostPct = Math.max(0, projectedPct - basePct);
  const remaining = Math.max(0, cfg.goalTarget - cfg.goalCurrent);

  const handleCopy = async (id, label, value) => {
    fxTap();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      }
      setCopiedKey(id);
      toast.success(`${label} copiada al portapapeles`);
      setTimeout(() => setCopiedKey(null), 2400);
    } catch {
      toast.info(`${label}: ${value}`);
    }
  };

  const handleOpenExternal = () => {
    if (!safeUrl) return;
    fxRouteFound();
    mapsAPI.trackEvent('donation_click');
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
        className="w-full max-w-[480px] rounded-2xl overflow-hidden animate-slide-up"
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

        {/* Cuerpo con secciones bien separadas */}
        <div className="p-4 sm:p-5 space-y-4 max-h-[73vh] overflow-y-auto">
          <div className="space-y-3">
            <div
              className="rounded-xl p-3 flex flex-col sm:flex-row items-center gap-3"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
            >
              <BusSolidarioSvg />
              <p className="text-[12.5px] leading-relaxed m-0" style={{ color: 'var(--text-secondary)' }}>
                {cfg.message}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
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
          </div>

          {/* Meta Interactiva Ko-fi */}
          {cfg.goalEnabled && (
            <div
              className="p-3.5 rounded-xl space-y-3"
              style={{
                background: 'linear-gradient(145deg, color-mix(in srgb, var(--caribe) 8%, var(--bg-surface)), var(--bg-surface))',
                border: '1px solid color-mix(in srgb, var(--caribe) 38%, var(--border-color))',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Target size={13} color="var(--caribe)" />
                    <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--caribe)' }}>
                      {cfg.goalTitle}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1.5 mt-1 flex-wrap">
                    <span className="font-mono text-[18px] font-extrabold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                      {formatGoalAmount(cfg.goalCurrent, cfg.goalCurrency)}
                    </span>
                    <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      de {formatGoalAmount(cfg.goalTarget, cfg.goalCurrency)}
                    </span>
                  </div>
                </div>

                <span
                  className="font-mono text-[11px] font-extrabold px-2 py-0.5 rounded-md tabular-nums flex-shrink-0"
                  style={{
                    background: basePct >= 100 ? 'var(--mangle-soft)' : 'var(--caribe-soft)',
                    color: basePct >= 100 ? 'var(--mangle)' : 'var(--caribe)',
                  }}
                >
                  {basePct}%
                </span>
              </div>

              {/* Barra interactiva: progreso actual + proyección con tu aporte */}
              <div className="space-y-1.5">
                <div
                  className="w-full rounded-full overflow-hidden flex"
                  style={{ height: 10, background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
                >
                  <div
                    className="rq-goal-shimmer h-full"
                    style={{
                      width: `${Math.max(basePct > 0 ? 4 : 0, basePct)}%`,
                      background: 'linear-gradient(90deg, var(--caribe), var(--mangle))',
                      transition: 'width 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  />
                  {boostPct > 0 && (
                    <div
                      className="h-full"
                      style={{
                        width: `${boostPct}%`,
                        background: 'color-mix(in srgb, var(--brand) 75%, transparent)',
                        transition: 'width 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    />
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 text-[10.5px] flex-wrap">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {remaining > 0
                      ? `Faltan ${formatGoalAmount(remaining, cfg.goalCurrency)} para cubrir la meta`
                      : '¡Meta alcanzada! Todo aporte extra impulsa mejoras'}
                  </span>
                  {selectedTier && (
                    <span className="font-mono font-bold" style={{ color: 'var(--brand)' }}>
                      Con {selectedTier.label} → {projectedPct}%
                    </span>
                  )}
                </div>
              </div>

              {/* Simulador táctil de aporte */}
              <div className="space-y-1.5 pt-0.5">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  <Sparkles size={10} color="var(--brand)" />
                  Simula tu aporte para la meta:
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {tiers.map((tier) => {
                    const active = tier.id === selectedTier?.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => {
                          fxTap();
                          setSelectedTierId(tier.id);
                        }}
                        className="rq-pressable rounded-xl p-2 text-center cursor-pointer transition-all"
                        style={{
                          background: active ? 'var(--brand-soft)' : 'var(--bg-card)',
                          border: `1.5px solid ${active ? 'var(--brand)' : 'var(--border-color)'}`,
                        }}
                      >
                        <div className="font-mono text-[12px] font-extrabold" style={{ color: active ? 'var(--brand)' : 'var(--text-primary)' }}>
                          {tier.label}
                        </div>
                        <div className="text-[9.5px] truncate mt-0.5" style={{ color: active ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                          {tier.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {cfg.goalDescription && (
                <p className="text-[11.5px] leading-snug m-0" style={{ color: 'var(--text-secondary)' }}>
                  {cfg.goalDescription}
                </p>
              )}
            </div>
          )}

          {/* Beneficios para Impulsores Quilla (Incentivos para donantes) */}
          <div
            className="p-3.5 rounded-xl space-y-2.5"
            style={{
              background: 'linear-gradient(145deg, color-mix(in srgb, var(--brand) 9%, var(--bg-surface)), var(--bg-surface))',
              border: '1px solid color-mix(in srgb, var(--brand) 38%, var(--border-color))',
            }}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span
                className="font-mono text-[10px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5"
                style={{ color: 'var(--fare-fg)' }}
              >
                <Crown size={12} />
                Beneficios para Impulsores Quilla
              </span>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{ background: 'var(--brand-soft)', color: 'var(--fare-fg)' }}
              >
                Agradecimiento especial
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div
                className="p-2.5 rounded-lg"
                style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--text-primary)' }}>
                  <Award size={12} color="var(--brand)" className="flex-shrink-0" />
                  <span>Insignia única</span>
                </div>
                <p className="text-[10.5px] m-0 mt-1 leading-snug" style={{ color: 'var(--text-muted)' }}>
                  Distintivo <strong style={{ color: 'var(--text-secondary)' }}>💛 Impulsor Quilla</strong> en tu Passport, foro y ranking.
                </p>
              </div>

              <div
                className="p-2.5 rounded-lg"
                style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--text-primary)' }}>
                  <Sparkles size={12} color="var(--caribe)" className="flex-shrink-0" />
                  <span>Estilos libres</span>
                </div>
                <p className="text-[10.5px] m-0 mt-1 leading-snug" style={{ color: 'var(--text-muted)' }}>
                  Todos los marcos animados, degradados y banners de Barranquilla desde Nivel 1.
                </p>
              </div>

              <div
                className="p-2.5 rounded-lg"
                style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--text-primary)' }}>
                  <ShieldCheck size={12} color="var(--mangle)" className="flex-shrink-0" />
                  <span>Quilla-Pass</span>
                </div>
                <p className="text-[10.5px] m-0 mt-1 leading-snug" style={{ color: 'var(--text-muted)' }}>
                  Experiencia sin anuncios y prioridad al sugerir nuevas rutas o ajustes.
                </p>
              </div>
            </div>

            <p className="text-[10.5px] m-0 leading-snug" style={{ color: 'var(--text-secondary)' }}>
              Para activarlos en tu cuenta, deja tu correo de RutaQuilla en el mensaje de Ko-fi o envía tu comprobante por Instagram a{' '}
              <strong style={{ color: 'var(--fare-fg)' }}>@ruta.quilla</strong>.
            </p>
          </div>

          {/* Apartado 1: Ko-fi */}
          {safeUrl && (
            <div className="space-y-2 pt-1" style={{ borderTop: '1px solid var(--border-color)' }}>
              <span className="rq-section-label block pt-2">Plataforma internacional (Tarjeta / PayPal)</span>
              <div
                className="p-3.5 rounded-xl space-y-3"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid color-mix(in srgb, var(--caribe) 35%, var(--border-color))',
                  borderLeft: '4px solid var(--caribe)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span
                      className="font-mono text-[10px] font-extrabold uppercase px-2 py-0.5 rounded inline-flex items-center gap-1"
                      style={{ background: 'var(--caribe-soft)', color: 'var(--caribe)' }}
                    >
                      <Coffee size={11} />
                      Ko-fi · RutaQuilla
                    </span>
                    <p className="text-[12px] leading-snug m-0 mt-2" style={{ color: 'var(--text-secondary)' }}>
                      Aporta desde <strong style={{ color: 'var(--text-primary)' }}>$1 USD</strong> con tarjeta débito/crédito o PayPal de forma segura.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleOpenExternal}
                  className="rq-btn-primary rq-pressable w-full py-2.5 px-4 text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <Coffee size={14} />
                  {selectedTier
                    ? `${cfg.primaryLabel || 'Apoyar en Ko-fi'} (${selectedTier.label})`
                    : cfg.primaryLabel || 'Apoyar en Ko-fi'}
                  <ExternalLink size={12} />
                </button>
              </div>
            </div>
          )}

          {/* Apartado 2: Llave Bre-B · Nequi Negocios */}
          {hasBreB && (
            <div className="space-y-2 pt-1" style={{ borderTop: '1px solid var(--border-color)' }}>
              <span className="rq-section-label block pt-2">Llave Bre-B · Transferencia inmediata</span>
              <div
                className="p-3.5 rounded-xl space-y-3"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid color-mix(in srgb, var(--mangle) 38%, var(--border-color))',
                  borderLeft: '4px solid var(--mangle)',
                }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className="font-mono text-[10px] font-extrabold uppercase px-2 py-0.5 rounded"
                    style={{ background: 'var(--mangle-soft)', color: 'var(--mangle)' }}
                  >
                    Bre-B · Nequi Negocios
                  </span>
                  {cfg.accountHolder && (
                    <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--text-secondary)' }}>
                      {cfg.accountHolder}
                    </span>
                  )}
                </div>

                <div
                  className="p-2.5 rounded-lg flex items-center justify-between gap-2"
                  style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: 'var(--plate-bg)', color: 'var(--plate-fg)' }}
                    >
                      <KeyRound size={14} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[9.5px] font-mono uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                        Llave Bre-B
                      </div>
                      <div className="font-mono text-[15px] font-extrabold tracking-wider truncate" style={{ color: 'var(--text-primary)' }}>
                        {cfg.llaveBreB}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {showOfficialQr && (
                      <button
                        type="button"
                        onClick={() => {
                          fxTap();
                          setShowQr((v) => !v);
                        }}
                        className="rq-chip"
                        style={{
                          padding: '5px 9px',
                          fontSize: 11,
                          color: showQr ? 'var(--mangle)' : 'var(--text-secondary)',
                        }}
                      >
                        <QrCode size={12} />
                        {showQr ? 'Ocultar QR' : 'Ver QR'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopy('breb', 'Llave Bre-B', cfg.llaveBreB)}
                      className="rq-chip"
                      style={{
                        padding: '5px 10px',
                        fontSize: 11,
                        color: copiedKey === 'breb' ? 'var(--mangle)' : 'var(--text-primary)',
                        borderColor: 'color-mix(in srgb, var(--brand) 45%, var(--border-color))',
                      }}
                    >
                      {copiedKey === 'breb' ? <Check size={12} /> : <Copy size={12} />}
                      {copiedKey === 'breb' ? 'Copiada' : 'Copiar'}
                    </button>
                  </div>
                </div>

                {showOfficialQr && showQr && (
                  <div className="pt-1 flex flex-col items-center text-center animate-fade-in">
                    <div
                      className="p-2.5 rounded-xl bg-white"
                      style={{
                        border: '1px solid var(--border-color)',
                        boxShadow: 'var(--shadow-sm)',
                      }}
                    >
                      <img
                        src="/breb-qr.png"
                        alt="Código QR Bre-B Nequi Negocios RutaQuilla"
                        style={{ width: 172, height: 172, display: 'block', borderRadius: 6 }}
                      />
                    </div>
                    <p className="text-[10.5px] m-0 mt-2" style={{ color: 'var(--text-muted)' }}>
                      Escanea desde Nequi, Bancolombia, Daviplata o cualquier app con Bre-B
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Apartado 3: Nequi / Daviplata */}
          {transferMethods.length > 0 && (
            <div className="space-y-2.5 pt-1" style={{ borderTop: '1px solid var(--border-color)' }}>
              <span className="rq-section-label block pt-2">Cuentas directas (Colombia)</span>
              <div className="space-y-2.5">
                {transferMethods.map((m) => {
                  const isCopied = copiedKey === m.id;
                  return (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl flex items-center justify-between gap-2"
                      style={{
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-color)',
                        borderLeft: `4px solid ${m.accent}`,
                      }}
                    >
                      <div className="min-w-0">
                        <div className="text-[10.5px] font-bold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                          {m.label}
                        </div>
                        <div className="font-mono text-[14px] font-bold truncate" style={{ color: 'var(--text-primary)' }}>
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
                          color: isCopied ? 'var(--mangle)' : 'var(--text-primary)',
                        }}
                      >
                        {isCopied ? <Check size={12} /> : <Copy size={12} />}
                        {isCopied ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                  );
                })}
              </div>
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
              Aún no se han configurado los medios de aporte desde el panel administrativo.
            </div>
          )}

          <div
            className="pt-3 flex items-start gap-2 text-[10.5px] leading-snug"
            style={{ color: 'var(--text-muted)', borderTop: '1px solid var(--border-color)' }}
          >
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

        {/* Footer limpio */}
        <div
          className="px-5 py-3 flex items-center justify-end"
          style={{ background: 'var(--bg-surface)', borderTop: '1px solid var(--border-color)' }}
        >
          <button
            type="button"
            onClick={() => {
              fxTap();
              onClose?.();
            }}
            className="rq-btn-secondary px-4 py-2 text-xs font-semibold"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

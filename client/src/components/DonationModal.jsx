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
  Send,
  CheckCircle2,
  Loader2,
  Mail,
} from 'lucide-react';
import { fxTap, fxRouteFound } from '../utils/soundAndHaptics';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { mapsAPI, donationsAPI } from '../services/api';
import { trackEvent } from '../utils/analytics';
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

const COP_AMOUNT_PRESETS = [5000, 10000, 15000, 20000];

const CLAIM_CHANNELS = [
  { id: 'breb', label: 'Bre-B / Nequi' },
  { id: 'nequi', label: 'Nequi' },
  { id: 'daviplata', label: 'Daviplata' },
  { id: 'kofi', label: 'Ko-fi' },
];

export default function DonationModal({
  isOpen,
  donationConfig,
  onClose,
  onShowLegal,
}) {
  const { user, isAuthenticated, refreshPublicConfig } = useAuth();

  useEffect(() => {
    if (isOpen) {
      refreshPublicConfig?.({ force: true });
      trackEvent('donation_modal_opened');
    }
  }, [isOpen, refreshPublicConfig]);

  if (!isOpen) return null;
  return (
    <DonationModalContent
      user={user}
      isAuthenticated={isAuthenticated}
      donationConfig={donationConfig}
      onClose={onClose}
      onShowLegal={onShowLegal}
    />
  );
}

function DonationModalContent({ user, isAuthenticated, donationConfig, onClose, onShowLegal }) {
  const toast = useToast();
  const [copiedKey, setCopiedKey] = useState(null);
  const [showQr, setShowQr] = useState(false);
  const [selectedTierId, setSelectedTierId] = useState('pass');

  // Formulario de reporte de transferencia ("Ya transferí · Activar mi Quilla-Pass")
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [claimChannel, setClaimChannel] = useState('breb');
  const [claimAmount, setClaimAmount] = useState('10000');
  const [claimDonorName, setClaimDonorName] = useState(() => user?.name || '');
  const [claimEmail, setClaimEmail] = useState(() => user?.email || '');
  const [claimReference, setClaimReference] = useState('');
  const [claimSubmitting, setClaimSubmitting] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [claimSubmitted, setClaimSubmitted] = useState(false);
  const [claimAcceptedTerms, setClaimAcceptedTerms] = useState(false);
  const [claimAcceptedPrivacy, setClaimAcceptedPrivacy] = useState(false);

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
    trackEvent('donation_action', { method: id });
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
    trackEvent('donation_action', { method: 'kofi' });
    window.open(safeUrl, '_blank', 'noopener,noreferrer');
  };

  const handleClaimSubmit = async (e) => {
    e.preventDefault();
    setClaimError('');

    const parsedAmount = Number(String(claimAmount || '').replace(/[^\d.]/g, ''));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setClaimError('Ingresa un monto válido mayor a 0.');
      return;
    }

    const cleanName = claimDonorName.trim();
    if (cleanName.length < 2) {
      setClaimError('Ingresa el nombre del titular desde donde enviaste el aporte.');
      return;
    }

    const cleanEmail = (isAuthenticated && user?.email ? user.email : claimEmail).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setClaimError('Ingresa el correo válido de tu cuenta en RutaQuilla.');
      return;
    }

    if (!claimAcceptedTerms || !claimAcceptedPrivacy) {
      setClaimError('Debes aceptar los Términos y la Política de Privacidad por separado.');
      return;
    }

    setClaimSubmitting(true);
    try {
      const res = await donationsAPI.submitClaim({
        channel: claimChannel,
        amount: parsedAmount,
        currency: claimChannel === 'kofi' ? 'USD' : 'COP',
        donorName: cleanName,
        email: cleanEmail,
        reference: claimReference.trim(),
        acceptedTerms: true,
        acceptedPrivacy: true,
      });
      fxRouteFound();
      trackEvent('donation_action', { method: `claim_${claimChannel}` });
      setClaimSubmitted(true);
      toast.success(res?.message || '¡Aviso de aporte enviado!');
    } catch (err) {
      setClaimError(err?.message || 'No pudimos enviar el aviso. Intenta nuevamente.');
    } finally {
      setClaimSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2200] flex items-center justify-center rq-modal-backdrop animate-fade-in"
      style={{ background: 'rgba(13, 16, 20, 0.72)', backdropFilter: 'blur(6px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rq-donation-title"
    >
      <div
        className="w-full max-w-[480px] rounded-2xl rq-modal-dialog animate-slide-up"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Barra superior de señalética */}
        <div style={{ display: 'flex', height: 3, flexShrink: 0 }}>
          <div style={{ width: '46%', background: 'var(--brand)' }} />
          <div style={{ width: '28%', background: 'var(--mangle)' }} />
          <div style={{ width: '26%', background: 'var(--caribe)' }} />
        </div>

        {/* Cabecera */}
        <div
          className="px-5 py-4 flex items-start justify-between gap-3 flex-shrink-0"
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

        {/* Cuerpo con secciones bien separadas y orden claro */}
        <div className="p-4 sm:p-5 space-y-4 rq-modal-body">
          {/* 1. Resumen compacto */}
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

          {/* 2. Beneficios para Impulsores Quilla (antes de la Meta Ko-fi) */}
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

            {isAuthenticated && user?.email ? (
              <div
                className="p-2.5 rounded-lg space-y-1.5"
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid color-mix(in srgb, var(--brand) 36%, var(--border-color))',
                }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Mail size={12} color="var(--brand)" className="flex-shrink-0" />
                    <span className="text-[10.5px] font-medium truncate" style={{ color: 'var(--text-secondary)' }}>
                      Tu correo en RutaQuilla:{' '}
                      <strong className="font-mono" style={{ color: 'var(--text-primary)' }}>
                        {user.email}
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('user_email', 'Correo de tu cuenta', user.email)}
                    className="rq-chip flex-shrink-0"
                    style={{
                      padding: '3px 8px',
                      fontSize: 10.5,
                      color: copiedKey === 'user_email' ? 'var(--mangle)' : 'var(--fare-fg)',
                    }}
                  >
                    {copiedKey === 'user_email' ? <Check size={11} /> : <Copy size={11} />}
                    {copiedKey === 'user_email' ? 'Copiado' : 'Copiar correo'}
                  </button>
                </div>
                <p className="text-[10px] m-0 leading-snug" style={{ color: 'var(--text-muted)' }}>
                  Si usas este mismo correo en <strong style={{ color: 'var(--text-secondary)' }}>Ko-fi</strong> (o lo pones en el mensaje), tu Quilla-Pass se activa <strong style={{ color: 'var(--mangle)' }}>automáticamente</strong>.
                </p>
              </div>
            ) : (
              <p className="text-[10.5px] m-0 leading-snug" style={{ color: 'var(--text-secondary)' }}>
                Si donas por <strong style={{ color: 'var(--text-primary)' }}>Ko-fi</strong>, usa el mismo correo de tu cuenta RutaQuilla (o escríbelo en el mensaje) para activar tu Quilla-Pass automáticamente.
              </p>
            )}
          </div>

          {/* 3. Meta Ko-fi + Enlace directo unificados */}
          {(cfg.goalEnabled || safeUrl) && (
            <div className="space-y-2 pt-1" style={{ borderTop: '1px solid var(--border-color)' }}>
              <span className="rq-section-label block pt-2">
                Apoyo internacional · Ko-fi (Tarjeta / PayPal)
              </span>
              <div
                className="p-3.5 rounded-xl space-y-3"
                style={{
                  background: 'linear-gradient(145deg, color-mix(in srgb, var(--caribe) 8%, var(--bg-surface)), var(--bg-surface))',
                  border: '1px solid color-mix(in srgb, var(--caribe) 38%, var(--border-color))',
                  borderLeft: '4px solid var(--caribe)',
                }}
              >
                {cfg.goalEnabled && (
                  <>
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
                  </>
                )}

                {safeUrl && (
                  <div
                    className={cfg.goalEnabled ? 'space-y-2.5 pt-3' : 'space-y-2.5'}
                    style={
                      cfg.goalEnabled
                        ? { borderTop: '1px solid color-mix(in srgb, var(--caribe) 24%, var(--border-color))' }
                        : undefined
                    }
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
                        <p className="text-[12px] leading-snug m-0 mt-1.5" style={{ color: 'var(--text-secondary)' }}>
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
                )}
              </div>
            </div>
          )}

          {/* 4. Llave Bre-B · Nequi Negocios y cuentas directas Colombia */}
          {(hasBreB || transferMethods.length > 0) && (
            <div className="space-y-2.5 pt-1" style={{ borderTop: '1px solid var(--border-color)' }}>
              <span className="rq-section-label block pt-2">
                Transferencia inmediata · Bre-B / Nequi
              </span>

              <div
                className="px-3 py-2 rounded-lg text-[10.5px] leading-snug"
                style={{
                  background: 'color-mix(in srgb, var(--mangle) 10%, var(--bg-surface))',
                  border: '1px solid color-mix(in srgb, var(--mangle) 28%, var(--border-color))',
                  color: 'var(--text-secondary)',
                }}
              >
                Al transferir, escribe{' '}
                <strong className="font-mono" style={{ color: 'var(--text-primary)' }}>
                  {user?.email || 'tu correo de RutaQuilla'}
                </strong>{' '}
                en la nota del envío y reporta tu aporte abajo para activar tu Quilla-Pass sin esperar DMs.
              </div>

              {hasBreB && (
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
              )}

              {transferMethods.length > 0 && (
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
              )}
            </div>
          )}

          {/* 5. Aviso rápido de transferencia ("Ya transferí · Activar mi Quilla-Pass") */}
          {hasAnyMethod && (
            <div className="space-y-2.5 pt-2" style={{ borderTop: '1px solid var(--border-color)' }}>
              {claimSubmitted ? (
                <div
                  className="p-3.5 rounded-xl flex items-start gap-2.5 animate-fade-in"
                  style={{
                    background: 'var(--mangle-soft)',
                    border: '1px solid color-mix(in srgb, var(--mangle) 42%, transparent)',
                  }}
                >
                  <CheckCircle2 size={16} color="var(--mangle)" className="flex-shrink-0 mt-0.5" />
                  <div className="text-[11.5px] leading-snug" style={{ color: 'var(--text-primary)' }}>
                    <strong>¡Aviso registrado!</strong> Verificaremos tu transferencia y activaremos tu{' '}
                    <strong>Quilla-Pass</strong> e insignia <strong>💛 Impulsor Quilla</strong>; recibirás una notificación en la app apenas quede listo.
                  </div>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    id="toggle-donation-claim-btn"
                    onClick={() => {
                      fxTap();
                      setShowClaimForm((v) => !v);
                      setClaimError('');
                    }}
                    className="rq-btn-ghost w-full py-2.5 px-3.5 text-xs font-bold inline-flex items-center justify-center gap-2"
                    style={{
                      borderColor: showClaimForm
                        ? 'var(--mangle)'
                        : 'color-mix(in srgb, var(--mangle) 45%, var(--border-color))',
                      color: 'var(--mangle)',
                      background: 'color-mix(in srgb, var(--mangle) 9%, var(--bg-card))',
                    }}
                  >
                    <Send size={13} />
                    <span>
                      {showClaimForm
                        ? 'Ocultar formulario de aviso'
                        : 'Ya transferí · Activar mi Quilla-Pass'}
                    </span>
                  </button>

                  {showClaimForm && (
                    <form
                      onSubmit={handleClaimSubmit}
                      className="p-3.5 rounded-xl space-y-2.5 animate-fade-in"
                      style={{
                        background: 'var(--bg-surface)',
                        border: '1px solid color-mix(in srgb, var(--mangle) 35%, var(--border-color))',
                      }}
                    >
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                          ¿Por dónde enviaste?
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {CLAIM_CHANNELS.map((ch) => {
                            const active = claimChannel === ch.id;
                            return (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() => {
                                  fxTap();
                                  setClaimChannel(ch.id);
                                  if (ch.id === 'kofi' && claimAmount === '10000') {
                                    setClaimAmount('3');
                                  } else if (ch.id !== 'kofi' && claimAmount === '3') {
                                    setClaimAmount('10000');
                                  }
                                }}
                                className={`rq-chip justify-center${active ? ' active' : ''}`}
                                style={{ padding: '5px 6px', fontSize: 10.5 }}
                              >
                                {ch.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                          Monto ({claimChannel === 'kofi' ? 'USD' : 'COP'})
                        </label>
                        {claimChannel !== 'kofi' && (
                          <div className="grid grid-cols-4 gap-1.5">
                            {COP_AMOUNT_PRESETS.map((amt) => {
                              const active = String(amt) === String(claimAmount);
                              return (
                                <button
                                  key={amt}
                                  type="button"
                                  onClick={() => {
                                    fxTap();
                                    setClaimAmount(String(amt));
                                  }}
                                  className="rq-chip justify-center font-mono"
                                  style={{
                                    padding: '4px 4px',
                                    fontSize: 10,
                                    color: active ? 'var(--fare-fg)' : 'var(--text-secondary)',
                                    borderColor: active ? 'var(--brand)' : 'var(--border-color)',
                                    background: active ? 'var(--brand-soft)' : 'var(--bg-card)',
                                  }}
                                >
                                  ${(amt / 1000).toFixed(0)}k
                                </button>
                              );
                            })}
                          </div>
                        )}
                        <input
                          type="number"
                          min="1"
                          step={claimChannel === 'kofi' ? '0.5' : '500'}
                          required
                          value={claimAmount}
                          onChange={(e) => setClaimAmount(e.target.value)}
                          placeholder={claimChannel === 'kofi' ? 'Ej. 3' : 'Ej. 10000'}
                          className="rq-input w-full px-2.5 py-1.5 text-xs font-mono"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>
                            Nombre del titular
                          </label>
                          <input
                            type="text"
                            maxLength={100}
                            required
                            value={claimDonorName}
                            onChange={(e) => setClaimDonorName(e.target.value)}
                            placeholder="Como aparece en Nequi"
                            className="rq-input w-full px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>
                            Correo RutaQuilla
                          </label>
                          <input
                            type="email"
                            maxLength={140}
                            required
                            readOnly={Boolean(isAuthenticated && user?.email)}
                            value={isAuthenticated && user?.email ? user.email : claimEmail}
                            onChange={(e) => setClaimEmail(e.target.value)}
                            placeholder="tu@correo.com"
                            className="rq-input w-full px-2.5 py-1.5 text-xs font-mono"
                            style={
                              isAuthenticated && user?.email
                                ? { opacity: 0.85, cursor: 'not-allowed' }
                                : undefined
                            }
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>
                          Nota o últimos 4 dígitos / referencia (opcional)
                        </label>
                        <input
                          type="text"
                          maxLength={120}
                          value={claimReference}
                          onChange={(e) => setClaimReference(e.target.value)}
                          placeholder="Ej. últimos 4 dígitos, hora o mensaje del envío"
                          className="rq-input w-full px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      <div className="space-y-2 pt-1">
                        <label className="flex items-start gap-2 cursor-pointer text-[10.5px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                          <input
                            type="checkbox"
                            checked={claimAcceptedTerms}
                            onChange={(e) => setClaimAcceptedTerms(e.target.checked)}
                            className="mt-0.5 flex-shrink-0"
                            style={{ accentColor: 'var(--brand)' }}
                          />
                          <span>
                            Acepto los{' '}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                onShowLegal?.('terms');
                              }}
                              className="bg-transparent border-0 p-0 underline cursor-pointer font-semibold"
                              style={{ color: 'var(--caribe)', fontSize: 'inherit' }}
                            >
                              Términos y Política de Reembolsos
                            </button>.
                          </span>
                        </label>

                        <label className="flex items-start gap-2 cursor-pointer text-[10.5px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                          <input
                            type="checkbox"
                            checked={claimAcceptedPrivacy}
                            onChange={(e) => setClaimAcceptedPrivacy(e.target.checked)}
                            className="mt-0.5 flex-shrink-0"
                            style={{ accentColor: 'var(--brand)' }}
                          />
                          <span>
                            Autorizo el tratamiento de estos datos según la{' '}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                onShowLegal?.('privacy');
                              }}
                              className="bg-transparent border-0 p-0 underline cursor-pointer font-semibold"
                              style={{ color: 'var(--caribe)', fontSize: 'inherit' }}
                            >
                              Política de Privacidad
                            </button>.
                          </span>
                        </label>
                      </div>

                      {claimError && (
                        <p className="text-[11px] font-semibold m-0" style={{ color: 'var(--carnaval)' }}>
                          {claimError}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={claimSubmitting || !claimAcceptedTerms || !claimAcceptedPrivacy}
                        className="rq-btn-primary w-full py-2.5 px-4 text-xs font-bold inline-flex items-center justify-center gap-2"
                        style={{ opacity: claimSubmitting || !claimAcceptedTerms || !claimAcceptedPrivacy ? 0.55 : 1 }}
                      >
                        {claimSubmitting ? (
                          <>
                            <Loader2 size={13} className="animate-spin" />
                            <span>Enviando aviso...</span>
                          </>
                        ) : (
                          <>
                            <Send size={13} />
                            <span>Enviar aviso de aporte</span>
                          </>
                        )}
                      </button>
                    </form>
                  )}
                </>
              )}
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
          className="px-5 py-3 flex items-center justify-end flex-shrink-0"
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

/**
 * ============================================
 * RutaQuilla - Pantalla de Bienvenida / Login Nativo Android
 * ============================================
 *
 * Experiencia full-screen móvil al abrir la app Android:
 * - Cabecera editorial animada con trazado SVG sutil
 * - Acceso inmediato con correo/contraseña o creación de cuenta
 * - Verificación por código de 6 dígitos y recuperación de contraseña
 * - Sonido y vibración háptica sutiles al autenticarse
 */

import { useState, useRef, useEffect } from 'react';
import { motion as Motion, AnimatePresence } from 'motion/react';
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  Shield,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  Loader2,
  CheckSquare,
  Square,
  AlertTriangle,
  Check,
  Compass,
  Bus,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usersAPI } from '../services/api';
import { fxTap, fxLoginSuccess } from '../utils/soundAndHaptics';
import { trackEvent } from '../utils/analytics';
import { getGoogleClientId, signInWithGoogleNative } from '../utils/googleAuth';
import HeroVideoBanner from './HeroVideoBanner';
import TurnstileWidget from './TurnstileWidget';

const COMMON_EMAIL_TYPOS = {
  'gmai.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.co': 'gmail.com',
  'hotmai.com': 'hotmail.com',
  'hotmai.con': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'yahoo.con': 'yahoo.com',
  'yaho.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'iclod.com': 'icloud.com',
};

function getSuggestedEmail(rawEmail) {
  const trimmed = String(rawEmail || '').trim().toLowerCase();
  const at = trimmed.lastIndexOf('@');
  if (at <= 0) return null;
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  if (!COMMON_EMAIL_TYPOS[domain]) return null;
  return `${local}@${COMMON_EMAIL_TYPOS[domain]}`;
}

function isValidEmailFormat(val) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(val || '').trim());
}

function MobileField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  icon: Icon,
  rightElement,
  autoFocus,
  error = '',
  valid = false,
  shakeKey = 0,
  onBlur: onBlurProp,
  onKeyDown: onKeyDownProp,
  onKeyUp: onKeyUpProp,
}) {
  const [focused, setFocused] = useState(false);
  const hasValue = Boolean(value && value.length > 0);
  const isActive = focused || hasValue;
  const borderColor = error
    ? 'var(--carnaval)'
    : focused
      ? 'var(--brand)'
      : valid
        ? 'color-mix(in srgb, var(--mangle) 60%, var(--border-color))'
        : 'var(--border-color)';

  return (
    <Motion.div
      key={shakeKey > 0 && error ? `shake-${id}-${shakeKey}` : undefined}
      animate={shakeKey > 0 && error ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
      transition={{ duration: 0.34, ease: 'easeInOut' }}
      style={{ marginBottom: 8 }}
    >
      <div
        className="relative flex items-center rounded-xl transition-all duration-200"
        style={{
          background: focused ? 'var(--bg-card)' : 'var(--bg-surface)',
          border: `1.5px solid ${borderColor}`,
          boxShadow: error
            ? '0 0 0 3px color-mix(in srgb, var(--carnaval) 14%, transparent)'
            : focused
              ? '0 0 0 3px color-mix(in srgb, var(--brand) 14%, transparent)'
              : 'none',
        }}
      >
        {Icon && (
          <div
            className="absolute left-3.5"
            style={{
              color: error ? 'var(--carnaval)' : focused ? 'var(--brand)' : 'var(--text-muted)',
              transition: 'color 0.15s',
            }}
          >
            <Icon size={16} />
          </div>
        )}
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          onFocus={() => setFocused(true)}
          onBlur={(e) => {
            setFocused(false);
            onBlurProp?.(e);
          }}
          onKeyDown={onKeyDownProp}
          onKeyUp={onKeyUpProp}
          autoFocus={autoFocus}
          aria-invalid={Boolean(error)}
          className="w-full bg-transparent outline-none rq-plain-input"
          style={{
            padding: '21px 14px 8px 42px',
            paddingRight: rightElement || valid ? '46px' : '14px',
            fontSize: '14px',
            color: 'var(--text-primary)',
          }}
          placeholder=" "
        />
        <label
          htmlFor={id}
          style={{
            position: 'absolute',
            left: '42px',
            top: isActive ? '7px' : '50%',
            transform: isActive ? 'none' : 'translateY(-50%)',
            fontSize: isActive ? '10px' : '13.5px',
            color: error
              ? 'var(--carnaval)'
              : isActive
                ? (focused ? 'var(--brand)' : 'var(--text-secondary)')
                : 'var(--text-muted)',
            transition: 'all 0.18s cubic-bezier(0.22, 1, 0.36, 1)',
            pointerEvents: 'none',
            fontWeight: isActive ? '600' : '400',
            letterSpacing: isActive ? '0.04em' : 'normal',
            textTransform: isActive ? 'uppercase' : 'none',
          }}
        >
          {label}
        </label>
        {rightElement ? (
          <div className="absolute right-3">{rightElement}</div>
        ) : valid && !error ? (
          <div className="absolute right-3.5" aria-hidden="true">
            <Check size={15} color="var(--mangle)" strokeWidth={2.5} />
          </div>
        ) : null}
      </div>
      {error && (
        <p
          role="alert"
          style={{
            margin: '4px 0 0',
            paddingLeft: 4,
            fontSize: 11,
            fontWeight: 600,
            color: 'var(--carnaval)',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <AlertTriangle size={11} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </p>
      )}
    </Motion.div>
  );
}

export default function AndroidAuthScreen({ onShowLegal }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [authSuccess, setAuthSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [pendingGoogleToken, setPendingGoogleToken] = useState('');
  const [pendingGoogleEmail, setPendingGoogleEmail] = useState('');

  // Verificación OTP / 2FA
  const [verifyStep, setVerifyStep] = useState(false);
  const [twoFactorStep, setTwoFactorStep] = useState(false);
  const [verifyEmailAddr, setVerifyEmailAddr] = useState('');
  const [verifyCode, setVerifyCode] = useState(['', '', '', '', '', '']);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const codeRefs = [useRef(), useRef(), useRef(), useRef(), useRef(), useRef()];

  // Recuperación de contraseña
  const [forgotStep, setForgotStep] = useState(false);
  const [resetStep, setResetStep] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // Seguridad invisible + widget opcional
  const [honeypotWebsite] = useState('');
  const [formToken, setFormToken] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [activeFeatureIdx, setActiveFeatureIdx] = useState(0);

  const {
    login,
    register,
    loginWithGoogle,
    verifyEmail: verifyEmailFn,
    verifyTwoFactor: verifyTwoFactorFn,
    resendCode: resendCodeFn,
    error: authError,
    publicConfig,
    refreshPublicConfig,
  } = useAuth();
  const toast = useToast();

  const googleClientId = getGoogleClientId(publicConfig);
  const emailSuggestion = mode === 'register' ? getSuggestedEmail(email) : null;
  const registrationDisabled = mode === 'register' && publicConfig?.registrationEnabled === false;

  useEffect(() => {
    trackEvent('auth_screen_viewed', { reason: 'android_gate' });
    refreshPublicConfig();
    usersAPI
      .getFormToken()
      .then((res) => {
        if (res?.formToken) setFormToken(res.formToken);
      })
      .catch(() => {
        if (publicConfig?.formToken) setFormToken(publicConfig.formToken);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveFeatureIdx((idx) => (idx + 1) % 3);
    }, 2800);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleGoogleLogin = async () => {
    if (!googleClientId || googleLoading || isSubmitting) return;
    fxTap();
    setLocalError('');
    setGoogleLoading(true);
    trackEvent('auth_submitted', { method: 'google', mode });
    try {
      const nativeRes = await signInWithGoogleNative(googleClientId);
      const consentPayload =
        acceptedTerms && acceptedPrivacy
          ? { acceptedTerms: true, acceptedPrivacy: true }
          : {};
      const authRes = await loginWithGoogle(nativeRes.idToken, consentPayload);
      if (authRes?.requiresLegalConsent) {
        setPendingGoogleToken(nativeRes.idToken);
        setPendingGoogleEmail(authRes.email || '');
        setAcceptedTerms(false);
        setAcceptedPrivacy(false);
        setLocalError('');
        return;
      }
      if (authRes?.requiresTwoFactor) {
        setTwoFactorStep(true);
        setVerifyEmailAddr(authRes.email || '');
        setVerifyCode(['', '', '', '', '', '']);
        setVerifyStep(true);
        return;
      }
      fxLoginSuccess();
      trackEvent('auth_completed');
      const userName = authRes?.data?.user?.name || nativeRes?.name || 'viajero';
      toast.success(`¡Bienvenido, ${userName}!`);
    } catch (err) {
      const msg = err?.message || '';
      if (!/cancel/i.test(msg)) {
        trackEvent('auth_failed', { reason: err?.code || 'google_error' });
        setLocalError(msg || 'No pudimos conectar tu cuenta de Google.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    setEmailError('');

    if (!isValidEmailFormat(email)) {
      setEmailError('Ingresa un correo válido (ej. nombre@correo.com)');
      setShakeKey((k) => k + 1);
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setLocalError('Ingresa tu nombre completo');
        return;
      }
      if (password.length < 8) {
        setLocalError('La contraseña debe tener al menos 8 caracteres');
        return;
      }
      if (!acceptedTerms || !acceptedPrivacy) {
        setLocalError('Acepta los Términos y la Política de Privacidad por separado para continuar');
        return;
      }
    }

    setIsSubmitting(true);
    trackEvent('auth_submitted', { method: 'password', mode });
    try {
      let currentFormToken = formToken || publicConfig?.formToken || '';
      if (mode === 'register' && !publicConfig?.turnstileEnabled && !currentFormToken) {
        try {
          const ftRes = await usersAPI.getFormToken();
          if (ftRes?.formToken) {
            currentFormToken = ftRes.formToken;
            setFormToken(ftRes.formToken);
          }
        } catch { /* ignore */ }
      }

      if (mode === 'login') {
        if (publicConfig?.turnstileEnabled && publicConfig?.turnstileSiteKey && !turnstileToken) {
          setLocalError('Completa la verificación de seguridad para continuar.');
          setIsSubmitting(false);
          return;
        }
        const result = await login(email, password, {
          website: honeypotWebsite,
          turnstileToken,
        });
        if (result?.requiresTwoFactor) {
          setTwoFactorStep(true);
          setVerifyEmailAddr(result.email || email);
          setVerifyCode(['', '', '', '', '', '']);
          setVerifyStep(true);
          setIsSubmitting(false);
          return;
        }
        if (result?.notVerified) {
          setTwoFactorStep(false);
          setVerifyEmailAddr(result.email || email);
          setVerifyStep(true);
          setResendCooldown(60);
          setIsSubmitting(false);
          return;
        }
        setAuthSuccess(true);
        trackEvent('auth_completed');
        fxLoginSuccess();
      } else {
        if (registrationDisabled) {
          setLocalError('El registro de nuevas cuentas está pausado temporalmente.');
          setIsSubmitting(false);
          return;
        }
        if (publicConfig?.turnstileEnabled && publicConfig?.turnstileSiteKey && !turnstileToken) {
          setLocalError('Completa la verificación de seguridad antes de crear tu cuenta.');
          setIsSubmitting(false);
          return;
        }
        const result = await register(name, email, password, {
          website: honeypotWebsite,
          formToken: currentFormToken,
          turnstileToken,
          acceptedLegal: acceptedTerms && acceptedPrivacy,
          acceptedTerms,
          acceptedPrivacy,
        });
        if (result?.data?.requiresVerification) {
          setTwoFactorStep(false);
          setVerifyEmailAddr(result.data.email || email);
          setVerifyStep(true);
          setResendCooldown(60);
          setIsSubmitting(false);
          return;
        }
        setAuthSuccess(true);
        trackEvent('auth_completed');
        fxLoginSuccess();
      }
    } catch (err) {
      trackEvent('auth_failed', { reason: err?.code || 'auth_error' });
      setLocalError(err.message || 'No pudimos iniciar sesión. Verifica tus datos.');
      setTurnstileToken('');
      setTurnstileResetSignal((n) => n + 1);
      usersAPI
        .getFormToken()
        .then((res) => {
          if (res?.formToken) setFormToken(res.formToken);
        })
        .catch(() => {});
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    const targetEmail = (resetEmail || email).trim();
    if (!targetEmail) {
      setLocalError('Ingresa tu correo electrónico');
      return;
    }
    setResetLoading(true);
    try {
      await usersAPI.forgotPassword(targetEmail);
      setResetEmail(targetEmail);
      setForgotStep(false);
      setResetStep(true);
      toast.info('Si el correo está registrado, enviamos un código de recuperación');
    } catch (err) {
      setLocalError(err.message || 'No se pudo enviar el código de recuperación');
    } finally {
      setResetLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    const cleanCode = resetCode.trim();
    if (cleanCode.length !== 6) {
      setLocalError('Ingresa el código de 6 dígitos enviado a tu correo');
      return;
    }
    if (newPassword.length < 8) {
      setLocalError('La nueva contraseña debe tener al menos 8 caracteres');
      return;
    }
    setResetLoading(true);
    try {
      await usersAPI.resetPassword(resetEmail, cleanCode, newPassword);
      toast.success('Contraseña actualizada. Ya puedes iniciar sesión.');
      setResetStep(false);
      setForgotStep(false);
      setResetCode('');
      setNewPassword('');
      setEmail(resetEmail);
      setMode('login');
    } catch (err) {
      setLocalError(err.message || 'No se pudo restablecer la contraseña');
    } finally {
      setResetLoading(false);
    }
  };

  const handleCodeChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const next = [...verifyCode];
    next[index] = value.slice(-1);
    setVerifyCode(next);
    if (value && index < 5) {
      codeRefs[index + 1].current?.focus();
    }
  };

  const handleCodeKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !verifyCode[index] && index > 0) {
      codeRefs[index - 1].current?.focus();
    }
  };

  const handleCodePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setVerifyCode(pasted.split(''));
      codeRefs[5].current?.focus();
    }
  };

  const handleVerifySubmit = async () => {
    const code = verifyCode.join('');
    if (code.length !== 6) {
      setLocalError('Ingresa los 6 dígitos del código');
      return;
    }
    setVerifyLoading(true);
    setLocalError('');
    try {
      if (twoFactorStep) {
        await verifyTwoFactorFn(verifyEmailAddr, code);
      } else {
        await verifyEmailFn(verifyEmailAddr, code);
      }
      trackEvent('auth_completed');
      fxLoginSuccess();
    } catch (err) {
      trackEvent('auth_failed', { reason: err?.code || 'verify_error' });
      setLocalError(err.message || 'Código incorrecto');
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    try {
      await resendCodeFn(verifyEmailAddr);
      setResendCooldown(60);
      setLocalError('');
    } catch (err) {
      setLocalError(err.message || 'Error al reenviar');
    }
  };

  const handleConfirmGoogleConsent = async () => {
    if (!pendingGoogleToken || !acceptedTerms || !acceptedPrivacy) {
      setLocalError('Debes marcar ambas casillas para crear tu cuenta con Google.');
      return;
    }
    setLocalError('');
    setGoogleLoading(true);
    try {
      const authRes = await loginWithGoogle(pendingGoogleToken, {
        acceptedTerms: true,
        acceptedPrivacy: true,
      });
      if (authRes?.requiresTwoFactor) {
        setPendingGoogleToken('');
        setTwoFactorStep(true);
        setVerifyEmailAddr(authRes.email || '');
        setVerifyCode(['', '', '', '', '', '']);
        setVerifyStep(true);
        return;
      }
      setPendingGoogleToken('');
      fxLoginSuccess();
      trackEvent('auth_completed');
      const userName = authRes?.data?.user?.name || 'viajero';
      toast.success(`¡Bienvenido, ${userName}!`);
    } catch (err) {
      setLocalError(err?.message || 'No pudimos completar tu registro con Google.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const errorMsg = localError || authError;
  const activeAuthStep = pendingGoogleToken ? 'google_consent' : verifyStep ? 'verify' : forgotStep ? 'forgot' : resetStep ? 'reset' : 'auth';
  const passScore = password.length >= 8 ? 3 : password.length >= 4 ? 2 : password.length > 0 ? 1 : 0;

  return (
    <div
      className="w-full h-full overflow-y-auto relative"
      style={{
        background: 'var(--bg-dark)',
        color: 'var(--text-primary)',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'calc(18px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {/* Fondo ambiental editorial con trazado Caribe animado */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
        style={{ zIndex: 0 }}
      >
        <div
          style={{
            position: 'absolute',
            top: '28%',
            left: '-18%',
            width: 300,
            height: 300,
            borderRadius: '50%',
            background: 'radial-gradient(circle, color-mix(in srgb, var(--caribe) 12%, transparent) 0%, transparent 70%)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: '-8%',
            right: '-14%',
            width: 280,
            height: 280,
            borderRadius: '50%',
            background: 'radial-gradient(circle, color-mix(in srgb, var(--brand) 11%, transparent) 0%, transparent 70%)',
          }}
        />
        <svg
          viewBox="0 0 420 560"
          preserveAspectRatio="none"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.45 }}
        >
          <path
            id="rq-auth-arc-1"
            d="M -20 340 C 110 270, 290 420, 440 310"
            fill="none"
            stroke="var(--border-color)"
            strokeWidth="1.25"
            className="rq-route-dash"
          />
          <path
            id="rq-auth-arc-2"
            d="M -20 470 C 130 415, 280 515, 440 445"
            fill="none"
            stroke="var(--border-color)"
            strokeWidth="1.25"
            className="rq-route-dash"
          />
          <circle r="3" fill="var(--brand)" opacity="0.65">
            <animateMotion dur="9s" repeatCount="indefinite" path="M -20 340 C 110 270, 290 420, 440 310" />
          </circle>
          <circle r="2.5" fill="var(--caribe)" opacity="0.55">
            <animateMotion dur="11s" repeatCount="indefinite" path="M -20 470 C 130 415, 280 515, 440 445" />
          </circle>
        </svg>
      </div>

      <div className="relative z-10 min-h-full flex flex-col justify-between">
        {/* Hero editorial superior con video diurno fluido de Barranquilla */}
        <div>
          <div className="relative">
            <HeroVideoBanner
              height={186}
              fadeTo="var(--bg-dark)"
              badgeText="Barranquilla en vivo"
              showRouteTicker
              tickerPlacement="top-right"
              showPauseButton
              pausePlacement="bottom-right"
            />

            <Motion.div
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="relative z-10 flex flex-col items-center text-center px-5 pb-4"
              style={{ marginTop: -36 }}
            >
              <div
                className="rq-halo-pulse"
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  overflow: 'hidden',
                  background: 'var(--plate-bg)',
                  border: '1.5px solid rgba(255, 194, 26, 0.5)',
                  marginBottom: 9,
                }}
              >
                <img src="/logo.png" alt="RutaQuilla" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>

              <h1
                className="font-display m-0 flex items-center gap-1.5"
                style={{ fontSize: 22.5, fontWeight: 800, letterSpacing: '-0.02em' }}
              >
                <span>Ruta</span>
                <span
                  className="rq-plate-shine"
                  style={{
                    background: 'var(--plate-bg)',
                    color: 'var(--plate-fg)',
                    padding: '1px 8.5px',
                    borderRadius: 6,
                    border: '1px solid rgba(255, 194, 26, 0.36)',
                    fontSize: 19,
                  }}
                >
                  Quilla
                </span>
              </h1>
              <p className="mt-1.5 mb-2 text-[12.5px]" style={{ color: 'var(--text-secondary)', maxWidth: 278 }}>
                {verifyStep
                  ? (twoFactorStep ? 'Confirma tu código de acceso' : 'Revisa tu correo para activar tu cuenta')
                  : forgotStep
                    ? 'Recupera el acceso a tu cuenta'
                    : resetStep
                      ? 'Crea una nueva contraseña segura'
                      : 'Tu guía de buses por Barranquilla y su área metropolitana'}
              </p>

              {/* Trazado sutil de ruta */}
              <div className="flex items-center gap-2" aria-hidden="true">
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--caribe)' }} />
                <div
                  style={{
                    width: 82,
                    height: 2,
                    borderRadius: 99,
                    background: 'repeating-linear-gradient(90deg, var(--brand) 0 6px, transparent 6px 11px)',
                    opacity: 0.72,
                  }}
                />
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--brand)' }} />
              </div>
            </Motion.div>
          </div>

          {/* Tarjeta principal centrada */}
          <div className="px-4">
            <Motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 27, delay: 0.05 }}
              className="w-full mx-auto rq-card"
              style={{
                maxWidth: 420,
                padding: '18px 18px 20px',
                borderRadius: 20,
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                boxShadow: 'var(--shadow-lg)',
              }}
            >
              <AnimatePresence mode="wait">
                {activeAuthStep === 'google_consent' ? (
                  <Motion.div
                    key="google-consent-step"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-3"
                  >
                    <div
                      className="p-3 rounded-xl text-xs leading-relaxed"
                      style={{
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Para crear tu cuenta con{' '}
                      <strong style={{ color: 'var(--text-primary)' }}>{pendingGoogleEmail || 'Google'}</strong>,
                      acepta cada documento por separado:
                    </div>

                    <div className="space-y-2.5">
                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={acceptedTerms}
                          aria-label="Acepto los Términos, Condiciones y Reembolsos"
                          onClick={() => setAcceptedTerms((v) => !v)}
                          style={{ background: 'none', border: 'none', padding: 0, marginTop: 1, color: acceptedTerms ? 'var(--brand)' : 'var(--text-muted)', flexShrink: 0 }}
                        >
                          {acceptedTerms ? <CheckSquare size={17} /> : <Square size={17} />}
                        </button>
                        <span className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                          Acepto los{' '}
                          <button type="button" onClick={(e) => { e.preventDefault(); onShowLegal?.('terms'); }} style={{ background: 'none', border: 'none', color: 'var(--caribe)', padding: 0, textDecoration: 'underline', fontSize: 11 }}>
                            Términos, Condiciones y Reembolsos
                          </button>{' '}
                          de RutaQuilla.
                        </span>
                      </label>

                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={acceptedPrivacy}
                          aria-label="Autorizo la Política de Privacidad"
                          onClick={() => setAcceptedPrivacy((v) => !v)}
                          style={{ background: 'none', border: 'none', padding: 0, marginTop: 1, color: acceptedPrivacy ? 'var(--brand)' : 'var(--text-muted)', flexShrink: 0 }}
                        >
                          {acceptedPrivacy ? <CheckSquare size={17} /> : <Square size={17} />}
                        </button>
                        <span className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                          Autorizo el tratamiento de mis datos conforme a la{' '}
                          <button type="button" onClick={(e) => { e.preventDefault(); onShowLegal?.('privacy'); }} style={{ background: 'none', border: 'none', color: 'var(--caribe)', padding: 0, textDecoration: 'underline', fontSize: 11 }}>
                            Política de Privacidad
                          </button>{' '}
                          (Ley 1581 de 2012).
                        </span>
                      </label>
                    </div>

                    {errorMsg && (
                      <div className="p-2.5 rounded-xl flex items-center gap-2 text-xs" style={{ background: 'rgba(229, 72, 77, 0.1)', border: '1px solid rgba(229, 72, 77, 0.28)', color: 'var(--carnaval)' }}>
                        <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={googleLoading || !acceptedTerms || !acceptedPrivacy}
                      onClick={handleConfirmGoogleConsent}
                      className="rq-btn-primary rq-pressable w-full"
                      style={{ padding: '12px', opacity: googleLoading || !acceptedTerms || !acceptedPrivacy ? 0.5 : 1 }}
                    >
                      {googleLoading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                      {googleLoading ? 'Creando cuenta...' : 'Confirmar y crear cuenta'}
                    </button>

                    <button
                      type="button"
                      onClick={() => { setPendingGoogleToken(''); setPendingGoogleEmail(''); setLocalError(''); }}
                      className="w-full text-xs font-semibold"
                      style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', padding: 6 }}
                    >
                      Cancelar
                    </button>
                  </Motion.div>
                ) : activeAuthStep === 'verify' ? (
                  <Motion.div
                    key="verify-step"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                  >
              <p className="text-center text-xs mb-4 mt-0" style={{ color: 'var(--text-secondary)' }}>
                Código enviado a <strong style={{ color: 'var(--caribe)' }}>{verifyEmailAddr}</strong>
              </p>

              <div className="flex justify-center gap-1.5 mb-4">
                {verifyCode.map((digit, i) => (
                  <input
                    key={i}
                    ref={codeRefs[i]}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleCodeChange(i, e.target.value)}
                    onKeyDown={(e) => handleCodeKeyDown(i, e)}
                    onPaste={i === 0 ? handleCodePaste : undefined}
                    autoFocus={i === 0}
                    className="font-mono tabular-nums"
                    style={{
                      flex: '1 1 0',
                      maxWidth: 44,
                      minWidth: 0,
                      height: 48,
                      borderRadius: 11,
                      background: digit ? 'var(--bg-surface)' : 'var(--bg-dark)',
                      border: `1.5px solid ${digit ? 'var(--brand)' : 'var(--border-color)'}`,
                      color: 'var(--text-primary)',
                      fontSize: 20,
                      fontWeight: 700,
                      textAlign: 'center',
                      outline: 'none',
                      caretColor: 'var(--brand)',
                    }}
                  />
                ))}
              </div>

              {errorMsg && (
                <div
                  className="mb-3 p-2.5 rounded-xl flex items-center gap-2 text-xs"
                  style={{
                    background: 'rgba(229, 72, 77, 0.1)',
                    border: '1px solid rgba(229, 72, 77, 0.28)',
                    color: 'var(--carnaval)',
                  }}
                >
                  <Shield size={14} style={{ flexShrink: 0 }} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleVerifySubmit}
                disabled={verifyLoading || verifyCode.join('').length !== 6}
                className="rq-btn-primary rq-pressable w-full"
                style={{ padding: '12px' }}
              >
                {verifyLoading ? <Loader2 size={16} className="animate-spin" /> : <Shield size={16} />}
                {verifyLoading ? 'Verificando...' : 'Confirmar código'}
              </button>

              <div className="text-center mt-3.5">
                {twoFactorStep ? (
                  <button
                    type="button"
                    onClick={() => {
                      setVerifyStep(false);
                      setTwoFactorStep(false);
                      setVerifyCode(['', '', '', '', '', '']);
                      setLocalError('');
                    }}
                    style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600 }}
                  >
                    Volver al inicio de sesión
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={resendCooldown > 0}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: resendCooldown > 0 ? 'var(--text-muted)' : 'var(--caribe)',
                        fontSize: 12.5,
                        fontWeight: 600,
                      }}
                    >
                      {resendCooldown > 0 ? `Reenviar en ${resendCooldown}s` : 'Reenviar código'}
                    </button>
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyStep(false);
                          setVerifyCode(['', '', '', '', '', '']);
                          setLocalError('');
                          setMode('register');
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          fontSize: 11.5,
                          fontWeight: 500,
                          textDecoration: 'underline',
                        }}
                      >
                        ¿Escribiste mal tu correo? Corregir
                      </button>
                    </div>
                  </>
                )}
              </div>
                  </Motion.div>
                ) : activeAuthStep === 'forgot' ? (
                  <Motion.form
                    key="forgot-step"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleForgotSubmit}
                  >
              <MobileField
                id="android-forgot-email"
                label="Correo electrónico"
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                icon={Mail}
                autoFocus
              />

              {errorMsg && (
                <div
                  className="mt-2.5 p-2.5 rounded-xl flex items-center gap-2 text-xs"
                  style={{
                    background: 'rgba(229, 72, 77, 0.1)',
                    border: '1px solid rgba(229, 72, 77, 0.28)',
                    color: 'var(--carnaval)',
                  }}
                >
                  <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={resetLoading}
                className="rq-btn-primary rq-pressable w-full mt-3"
                style={{ padding: '12px' }}
              >
                {resetLoading ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
                {resetLoading ? 'Enviando...' : 'Enviar código'}
              </button>

              <button
                type="button"
                onClick={() => {
                  fxTap();
                  setForgotStep(false);
                  setLocalError('');
                }}
                className="w-full mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold"
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', padding: 6 }}
              >
                <ArrowLeft size={14} /> Volver al inicio de sesión
              </button>
                  </Motion.form>
                ) : activeAuthStep === 'reset' ? (
                  <Motion.form
                    key="reset-step"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleResetSubmit}
                  >
              <MobileField
                id="android-reset-code"
                label="Código de 6 dígitos"
                type="text"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                icon={KeyRound}
                autoFocus
              />
              <MobileField
                id="android-reset-pass"
                label="Nueva contraseña (mín. 8 caracteres)"
                type={showNewPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                icon={Lock}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', padding: 4 }}
                  >
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                }
              />

              {errorMsg && (
                <div
                  className="mt-2 p-2.5 rounded-xl flex items-center gap-2 text-xs"
                  style={{
                    background: 'rgba(229, 72, 77, 0.1)',
                    border: '1px solid rgba(229, 72, 77, 0.28)',
                    color: 'var(--carnaval)',
                  }}
                >
                  <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={resetLoading}
                className="rq-btn-primary rq-pressable w-full mt-3"
                style={{ padding: '12px' }}
              >
                {resetLoading ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
                {resetLoading ? 'Actualizando...' : 'Guardar nueva contraseña'}
              </button>

              <button
                type="button"
                onClick={() => {
                  fxTap();
                  setResetStep(false);
                  setForgotStep(false);
                  setLocalError('');
                }}
                className="w-full mt-3 text-xs font-semibold"
                style={{ background: 'none', border: 'none', color: 'var(--caribe)', padding: 6 }}
              >
                Volver a iniciar sesión
              </button>
                  </Motion.form>
                ) : (
                  <Motion.div
                    key="auth-step"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16 }}
                  >
                    {/* Selector elástico Iniciar sesión / Crear cuenta */}
                    <div
                      style={{
                        display: 'flex',
                        background: 'var(--bg-surface)',
                        borderRadius: 11,
                        padding: 3,
                        border: '1px solid var(--border-color)',
                        marginBottom: 14,
                      }}
                    >
                      {[
                        { id: 'login', label: 'Iniciar sesión' },
                        { id: 'register', label: 'Crear cuenta' },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            fxTap();
                            if (mode !== m.id) {
                              setMode(m.id);
                              setTurnstileToken('');
                              setTurnstileResetSignal((n) => n + 1);
                            }
                            setLocalError('');
                          }}
                          style={{
                            position: 'relative',
                            flex: 1,
                            padding: '8.5px 0',
                            borderRadius: 8,
                            fontSize: 12.5,
                            fontWeight: 700,
                            border: 'none',
                            cursor: 'pointer',
                            background: 'transparent',
                            color: mode === m.id ? 'var(--plate-fg)' : 'var(--text-muted)',
                            transition: 'color 0.18s ease',
                          }}
                        >
                          {mode === m.id && (
                            <Motion.div
                              layoutId="android-auth-tab-pill"
                              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                              style={{
                                position: 'absolute',
                                inset: 0,
                                borderRadius: 8,
                                background: 'var(--plate-bg)',
                                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.22)',
                              }}
                            />
                          )}
                          <span style={{ position: 'relative', zIndex: 1 }}>{m.label}</span>
                        </button>
                      ))}
                    </div>

                    <form onSubmit={handleSubmit}>
                      <AnimatePresence initial={false}>
                        {mode === 'register' && (
                          <Motion.div
                            key="android-name-wrap"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                            style={{ overflow: 'hidden' }}
                          >
                            <MobileField
                              id="android-register-name"
                              label="Nombre completo"
                              type="text"
                              value={name}
                              onChange={(e) => setName(e.target.value)}
                              icon={User}
                            />
                          </Motion.div>
                        )}
                      </AnimatePresence>

                <MobileField
                  id="android-auth-email"
                  label="Correo electrónico"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    const next = e.target.value;
                    setEmail(next);
                    if (emailError && (!next || isValidEmailFormat(next))) {
                      setEmailError('');
                    }
                  }}
                  onBlur={() => {
                    if (email.trim() && !isValidEmailFormat(email)) {
                      setEmailError('Ingresa un correo válido (ej. nombre@correo.com)');
                      setShakeKey((k) => k + 1);
                    }
                  }}
                  icon={Mail}
                  error={emailError}
                  valid={email.trim().length > 0 && isValidEmailFormat(email)}
                  shakeKey={shakeKey}
                />

                {emailSuggestion && (
                  <button
                    type="button"
                    onClick={() => setEmail(emailSuggestion)}
                    className="w-full text-left mb-2 px-3 py-1.5 rounded-lg text-[11.5px]"
                    style={{
                      background: 'rgba(255, 194, 26, 0.1)',
                      border: '1px solid rgba(255, 194, 26, 0.35)',
                      color: 'var(--brand)',
                    }}
                  >
                    ¿Quisiste decir <strong>{emailSuggestion}</strong>? Toca para corregir
                  </button>
                )}

                <MobileField
                  id="android-auth-password"
                  label="Contraseña"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => setCapsLockOn(Boolean(e.getModifierState?.('CapsLock')))}
                  onKeyUp={(e) => setCapsLockOn(Boolean(e.getModifierState?.('CapsLock')))}
                  onBlur={() => setCapsLockOn(false)}
                  icon={Lock}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      style={{ background: 'none', border: 'none', color: 'var(--text-muted)', padding: 4 }}
                      aria-label="Mostrar u ocultar contraseña"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  }
                />

                {capsLockOn && (
                  <p
                    className="flex items-center gap-1 mb-2 text-[11px] font-semibold"
                    style={{ color: 'var(--fare-fg)', paddingLeft: 4 }}
                  >
                    <AlertTriangle size={11} /> Bloq Mayús activado
                  </p>
                )}

                {mode === 'login' ? (
                  <div className="flex justify-end mb-2">
                    <button
                      type="button"
                      onClick={() => {
                        fxTap();
                        setResetEmail(email);
                        setForgotStep(true);
                        setLocalError('');
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--caribe)',
                        fontSize: 11.5,
                        fontWeight: 600,
                        padding: 0,
                      }}
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>
                ) : (
                  <div className="mb-2">
                    {password.length > 0 && (
                      <div className="mb-2">
                        <div className="flex gap-1 mb-1">
                          {[1, 2, 3].map((step) => (
                            <span
                              key={step}
                              style={{
                                flex: 1,
                                height: 3,
                                borderRadius: 99,
                                transition: 'background-color 0.22s ease',
                                background:
                                  passScore >= step
                                    ? passScore === 3
                                      ? 'var(--mangle)'
                                      : passScore === 2
                                        ? 'var(--brand)'
                                        : 'var(--carnaval)'
                                    : 'var(--border-color)',
                              }}
                            />
                          ))}
                        </div>
                        <div
                          className="flex items-center gap-1.5 text-[11px]"
                          style={{ color: password.length >= 8 ? 'var(--mangle)' : 'var(--brand)' }}
                        >
                          {password.length >= 8 ? <Check size={12} /> : <AlertTriangle size={12} />}
                          <span>{password.length >= 8 ? 'Contraseña segura' : `Faltan ${8 - password.length} caracteres`}</span>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={acceptedTerms}
                          aria-label="Acepto los Términos, Condiciones y Reembolsos"
                          onClick={() => setAcceptedTerms((v) => !v)}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            marginTop: 1,
                            color: acceptedTerms ? 'var(--brand)' : 'var(--text-muted)',
                            flexShrink: 0,
                          }}
                        >
                          {acceptedTerms ? <CheckSquare size={17} /> : <Square size={17} />}
                        </button>
                        <span className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                          Acepto los{' '}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              onShowLegal?.('terms');
                            }}
                            style={{ background: 'none', border: 'none', color: 'var(--caribe)', padding: 0, textDecoration: 'underline', fontSize: 11 }}
                          >
                            Términos, Condiciones y Reembolsos
                          </button>{' '}
                          de RutaQuilla.
                        </span>
                      </label>

                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={acceptedPrivacy}
                          aria-label="Autorizo la Política de Privacidad"
                          onClick={() => setAcceptedPrivacy((v) => !v)}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            marginTop: 1,
                            color: acceptedPrivacy ? 'var(--brand)' : 'var(--text-muted)',
                            flexShrink: 0,
                          }}
                        >
                          {acceptedPrivacy ? <CheckSquare size={17} /> : <Square size={17} />}
                        </button>
                        <span className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                          Autorizo el tratamiento de mis datos conforme a la{' '}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              onShowLegal?.('privacy');
                            }}
                            style={{ background: 'none', border: 'none', color: 'var(--caribe)', padding: 0, textDecoration: 'underline', fontSize: 11 }}
                          >
                            Política de Privacidad
                          </button>{' '}
                          (Ley 1581 de 2012).
                        </span>
                      </label>
                    </div>
                  </div>
                )}

                {publicConfig?.turnstileEnabled && publicConfig?.turnstileSiteKey && (
                  <div className="my-2.5 flex justify-center">
                    <TurnstileWidget
                      siteKey={publicConfig.turnstileSiteKey}
                      onTokenChange={setTurnstileToken}
                      resetSignal={turnstileResetSignal}
                    />
                  </div>
                )}

                {errorMsg && (
                  <div
                    className="my-2.5 p-2.5 rounded-xl flex items-center gap-2 text-xs animate-fade-in"
                    style={{
                      background: 'rgba(229, 72, 77, 0.1)',
                      border: '1px solid rgba(229, 72, 77, 0.28)',
                      color: 'var(--carnaval)',
                    }}
                  >
                    <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || authSuccess || registrationDisabled}
                  className={`rq-btn-primary rq-pressable w-full mt-2 ${!isSubmitting && !authSuccess && !registrationDisabled ? 'rq-btn-shimmer' : ''}`}
                  style={{
                    padding: '13px',
                    fontSize: 14,
                    background: authSuccess ? 'var(--mangle)' : undefined,
                    color: authSuccess ? '#FFFFFF' : undefined,
                    opacity: !authSuccess && (isSubmitting || registrationDisabled) ? 0.55 : 1,
                    transition: 'background-color 0.2s ease, opacity 0.2s ease',
                  }}
                >
                  {authSuccess ? (
                    <>
                      <Check size={16} strokeWidth={2.6} /> ¡Listo!
                    </>
                  ) : isSubmitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      {mode === 'login' ? 'Entrando...' : 'Creando cuenta...'}
                    </>
                  ) : (
                    <>
                      {mode === 'login' ? 'Entrar a RutaQuilla' : 'Crear mi cuenta'}
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>

                {Boolean(googleClientId) && !registrationDisabled && (
                  <div className="mt-3">
                    <div className="flex items-center gap-2.5 my-2">
                      <div className="flex-1 h-px" style={{ background: 'var(--border-color)' }} />
                      <span
                        className="text-[10.5px] font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        o continúa con
                      </span>
                      <div className="flex-1 h-px" style={{ background: 'var(--border-color)' }} />
                    </div>

                    <button
                      type="button"
                      onClick={handleGoogleLogin}
                      disabled={googleLoading || isSubmitting}
                      className="rq-pressable w-full flex items-center justify-center gap-2.5 rounded-full font-semibold text-[13.5px] transition-all"
                      style={{
                        padding: '11.5px 14px',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-primary)',
                        opacity: googleLoading ? 0.68 : 1,
                      }}
                    >
                      {googleLoading ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                          <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z" />
                          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
                          <path fill="#FBBC05" d="M5.28 14.29A7.19 7.19 0 0 1 4.9 12c0-.8.14-1.57.38-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z" />
                          <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.86 8.88 4.75 12 4.75z" />
                        </svg>
                      )}
                      <span>{googleLoading ? 'Conectando con Google...' : 'Continuar con Google'}</span>
                    </button>

                    {mode === 'register' && (
                      <p className="mt-2 text-[10.5px] text-center leading-snug" style={{ color: 'var(--text-muted)' }}>
                        Al continuar con Google aceptas la{' '}
                        <button
                          type="button"
                          onClick={() => onShowLegal?.('privacy')}
                          className="underline font-semibold"
                          style={{ color: 'var(--brand)' }}
                        >
                          Privacidad
                        </button>{' '}
                        y{' '}
                        <button
                          type="button"
                          onClick={() => onShowLegal?.('terms')}
                          className="underline font-semibold"
                          style={{ color: 'var(--brand)' }}
                        >
                          Términos
                        </button>.
                      </p>
                    )}
                  </div>
                )}
                    </form>
                  </Motion.div>
                )}
              </AnimatePresence>
            </Motion.div>
          </div>
        </div>

        {/* Vitrina animada inferior con ventajas clave en 3 tarjetas compactas */}
        <div className="px-4 pt-4">
          <div
            className="w-full mx-auto grid gap-2.5"
            style={{
              maxWidth: 420,
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            }}
          >
            {[
              {
                id: 'go3d',
                title: 'Modo GO 3D',
                subtitle: 'Guía GPS en vivo',
                accent: 'var(--caribe)',
                delay: 0.14,
                floatDelay: '0s',
                icon: (
                  <div
                    className="relative flex items-center justify-center rounded-xl mb-1.5"
                    style={{
                      width: 34,
                      height: 34,
                      background: 'color-mix(in srgb, var(--caribe) 16%, transparent)',
                      color: 'var(--caribe)',
                      border: '1px solid color-mix(in srgb, var(--caribe) 28%, transparent)',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="rq-radar-ring"
                      style={{
                        position: 'absolute',
                        inset: 1,
                        borderRadius: 10,
                        border: '1.5px solid color-mix(in srgb, var(--caribe) 55%, transparent)',
                        pointerEvents: 'none',
                      }}
                    />
                    <Compass size={16} className="rq-compass-sway" style={{ position: 'relative', zIndex: 1 }} />
                  </div>
                ),
              },
              {
                id: 'routes',
                title: 'Rutas y TM',
                subtitle: 'Buses y paradas',
                accent: 'var(--brand)',
                delay: 0.21,
                floatDelay: '0.55s',
                icon: (
                  <div
                    className="rq-plate-shine flex items-center justify-center rounded-xl mb-1.5"
                    style={{
                      width: 34,
                      height: 34,
                      background: 'color-mix(in srgb, var(--brand) 16%, transparent)',
                      color: 'var(--brand)',
                      border: '1px solid color-mix(in srgb, var(--brand) 32%, transparent)',
                    }}
                  >
                    <Bus size={16} className="rq-bus-cruise" />
                  </div>
                ),
              },
              {
                id: 'offline',
                title: 'Sin conexión',
                subtitle: 'Rutas guardadas',
                accent: 'var(--mangle)',
                delay: 0.28,
                floatDelay: '1.1s',
                icon: (
                  <div
                    className="relative flex items-center justify-center rounded-xl mb-1.5"
                    style={{
                      width: 34,
                      height: 34,
                      background: 'color-mix(in srgb, var(--mangle) 16%, transparent)',
                      color: 'var(--mangle)',
                      border: '1px solid color-mix(in srgb, var(--mangle) 30%, transparent)',
                    }}
                  >
                    <WifiOff size={15} />
                    <span
                      className="animate-pulse"
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        top: 3,
                        right: 3,
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: 'var(--mangle)',
                        boxShadow: '0 0 0 2px var(--bg-card)',
                      }}
                    />
                  </div>
                ),
              },
            ].map((item, idx) => {
              const isActive = activeFeatureIdx === idx;
              return (
                <Motion.button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    fxTap();
                    setActiveFeatureIdx(idx);
                  }}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ duration: 0.35, delay: item.delay }}
                  className="rq-feature-float relative flex flex-col items-center text-center rounded-2xl px-2 py-2.5 overflow-hidden cursor-pointer"
                  style={{
                    animationDelay: item.floatDelay,
                    background: `linear-gradient(180deg, color-mix(in srgb, ${item.accent} ${isActive ? '18%' : '13%'}, var(--bg-card)), var(--bg-card))`,
                    border: `1px solid color-mix(in srgb, ${item.accent} ${isActive ? '55%' : '26%'}, var(--border-color))`,
                    boxShadow: isActive
                      ? `0 6px 18px color-mix(in srgb, ${item.accent} 20%, transparent), var(--shadow-sm)`
                      : 'var(--shadow-sm)',
                    transition: 'border-color 0.3s ease, box-shadow 0.3s ease, background 0.3s ease',
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      height: 2,
                      background: item.accent,
                      opacity: isActive ? 1 : 0.45,
                      transition: 'opacity 0.3s ease',
                    }}
                  />
                  {item.icon}
                  <span
                    className="text-[11.5px] font-bold leading-tight"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {item.title}
                  </span>
                  <span
                    className="text-[10.5px] mt-0.5 leading-tight"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {item.subtitle}
                  </span>
                </Motion.button>
              );
            })}
          </div>
          <p
            className="w-full mx-auto text-center flex items-center justify-center gap-1.5 mt-3 mb-0"
            style={{
              maxWidth: 420,
              fontSize: 10.5,
              color: 'var(--text-muted)',
              paddingBottom: 'max(4px, var(--safe-bottom, 0px))',
            }}
          >
            <Shield size={11} color="var(--mangle)" />
            Acceso protegido con verificación por correo y Google
          </p>
        </div>
      </div>
    </div>
  );
}

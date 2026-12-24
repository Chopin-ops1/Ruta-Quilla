/**
 * ============================================
 * RutaQuilla - Modal de Login/Registro v3
 * ============================================
 * Diseño premium: glassmorphism + gradientes + animaciones
 * - Soporta prop `reason` para mostrar mensajes contextuales
 * - Checkbox obligatorio de aceptación legal en registro
 * - Sin cuentas demo (producción real)
 */

import { useState, useRef, useEffect } from 'react';
import { motion as Motion, AnimatePresence } from 'motion/react';
import {
  X,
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
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { usersAPI } from '../services/api';
import {
  getGoogleClientId,
  loadGoogleIdentityScript,
  signInWithGoogleNative,
} from '../utils/googleAuth';
import { isNativeApp } from '../utils/platform';
import { trackEvent } from '../utils/analytics';
import HeroVideoBanner from './HeroVideoBanner';
import TurnstileWidget from './TurnstileWidget';
import OperatorBadge from './OperatorBadge';

function isValidEmailFormat(val) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(val || '').trim());
}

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

function FloatingInput({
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
  const hasValue = value && value.length > 0;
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
      className="relative"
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
            padding: '17px 14px 6px 42px',
            paddingRight: rightElement || valid ? '46px' : '14px',
            fontSize: '13.5px',
            color: 'var(--text-primary)',
          }}
          placeholder=" "
        />
        {/* Floating label */}
        <label
          htmlFor={id}
          style={{
            position: 'absolute',
            left: '42px',
            top: isActive ? '5px' : '50%',
            transform: isActive ? 'none' : 'translateY(-50%)',
            fontSize: isActive ? '10px' : '13.5px',
            color: error
              ? 'var(--carnaval)'
              : isActive
                ? (focused ? 'var(--brand)' : 'var(--text-secondary)')
                : 'var(--text-muted)',
            transition: 'all 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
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

const REASON_MESSAGES = {
  limit: {
    icon: Lock,
    title: 'Has usado tus 3 búsquedas gratis',
    subtitle: 'Regístrate para obtener búsquedas ilimitadas — es gratis.',
  },
  default: {
    icon: null,
    title: null,
    subtitle: null,
  },
};

export default function LoginModal({ isOpen, onClose, reason = null, onShowLegal }) {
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

  // Verification step (email OTP o 2FA de Administrador)
  const [verifyStep, setVerifyStep] = useState(false);
  const [twoFactorStep, setTwoFactorStep] = useState(false);
  const [verifyEmail, setVerifyEmailAddr] = useState('');
  const [verifyCode, setVerifyCode] = useState(['', '', '', '', '', '']);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const codeRefs = [useRef(), useRef(), useRef(), useRef(), useRef(), useRef()];

  // Password reset steps
  const [forgotStep, setForgotStep] = useState(false);
  const [resetStep, setResetStep] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // Anti-bot state (honeypot invisible + token HMAC + Turnstile opcional)
  const [honeypotWebsite, setHoneypotWebsite] = useState('');
  const [formToken, setFormToken] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);

  // Google OAuth state
  const googleBtnRef = useRef(null);
  const [googleLoading, setGoogleLoading] = useState(false);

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
  const { theme } = useTheme();
  const toast = useToast();
  const googleClientId = getGoogleClientId(publicConfig);
  const emailSuggestion = mode === 'register' ? getSuggestedEmail(email) : null;
  const registrationDisabled = mode === 'register' && publicConfig?.registrationEnabled === false;

  useEffect(() => {
    if (!isOpen) {
      setEmail(''); setPassword(''); setName('');
      setLocalError(''); setMode('login');
      setEmailError(''); setCapsLockOn(false); setAuthSuccess(false);
      setAcceptedTerms(false);
      setAcceptedPrivacy(false);
      setPendingGoogleToken('');
      setPendingGoogleEmail('');
      setHoneypotWebsite(''); setTurnstileToken('');
      setTurnstileResetSignal(0);
      setVerifyStep(false); setTwoFactorStep(false); setVerifyEmailAddr('');
      setVerifyCode(['', '', '', '', '', '']);
      setForgotStep(false); setResetStep(false);
      setResetEmail(''); setResetCode(''); setNewPassword('');
      setShowNewPassword(false);
      return;
    }

    if (reason === 'limit') {
      setMode('register');
    }
    trackEvent('auth_screen_viewed', { reason: reason || 'default' });

    refreshPublicConfig();
    usersAPI.getFormToken()
      .then((res) => {
        if (res?.formToken) setFormToken(res.formToken);
      })
      .catch(() => {
        if (publicConfig?.formToken) setFormToken(publicConfig.formToken);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, reason]);

  // Renderizar botón oficial de Google Identity Services en Web cuando haya Client ID configurado
  useEffect(() => {
    if (
      !isOpen ||
      isNativeApp() ||
      !googleClientId ||
      verifyStep ||
      twoFactorStep ||
      forgotStep ||
      resetStep ||
      pendingGoogleToken ||
      registrationDisabled
    ) {
      return;
    }

    let cancelled = false;
    loadGoogleIdentityScript().then((loaded) => {
      if (cancelled || !loaded || !googleBtnRef.current || !window.google?.accounts?.id) return;
      try {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          auto_select: false,
          callback: async (resp) => {
            if (!resp?.credential) return;
            setLocalError('');
            setGoogleLoading(true);
            trackEvent('auth_submitted', { method: 'google', mode });
            try {
              const consentPayload =
                acceptedTerms && acceptedPrivacy
                  ? { acceptedTerms: true, acceptedPrivacy: true }
                  : {};
              const authRes = await loginWithGoogle(resp.credential, consentPayload);
              if (authRes?.requiresLegalConsent) {
                setPendingGoogleToken(resp.credential);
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
              trackEvent('auth_completed');
              const userName = authRes?.data?.user?.name || 'viajero';
              toast.success(`¡Bienvenido, ${userName}!`);
              setAuthSuccess(true);
        setIsSubmitting(false);
        setTimeout(() => {
          onClose();
        }, 380);
        return;
            } catch (err) {
              trackEvent('auth_failed', { reason: err?.code || 'google_error' });
              setLocalError(err?.message || 'No pudimos autenticar tu cuenta de Google.');
            } finally {
              setGoogleLoading(false);
            }
          },
        });

        googleBtnRef.current.innerHTML = '';
        const containerWidth = Math.min(Math.max(googleBtnRef.current.offsetWidth || 320, 220), 400);
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          type: 'standard',
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          locale: 'es',
          width: containerWidth,
        });
      } catch {
        // Silencioso si el dominio aún no está autorizado en Google Console
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    googleClientId,
    theme,
    mode,
    verifyStep,
    twoFactorStep,
    forgotStep,
    resetStep,
    pendingGoogleToken,
    acceptedTerms,
    acceptedPrivacy,
    registrationDisabled,
    loginWithGoogle,
    toast,
    onClose,
  ]);

  const handleNativeGoogleAuth = async () => {
    if (!googleClientId || googleLoading) return;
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
      trackEvent('auth_completed');
      const userName = authRes?.data?.user?.name || 'viajero';
      toast.success(`¡Bienvenido, ${userName}!`);
      onClose();
    } catch (err) {
      const msg = err?.message || '';
      if (!/cancel/i.test(msg)) {
        setLocalError(msg || 'No pudimos iniciar sesión con Google.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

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
      trackEvent('auth_completed');
      const userName = authRes?.data?.user?.name || 'viajero';
      toast.success(`¡Bienvenido, ${userName}!`);
      setAuthSuccess(true);
      setTimeout(() => onClose(), 380);
    } catch (err) {
      setLocalError(err?.message || 'No pudimos completar tu registro con Google.');
    } finally {
      setGoogleLoading(false);
    }
  };

  if (!isOpen) return null;

  const reasonData = REASON_MESSAGES[reason] || REASON_MESSAGES.default;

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
        setLocalError('El nombre es requerido');
        return;
      }
      if (password.length < 8) {
        setLocalError('La contraseña debe tener al menos 8 caracteres');
        return;
      }
      if (!acceptedTerms || !acceptedPrivacy) {
        setLocalError('Debes aceptar los Términos y la Política de Privacidad por separado.');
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

      const antiBotMeta = {
        website: honeypotWebsite,
        formToken: currentFormToken,
        turnstileToken,
        acceptedLegal: acceptedTerms && acceptedPrivacy,
        acceptedTerms,
        acceptedPrivacy,
      };
      if (mode === 'login') {
        if (publicConfig?.turnstileEnabled && publicConfig?.turnstileSiteKey && !turnstileToken) {
          setLocalError('Completa la verificación de seguridad antes de continuar.');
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
        // If NOT_VERIFIED, show verify step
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
        setIsSubmitting(false);
        setTimeout(() => {
          onClose();
        }, 380);
        return;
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
        const result = await register(name, email, password, antiBotMeta);
        // If requires verification, show verify step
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
        setIsSubmitting(false);
        setTimeout(() => {
          onClose();
        }, 380);
        return;
      }
    } catch (err) {
      trackEvent('auth_failed', { reason: err?.code || 'auth_error' });
      setLocalError(err.message || 'Error de autenticación');
      setTurnstileToken('');
      setTurnstileResetSignal((n) => n + 1);
      usersAPI.getFormToken()
        .then((res) => { if (res?.formToken) setFormToken(res.formToken); })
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
    if (!/^\d*$/.test(value)) return; // Only digits
    const newCode = [...verifyCode];
    newCode[index] = value.slice(-1); // Only last digit
    setVerifyCode(newCode);
    // Auto-focus next input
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
    setVerifyLoading(true); setLocalError('');
    try {
      if (twoFactorStep) {
        await verifyTwoFactorFn(verifyEmail, code);
      } else {
        await verifyEmailFn(verifyEmail, code);
      }
      trackEvent('auth_completed');
      onClose();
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
      await resendCodeFn(verifyEmail);
      setResendCooldown(60);
      setLocalError('');
    } catch (err) {
      setLocalError(err.message || 'Error al reenviar');
    }
  };

  const errorMsg = localError || authError;
  const passScore = password.length >= 8 ? 3 : password.length >= 4 ? 2 : password.length > 0 ? 1 : 0;
  const isSplitView = !verifyStep && !forgotStep && !resetStep && !pendingGoogleToken;
  const isEmailValid = isValidEmailFormat(email);

  const ReasonIcon = reasonData.icon;

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center rq-modal-backdrop">
      {/* Backdrop */}
      <Motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        className="absolute inset-0"
        onClick={reason === 'limit' ? undefined : onClose}
        style={{
          background: 'rgba(13, 16, 20, 0.72)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
        }}
      />

      {/* Modal */}
      <Motion.div
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className={`relative w-full rq-card ${
          isSplitView
            ? 'max-w-[420px] md:max-w-[820px] md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)]'
            : 'max-w-[420px]'
        }`}
        style={{
          maxHeight: 'calc(100dvh - 24px - var(--safe-top) - var(--safe-bottom))',
          overflow: 'hidden',
          borderRadius: 18,
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Close button (hidden when limit-gated) */}
        {reason !== 'limit' && (
          <button
            type="button"
            onClick={onClose}
            id="close-modal-btn"
            className="rq-icon-btn"
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              zIndex: 20,
              width: 32,
              height: 32,
              background: 'color-mix(in srgb, var(--bg-card) 86%, transparent)',
              backdropFilter: 'blur(6px)',
              WebkitBackdropFilter: 'blur(6px)',
            }}
            aria-label="Cerrar"
          >
            <X size={15} />
          </button>
        )}

        {/* Columna principal (Formulario) */}
        <div
          style={{
            overflowY: 'auto',
            maxHeight: 'calc(100dvh - 24px - var(--safe-top) - var(--safe-bottom))',
            overscrollBehavior: 'contain',
            minWidth: 0,
          }}
        >

        {/* Hero video banner compacto solo en Web móvil */}
        {!reasonData.title && isSplitView && (
          <div className="md:hidden">
            <HeroVideoBanner
              height={96}
              borderRadius="18px 18px 0 0"
              fadeTo="var(--bg-card)"
              badgeText="Barranquilla en vivo"
              showRouteTicker
              tickerPlacement="bottom-right"
              showPauseButton
              pausePlacement="bottom-left"
            />
          </div>
        )}

        {/* Reason banner (when limit reached) */}
        {reasonData.title && !forgotStep && !resetStep && !verifyStep && (
          <div
            className="px-5 py-4 sm:px-7"
            style={{
              background: 'var(--bg-surface)',
              borderBottom: '1px solid var(--border-color)',
              textAlign: 'center',
            }}
          >
            {ReasonIcon && (
              <div style={{
                width: 36, height: 36, borderRadius: 10, margin: '0 auto 8px',
                background: 'rgba(255, 194, 26, 0.14)',
                border: '1px solid rgba(255, 194, 26, 0.3)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--brand)',
              }}>
                <ReasonIcon size={17} />
              </div>
            )}
            <p className="font-display" style={{
              fontSize: 14.5, fontWeight: 700, color: 'var(--text-primary)',
              margin: '0 0 3px',
            }}>
              {reasonData.title}
            </p>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: 0 }}>
              {reasonData.subtitle}
            </p>
          </div>
        )}

        {/* Hero section */}
        <div
          className={`relative z-10 text-center px-5 sm:px-7 ${
            !reasonData.title && !forgotStep && !resetStep && !verifyStep
              ? '-mt-3 pt-0 pb-2.5 md:mt-0 md:pt-6 md:pb-3'
              : reasonData.title && !forgotStep && !resetStep && !verifyStep
                ? 'pt-4 pb-3'
                : 'pt-6 pb-4 sm:pt-7'
          }`}
        >
          {/* Brand or reset mark */}
          {(!reasonData.title || forgotStep || resetStep || verifyStep) && (
            forgotStep || resetStep ? (
              <div style={{
                width: 48, height: 48, borderRadius: 12, margin: '0 auto 14px',
                background: 'var(--plate-bg)',
                border: '1px solid var(--border-color)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--plate-fg)',
              }}>
                <KeyRound size={22} strokeWidth={2.2} />
              </div>
            ) : (
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 8, margin: '0 auto 8px',
              }}>
                <img
                  src="/logo.png"
                  alt="RutaQuilla"
                  style={{ width: 32, height: 32, objectFit: 'contain', borderRadius: 8 }}
                />
                <span className="font-display" style={{
                  fontSize: 19, fontWeight: 800, color: 'var(--text-primary)',
                  letterSpacing: '-0.02em', display: 'inline-flex', alignItems: 'center', gap: 3,
                }}>
                  Ruta
                  <span
                    className="rq-plate-shine"
                    style={{
                      background: 'var(--plate-bg)',
                      color: 'var(--plate-fg)',
                      padding: '1px 7px',
                      borderRadius: 6,
                      fontSize: 16,
                    }}
                  >
                    Quilla
                  </span>
                </span>
              </div>
            )
          )}

          <h2 className="font-display" style={{
            fontSize: reasonData.title ? 20 : 22, fontWeight: 700,
            color: 'var(--text-primary)', margin: '0 0 4px', lineHeight: 1.2, letterSpacing: '-0.02em',
          }}>
            {verifyStep
              ? (twoFactorStep ? 'Verificación Admin (2FA)' : 'Verifica tu email')
              : forgotStep
                ? 'Recupera tu contraseña'
                : resetStep
                  ? 'Nueva contraseña'
                  : (mode === 'login' ? 'Bienvenido de vuelta' : 'Crea tu cuenta')}
          </h2>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.45, margin: 0 }}>
            {verifyStep
              ? <span>Enviamos un código a <strong style={{ color: 'var(--caribe)' }}>{verifyEmail}</strong></span>
              : forgotStep
                ? 'Te enviaremos un código de 6 dígitos para restablecer tu acceso'
                : resetStep
                  ? <span>Ingresa el código enviado a <strong style={{ color: 'var(--caribe)' }}>{resetEmail}</strong></span>
                  : (mode === 'login'
                    ? 'Planifica y guarda tus rutas en Barranquilla'
                    : 'Únete para búsquedas ilimitadas y reportes en vivo')
            }
          </p>
        </div>

        {/* === VERIFICATION STEP === */}
        {pendingGoogleToken ? (
          <div className="px-5 pb-6 sm:px-7 sm:pb-7">
            <div style={{
              padding: '12px 13px',
              borderRadius: 12,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              marginBottom: 14,
              fontSize: 12.5,
              color: 'var(--text-secondary)',
              lineHeight: 1.45,
            }}>
              Para crear tu cuenta con <strong style={{ color: 'var(--text-primary)' }}>{pendingGoogleEmail || 'Google'}</strong>,
              acepta cada documento por separado:
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label htmlFor="rq-google-terms" style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                <input
                  id="rq-google-terms"
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="sr-only"
                />
                <span style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true">
                  {acceptedTerms ? <CheckSquare size={18} color="var(--brand)" /> : <Square size={18} color="var(--text-muted)" />}
                </span>
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  Acepto los{' '}
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', padding: 0, color: 'var(--caribe)', cursor: 'pointer', textDecoration: 'underline', fontSize: 11.5, fontWeight: 600 }}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); onShowLegal?.('terms'); }}
                  >
                    Términos, Condiciones y Reembolsos
                  </button>{' '}
                  de RutaQuilla.
                </span>
              </label>

              <label htmlFor="rq-google-privacy" style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                <input
                  id="rq-google-privacy"
                  type="checkbox"
                  checked={acceptedPrivacy}
                  onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                  className="sr-only"
                />
                <span style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true">
                  {acceptedPrivacy ? <CheckSquare size={18} color="var(--brand)" /> : <Square size={18} color="var(--text-muted)" />}
                </span>
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  Autorizo el tratamiento de mis datos conforme a la{' '}
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', padding: 0, color: 'var(--caribe)', cursor: 'pointer', textDecoration: 'underline', fontSize: 11.5, fontWeight: 600 }}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); onShowLegal?.('privacy'); }}
                  >
                    Política de Privacidad
                  </button>{' '}
                  (Ley 1581 de 2012).
                </span>
              </label>
            </div>

            {errorMsg && (
              <div className="animate-fade-in" style={{
                marginTop: 12, padding: '10px 12px',
                background: 'rgba(229, 72, 77, 0.1)',
                border: '1px solid rgba(229, 72, 77, 0.28)',
                borderRadius: 10, fontSize: 12, color: 'var(--carnaval)',
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={googleLoading || !acceptedTerms || !acceptedPrivacy}
              onClick={handleConfirmGoogleConsent}
              className="rq-btn-primary rq-pressable"
              style={{
                width: '100%',
                marginTop: 16,
                padding: '12px',
                opacity: !acceptedTerms || !acceptedPrivacy || googleLoading ? 0.5 : 1,
                cursor: !acceptedTerms || !acceptedPrivacy || googleLoading ? 'not-allowed' : 'pointer',
              }}
            >
              {googleLoading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              {googleLoading ? 'Creando cuenta...' : 'Confirmar y crear cuenta'}
            </button>

            <button
              type="button"
              onClick={() => { setPendingGoogleToken(''); setPendingGoogleEmail(''); setLocalError(''); }}
              style={{
                width: '100%', marginTop: 10, padding: '8px',
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600,
              }}
            >
              Cancelar
            </button>
          </div>
        ) : verifyStep ? (
          <div className="px-5 pb-6 sm:px-7 sm:pb-7">
            {/* Code input boxes */}
            <div style={{
              display: 'flex', justifyContent: 'center', gap: 6,
              marginBottom: 18,
            }}>
              {verifyCode.map((digit, i) => (
                <input
                  key={i}
                  ref={codeRefs[i]}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={e => handleCodeChange(i, e.target.value)}
                  onKeyDown={e => handleCodeKeyDown(i, e)}
                  onPaste={i === 0 ? handleCodePaste : undefined}
                  autoFocus={i === 0}
                  className="font-mono tabular-nums"
                  style={{
                    flex: '1 1 0', maxWidth: 44, minWidth: 0, height: 48, borderRadius: 10,
                    background: digit ? 'var(--bg-card)' : 'var(--bg-surface)',
                    border: `1.5px solid ${digit ? 'var(--brand)' : 'var(--border-color)'}`,
                    color: 'var(--text-primary)', fontSize: 20, fontWeight: 700,
                    textAlign: 'center', outline: 'none',
                    transition: 'border-color 0.15s, background 0.15s',
                    caretColor: 'var(--brand)',
                  }}
                  onFocus={e => { e.target.style.borderColor = 'var(--brand)'; }}
                  onBlur={e => { e.target.style.borderColor = digit ? 'var(--brand)' : 'var(--border-color)'; }}
                />
              ))}
            </div>

            {/* Error */}
            {errorMsg && (
              <div style={{
                padding: '10px 12px', borderRadius: 10, marginBottom: 14,
                background: 'rgba(229, 72, 77, 0.1)',
                border: '1px solid rgba(229, 72, 77, 0.28)',
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                <Shield size={14} style={{ color: 'var(--carnaval)', flexShrink: 0 }} />
                <span style={{ fontSize: 12, color: 'var(--carnaval)' }}>{errorMsg}</span>
              </div>
            )}

            {/* Verify button */}
            <button
              type="button"
              onClick={handleVerifySubmit}
              disabled={verifyLoading || verifyCode.join('').length !== 6}
              className="rq-btn-primary"
              style={{
                width: '100%', padding: '12px',
                opacity: verifyCode.join('').length === 6 && !verifyLoading ? 1 : 0.45,
                cursor: verifyCode.join('').length === 6 && !verifyLoading ? 'pointer' : 'not-allowed',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              }}
            >
              {verifyLoading ? <Loader2 size={16} className="animate-spin" /> : <Shield size={16} />}
              {verifyLoading ? 'Verificando...' : 'Verificar cuenta'}
            </button>

            {/* Resend code or return to login for 2FA */}
            <div style={{ textAlign: 'center', marginTop: 14 }}>
              {twoFactorStep ? (
                <button
                  type="button"
                  onClick={() => {
                    setVerifyStep(false);
                    setTwoFactorStep(false);
                    setVerifyCode(['', '', '', '', '', '']);
                    setLocalError('');
                  }}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600,
                  }}
                >
                  Volver a iniciar sesión
                </button>
              ) : (
                <>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '0 0 6px' }}>
                    ¿No recibiste el código?
                  </p>
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resendCooldown > 0}
                    style={{
                      background: 'none', border: 'none', cursor: resendCooldown > 0 ? 'default' : 'pointer',
                      color: resendCooldown > 0 ? 'var(--text-muted)' : 'var(--caribe)',
                      fontSize: 12.5, fontWeight: 600,
                    }}
                  >
                    {resendCooldown > 0 ? `Reenviar en ${resendCooldown}s` : 'Reenviar código'}
                  </button>
                  <div style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyStep(false);
                        setVerifyCode(['', '', '', '', '', '']);
                        setLocalError('');
                        setMode('register');
                      }}
                      style={{
                        background: 'none', border: 'none', cursor: 'pointer',
                        color: 'var(--text-muted)', fontSize: 11.5, fontWeight: 500,
                        textDecoration: 'underline',
                      }}
                    >
                      ¿Escribiste mal tu correo? Corregir
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : forgotStep ? (
          /* === FORGOT PASSWORD STEP 1: EMAIL === */
          <form onSubmit={handleForgotSubmit} className="px-5 pb-6 sm:px-7 sm:pb-7">
            <FloatingInput
              id="forgot-email-input"
              label="Correo electrónico"
              type="email"
              value={resetEmail}
              onChange={e => setResetEmail(e.target.value)}
              icon={Mail}
              autoFocus
            />

            {errorMsg && (
              <div className="animate-fade-in" style={{
                marginTop: 12, padding: '10px 12px',
                background: 'rgba(229, 72, 77, 0.1)',
                border: '1px solid rgba(229, 72, 77, 0.28)',
                borderRadius: 10, fontSize: 12, color: 'var(--carnaval)',
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={resetLoading}
              className="rq-btn-primary"
              style={{
                width: '100%', marginTop: 16, padding: '12px 0',
                cursor: resetLoading ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              }}
            >
              {resetLoading ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
              {resetLoading ? 'Enviando...' : 'Enviar código de recuperación'}
            </button>

            <button
              type="button"
              onClick={() => { setForgotStep(false); setLocalError(''); }}
              style={{
                width: '100%', marginTop: 10, padding: '8px',
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}
            >
              <ArrowLeft size={14} /> Volver a iniciar sesión
            </button>
          </form>
        ) : resetStep ? (
          /* === FORGOT PASSWORD STEP 2: CODE + NEW PASSWORD === */
          <form onSubmit={handleResetSubmit} className="px-5 pb-6 sm:px-7 sm:pb-7">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <FloatingInput
                id="reset-code-input"
                label="Código de 6 dígitos"
                type="text"
                value={resetCode}
                onChange={e => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                icon={Shield}
                autoFocus
              />

              <FloatingInput
                id="reset-password-input"
                label="Nueva contraseña (mín. 8 caracteres)"
                type={showNewPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                icon={Lock}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    style={{ color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', padding: 4 }}
                  >
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                }
              />
            </div>

            {errorMsg && (
              <div className="animate-fade-in" style={{
                marginTop: 12, padding: '10px 12px',
                background: 'rgba(229, 72, 77, 0.1)',
                border: '1px solid rgba(229, 72, 77, 0.28)',
                borderRadius: 10, fontSize: 12, color: 'var(--carnaval)',
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={resetLoading}
              className="rq-btn-primary"
              style={{
                width: '100%', marginTop: 16, padding: '12px 0',
                cursor: resetLoading ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              }}
            >
              {resetLoading ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
              {resetLoading ? 'Actualizando...' : 'Guardar nueva contraseña'}
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
              <button
                type="button"
                onClick={() => { setResetStep(false); setForgotStep(true); setLocalError(''); }}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600,
                }}
              >
                Cambiar correo
              </button>
              <button
                type="button"
                onClick={() => { setResetStep(false); setForgotStep(false); setLocalError(''); }}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--caribe)', fontSize: 12, fontWeight: 600,
                }}
              >
                Iniciar sesión
              </button>
            </div>
          </form>
        ) : (
        <>
        {/* Mode toggle pills */}
        <div className="px-5 pb-3 sm:px-7 md:pb-4">
          <div style={{
            display: 'flex',
            background: 'var(--bg-surface)',
            borderRadius: 10, padding: 3,
            border: '1px solid var(--border-color)',
          }}>
              {[
              { id: 'login', label: 'Iniciar sesión' },
              { id: 'register', label: 'Registrarse' },
            ].map(m => (
              <button
                type="button"
                key={m.id}
                onClick={() => {
                  if (mode !== m.id) {
                    setMode(m.id);
                    setTurnstileToken('');
                    setTurnstileResetSignal((n) => n + 1);
                  }
                  setLocalError('');
                }}
                style={{
                  position: 'relative',
                  flex: 1, padding: '8px 0', borderRadius: 7,
                  fontSize: 12.5, fontWeight: 600, border: 'none', cursor: 'pointer',
                  transition: 'color 0.15s ease',
                  background: 'transparent',
                  color: mode === m.id ? 'var(--plate-fg)' : 'var(--text-muted)',
                }}
              >
                {mode === m.id && (
                  <Motion.div
                    layoutId="web-auth-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 7,
                      background: 'var(--plate-bg)',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.22)',
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1 }}>{m.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-5 pb-4 sm:px-7 md:pb-6">
          {/* Trampa honeypot oculta para atrapar bots automatizados */}
          <div style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, overflow: 'hidden' }} aria-hidden="true">
            <label htmlFor="rq-website-trap">Sitio web</label>
            <input
              id="rq-website-trap"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypotWebsite}
              onChange={(e) => setHoneypotWebsite(e.target.value)}
            />
          </div>

          {registrationDisabled && (
            <div style={{
              marginBottom: 12,
              padding: '10px 12px',
              borderRadius: 10,
              background: 'rgba(255, 194, 26, 0.1)',
              border: '1px solid rgba(255, 194, 26, 0.35)',
              color: 'var(--brand)',
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}>
              <AlertTriangle size={14} style={{ flexShrink: 0 }} />
              <span>El registro de nuevas cuentas está pausado temporalmente por el administrador.</span>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <AnimatePresence initial={false}>
              {mode === 'register' && (
                <Motion.div
                  key="web-register-name-wrap"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  style={{ overflow: 'hidden' }}
                >
                  <FloatingInput
                    id="register-name-input"
                    label="Nombre completo"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    icon={User}
                    valid={name.trim().length >= 3}
                    autoFocus
                  />
                </Motion.div>
              )}
            </AnimatePresence>

            <FloatingInput
              id="email-input"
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
              valid={email.trim().length > 0 && isEmailValid}
              shakeKey={shakeKey}
              autoFocus={mode === 'login'}
            />

            {emailSuggestion && (
              <button
                type="button"
                onClick={() => setEmail(emailSuggestion)}
                style={{
                  textAlign: 'left',
                  padding: '7px 10px',
                  borderRadius: 9,
                  background: 'rgba(59, 139, 240, 0.1)',
                  border: '1px solid rgba(59, 139, 240, 0.3)',
                  color: 'var(--caribe)',
                  fontSize: 11.5,
                  cursor: 'pointer',
                }}
              >
                ¿Quisiste decir <strong>{emailSuggestion}</strong>? Toca para corregir
              </button>
            )}

            <FloatingInput
              id="password-input"
              label="Contraseña"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              onKeyDown={(e) => setCapsLockOn(Boolean(e.getModifierState?.('CapsLock')))}
              onKeyUp={(e) => setCapsLockOn(Boolean(e.getModifierState?.('CapsLock')))}
              onBlur={() => setCapsLockOn(false)}
              icon={Lock}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Mostrar u ocultar contraseña"
                  style={{ color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', padding: 4 }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              }
            />

            {capsLockOn && (
              <p
                style={{
                  margin: 0,
                  paddingLeft: 4,
                  fontSize: 11,
                  fontWeight: 600,
                  color: 'var(--fare-fg)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <AlertTriangle size={11} /> Bloq Mayús activado
              </p>
            )}
          </div>

          {/* Password hint / Forgot password link */}
          {mode === 'register' ? (
            <div style={{ margin: '6px 0 0' }}>
              {password.length > 0 && (
                <div style={{ display: 'flex', gap: 4, marginBottom: 5 }}>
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
              )}
              <p style={{
                margin: 0,
                fontSize: 11,
                color: password.length >= 8 ? 'var(--mangle)' : 'var(--text-muted)',
                display: 'flex', alignItems: 'center', gap: 4,
                transition: 'color 0.2s',
              }}>
                {password.length >= 8 ? <><Check size={12} /> Contraseña válida (mínimo 8 caracteres)</> : 'Mínimo 8 caracteres'}
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
              <button
                type="button"
                onClick={() => { setResetEmail(email); setLocalError(''); setForgotStep(true); }}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 11.5, color: 'var(--caribe)', fontWeight: 600,
                  padding: '2px 0',
                }}
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>
          )}

          {/* Legal checkboxes (dos casillas separadas obligatorias, Ley 1581/2012) */}
          {mode === 'register' && (
            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label
                htmlFor="rq-register-terms-consent"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 9,
                  cursor: 'pointer',
                }}
              >
                <input
                  id="rq-register-terms-consent"
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="sr-only"
                />
                <span style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true">
                  {acceptedTerms ? (
                    <CheckSquare size={17} color="var(--brand)" />
                  ) : (
                    <Square size={17} color="var(--text-muted)" />
                  )}
                </span>
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.4, margin: 0 }}>
                  Acepto los{' '}
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', padding: 0, color: 'var(--caribe)', cursor: 'pointer', textDecoration: 'underline', fontSize: 11.5, fontWeight: 600 }}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); onShowLegal?.('terms'); }}
                  >
                    Términos, Condiciones y Reembolsos
                  </button>{' '}
                  de RutaQuilla.
                </span>
              </label>

              <label
                htmlFor="rq-register-privacy-consent"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 9,
                  cursor: 'pointer',
                }}
              >
                <input
                  id="rq-register-privacy-consent"
                  type="checkbox"
                  checked={acceptedPrivacy}
                  onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                  className="sr-only"
                />
                <span style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true">
                  {acceptedPrivacy ? (
                    <CheckSquare size={17} color="var(--brand)" />
                  ) : (
                    <Square size={17} color="var(--text-muted)" />
                  )}
                </span>
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.4, margin: 0 }}>
                  Autorizo el tratamiento de mis datos conforme a la{' '}
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', padding: 0, color: 'var(--caribe)', cursor: 'pointer', textDecoration: 'underline', fontSize: 11.5, fontWeight: 600 }}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); onShowLegal?.('privacy'); }}
                  >
                    Política de Privacidad
                  </button>{' '}
                  (Ley 1581 de 2012).
                </span>
              </label>
            </div>
          )}

          {/* Verificación de seguridad opcional (Login y Registro) */}
          {publicConfig?.turnstileEnabled && publicConfig?.turnstileSiteKey && (
            <div className="mt-2 flex justify-center">
              <TurnstileWidget
                siteKey={publicConfig.turnstileSiteKey}
                onTokenChange={setTurnstileToken}
                resetSignal={turnstileResetSignal}
              />
            </div>
          )}

          {/* Error */}
          {errorMsg && (
            <div className="animate-fade-in" style={{
              marginTop: 12, padding: '10px 12px',
              background: 'rgba(229, 72, 77, 0.1)',
              border: '1px solid rgba(229, 72, 77, 0.28)',
              borderRadius: 10, fontSize: 12, color: 'var(--carnaval)',
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <AlertTriangle size={14} style={{ flexShrink: 0 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting || authSuccess || registrationDisabled || (mode === 'register' && (!acceptedTerms || !acceptedPrivacy))}
            id="submit-auth-btn"
            className={`rq-btn-primary rq-pressable ${!isSubmitting && !authSuccess && !registrationDisabled && (mode === 'login' || (acceptedTerms && acceptedPrivacy)) ? 'rq-btn-shimmer' : ''}`}
            style={{
              width: '100%', marginTop: 12, padding: '11.5px 0',
              fontSize: 13.5,
              background: authSuccess ? 'var(--mangle)' : undefined,
              color: authSuccess ? '#FFFFFF' : undefined,
              opacity: (!authSuccess && (isSubmitting || registrationDisabled || (mode === 'register' && (!acceptedTerms || !acceptedPrivacy)))) ? 0.5 : 1,
              cursor: (isSubmitting || authSuccess || registrationDisabled || (mode === 'register' && (!acceptedTerms || !acceptedPrivacy))) ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              transition: 'background-color 0.2s ease, opacity 0.2s ease',
            }}
          >
            {authSuccess
              ? <><Check size={16} strokeWidth={2.6} /> ¡Listo!</>
              : isSubmitting
                ? <><Loader2 size={16} className="animate-spin" /> {mode === 'login' ? 'Iniciando sesión...' : 'Creando cuenta...'}</>
                : <>{mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'} <ArrowRight size={16} /></>
            }
          </button>

          {/* Google OAuth (solo visible cuando Google Client ID está configurado y registro activo) */}
          {Boolean(googleClientId) && !registrationDisabled && (
            <div style={{ marginTop: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <div style={{ flex: 1, height: 1, background: 'var(--border-color)' }} />
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  o continúa con
                </span>
                <div style={{ flex: 1, height: 1, background: 'var(--border-color)' }} />
              </div>

              {isNativeApp() ? (
                <button
                  type="button"
                  onClick={handleNativeGoogleAuth}
                  disabled={googleLoading || isSubmitting}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: 999,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    fontSize: 13.5,
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 10,
                    cursor: googleLoading ? 'wait' : 'pointer',
                    opacity: googleLoading ? 0.7 : 1,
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
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <div
                    ref={googleBtnRef}
                    style={{
                      width: '100%',
                      minHeight: 42,
                      display: 'flex',
                      justifyContent: 'center',
                      opacity: googleLoading ? 0.6 : 1,
                      pointerEvents: googleLoading ? 'none' : 'auto',
                    }}
                  />
                  {googleLoading && (
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Loader2 size={12} className="animate-spin" /> Conectando con tu cuenta...
                    </span>
                  )}
                </div>
              )}

              {mode === 'register' && (
                <p style={{ marginTop: 8, fontSize: 10.5, color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.4 }}>
                  Al continuar con Google aceptas nuestra Política de Privacidad y Términos de Uso.
                </p>
              )}
            </div>
          )}

          {/* Footer with trust note and legal links */}
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border-color)', textAlign: 'center' }}>
            <p
              style={{
                margin: '0 0 6px',
                fontSize: 10.5,
                color: 'var(--text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <Shield size={11} color="var(--mangle)" />
              Acceso protegido con verificación por correo y Google
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 16 }}>
              <button
                type="button"
                onClick={() => onShowLegal?.('privacy')}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 500,
                  display: 'flex', alignItems: 'center', gap: 4,
                  transition: 'color 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-primary)'; }}
                onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted)'; }}
              >
                Privacidad
              </button>
              <button
                type="button"
                onClick={() => onShowLegal?.('terms')}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 500,
                  transition: 'color 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-primary)'; }}
                onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted)'; }}
              >
                Términos
              </button>
            </div>
          </div>
        </form>
        </>
        )}
        </div>

        {/* Columna derecha editorial (solo Web PC) */}
        {isSplitView && (
          <div className="hidden md:block relative min-h-[520px]" style={{ borderLeft: '1px solid var(--border-color)' }}>
            <HeroVideoBanner
              variant="split"
              height="100%"
              showRouteTicker
              tickerPlacement="top-left"
              showPauseButton
              pausePlacement="bottom-right"
            >
              <div
                style={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  padding: '24px 24px 22px',
                  color: '#F2EFE8',
                }}
              >
                <span
                  className="font-mono uppercase"
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: '0.09em',
                    color: '#FFC21A',
                    marginBottom: 8,
                  }}
                >
                  Barranquilla · 10.9878° N, 74.7889° W
                </span>
                <h3
                  className="font-display"
                  style={{
                    margin: '0 0 10px',
                    fontSize: 25,
                    lineHeight: 1.12,
                    fontWeight: 800,
                    letterSpacing: '-0.025em',
                    color: '#FFFFFF',
                  }}
                >
                  Cada ruta de la ciudad,
                  <br />
                  <span style={{ color: '#FFC21A' }}>en un solo lugar.</span>
                </h3>
                <p
                  style={{
                    margin: '0 0 14px',
                    fontSize: 12,
                    lineHeight: 1.45,
                    color: 'rgba(242, 239, 232, 0.82)',
                    maxWidth: 300,
                  }}
                >
                  Consulta buses urbanos y Transmetro con guía GPS paso a paso y colores reales de cada empresa.
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', paddingRight: 36 }}>
                  <OperatorBadge company="Coolitoral" size="xs" maxWidth={110} />
                  <OperatorBadge company="Sobusa" size="xs" maxWidth={100} />
                  <OperatorBadge company="Transmetro" size="xs" maxWidth={110} />
                </div>
              </div>
            </HeroVideoBanner>
          </div>
        )}
      </Motion.div>
    </div>
  );
}

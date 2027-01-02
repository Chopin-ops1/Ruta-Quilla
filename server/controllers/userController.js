/**
 * ============================================
 * RutaQuilla - Controlador de Usuarios
 * ============================================
 * 
 * Maneja el registro, login y perfil de usuarios.
 * Implementa autenticación completa con JWT + verificación por email:
 * 
 * 1. Registro: Crea usuario no verificado + envía código por email
 * 2. Verificar: Valida el código y activa la cuenta
 * 3. Reenviar: Genera nuevo código si el anterior expiró
 * 4. Login: Valida credenciales (solo usuarios verificados)
 * 5. Perfil: Retorna datos del usuario autenticado
 */

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const sharp = require('sharp');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/UserModel');
const Report = require('../models/ReportModel');
const CapturedRoute = require('../models/CapturedRouteModel');
const CompositeRoute = require('../models/CompositeRouteModel');
const ForumPost = require('../models/ForumPostModel');
const RiskZone = require('../models/RiskZoneModel');
const RouteComment = require('../models/RouteCommentModel');
const Donation = require('../models/DonationModel');
const Notification = require('../models/NotificationModel');
const { getSystemConfig } = require('../models/SystemConfigModel');

const LEGAL_POLICY_VERSION = '2027-01-02';
const ALLOWED_SURFACES = new Set(['web_desktop', 'web_mobile', 'android']);
const { logAdminAction } = require('../models/AdminLogModel');
const { generateVerificationCode, sendVerificationEmail, sendPasswordResetEmail, sendAdminLoginOtpEmail, verifyConnection, isEmailDeliveryReady } = require('../services/emailService');
const {
  issueFormToken,
  verifyFormToken,
  consumeFormTokenNonce,
  verifyTurnstileToken,
  validateRegistrationEmail,
} = require('../services/emailSecurityService');
const { logAuthEvent, isValidObjectId, extractClientIp, cleanPlainText } = require('../middleware/security');

function buildTraceableConsent(req, method = 'register_form') {
  const now = new Date();
  const rawSurface = String(req?.headers?.['x-rutaquilla-client'] || '').trim().toLowerCase();
  const surface = ALLOWED_SURFACES.has(rawSurface) ? rawSurface : 'web_desktop';
  const ip = extractClientIp(req);
  const userAgent = String(req?.headers?.['user-agent'] || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 200);
  const docEntry = (document) => ({
    document,
    accepted: true,
    version: LEGAL_POLICY_VERSION,
    acceptedAt: now,
    ip,
    surface,
    method,
    userAgent,
  });

  return {
    legalConsent: {
      accepted: true,
      version: LEGAL_POLICY_VERSION,
      acceptedAt: now,
      ip,
      surface,
      method,
      userAgent,
      terms: { accepted: true, version: LEGAL_POLICY_VERSION, acceptedAt: now },
      privacy: { accepted: true, version: LEGAL_POLICY_VERSION, acceptedAt: now },
    },
    historyEntries: [docEntry('terms'), docEntry('privacy')],
  };
}
const { isR2Configured, getR2PublicOrigin, uploadObject, deleteObject } = require('../services/r2StorageService');

const { JWT_SECRET, JWT_EXPIRES_IN, ADMIN_JWT_EXPIRES_IN } = require('../config/jwt');

// Hash bcrypt precalculado para igualar tiempos de respuesta en login cuando el usuario no existe
const DUMMY_BCRYPT_HASH = bcrypt.hashSync('rutaquilla_timing_guard_dummy_9x!', 12);
const DEFAULT_SEED_EMAILS = new Set(['admin@rutaquilla.me', 'demo@rutaquilla.me']);
const DEFAULT_SEED_PASSWORDS = new Set(['admin123456', 'demo123456']);

// Check email delivery on startup (for diagnostic logging & warm cache)
verifyConnection();

/**
 * GET /api/users/form-token
 * Genera un token HMAC temporal anti-bots al abrir el formulario de autenticación.
 */
function getFormToken(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    success: true,
    formToken: issueFormToken(),
  });
}

/**
 * Hashea el código de verificación con SHA-256 antes de persistirlo en BD.
 */
function hashVerificationCode(code) {
  return crypto.createHash('sha256').update(String(code)).digest('hex');
}

/**
 * Compara un código recibido contra el hash guardado en tiempo constante.
 */
function compareVerificationCode(inputCode, storedHash) {
  if (!inputCode || !storedHash || typeof storedHash !== 'string') return false;
  const inputHash = hashVerificationCode(inputCode);
  const inputBuf = Buffer.from(inputHash, 'utf8');
  const storedBuf = Buffer.from(storedHash, 'utf8');
  if (inputBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(inputBuf, storedBuf);
}

/**
 * Genera un token JWT firmado con el ID del usuario y tokenVersion para revocación.
 */
function generateToken(userOrId, tokenVersion = 0) {
  const id = typeof userOrId === 'object' && userOrId !== null ? userOrId._id : userOrId;
  const tv = typeof userOrId === 'object' && userOrId !== null ? (userOrId.tokenVersion || 0) : tokenVersion;
  const isAdmin = typeof userOrId === 'object' && userOrId !== null && userOrId.role === 'admin';
  return jwt.sign({ id, tv }, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: isAdmin ? ADMIN_JWT_EXPIRES_IN : JWT_EXPIRES_IN,
  });
}

const ALLOWED_NAME_COLORS = new Set([
  '',
  '#FFC21A',
  '#3B8BF0',
  '#1F9D6B',
  '#F97316',
  '#EC4899',
  '#8B5CF6',
  '#06B6D4',
  '#E5484D',
  '#FF6B6B',
  '#84CC16',
  '#2DD4BF',
  '#38BDF8',
  '#818CF8',
  '#FB923C',
  'grad:oro',
  'grad:carnaval',
  'grad:malecon',
  'grad:caribe',
  'grad:neon',
]);
const ALLOWED_AVATAR_FRAMES = new Set([
  'none',
  'gold',
  'caribe',
  'mangle',
  'carnaval',
  'aurora',
  'aleta',
  'atardecer',
  'rio',
  'esmeralda',
  'cumbia',
  'oro-pulse',
  'carnaval-spin',
  'neon-spin',
]);
const ALLOWED_PROFILE_BANNERS = new Set([
  'none',
  'ventana',
  'malecon',
  'pumarejo',
  'carnaval',
  'aleta',
  'rutas',
]);
const ALLOWED_PROFILE_FLAIRS = new Set([
  '',
  'bus',
  'palm',
  'bolt',
  'wave',
  'star',
  'compass',
  'shield',
  'heart',
]);
const UNLOCK_LEVEL_REQUIREMENTS = {
  color: {
    'grad:oro': 2,
    'grad:carnaval': 3,
    'grad:malecon': 3,
    'grad:neon': 4,
  },
  frame: {
    'oro-pulse': 2,
    'carnaval-spin': 3,
    'neon-spin': 4,
  },
  banner: {
    aleta: 2,
    rutas: 4,
  },
};

function isAllowedAvatarUrl(parsed) {
  const host = parsed.hostname.toLowerCase();
  const origin = parsed.origin.toLowerCase();
  const r2Origin = getR2PublicOrigin().toLowerCase();

  if (
    host.endsWith('.googleusercontent.com') ||
    host === 'googleusercontent.com' ||
    host === 'gravatar.com' ||
    host === 'www.gravatar.com'
  ) {
    return true;
  }

  if (origin === 'https://media.rutaquilla.me' || host.endsWith('.r2.dev')) {
    return true;
  }

  if (r2Origin && origin === r2Origin) {
    return true;
  }

  return false;
}

async function sanitizeAvatarInput(raw, options = {}) {
  const val = String(raw || '').trim();
  if (!val) return { ok: true, value: '' };
  if (/^preset:[a-z0-9_-]{2,24}$/i.test(val)) {
    return { ok: true, value: val.slice(0, 32) };
  }
  if (/^https:\/\//i.test(val)) {
    try {
      const parsed = new URL(val);
      if (isAllowedAvatarUrl(parsed)) {
        return { ok: true, value: parsed.toString().slice(0, 500) };
      }
    } catch {
      return { ok: false, message: 'URL de avatar no válida' };
    }
    return { ok: false, message: 'Solo se permiten URLs de avatar de Google, Gravatar o RutaQuilla' };
  }
  const dataMatch = val.match(/^data:image\/(webp|jpeg|jpg|png);base64,([A-Za-z0-9+/=]+)$/);
  if (dataMatch) {
    const buf = Buffer.from(dataMatch[2], 'base64');
    if (buf.length < 16) {
      return { ok: false, message: 'El contenido del archivo no corresponde a una imagen válida' };
    }
    if (buf.length > 90000) {
      return { ok: false, message: 'La imagen es demasiado pesada (máximo 65 KB comprimida)' };
    }

    const isJpeg = buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF;
    const isPng =
      buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47 &&
      buf[4] === 0x0D && buf[5] === 0x0A && buf[6] === 0x1A && buf[7] === 0x0A;
    const isWebp =
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP';

    if (!isJpeg && !isPng && !isWebp) {
      return { ok: false, message: 'El contenido del archivo no corresponde a una imagen válida' };
    }

    try {
      // Decodificar píxeles y re-codificar desde cero destruye payloads políglotas y metadatos EXIF
      const cleanBuf = await sharp(buf, { failOn: 'error', limitInputPixels: 4096 * 4096 })
        .rotate()
        .resize(256, 256, { fit: 'cover', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();

      if (cleanBuf.length > 68000) {
        return { ok: false, message: 'La imagen es demasiado pesada (máximo 65 KB comprimida)' };
      }

      if (isR2Configured() && options.userId) {
        try {
          const sha256_12 = crypto.createHash('sha256').update(cleanBuf).digest('hex').slice(0, 12);
          const safeUserId = String(options.userId).replace(/[^a-zA-Z0-9_-]/g, '');
          const r2Key = `avatars/${safeUserId}/${sha256_12}.webp`;
          const uploaded = await uploadObject({
            key: r2Key,
            body: cleanBuf,
            contentType: 'image/webp',
            cacheControl: 'public, max-age=31536000, immutable',
          });
          return { ok: true, value: uploaded.url };
        } catch (r2Err) {
          console.warn('⚠️ Subida de avatar a R2 falló; usando fallback base64:', r2Err.message);
        }
      }

      return { ok: true, value: `data:image/webp;base64,${cleanBuf.toString('base64')}` };
    } catch {
      return { ok: false, message: 'El contenido del archivo no corresponde a una imagen válida' };
    }
  }
  return { ok: false, message: 'Formato de foto de perfil no soportado' };
}

function serializeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isPremium: user.isPremium,
    contributions: user.contributions || 0,
    avatar: user.avatar || '',
    googleAvatar: user.googleAvatar || '',
    nameColor: user.nameColor || '',
    avatarFrame: user.avatarFrame || 'none',
    profileBanner: user.profileBanner || 'none',
    profileFlair: user.profileFlair || '',
    bio: user.bio || '',
    favoriteSector: user.favoriteSector || '',
    profileTitle: user.profileTitle || '',
    xp: user.xp || 0,
    level: user.level || 1,
    badges: Array.isArray(user.badges) ? user.badges : [],
    authProvider: user.authProvider || 'local',
    createdAt: user.createdAt,
  };
}

/**
 * POST /api/users/register
 * 
 * Registra un nuevo usuario y envía código de verificación por email.
 * El usuario NO puede hacer login hasta verificar su email.
 */
async function register(req, res) {
  try {
    const sysConfig = await getSystemConfig();

    if (!sysConfig.registrationEnabled) {
      return res.status(403).json({
        success: false,
        code: 'REGISTRATION_DISABLED',
        message: 'El registro de nuevas cuentas está pausado temporalmente por mantenimiento.',
      });
    }

    const { name, email, password, website, formToken, turnstileToken, acceptedLegal, acceptedTerms, acceptedPrivacy } = req.body || {};

    const hasGranularConsent = acceptedTerms !== undefined || acceptedPrivacy !== undefined;
    const consentOk = hasGranularConsent
      ? (acceptedTerms === true && acceptedPrivacy === true)
      : acceptedLegal === true;

    if (!consentOk) {
      return res.status(400).json({
        success: false,
        code: 'CONSENT_REQUIRED',
        message: 'Debes aceptar los Términos y Condiciones y la Política de Privacidad por separado para registrarte.',
      });
    }

    const consentMethod = hasGranularConsent ? 'register_form' : 'legacy_register_form';
    const traceableConsent = buildTraceableConsent(req, consentMethod);

    if (sysConfig.botShieldEnabled && typeof website === 'string' && website.trim().length > 0) {
      logAuthEvent('BOT_HONEYPOT_BLOCKED', String(email || 'unknown'), req.ip, false);
      await logAdminAction({
        req,
        action: 'BOT_HONEYPOT_BLOCKED',
        category: 'security',
        summary: `Registro bot bloqueado por honeypot (${String(email || 'sin-email').slice(0, 60)})`,
        adminEmailOverride: 'bot-shield',
      });
      return res.status(403).json({
        success: false,
        code: 'BOT_BLOCKED',
        message: 'No se pudo procesar tu solicitud. Intenta de nuevo.',
      });
    }

    const turnstileActive = Boolean(sysConfig.turnstileEnabled && process.env.TURNSTILE_SECRET_KEY);

    if (turnstileActive) {
      const tsCheck = await verifyTurnstileToken(turnstileToken, req.ip);
      if (!tsCheck.ok) {
        return res.status(403).json({
          success: false,
          code: 'CAPTCHA_FAILED',
          message: 'Por favor completa la casilla de verificación para continuar.',
        });
      }
    } else if (sysConfig.botShieldEnabled) {
      const tokenCheck = verifyFormToken(formToken, { minAgeMs: 800, consumeNonce: false });
      if (!tokenCheck.ok) {
        logAuthEvent(`BOT_TOKEN_${tokenCheck.reason}`, String(email || 'unknown'), req.ip, false);
        await logAdminAction({
          req,
          action: 'BOT_TOKEN_BLOCKED',
          category: 'security',
          summary: `Registro bloqueado por filtro anti-bot (${tokenCheck.reason})`,
          adminEmailOverride: 'bot-shield',
        });
        return res.status(403).json({
          success: false,
          code: 'FORM_TOKEN_INVALID',
          message:
            tokenCheck.reason === 'TOO_FAST'
              ? 'Envío demasiado rápido. Espera un momento e intenta de nuevo.'
              : 'La sesión del formulario expiró. Intenta enviar nuevamente.',
        });
      }
    }

    // Validar tipos y campos requeridos
    if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string' ||
        !name.trim() || !email.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: 'Todos los campos son requeridos: name, email, password',
      });
    }

    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'La contraseña debe tener entre 8 y 128 caracteres',
      });
    }

    const cleanName = cleanPlainText(name, 80, { stripAngles: true });
    if (cleanName.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Ingresa un nombre válido (mínimo 2 caracteres, sin símbolos especiales).',
      });
    }
    const normalizedEmail = email.trim().toLowerCase();

    if (sysConfig.strictEmailValidation) {
      const emailCheck = await validateRegistrationEmail(
        normalizedEmail,
        cleanName,
        sysConfig.blockedEmailDomains
      );
      if (!emailCheck.valid) {
        return res.status(400).json({
          success: false,
          code: emailCheck.code,
          suggestedEmail: emailCheck.suggestedEmail || null,
          message: emailCheck.message,
        });
      }
    }

    const emailReady = sysConfig.requireEmailVerification ? await isEmailDeliveryReady() : false;
    const mustVerify = Boolean(sysConfig.requireEmailVerification && emailReady);

    // Verificar si el email ya existe
    const existingUser = await User.findOne({ email: normalizedEmail })
      .select('+verificationCode +verificationCodeExpiry +verificationAttempts');
    
    if (existingUser) {
      // Si existe pero NO está verificado, permitir re-registro (reenviar código o activar si SMTP está bloqueado)
      if (!existingUser.isVerified) {
        if (mustVerify) {
          const code = generateVerificationCode();
          existingUser.name = cleanName;
          existingUser.password = password; // Se re-hashea en pre-save
          existingUser.verificationCode = hashVerificationCode(code);
          existingUser.verificationCodeExpiry = new Date(Date.now() + 15 * 60 * 1000); // 15 min
          existingUser.verificationAttempts = 0;
          existingUser.legalConsent = traceableConsent.legalConsent;
          existingUser.consentHistory = [
            ...(Array.isArray(existingUser.consentHistory) ? existingUser.consentHistory : []),
            ...traceableConsent.historyEntries,
          ].slice(-20);
          await existingUser.save();
          if (!turnstileActive && sysConfig.botShieldEnabled) {
            consumeFormTokenNonce(formToken);
          }

          try {
            await sendVerificationEmail(normalizedEmail, cleanName, code);
          } catch (emailErr) {
            console.error('Error enviando email:', emailErr);
          }

          return res.status(200).json({
            success: true,
            message: 'Código de verificación reenviado a tu email',
            data: { requiresVerification: true, email: normalizedEmail },
          });
        }

        existingUser.name = cleanName;
        existingUser.password = password; // Se re-hashea en pre-save
        existingUser.isVerified = true;
        existingUser.verificationCode = undefined;
        existingUser.verificationCodeExpiry = undefined;
        existingUser.verificationAttempts = 0;
        existingUser.legalConsent = traceableConsent.legalConsent;
        existingUser.consentHistory = [
          ...(Array.isArray(existingUser.consentHistory) ? existingUser.consentHistory : []),
          ...traceableConsent.historyEntries,
        ].slice(-20);
        await existingUser.save();
        if (!turnstileActive && sysConfig.botShieldEnabled) {
          consumeFormTokenNonce(formToken);
        }

        if (sysConfig.requireEmailVerification && !emailReady) {
          console.warn('⚠️ Verificación OTP omitida por SMTP bloqueado; cuenta activada con protección Turnstile/MX');
        }

        const token = generateToken(existingUser);
        return res.status(200).json({
          success: true,
          message: 'Cuenta activada exitosamente',
          data: {
            user: {
              id: existingUser._id,
              name: existingUser.name,
              email: existingUser.email,
              role: existingUser.role,
              isPremium: existingUser.isPremium,
              contributions: existingUser.contributions,
              avatar: existingUser.avatar || '',
              xp: existingUser.xp || 0,
              level: existingUser.level || 1,
              authProvider: existingUser.authProvider || 'local',
            },
            token,
          },
        });
      }

      return res.status(409).json({
        success: false,
        message: 'Ya existe una cuenta verificada con este email',
        code: 'EMAIL_EXISTS',
      });
    }

    // Generar código de verificación
    const code = generateVerificationCode();

    // Crear usuario
    const user = new User({
      name: cleanName,
      email: normalizedEmail,
      password,
      role: 'free',
      isPremium: false,
      isVerified: !mustVerify,
      verificationCode: mustVerify ? hashVerificationCode(code) : undefined,
      verificationCodeExpiry: mustVerify ? new Date(Date.now() + 15 * 60 * 1000) : undefined,
      verificationAttempts: 0,
      legalConsent: traceableConsent.legalConsent,
      consentHistory: traceableConsent.historyEntries,
    });

    await user.save();
    if (!turnstileActive && sysConfig.botShieldEnabled) {
      consumeFormTokenNonce(formToken);
    }

    // Enviar email de verificación si el envío de correos está operativo
    if (mustVerify) {
      try {
        await sendVerificationEmail(normalizedEmail, cleanName, code);
      } catch (emailErr) {
        console.error('Error enviando email:', emailErr);
        // Still return success — user can request resend
      }

      return res.status(201).json({
        success: true,
        message: 'Cuenta creada. Revisa tu email para el código de verificación.',
        data: { requiresVerification: true, email: normalizedEmail },
      });
    }

    if (sysConfig.requireEmailVerification && !emailReady) {
      console.warn('⚠️ Verificación OTP omitida por SMTP bloqueado; cuenta activada con protección Turnstile/MX');
    }

    // Activar y emitir JWT cuando la verificación por correo no está activa o SMTP no responde
    const token = generateToken(user);
    res.status(201).json({
      success: true,
      message: 'Usuario registrado exitosamente',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          isPremium: user.isPremium,
          contributions: user.contributions,
          avatar: user.avatar || '',
          xp: user.xp || 0,
          level: user.level || 1,
          authProvider: user.authProvider || 'local',
        },
        token,
      },
    });
  } catch (error) {
    console.error('Error en registro:', error);

    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({
        success: false,
        message: messages.join('. '),
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error interno al registrar usuario',
    });
  }
}

/**
 * POST /api/users/verify
 * 
 * Verifica el email con el código de 6 dígitos.
 * Si es correcto, activa la cuenta y devuelve un JWT.
 */
async function verifyEmail(req, res) {
  try {
    const { email, code } = req.body || {};

    if (typeof email !== 'string' || typeof code !== 'string' || !email.trim() || !code.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Email y código son requeridos',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail })
      .select('+verificationCode +verificationCodeExpiry +verificationAttempts +password');

    if (!user || user.isVerified) {
      return res.status(400).json({
        success: false,
        message: 'Código inválido o expirado',
        code: 'INVALID_CODE',
      });
    }

    if ((user.verificationAttempts || 0) >= 5) {
      user.verificationCode = undefined;
      user.verificationCodeExpiry = undefined;
      await user.save();
      return res.status(429).json({
        success: false,
        message: 'Demasiados intentos fallidos. Solicita un nuevo código.',
        code: 'TOO_MANY_ATTEMPTS',
      });
    }

    // Check if code expired
    if (!user.verificationCode || !user.verificationCodeExpiry || user.verificationCodeExpiry < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Código inválido o expirado',
        code: 'INVALID_CODE',
      });
    }

    // Check code using constant-time comparison against SHA-256 hash
    if (!compareVerificationCode(code.trim(), user.verificationCode)) {
      const updated = await User.findOneAndUpdate(
        { _id: user._id },
        { $inc: { verificationAttempts: 1 } },
        { new: true }
      ).select('+verificationAttempts');
      if ((updated?.verificationAttempts || 0) >= 5) {
        await User.updateOne(
          { _id: user._id },
          { $unset: { verificationCode: 1, verificationCodeExpiry: 1 } }
        );
        logAuthEvent('OTP_VERIFY_BRUTE_FORCE', normalizedEmail, req.ip, false);
        void logAdminAction({
          req,
          action: 'OTP_VERIFY_BRUTE_FORCE',
          category: 'security',
          targetType: 'User',
          targetId: user._id,
          summary: `Bloqueo por 5 intentos fallidos de código de verificación (${normalizedEmail})`,
          adminEmailOverride: normalizedEmail,
        }).catch(() => {});
        return res.status(429).json({
          success: false,
          message: 'Demasiados intentos fallidos. Solicita un nuevo código.',
          code: 'TOO_MANY_ATTEMPTS',
        });
      }
      return res.status(400).json({
        success: false,
        message: 'Código inválido o expirado',
        code: 'INVALID_CODE',
      });
    }

    // Verify the user
    user.isVerified = true;
    user.verificationCode = undefined;
    user.verificationCodeExpiry = undefined;
    user.verificationAttempts = 0;
    await user.save();

    // Generate JWT
    const token = generateToken(user);

    res.json({
      success: true,
      message: '¡Email verificado! Tu cuenta está activa.',
      data: {
        user: serializeUser(user),
        token,
      },
    });
  } catch (error) {
    console.error('Error en verificación:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno al verificar email',
    });
  }
}

/**
 * POST /api/users/resend-code
 * 
 * Reenvía el código de verificación.
 */
async function resendCode(req, res) {
  try {
    const { email } = req.body || {};

    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Email es requerido',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail })
      .select('+verificationCode +verificationCodeExpiry +verificationAttempts');

    if (!user || user.isVerified) {
      return res.status(200).json({
        success: true,
        message: 'Si la cuenta existe y está pendiente de verificación, enviamos un nuevo código.',
      });
    }

    const emailReady = await isEmailDeliveryReady();
    if (!emailReady) {
      return res.status(503).json({
        success: false,
        code: 'EMAIL_DELIVERY_UNAVAILABLE',
        message: 'El envío de códigos por correo no está disponible en este momento. Intenta iniciar sesión o registrarte nuevamente.',
      });
    }

    // Generate new code
    const code = generateVerificationCode();
    user.verificationCode = hashVerificationCode(code);
    user.verificationCodeExpiry = new Date(Date.now() + 15 * 60 * 1000);
    user.verificationAttempts = 0;
    await user.save();

    await sendVerificationEmail(normalizedEmail, user.name, code);

    res.json({
      success: true,
      message: 'Si la cuenta existe y está pendiente de verificación, enviamos un nuevo código.',
    });
  } catch (error) {
    console.error('Error reenviando código:', error);
    res.status(500).json({
      success: false,
      message: 'Error al reenviar código',
    });
  }
}

/**
 * POST /api/users/login
 * 
 * Autentica un usuario verificado y retorna un token JWT.
 */
async function login(req, res) {
  try {
    const sysConfig = await getSystemConfig();
    const { email, password, website, turnstileToken } = req.body || {};

    if (sysConfig.botShieldEnabled && typeof website === 'string' && website.trim().length > 0) {
      logAuthEvent('BOT_LOGIN_HONEYPOT_BLOCKED', String(email || 'unknown'), req.ip, false);
      return res.status(403).json({
        success: false,
        code: 'BOT_BLOCKED',
        message: 'Solicitud bloqueada por el filtro anti-bots.',
      });
    }

    if (sysConfig.turnstileEnabled && process.env.TURNSTILE_SECRET_KEY) {
      const tsCheck = await verifyTurnstileToken(turnstileToken, req.ip);
      if (!tsCheck.ok) {
        return res.status(403).json({
          success: false,
          code: 'CAPTCHA_FAILED',
          message: 'Por favor completa la casilla de verificación para iniciar sesión.',
        });
      }
    }

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email y contraseña son requeridos',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (
      process.env.NODE_ENV === 'production' &&
      DEFAULT_SEED_EMAILS.has(normalizedEmail) &&
      DEFAULT_SEED_PASSWORDS.has(password)
    ) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      logAuthEvent('LOGIN_BLOCKED_DEFAULT_SEED', normalizedEmail, req.ip, false);
      return res.status(401).json({
        success: false,
        message: 'Credenciales incorrectas',
        code: 'INVALID_CREDENTIALS',
      });
    }

    // Buscar usuario incluyendo la contraseña
    const user = await User.findByCredentials(normalizedEmail);

    if (!user) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      logAuthEvent('LOGIN_FAIL_USER_NOT_FOUND', normalizedEmail, req.ip, false);
      return res.status(401).json({
        success: false,
        message: 'Credenciales incorrectas',
        code: 'INVALID_CREDENTIALS',
      });
    }

    // Bloqueo temporal tras 5 intentos fallidos
    if (user.lockUntil && user.lockUntil > new Date()) {
      logAuthEvent('LOGIN_BLOCKED_LOCKOUT', normalizedEmail, req.ip, false);
      return res.status(429).json({
        success: false,
        message: 'Cuenta bloqueada temporalmente por intentos fallidos. Intenta de nuevo en unos minutos.',
        code: 'ACCOUNT_LOCKED',
      });
    }

    // Comparar contraseña ANTES de verificar isVerified para evitar enumeración de cuentas
    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      const updated = await User.findOneAndUpdate(
        { _id: user._id },
        { $inc: { failedLoginAttempts: 1 } },
        { new: true }
      ).select('+failedLoginAttempts');
      if ((updated?.failedLoginAttempts || 0) >= 5) {
        const lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        await User.updateOne(
          { _id: user._id },
          { $set: { failedLoginAttempts: 0, lockUntil } }
        );
        logAuthEvent('LOGIN_LOCKOUT_TRIGGERED', normalizedEmail, req.ip, false);
        void logAdminAction({
          req,
          action: 'AUTH_LOCKOUT',
          category: 'security',
          targetType: 'User',
          targetId: user._id,
          summary: `Bloqueo temporal por 5 intentos fallidos en cuenta ${user.role === 'admin' ? 'admin' : 'usuario'} (${normalizedEmail})`,
          metadata: { isAdmin: user.role === 'admin', reason: 'bad_password' },
          adminEmailOverride: normalizedEmail,
        }).catch(() => {});
      }
      logAuthEvent('LOGIN_FAIL_BAD_PASSWORD', normalizedEmail, req.ip, false);
      return res.status(401).json({
        success: false,
        message: 'Credenciales incorrectas',
        code: 'INVALID_CREDENTIALS',
      });
    }

    if ((user.failedLoginAttempts || 0) > 0 || user.lockUntil) {
      await User.updateOne(
        { _id: user._id },
        { $set: { failedLoginAttempts: 0, lockUntil: null } }
      );
    }

    if (user.isSuspended) {
      logAuthEvent('LOGIN_FAIL_SUSPENDED', normalizedEmail, req.ip, false);
      return res.status(403).json({
        success: false,
        message: 'Tu cuenta ha sido suspendida. Contacta al administrador.',
        code: 'ACCOUNT_SUSPENDED',
      });
    }

    // Check if verified (después de validar la contraseña)
    const emailReadyForVerify = !user.isVerified && sysConfig.requireEmailVerification && user.role !== 'admin'
      ? await isEmailDeliveryReady()
      : false;
    const enforceVerified = Boolean(sysConfig.requireEmailVerification && emailReadyForVerify);
    if (!user.isVerified && enforceVerified && user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Tu email no está verificado. Revisa tu bandeja de entrada.',
        code: 'NOT_VERIFIED',
        data: { email: user.email },
      });
    }

    // Si 2FA por email para Administradores está habilitado, exigir código OTP antes de emitir JWT
    if (user.role === 'admin' && sysConfig.adminLogin2FA && await isEmailDeliveryReady()) {
      const code = generateVerificationCode();
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            loginOtpCode: hashVerificationCode(code),
            loginOtpExpiry: new Date(Date.now() + 10 * 60 * 1000),
            loginOtpAttempts: 0,
          },
        }
      );

      await sendAdminLoginOtpEmail(user.email, user.name, code);
      logAuthEvent('ADMIN_2FA_CHALLENGE_SENT', normalizedEmail, req.ip, true);

      return res.json({
        success: true,
        message: 'Código de seguridad 2FA enviado a tu correo',
        data: {
          requiresTwoFactor: true,
          email: user.email,
        },
      });
    }

    // Generar token JWT
    const token = generateToken(user);
    
    logAuthEvent('LOGIN_SUCCESS', normalizedEmail, req.ip, true);

    res.json({
      success: true,
      message: 'Inicio de sesión exitoso',
      data: {
        user: serializeUser(user),
        token,
      },
    });
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno al iniciar sesión',
    });
  }
}

/**
 * GET /api/users/profile
 */
async function getProfile(req, res) {
  try {
    res.json({
      success: true,
      data: serializeUser(req.user),
    });
  } catch (error) {
    console.error('Error al obtener perfil:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener perfil',
    });
  }
}

/**
 * PATCH /api/users/profile
 * Actualiza nombre, avatar, color de nombre, marco, título, biografía y sector favorito.
 */
async function updateProfile(req, res) {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    const {
      name,
      avatar,
      nameColor,
      avatarFrame,
      profileBanner,
      profileFlair,
      bio,
      favoriteSector,
      profileTitle,
    } = req.body || {};

    const userLevel = Number(user.level) || 1;
    const isAdminUser = user.role === 'admin' || Boolean(user.isPremium);

    if (typeof name === 'string') {
      const cleanName = cleanPlainText(name, 80, { stripAngles: true });
      if (cleanName.length < 2 || cleanName.length > 80) {
        return res.status(400).json({ success: false, message: 'El nombre debe tener entre 2 y 80 caracteres' });
      }
      user.name = cleanName;
    }

    if (avatar !== undefined) {
      const avatarCheck = await sanitizeAvatarInput(avatar, { userId: String(user._id) });
      if (!avatarCheck.ok) {
        return res.status(400).json({ success: false, message: avatarCheck.message });
      }
      user.avatar = avatarCheck.value;
    }

    if (nameColor !== undefined) {
      const rawColor = String(nameColor || '').trim();
      const normalizedColor = rawColor === ''
        ? ''
        : rawColor.toLowerCase().startsWith('grad:')
          ? rawColor.toLowerCase()
          : rawColor.toUpperCase();
      if (!ALLOWED_NAME_COLORS.has(normalizedColor)) {
        return res.status(400).json({ success: false, message: 'Color de nombre no permitido' });
      }
      const reqLevel = UNLOCK_LEVEL_REQUIREMENTS.color[normalizedColor] || 1;
      if (!isAdminUser && userLevel < reqLevel) {
        return res.status(403).json({
          success: false,
          message: `Este estilo de nombre se desbloquea en el Nivel ${reqLevel}`,
        });
      }
      user.nameColor = normalizedColor;
    }

    if (avatarFrame !== undefined) {
      const cleanFrame = String(avatarFrame || 'none').trim().toLowerCase();
      if (!ALLOWED_AVATAR_FRAMES.has(cleanFrame)) {
        return res.status(400).json({ success: false, message: 'Marco de avatar no válido' });
      }
      const reqLevel = UNLOCK_LEVEL_REQUIREMENTS.frame[cleanFrame] || 1;
      if (!isAdminUser && userLevel < reqLevel) {
        return res.status(403).json({
          success: false,
          message: `Este marco se desbloquea en el Nivel ${reqLevel}`,
        });
      }
      user.avatarFrame = cleanFrame;
    }

    if (profileBanner !== undefined) {
      const cleanBanner = String(profileBanner || 'none').trim().toLowerCase();
      if (!ALLOWED_PROFILE_BANNERS.has(cleanBanner)) {
        return res.status(400).json({ success: false, message: 'Banner de perfil no válido' });
      }
      const reqLevel = UNLOCK_LEVEL_REQUIREMENTS.banner[cleanBanner] || 1;
      if (!isAdminUser && userLevel < reqLevel) {
        return res.status(403).json({
          success: false,
          message: `Este banner se desbloquea en el Nivel ${reqLevel}`,
        });
      }
      user.profileBanner = cleanBanner;
    }

    if (profileFlair !== undefined) {
      const cleanFlair = String(profileFlair || '').trim().toLowerCase();
      if (!ALLOWED_PROFILE_FLAIRS.has(cleanFlair)) {
        return res.status(400).json({ success: false, message: 'Insignia junto al nombre no válida' });
      }
      user.profileFlair = cleanFlair;
    }

    if (bio !== undefined) {
      user.bio = cleanPlainText(String(bio || ''), 140, { stripAngles: true });
    }

    if (favoriteSector !== undefined) {
      user.favoriteSector = cleanPlainText(String(favoriteSector || ''), 60, { stripAngles: true });
    }

    if (profileTitle !== undefined) {
      user.profileTitle = cleanPlainText(String(profileTitle || ''), 40, { stripAngles: true });
    }

    await user.save();

    // Sincronizar identidad visual en publicaciones y respuestas del foro en segundo plano
    Promise.allSettled([
      ForumPost.updateMany(
        { authorId: user._id },
        {
          $set: {
            authorName: user.name,
            authorAvatar: user.avatar || '',
            authorNameColor: user.nameColor || '',
            authorAvatarFrame: user.avatarFrame || 'none',
            authorTitle: user.profileTitle || '',
            authorFlair: user.profileFlair || '',
          },
        }
      ),
      ForumPost.updateMany(
        { 'replies.authorId': user._id },
        {
          $set: {
            'replies.$[elem].authorName': user.name,
            'replies.$[elem].authorAvatar': user.avatar || '',
            'replies.$[elem].authorNameColor': user.nameColor || '',
            'replies.$[elem].authorAvatarFrame': user.avatarFrame || 'none',
            'replies.$[elem].authorFlair': user.profileFlair || '',
          },
        },
        { arrayFilters: [{ 'elem.authorId': user._id }] }
      ),
    ]).catch(() => {});

    return res.json({
      success: true,
      message: 'Perfil actualizado',
      data: serializeUser(user),
    });
  } catch (error) {
    console.error('Error actualizando perfil:', error);
    return res.status(500).json({ success: false, message: 'No pudimos actualizar tu perfil' });
  }
}

/**
 * GET /api/users/notifications
 */
async function getMyNotifications(req, res) {
  try {
    const [items, unreadCount] = await Promise.all([
      Notification.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      Notification.countDocuments({ userId: req.user._id, isRead: false }),
    ]);

    return res.json({
      success: true,
      unreadCount,
      data: items,
    });
  } catch (error) {
    console.error('Error cargando notificaciones:', error);
    return res.status(500).json({ success: false, message: 'Error al obtener notificaciones' });
  }
}

/**
 * PATCH /api/users/notifications/read
 */
async function markNotificationsRead(req, res) {
  try {
    const targetId = req.body?.id;
    const filter = { userId: req.user._id };
    if (targetId && isValidObjectId(targetId)) {
      filter._id = targetId;
    } else {
      filter.isRead = false;
    }
    await Notification.updateMany(filter, { $set: { isRead: true } });
    const unreadCount = await Notification.countDocuments({ userId: req.user._id, isRead: false });
    return res.json({ success: true, unreadCount });
  } catch (error) {
    console.error('Error marcando notificaciones:', error);
    return res.status(500).json({ success: false, message: 'Error al actualizar notificaciones' });
  }
}

/**
 * PATCH /api/users/upgrade
 * Actualiza el plan ('free' | 'premium') de un usuario objetivo (solo admin).
 */
async function upgradeToPremium(req, res) {
  try {
    const { userId, role = 'premium' } = req.body || {};

    if (!userId || !isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Se requiere un userId válido',
        code: 'INVALID_USER_ID',
      });
    }

    if (!['free', 'premium'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Rol inválido. Opciones permitidas: free, premium',
        code: 'INVALID_ROLE',
      });
    }

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado',
        code: 'USER_NOT_FOUND',
      });
    }

    if (targetUser.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'No se puede modificar el rol de un administrador desde este endpoint',
        code: 'FORBIDDEN_ADMIN_MUTATION',
      });
    }

    targetUser.role = role;
    targetUser.isPremium = role === 'premium';
    await targetUser.save();

    await logAdminAction({
      req,
      action: 'USER_ROLE_CHANGE',
      category: 'user',
      targetType: 'User',
      targetId: targetUser._id,
      summary: `Plan de ${targetUser.email} cambiado a ${role}`,
      metadata: { role },
    });

    res.json({
      success: true,
      message: role === 'premium'
        ? `Usuario ${targetUser.name} actualizado a Quilla-Pass Premium 🎉`
        : `Plan de ${targetUser.name} actualizado a Free`,
      data: {
        id: targetUser._id,
        name: targetUser.name,
        email: targetUser.email,
        role: targetUser.role,
        isPremium: targetUser.isPremium,
      },
    });
  } catch (error) {
    console.error('Error al actualizar plan:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar plan',
    });
  }
}

/**
 * POST /api/users/forgot-password
 * Envía un código de recuperación de 6 dígitos al email si la cuenta existe.
 */
async function forgotPassword(req, res) {
  try {
    const { email } = req.body || {};
    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Email es requerido',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail })
      .select('+resetCode +resetCodeExpiry +resetAttempts');

    if (user) {
      const code = generateVerificationCode();
      user.resetCode = hashVerificationCode(code);
      user.resetCodeExpiry = new Date(Date.now() + 15 * 60 * 1000);
      user.resetAttempts = 0;
      await user.save();

      if (await isEmailDeliveryReady()) {
        try {
          await sendPasswordResetEmail(normalizedEmail, user.name, code);
        } catch (emailErr) {
          console.error('Error enviando código de recuperación:', emailErr);
        }
      }
    }

    res.json({
      success: true,
      message: 'Si el correo está registrado, te enviamos un código de recuperación.',
    });
  } catch (error) {
    console.error('Error en forgotPassword:', error);
    res.status(500).json({
      success: false,
      message: 'Error al procesar solicitud de recuperación',
    });
  }
}

/**
 * POST /api/users/reset-password
 * Valida el código OTP y actualiza la contraseña del usuario.
 */
async function resetPassword(req, res) {
  try {
    const { email, code, newPassword } = req.body || {};

    if (typeof email !== 'string' || typeof code !== 'string' || typeof newPassword !== 'string' ||
        !email.trim() || !code.trim() || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Email, código y nueva contraseña son requeridos',
      });
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'La nueva contraseña debe tener entre 8 y 128 caracteres',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail })
      .select('+resetCode +resetCodeExpiry +resetAttempts');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Código inválido o expirado',
        code: 'INVALID_RESET_CODE',
      });
    }

    if ((user.resetAttempts || 0) >= 5) {
      user.resetCode = undefined;
      user.resetCodeExpiry = undefined;
      await user.save();
      return res.status(429).json({
        success: false,
        message: 'Demasiados intentos fallidos. Solicita un nuevo código.',
        code: 'TOO_MANY_ATTEMPTS',
      });
    }

    if (!user.resetCode || !user.resetCodeExpiry || user.resetCodeExpiry < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Código inválido o expirado',
        code: 'INVALID_RESET_CODE',
      });
    }

    if (!compareVerificationCode(code.trim(), user.resetCode)) {
      const updated = await User.findOneAndUpdate(
        { _id: user._id },
        { $inc: { resetAttempts: 1 } },
        { new: true }
      ).select('+resetAttempts');
      if ((updated?.resetAttempts || 0) >= 5) {
        await User.updateOne(
          { _id: user._id },
          { $unset: { resetCode: 1, resetCodeExpiry: 1 } }
        );
        logAuthEvent('PASSWORD_RESET_BRUTE_FORCE', normalizedEmail, req.ip, false);
        void logAdminAction({
          req,
          action: 'PASSWORD_RESET_BRUTE_FORCE',
          category: 'security',
          targetType: 'User',
          targetId: user._id,
          summary: `Bloqueo por 5 intentos fallidos de recuperación de contraseña (${normalizedEmail})`,
          adminEmailOverride: normalizedEmail,
        }).catch(() => {});
        return res.status(429).json({
          success: false,
          message: 'Demasiados intentos fallidos. Solicita un nuevo código.',
          code: 'TOO_MANY_ATTEMPTS',
        });
      }
      return res.status(400).json({
        success: false,
        message: 'Código inválido o expirado',
        code: 'INVALID_RESET_CODE',
      });
    }

    user.password = newPassword;
    user.resetCode = undefined;
    user.resetCodeExpiry = undefined;
    user.resetAttempts = 0;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.isVerified = true;
    await user.save();

    logAuthEvent('PASSWORD_RESET_SUCCESS', normalizedEmail, req.ip, true);

    res.json({
      success: true,
      message: 'Contraseña actualizada exitosamente. Ya puedes iniciar sesión.',
    });
  } catch (error) {
    console.error('Error en resetPassword:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno al restablecer contraseña',
    });
  }
}

/**
 * POST /api/users/verify-2fa
 * Verifica el código OTP 2FA para inicio de sesión de administrador.
 */
async function verifyLogin2FA(req, res) {
  try {
    const { email, code } = req.body || {};

    if (typeof email !== 'string' || typeof code !== 'string' || !email.trim() || !code.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Email y código 2FA son requeridos',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail })
      .select('+loginOtpCode +loginOtpExpiry +loginOtpAttempts');

    if (!user || user.role !== 'admin' || !user.loginOtpCode || !user.loginOtpExpiry || user.loginOtpExpiry < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Código inválido o expirado',
        code: 'INVALID_2FA_CODE',
      });
    }

    if ((user.loginOtpAttempts || 0) >= 5) {
      user.loginOtpCode = undefined;
      user.loginOtpExpiry = undefined;
      await user.save();
      return res.status(429).json({
        success: false,
        message: 'Demasiados intentos fallidos. Inicia sesión nuevamente.',
        code: 'TOO_MANY_ATTEMPTS',
      });
    }

    if (!compareVerificationCode(code.trim(), user.loginOtpCode)) {
      const updated = await User.findOneAndUpdate(
        { _id: user._id },
        { $inc: { loginOtpAttempts: 1 } },
        { new: true }
      ).select('+loginOtpAttempts');
      if ((updated?.loginOtpAttempts || 0) >= 5) {
        await User.updateOne(
          { _id: user._id },
          { $unset: { loginOtpCode: 1, loginOtpExpiry: 1 } }
        );
        logAuthEvent('ADMIN_2FA_BRUTE_FORCE', normalizedEmail, req.ip, false);
        void logAdminAction({
          req,
          action: 'ADMIN_2FA_FAILED',
          category: 'security',
          targetType: 'User',
          targetId: user._id,
          summary: `Bloqueo por 5 intentos fallidos de 2FA Admin (${normalizedEmail})`,
          metadata: { reason: 'max_attempts_exceeded' },
          adminEmailOverride: normalizedEmail,
        }).catch(() => {});
        return res.status(429).json({
          success: false,
          message: 'Demasiados intentos fallidos. Inicia sesión nuevamente.',
          code: 'TOO_MANY_ATTEMPTS',
        });
      }
      return res.status(400).json({
        success: false,
        message: 'Código inválido o expirado',
        code: 'INVALID_2FA_CODE',
      });
    }

    user.loginOtpCode = undefined;
    user.loginOtpExpiry = undefined;
    user.loginOtpAttempts = 0;
    await user.save();

    const token = generateToken(user);
    logAuthEvent('ADMIN_2FA_LOGIN_SUCCESS', normalizedEmail, req.ip, true);
    await logAdminAction({
      req,
      action: 'ADMIN_2FA_LOGIN',
      category: 'security',
      targetType: 'User',
      targetId: user._id,
      summary: `Acceso administrativo verificado por 2FA (${normalizedEmail})`,
      adminEmailOverride: normalizedEmail,
    });

    res.json({
      success: true,
      message: 'Inicio de sesión verificado',
      data: {
        user: serializeUser(user),
        token,
      },
    });
  } catch (error) {
    console.error('Error en verifyLogin2FA:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno al validar código 2FA',
    });
  }
}

/**
 * POST /api/users/google
 * Autentica o registra un usuario verificando el idToken oficial de Google OAuth.
 */
async function googleAuth(req, res) {
  try {
    const sysConfig = await getSystemConfig();
    const { idToken, acceptedTerms, acceptedPrivacy } = req.body || {};

    if (typeof idToken !== 'string' || !idToken.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Se requiere el token de verificación de Google',
      });
    }

    const clientId = (process.env.GOOGLE_CLIENT_ID || sysConfig.googleClientId || '').trim();
    if (!clientId) {
      return res.status(503).json({
        success: false,
        code: 'GOOGLE_AUTH_UNCONFIGURED',
        message: 'El acceso con Google aún no está configurado en el servidor.',
      });
    }

    const oauthClient = new OAuth2Client(clientId);
    let payload;
    try {
      const ticket = await oauthClient.verifyIdToken({
        idToken: idToken.trim(),
        audience: clientId,
      });
      payload = ticket.getPayload();
    } catch (verifyErr) {
      logAuthEvent('GOOGLE_LOGIN_INVALID_TOKEN', 'unknown', req.ip, false);
      return res.status(401).json({
        success: false,
        code: 'GOOGLE_TOKEN_INVALID',
        message: 'No pudimos validar tu sesión de Google. Intenta de nuevo.',
      });
    }

    if (!payload?.sub || !payload?.email || payload.email_verified !== true) {
      return res.status(401).json({
        success: false,
        code: 'GOOGLE_EMAIL_UNVERIFIED',
        message: 'Tu cuenta de Google debe tener un correo verificado.',
      });
    }

    const normalizedEmail = String(payload.email).trim().toLowerCase();
    const googleSub = String(payload.sub).trim();
    const displayName = String(payload.name || normalizedEmail.split('@')[0] || 'Usuario')
      .trim()
      .slice(0, 100);
    const pictureUrl = typeof payload.picture === 'string' ? payload.picture.trim().slice(0, 500) : '';

    let user = await User.findOne({
      $or: [{ googleId: googleSub }, { email: normalizedEmail }],
    }).select('+password');

    if (user) {
      if (user.googleId && user.googleId !== googleSub) {
        logAuthEvent('GOOGLE_ACCOUNT_MISMATCH', normalizedEmail, req.ip, false);
        return res.status(403).json({
          success: false,
          code: 'GOOGLE_ACCOUNT_MISMATCH',
          message: 'Este correo ya está vinculado a otra cuenta de Google.',
        });
      }

      if (user.isSuspended) {
        logAuthEvent('GOOGLE_LOGIN_SUSPENDED', normalizedEmail, req.ip, false);
        return res.status(403).json({
          success: false,
          code: 'ACCOUNT_SUSPENDED',
          message: 'Tu cuenta ha sido suspendida. Contacta al administrador.',
        });
      }

      user.googleId = googleSub;
      user.authProvider = user.password ? 'both' : 'google';
      user.isVerified = true;
      if (pictureUrl) {
        user.googleAvatar = pictureUrl;
        if (!user.avatar) {
          user.avatar = pictureUrl;
        }
      }
      await user.save();
    } else {
      if (!sysConfig.registrationEnabled) {
        return res.status(403).json({
          success: false,
          code: 'REGISTRATION_DISABLED',
          message: 'El registro de nuevas cuentas está pausado temporalmente.',
        });
      }

      if (acceptedTerms !== true || acceptedPrivacy !== true) {
        return res.status(200).json({
          success: true,
          message: 'Confirma Términos y Política de Privacidad para completar tu registro.',
          data: {
            requiresLegalConsent: true,
            email: normalizedEmail,
            name: displayName,
          },
        });
      }

      const traceableConsent = buildTraceableConsent(req, 'google_oauth');
      const safeDisplayName = cleanPlainText(displayName, 80, { stripAngles: true });

      user = await User.create({
        name: safeDisplayName.length >= 2 ? safeDisplayName : 'Pasajero RutaQuilla',
        email: normalizedEmail,
        googleId: googleSub,
        authProvider: 'google',
        avatar: pictureUrl,
        googleAvatar: pictureUrl,
        isVerified: true,
        legalConsent: traceableConsent.legalConsent,
        consentHistory: traceableConsent.historyEntries,
      });
    }

    // Cerrar bypass de 2FA: si es admin y adminLogin2FA está activo, exigir OTP también con Google
    if (user.role === 'admin' && sysConfig.adminLogin2FA && await isEmailDeliveryReady()) {
      const code = generateVerificationCode();
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            loginOtpCode: hashVerificationCode(code),
            loginOtpExpiry: new Date(Date.now() + 10 * 60 * 1000),
            loginOtpAttempts: 0,
          },
        }
      );

      await sendAdminLoginOtpEmail(user.email, user.name, code);
      logAuthEvent('ADMIN_2FA_CHALLENGE_SENT_GOOGLE', normalizedEmail, req.ip, true);

      return res.json({
        success: true,
        message: 'Código de seguridad 2FA enviado a tu correo',
        data: {
          requiresTwoFactor: true,
          email: user.email,
        },
      });
    }

    const token = generateToken(user);
    logAuthEvent('GOOGLE_LOGIN_SUCCESS', normalizedEmail, req.ip, true);

    res.json({
      success: true,
      message: 'Inicio de sesión con Google exitoso',
      data: {
        user: serializeUser(user),
        token,
      },
    });
  } catch (error) {
    console.error('Error en googleAuth:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno al autenticar con Google',
    });
  }
}

function extractOwnedR2AvatarKey(avatarUrl) {
  const raw = String(avatarUrl || '').trim();
  if (!raw || !/^https:\/\//i.test(raw)) return null;
  try {
    const parsed = new URL(raw);
    const origin = parsed.origin.toLowerCase();
    const r2Origin = String(getR2PublicOrigin() || '').toLowerCase();
    if (origin !== 'https://media.rutaquilla.me' && (!r2Origin || origin !== r2Origin)) {
      return null;
    }
    const key = parsed.pathname.replace(/^\/+/, '');
    if (!key.startsWith('avatars/') || key.includes('..') || key.length <= 'avatars/'.length) {
      return null;
    }
    return key;
  } catch {
    return null;
  }
}

async function cleanupUserReferences(user) {
  const userId = user?._id || user;
  if (!userId) return;

  await Promise.all([
    Report.updateMany(
      { userId },
      { $set: { userName: 'Usuario eliminado' }, $pull: { confirmedBy: userId } }
    ),
    Report.updateMany(
      { confirmedBy: userId },
      { $pull: { confirmedBy: userId } }
    ),
    CapturedRoute.updateMany(
      { userId },
      { $set: { userName: 'Usuario eliminado' } }
    ),
    CompositeRoute.updateMany(
      { 'segments.userId': userId },
      { $set: { 'segments.$[elem].userName': 'Usuario eliminado' } },
      { arrayFilters: [{ 'elem.userId': userId }] }
    ),
    ForumPost.updateMany(
      { authorId: userId },
      { $set: { authorName: 'Usuario eliminado', authorAvatar: '' } }
    ),
    ForumPost.updateMany(
      { 'replies.authorId': userId },
      { $set: { 'replies.$[elem].authorName': 'Usuario eliminado', 'replies.$[elem].authorAvatar': '' } },
      { arrayFilters: [{ 'elem.authorId': userId }] }
    ),
    RouteComment.updateMany(
      { authorId: userId },
      {
        $set: {
          authorName: 'Usuario eliminado',
          authorAvatar: '',
          authorNameColor: '',
          authorAvatarFrame: 'none',
          authorFlair: '',
        },
      }
    ),
    RouteComment.updateMany(
      { 'replies.authorId': userId },
      {
        $set: {
          'replies.$[elem].authorName': 'Usuario eliminado',
          'replies.$[elem].authorAvatar': '',
          'replies.$[elem].authorNameColor': '',
          'replies.$[elem].authorAvatarFrame': 'none',
          'replies.$[elem].authorFlair': '',
        },
      },
      { arrayFilters: [{ 'elem.authorId': userId }] }
    ),
    RiskZone.updateMany(
      { createdBy: userId },
      { $set: { createdByName: 'Usuario eliminado' } }
    ),
    Donation.updateMany(
      { userId },
      {
        $set: {
          userId: null,
          userEmail: '',
          donorEmail: '',
          userName: 'Usuario eliminado',
          donorName: 'Aportante anónimo',
          'legalConsent.ip': '',
        },
      }
    ),
    Notification.deleteMany({ userId }),
  ]);

  const affectedComments = await RouteComment.find({
    $or: [{ upvotes: userId }, { 'reports.userId': userId }],
  }).select('_id upvotes reports');

  if (affectedComments.length > 0) {
    const userIdStr = String(userId);
    const ops = affectedComments.map((comment) => {
      const nextUpvotes = (comment.upvotes || []).filter((id) => String(id) !== userIdStr);
      const nextReports = (comment.reports || []).filter((r) => String(r.userId) !== userIdStr);
      return {
        updateOne: {
          filter: { _id: comment._id },
          update: {
            $set: {
              upvotes: nextUpvotes,
              upvoteCount: nextUpvotes.length,
              reports: nextReports,
              reportCount: nextReports.length,
            },
          },
        },
      };
    });
    await RouteComment.bulkWrite(ops);
  }

  const avatarKey = extractOwnedR2AvatarKey(user?.avatar);
  if (avatarKey) {
    await deleteObject(avatarKey).catch(() => {});
  }
}

/**
 * GET /api/users/me/data-export
 * Portabilidad y consulta de datos personales (Art. 8 y 14, Ley 1581 de 2012).
 */
async function exportOwnData(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Sesión no válida' });
    }

    const userDoc = await User.findById(userId).select('+consentHistory').lean();
    if (!userDoc) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    const {
      password,
      verificationCode,
      verificationCodeExpiry,
      verificationAttempts,
      resetCode,
      resetCodeExpiry,
      resetAttempts,
      loginOtpCode,
      loginOtpExpiry,
      loginOtpAttempts,
      failedLoginAttempts,
      lockUntil,
      __v,
      ...safeProfile
    } = userDoc;

    const [
      reports,
      capturedRoutes,
      routeComments,
      commentsWithOwnReplies,
      forumPosts,
      postsWithOwnReplies,
      riskZones,
      donations,
    ] = await Promise.all([
      Report.find({ userId })
        .select('type description locationName routeName routeCodigo confirmations dismissals status createdAt expiresAt')
        .sort({ createdAt: -1 })
        .lean(),
      CapturedRoute.find({ userId })
        .select('routeName company direction pointCount averageAccuracy durationSeconds status adminNotes createdAt reviewedAt')
        .sort({ createdAt: -1 })
        .lean(),
      RouteComment.find({ authorId: userId })
        .select('routeId tag body upvoteCount status reportCount isPinned createdAt updatedAt')
        .sort({ createdAt: -1 })
        .lean(),
      RouteComment.find({ 'replies.authorId': userId })
        .select('routeId replies')
        .sort({ createdAt: -1 })
        .lean(),
      ForumPost.find({ authorId: userId })
        .select('category title body routeRef upvoteCount isPinned isResolved status createdAt updatedAt')
        .sort({ createdAt: -1 })
        .lean(),
      ForumPost.find({ 'replies.authorId': userId })
        .select('title replies')
        .sort({ createdAt: -1 })
        .lean(),
      RiskZone.find({ createdBy: userId })
        .select('name category severity description scheduleNote radiusMeters active verified createdAt')
        .sort({ createdAt: -1 })
        .lean(),
      Donation.find({ userId })
        .select('channel status amount currency donorName donorEmail reference message matchedBy legalConsent createdAt updatedAt')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const userIdStr = String(userId);
    const routeCommentReplies = [];
    for (const comment of commentsWithOwnReplies) {
      for (const reply of comment.replies || []) {
        if (String(reply.authorId) === userIdStr) {
          routeCommentReplies.push({
            _id: reply._id,
            commentId: comment._id,
            routeId: comment.routeId,
            body: reply.body,
            createdAt: reply.createdAt,
          });
        }
      }
    }

    const forumReplies = [];
    for (const post of postsWithOwnReplies) {
      for (const reply of post.replies || []) {
        if (String(reply.authorId) === userIdStr) {
          forumReplies.push({
            _id: reply._id,
            postId: post._id,
            postTitle: post.title,
            body: reply.body,
            upvoteCount: reply.upvoteCount || 0,
            createdAt: reply.createdAt,
          });
        }
      }
    }

    await logAdminAction({
      req,
      action: 'USER_DATA_EXPORT',
      category: 'user',
      targetType: 'User',
      targetId: userId,
      summary: 'Exportación de datos personales solicitada por el titular (Ley 1581/2012)',
      adminEmailOverride: 'self-service',
    });

    return res.json({
      success: true,
      data: {
        meta: {
          responsible: 'RutaQuilla',
          contact: 'privacidad@rutaquilla.me',
          law: 'Ley 1581 de 2012 y Decreto 1377 de 2013 (Colombia)',
          exportedAt: new Date().toISOString(),
          policyVersion: LEGAL_POLICY_VERSION,
        },
        profile: {
          ...safeProfile,
          consentHistory: Array.isArray(safeProfile.consentHistory) ? safeProfile.consentHistory : [],
        },
        activity: {
          reports,
          capturedRoutes,
          routeComments,
          routeCommentReplies,
          forumPosts,
          forumReplies,
          riskZones,
          donations,
        },
      },
    });
  } catch (error) {
    console.error('Error exportando datos propios:', error);
    return res.status(500).json({
      success: false,
      message: 'No pudimos generar la exportación de tus datos. Intenta más tarde.',
    });
  }
}

/**
 * DELETE /api/users/me
 * Permite al titular suprimir su cuenta y anonimizar su nombre en aportes comunitarios
 * (Derecho de Supresión / Habeas Data, Art. 15 Ley 1581 de 2012).
 */
async function deleteOwnAccount(req, res) {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Sesión no válida' });
    }

    const user = await User.findById(userId).select('+password +failedLoginAttempts +lockUntil');
    if (!user) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    if (user.lockUntil && user.lockUntil > new Date()) {
      return res.status(429).json({
        success: false,
        code: 'ACCOUNT_LOCKED',
        message: 'Cuenta bloqueada temporalmente por intentos fallidos. Intenta de nuevo en unos minutos.',
      });
    }

    if (user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Las cuentas de administración deben gestionarse directamente en base de datos.',
      });
    }

    const { confirmText = '', password = '' } = req.body || {};
    if (String(confirmText).trim().toUpperCase() !== 'ELIMINAR') {
      return res.status(400).json({
        success: false,
        message: 'Escribe ELIMINAR para confirmar la supresión definitiva de tu cuenta.',
      });
    }

    if (user.authProvider !== 'google' && Boolean(user.password)) {
      if (typeof password !== 'string' || !password) {
        return res.status(400).json({
          success: false,
          message: 'Ingresa tu contraseña actual para confirmar la eliminación.',
        });
      }
      const matches = await user.comparePassword(password);
      if (!matches) {
        const updated = await User.findOneAndUpdate(
          { _id: user._id },
          { $inc: { failedLoginAttempts: 1 } },
          { new: true }
        ).select('+failedLoginAttempts');
        if ((updated?.failedLoginAttempts || 0) >= 5) {
          await User.updateOne(
            { _id: user._id },
            { $set: { failedLoginAttempts: 0, lockUntil: new Date(Date.now() + 15 * 60 * 1000) } }
          );
          logAuthEvent('DELETE_ACCOUNT_LOCKOUT', user.email, req.ip, false);
          void logAdminAction({
            req,
            action: 'AUTH_LOCKOUT',
            category: 'security',
            targetType: 'User',
            targetId: user._id,
            summary: `Bloqueo temporal por 5 intentos fallidos al eliminar cuenta (${user.email})`,
            metadata: { reason: 'delete_account_bad_password' },
            adminEmailOverride: user.email,
          }).catch(() => {});
        }
        return res.status(401).json({
          success: false,
          message: 'Contraseña incorrecta.',
        });
      }
    }

    await cleanupUserReferences(user);

    await User.findByIdAndDelete(user._id);

    await logAdminAction({
      req,
      action: 'USER_SELF_DELETE',
      category: 'user',
      summary: 'Cuenta eliminada por solicitud directa del titular (Ley 1581/2012)',
      adminEmailOverride: 'self-service',
    });

    return res.json({
      success: true,
      message: 'Tu cuenta y datos personales han sido eliminados definitivamente.',
    });
  } catch (error) {
    console.error('Error eliminando cuenta propia:', error);
    return res.status(500).json({
      success: false,
      message: 'No pudimos completar la eliminación de la cuenta. Intenta más tarde.',
    });
  }
}

module.exports = {
  getFormToken,
  register,
  verifyEmail,
  verifyLogin2FA,
  resendCode,
  login,
  googleAuth,
  getProfile,
  updateProfile,
  getMyNotifications,
  markNotificationsRead,
  upgradeToPremium,
  forgotPassword,
  resetPassword,
  exportOwnData,
  deleteOwnAccount,
  cleanupUserReferences,
  sanitizeAvatarInput,
};

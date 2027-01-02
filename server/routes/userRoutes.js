/**
 * RutaQuilla - Router de Usuarios
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { getFormToken, register, verifyEmail, verifyLogin2FA, resendCode, login, googleAuth, getProfile, updateProfile, getMyNotifications, markNotificationsRead, upgradeToPremium, forgotPassword, resetPassword, exportOwnData, deleteOwnAccount } = require('../controllers/userController');
const { verifyToken, requireAdmin } = require('../middleware/authMiddleware');

const registerLimiter = rateLimit({
  windowMs: 30 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 6 : 30,
  message: {
    success: false,
    code: 'REGISTER_RATE_LIMIT',
    message: 'Demasiados intentos de registro desde esta conexión. Intenta nuevamente en 30 minutos.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 15 : 60,
  message: {
    success: false,
    code: 'OTP_VERIFY_RATE_LIMIT',
    message: 'Demasiados intentos de verificación de código. Espera unos minutos e intenta de nuevo.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const otpSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 8 : 40,
  message: {
    success: false,
    code: 'OTP_SEND_RATE_LIMIT',
    message: 'Has solicitado demasiados códigos seguidos. Espera unos minutos e intenta de nuevo.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const dataExportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 5 : 30,
  message: {
    success: false,
    code: 'DATA_EXPORT_RATE_LIMIT',
    message: 'Has solicitado demasiadas exportaciones de datos. Espera unos minutos e intenta de nuevo.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// GET /api/users/form-token - Token HMAC anti-bot de un solo uso
router.get('/form-token', getFormToken);

// POST /api/users/register - Registro de nuevo usuario (público, protegido contra ráfagas)
router.post('/register', registerLimiter, register);

// POST /api/users/verify - Verificar email con código (público)
router.post('/verify', otpVerifyLimiter, verifyEmail);

// POST /api/users/verify-2fa - Verificar OTP 2FA de acceso Admin (público)
router.post('/verify-2fa', otpVerifyLimiter, verifyLogin2FA);

// POST /api/users/resend-code - Reenviar código de verificación (público)
router.post('/resend-code', otpSendLimiter, resendCode);

// POST /api/users/forgot-password - Solicitar código de recuperación (público)
router.post('/forgot-password', otpSendLimiter, forgotPassword);

// POST /api/users/reset-password - Restablecer contraseña con código OTP (público)
router.post('/reset-password', otpVerifyLimiter, resetPassword);

// POST /api/users/login - Inicio de sesión (público)
router.post('/login', login);

// POST /api/users/google - Inicio de sesión / registro con Google OAuth (público)
router.post('/google', googleAuth);

// GET /api/users/profile - Perfil del usuario autenticado (protegido)
router.get('/profile', verifyToken, getProfile);

// PATCH /api/users/profile - Personalizar perfil (nombre, avatar, color, marco, bio)
router.patch('/profile', verifyToken, updateProfile);

// GET /api/users/notifications - Notificaciones in-app del usuario
router.get('/notifications', verifyToken, getMyNotifications);

// PATCH /api/users/notifications/read - Marcar notificaciones como leídas
router.patch('/notifications/read', verifyToken, markNotificationsRead);

// GET /api/users/me/data-export - Portabilidad / Consulta de datos (Art. 8 y 14, Ley 1581/2012)
router.get('/me/data-export', verifyToken, dataExportLimiter, exportOwnData);

// DELETE /api/users/me - Eliminación definitiva de cuenta por el titular (Ley 1581/2012)
router.delete('/me', verifyToken, deleteOwnAccount);

// PATCH /api/users/upgrade - Actualizar a premium (solo admin puede otorgar)
router.patch('/upgrade', verifyToken, requireAdmin, upgradeToPremium);

module.exports = router;

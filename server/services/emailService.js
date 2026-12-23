/**
 * ============================================
 * RutaQuilla - Email Service (Zoho Mail)
 * ============================================
 * 
 * Servicio de envío de correos con Nodemailer + Zoho SMTP.
 * Incluye plantilla HTML profesional para verificación de cuentas.
 */

const crypto = require('crypto');
const axios = require('axios');
const nodemailer = require('nodemailer');
const { escapeHtml } = require('../middleware/security');

// Crear transporter con Zoho Mail SMTP (timeouts acotados para detectar puertos bloqueados)
const transporter = nodemailer.createTransport({
  host: 'smtp.zoho.com',
  port: 465,
  secure: true, // SSL
  connectionTimeout: 5000,
  greetingTimeout: 5000,
  socketTimeout: 8000,
  auth: {
    user: process.env.ZOHO_EMAIL,
    pass: process.env.ZOHO_PASSWORD,
  },
});

function getEmailProvider() {
  if ((process.env.RESEND_API_KEY || '').trim()) return 'resend';
  if ((process.env.BREVO_API_KEY || '').trim()) return 'brevo';
  if ((process.env.ZOHO_EMAIL || '').trim() && (process.env.ZOHO_PASSWORD || '').trim()) {
    return 'zoho-smtp';
  }
  return 'none';
}

function isEmailConfigured() {
  return getEmailProvider() !== 'none';
}

function getSenderConfig() {
  const provider = getEmailProvider();
  const fromEnv = (process.env.EMAIL_FROM || '').trim();
  const zohoEnv = (process.env.ZOHO_EMAIL || '').trim();
  const fallback = provider === 'resend' ? 'onboarding@resend.dev' : zohoEnv;
  const email = fromEnv || zohoEnv || fallback;
  const name = 'RutaQuilla';
  const formatted = email.includes('<') ? email : `"${name}" <${email}>`;
  return { email, name, formatted };
}

async function sendMailPayload({ to, subject, html, text }) {
  const provider = getEmailProvider();
  const sender = getSenderConfig();

  if (provider === 'resend') {
    const resp = await axios.post(
      'https://api.resend.com/emails',
      {
        from: sender.formatted,
        to: [to],
        subject,
        html,
        text,
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
          'Content-Type': 'application/json',
        },
        timeout: 8000,
      }
    );
    return { messageId: resp.data?.id || 'resend' };
  }

  if (provider === 'brevo') {
    const resp = await axios.post(
      'https://api.brevo.com/v3/smtp/email',
      {
        sender: { name: sender.name, email: sender.email },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      },
      {
        headers: {
          'api-key': process.env.BREVO_API_KEY.trim(),
          'Content-Type': 'application/json',
        },
        timeout: 8000,
      }
    );
    return { messageId: resp.data?.messageId || 'brevo' };
  }

  if (provider === 'zoho-smtp') {
    return transporter.sendMail({
      from: sender.formatted,
      to,
      subject,
      html,
      text,
    });
  }

  throw new Error('Servicio de correo no configurado');
}

/**
 * Genera un código de verificación criptográficamente seguro de 6 dígitos.
 */
function generateVerificationCode() {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Sanitiza texto para headers de email (previene header injection con CR/LF).
 */
function sanitizeEmailHeader(str) {
  return String(str || '').replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Renderiza la plantilla base v4 ("Señalética de tránsito caribeña") para correos transaccionales.
 * Usa tablas HTML y colores sólidos para máxima compatibilidad en Zoho Mail, Gmail y Outlook.
 */
function renderRutaQuillaEmailLayout({
  preheader = '',
  badgeLabel = 'NOTIFICACIÓN',
  accentColor = '#FFC21A',
  badgeBg = '#221E12',
  badgeBorder = '#4D3D14',
  title = '',
  introHtml = '',
  bodyHtml = '',
  securityNoteHtml = '',
}) {
  const safePreheader = escapeHtml(preheader);
  const safeBadge = escapeHtml(badgeLabel);
  const safeTitle = escapeHtml(title);

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark light">
  <title>${safeTitle} — RutaQuilla</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0D1014; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #F2EFE8;">
  <!-- Preheader oculto para vista previa de bandeja -->
  <div style="display: none; max-height: 0; overflow: hidden; mso-hide: all; font-size: 1px; line-height: 1px; color: #0D1014;">
    ${safePreheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #0D1014; width: 100%;">
    <tr>
      <td align="center" style="padding: 32px 14px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 480px; background-color: #1A1F27; border: 1px solid #262C36; border-radius: 16px; overflow: hidden;">

          <!-- Barra superior de señalética (Brand / Mangle / Caribe) -->
          <tr>
            <td style="padding: 0; line-height: 0; font-size: 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td width="46%" height="4" style="background-color: #FFC21A; font-size: 0; line-height: 0;">&nbsp;</td>
                  <td width="27%" height="4" style="background-color: #1F9D6B; font-size: 0; line-height: 0;">&nbsp;</td>
                  <td width="27%" height="4" style="background-color: #3B8BF0; font-size: 0; line-height: 0;">&nbsp;</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Cabecera de marca RutaQuilla v4 -->
          <tr>
            <td style="background-color: #14181E; padding: 18px 26px; border-bottom: 1px solid #262C36;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <span style="font-size: 17px; font-weight: 800; color: #F2EFE8; letter-spacing: -0.02em; vertical-align: middle;">Ruta</span><span style="display: inline-block; margin-left: 3px; padding: 2px 7px; background-color: #14171C; color: #FFC21A; border: 1px solid #4A3D17; border-left: 3px solid #FFC21A; border-radius: 5px; font-size: 14px; font-weight: 800; letter-spacing: -0.01em; vertical-align: middle;">Quilla</span>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display: inline-block; padding: 4px 9px; background-color: ${badgeBg}; color: ${accentColor}; border: 1px solid ${badgeBorder}; border-radius: 6px; font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;">
                      ${safeBadge}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Cuerpo principal -->
          <tr>
            <td style="padding: 28px 26px 24px; background-color: #1A1F27;">
              <h1 style="margin: 0 0 8px; font-size: 22px; font-weight: 800; color: #F2EFE8; letter-spacing: -0.02em; line-height: 1.25;">
                ${safeTitle}
              </h1>
              <p style="margin: 0 0 22px; font-size: 14px; color: #A3A9B4; line-height: 1.55;">
                ${introHtml}
              </p>

              ${bodyHtml}

              ${securityNoteHtml ? `
              <p style="margin: 20px 0 0; font-size: 11.5px; color: #6E7581; text-align: center; line-height: 1.55;">
                ${securityNoteHtml}
              </p>` : ''}
            </td>
          </tr>

          <!-- Pie de página -->
          <tr>
            <td style="background-color: #14181E; padding: 16px 26px; border-top: 1px solid #262C36; text-align: center;">
              <p style="margin: 0; font-size: 11.5px; color: #A3A9B4; line-height: 1.5;">
                <strong style="color: #F2EFE8;">RutaQuilla</strong> · Transporte público de Barranquilla y Área Metropolitana
              </p>
              <p style="margin: 4px 0 0; font-size: 10.5px; color: #6E7581;">
                <a href="https://rutaquilla.me" style="color: #3B8BF0; text-decoration: none; font-weight: 600;">rutaquilla.me</a> · Correo automático, por favor no respondas a este mensaje.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Renderiza el bloque de código OTP en formato placa de señalética v4.
 */
function renderOtpCodeBox({
  label,
  code,
  expiryText,
  accentColor = '#FFC21A',
  expiryColor = '#FFC21A',
}) {
  const safeLabel = escapeHtml(label);
  const safeCode = escapeHtml(code);
  const safeExpiry = escapeHtml(expiryText);

  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #14181E; border: 1px solid #262C36; border-left: 4px solid ${accentColor}; border-radius: 12px; margin-bottom: 18px;">
    <tr>
      <td align="center" style="padding: 22px 16px;">
        <p style="margin: 0 0 10px; font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size: 10.5px; font-weight: 700; color: #6E7581; text-transform: uppercase; letter-spacing: 0.14em;">
          ${safeLabel}
        </p>
        <div style="display: inline-block; padding: 10px 10px 10px 18px; background-color: #0D1014; border: 1px solid #262C36; border-radius: 10px; font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size: 34px; font-weight: 800; color: ${accentColor}; letter-spacing: 8px; line-height: 1.15;">
          ${safeCode}
        </div>
        <p style="margin: 12px 0 0; font-size: 12px; color: #A3A9B4;">
          ${safeExpiry}
        </p>
      </td>
    </tr>
  </table>`;
}

/**
 * Plantilla HTML v4 para el email de verificación de cuenta.
 */
function getVerificationEmailHTML(userName, code) {
  const safeName = escapeHtml(userName || 'viajero');
  const otpBox = renderOtpCodeBox({
    label: 'Código de verificación',
    code,
    expiryText: 'Este código expira en 15 minutos',
    accentColor: '#FFC21A',
  });

  const stepsBox = `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #14181E; border: 1px solid #262C36; border-radius: 12px;">
    <tr>
      <td style="padding: 16px 18px;">
        <p style="margin: 0 0 12px; font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size: 10.5px; font-weight: 700; color: #A3A9B4; text-transform: uppercase; letter-spacing: 0.08em;">
          Cómo activar tu cuenta
        </p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td width="26" valign="top" style="padding-bottom: 9px;">
              <span style="display: inline-block; width: 20px; height: 20px; line-height: 20px; text-align: center; border-radius: 5px; background-color: #FFC21A; color: #14171C; font-size: 11px; font-weight: 800;">1</span>
            </td>
            <td valign="middle" style="padding-bottom: 9px; font-size: 12.5px; color: #A3A9B4; line-height: 1.45;">
              Copia el código de 6 dígitos de arriba.
            </td>
          </tr>
          <tr>
            <td width="26" valign="top" style="padding-bottom: 9px;">
              <span style="display: inline-block; width: 20px; height: 20px; line-height: 20px; text-align: center; border-radius: 5px; background-color: #FFC21A; color: #14171C; font-size: 11px; font-weight: 800;">2</span>
            </td>
            <td valign="middle" style="padding-bottom: 9px; font-size: 12.5px; color: #A3A9B4; line-height: 1.45;">
              Vuelve a <strong style="color: #F2EFE8;">RutaQuilla</strong> (web o app Android) e ingrésalo en la casilla de verificación.
            </td>
          </tr>
          <tr>
            <td width="26" valign="top">
              <span style="display: inline-block; width: 20px; height: 20px; line-height: 20px; text-align: center; border-radius: 5px; background-color: #1F9D6B; color: #F2EFE8; font-size: 11px; font-weight: 800;">✓</span>
            </td>
            <td valign="middle" style="font-size: 12.5px; color: #A3A9B4; line-height: 1.45;">
              ¡Listo! Ya podrás planificar rutas sin límites y participar en la comunidad.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>`;

  return renderRutaQuillaEmailLayout({
    preheader: `Tu código de verificación RutaQuilla es ${code}. Expira en 15 minutos.`,
    badgeLabel: 'VERIFICACIÓN',
    accentColor: '#FFC21A',
    badgeBg: '#221E12',
    badgeBorder: '#4D3D14',
    title: 'Verifica tu cuenta',
    introHtml: `Hola <strong style="color: #F2EFE8;">${safeName}</strong>, ingresa este código para confirmar tu correo y activar tu cuenta en RutaQuilla.`,
    bodyHtml: `${otpBox}${stepsBox}`,
    securityNoteHtml: 'Si no creaste una cuenta en RutaQuilla, puedes ignorar este correo de forma segura.',
  });
}

function logEmailError(context, error) {
  const status = error.response?.status;
  const data = error.response?.data;
  const details =
    status !== undefined || data !== undefined
      ? ` (status=${status ?? 'n/a'}, data=${JSON.stringify(data || {})})`
      : '';
  console.error(`❌ ${context}: ${error.message}${details}`);
}

/**
 * Envía el email de verificación.
 * 
 * @param {string} to - Email del destinatario
 * @param {string} userName - Nombre del usuario
 * @param {string} code - Código de 6 dígitos
 */
async function sendVerificationEmail(to, userName, code) {
  const safeSubjectName = sanitizeEmailHeader(userName);
  const safeSubjectCode = sanitizeEmailHeader(code);
  const subject = `Tu código de verificación: ${safeSubjectCode} — RutaQuilla`;
  const html = getVerificationEmailHTML(userName, code);
  const text = `Hola ${safeSubjectName}, tu código de verificación en RutaQuilla es: ${safeSubjectCode}. Este código expira en 15 minutos.`;

  try {
    const info = await sendMailPayload({ to, subject, html, text });
    console.log(`✉️ Email de verificación enviado a ${to} (${info.messageId})`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    logEmailError('Error enviando email', error);
    throw new Error('No se pudo enviar el email de verificación');
  }
}

/**
 * Verifica que el servicio de correo configurado responda (HTTPS o SMTP).
 */
async function verifyConnection() {
  const provider = getEmailProvider();
  if (provider === 'none') {
    console.warn('⚠️ Sin proveedor de correo configurado — verificación por email deshabilitada');
    return false;
  }
  if (provider === 'resend' || provider === 'brevo') {
    console.log(`✅ Servicio de correo HTTPS listo (${provider})`);
    return true;
  }
  const status = await verifySmtpStatus({ force: true });
  if (status.connected) {
    console.log('✅ Conexión SMTP con Zoho Mail verificada');
    return true;
  }
  console.warn(`⚠️ ${status.error}`);
  return false;
}

/**
 * Envía email de felicitación al alcanzar 500 XP (Quilla Builder).
 * Incluye incentivo para apoyar el proyecto.
 */
async function sendQuillaBuilderEmail(to, userName) {
  const safeName = escapeHtml(userName || 'viajero');
  const safeSubjectName = sanitizeEmailHeader(userName);
  const subject = `¡${safeSubjectName}, alcanzaste Quilla Builder! — RutaQuilla`;

  const bodyHtml = `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #14181E; border: 1px solid #262C36; border-left: 4px solid #1F9D6B; border-radius: 12px; margin-bottom: 16px;">
    <tr>
      <td align="center" style="padding: 22px 18px;">
        <p style="margin: 0 0 6px; font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size: 10.5px; font-weight: 700; color: #1F9D6B; text-transform: uppercase; letter-spacing: 0.12em;">
          Insignia desbloqueada
        </p>
        <p style="margin: 0; font-size: 20px; font-weight: 800; color: #FFC21A;">
          ⚡ Quilla Builder · 500 XP
        </p>
        <p style="margin: 8px 0 0; font-size: 13px; color: #A3A9B4; line-height: 1.5;">
          Gracias a tus reportes y aportes, el mapa del transporte colectivo de Barranquilla es más preciso para todos.
        </p>
      </td>
    </tr>
  </table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #14181E; border: 1px solid #262C36; border-radius: 12px;">
    <tr>
      <td align="center" style="padding: 16px 18px;">
        <p style="margin: 0 0 4px; font-size: 12.5px; font-weight: 700; color: #F2EFE8;">
          Beneficio exclusivo de comunidad
        </p>
        <p style="margin: 0; font-size: 12px; color: #A3A9B4; line-height: 1.5;">
          Como Quilla Builder tienes un <strong style="color: #FFC21A;">30% de descuento</strong> en Quilla-Pass. Escríbenos para activarlo.
        </p>
      </td>
    </tr>
  </table>`;

  const html = renderRutaQuillaEmailLayout({
    preheader: `¡Felicidades ${safeSubjectName}! Alcanzaste 500 XP y desbloqueaste Quilla Builder en RutaQuilla.`,
    badgeLabel: 'QUILLA BUILDER',
    accentColor: '#1F9D6B',
    badgeBg: '#12221B',
    badgeBorder: '#1D4D38',
    title: '¡Alcanzaste Quilla Builder!',
    introHtml: `<strong style="color: #FFC21A;">${safeName}</strong>, llegaste a <strong style="color: #F2EFE8;">500 XP</strong> contribuyendo a la comunidad de transporte de Barranquilla.`,
    bodyHtml,
  });
  const text = `¡Felicidades ${safeSubjectName}! Alcanzaste 500 XP en RutaQuilla y desbloqueaste la insignia Quilla Builder. Gracias por contribuir al transporte público de Barranquilla.`;

  try {
    const info = await sendMailPayload({ to, subject, html, text });
    console.log(`⚡ Email Quilla Builder enviado a ${to} (${info.messageId})`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    logEmailError('Error enviando email Quilla Builder', error);
    throw error;
  }
}

/**
 * Envía el código de recuperación de contraseña (expira en 15 minutos).
 */
async function sendPasswordResetEmail(to, userName, code) {
  const safeName = escapeHtml(userName || 'viajero');
  const safeSubjectCode = sanitizeEmailHeader(code);
  const safeSubjectName = sanitizeEmailHeader(userName);

  const otpBox = renderOtpCodeBox({
    label: 'Código de recuperación',
    code,
    expiryText: 'Este código expira en 15 minutos',
    accentColor: '#3B8BF0',
  });

  const mailOptions = {
    to,
    subject: `Código de recuperación: ${safeSubjectCode} — RutaQuilla`,
    html: renderRutaQuillaEmailLayout({
      preheader: `Tu código de recuperación RutaQuilla es ${code}. Expira en 15 minutos.`,
      badgeLabel: 'RECUPERACIÓN',
      accentColor: '#3B8BF0',
      badgeBg: '#121E2E',
      badgeBorder: '#244775',
      title: 'Restablece tu contraseña',
      introHtml: `Hola <strong style="color: #F2EFE8;">${safeName}</strong>, recibimos una solicitud para crear una nueva contraseña en tu cuenta de RutaQuilla.`,
      bodyHtml: otpBox,
      securityNoteHtml: 'Si no solicitaste este cambio, ignora este mensaje. Tu contraseña actual seguirá intacta.',
    }),
    text: `Hola ${safeSubjectName}, tu código para restablecer contraseña en RutaQuilla es: ${safeSubjectCode}. Expira en 15 minutos.`,
  };

  try {
    const info = await sendMailPayload(mailOptions);
    console.log(`🔐 Email de recuperación enviado a ${to} (${info.messageId})`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    logEmailError('Error enviando email de recuperación', error);
    throw new Error('No se pudo enviar el email de recuperación');
  }
}

/**
 * Envía el código OTP de segundo factor (2FA) al iniciar sesión como Administrador.
 */
async function sendAdminLoginOtpEmail(to, userName, code) {
  const safeName = escapeHtml(userName || 'Administrador');
  const safeSubjectCode = sanitizeEmailHeader(code);
  const safeSubjectName = sanitizeEmailHeader(userName);

  const otpBox = renderOtpCodeBox({
    label: 'Código de acceso 2FA',
    code,
    expiryText: 'Válido durante 10 minutos · Uso único',
    accentColor: '#FFC21A',
  });

  const mailOptions = {
    to,
    subject: `Código de acceso Admin: ${safeSubjectCode} — RutaQuilla`,
    html: renderRutaQuillaEmailLayout({
      preheader: `Código 2FA de acceso administrativo: ${code}. Válido por 10 minutos.`,
      badgeLabel: 'ADMIN · 2FA',
      accentColor: '#E5484D',
      badgeBg: '#2A1417',
      badgeBorder: '#5C2125',
      title: 'Verificación de Administrador',
      introHtml: `Hola <strong style="color: #F2EFE8;">${safeName}</strong>, ingresa este código de seguridad para completar tu acceso al Centro de Control de RutaQuilla.`,
      bodyHtml: otpBox,
      securityNoteHtml: 'Si no intentaste iniciar sesión en el panel administrativo, cambia tu contraseña de inmediato.',
    }),
    text: `Hola ${safeSubjectName}, tu código 2FA de acceso administrativo en RutaQuilla es: ${safeSubjectCode}. Expira en 10 minutos.`,
  };

  try {
    const info = await sendMailPayload(mailOptions);
    console.log(`🛡️ Código 2FA Admin enviado a ${to} (${info.messageId})`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    logEmailError('Error enviando email 2FA Admin', error);
    throw new Error('No se pudo enviar el código de seguridad 2FA');
  }
}

/**
 * Verifica conectividad real del servicio de correo (HTTPS inmediato o SMTP con caché).
 */
let smtpStatusCache = { checkedAt: 0, provider: null, result: null };
async function verifySmtpStatus({ force = false } = {}) {
  const provider = getEmailProvider();
  if (provider === 'none') {
    return {
      configured: false,
      connected: false,
      provider: 'none',
      error: 'Sin proveedor de correo configurado',
    };
  }

  if (provider === 'resend' || provider === 'brevo') {
    const sender = getSenderConfig();
    const warning =
      provider === 'resend' && sender.email === 'onboarding@resend.dev'
        ? 'Resend está usando el remitente de pruebas onboarding@resend.dev (faltan EMAIL_FROM y ZOHO_EMAIL); verifica tu dominio y configura EMAIL_FROM.'
        : null;
    return { configured: true, connected: true, provider, from: sender.email, warning, error: null };
  }

  const ttlMs = smtpStatusCache.result?.connected ? 2 * 60 * 1000 : 5 * 60 * 1000;
  if (!force && smtpStatusCache.provider === provider && smtpStatusCache.result && Date.now() - smtpStatusCache.checkedAt < ttlMs) {
    return smtpStatusCache.result;
  }

  let timer = null;
  try {
    await Promise.race([
      transporter.verify(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('SMTP timeout (4s)')), 4000);
      }),
    ]);
    clearTimeout(timer);
    const result = { configured: true, connected: true, provider: 'zoho-smtp', error: null };
    smtpStatusCache = { checkedAt: Date.now(), provider, result };
    return result;
  } catch (_) {
    clearTimeout(timer);
    const result = {
      configured: true,
      connected: false,
      provider: 'zoho-smtp',
      error: 'Zoho SMTP no responde (Render Free bloquea puertos SMTP 465/587; configura RESEND_API_KEY o BREVO_API_KEY por HTTPS)',
    };
    smtpStatusCache = { checkedAt: Date.now(), provider, result };
    return result;
  }
}

async function isEmailDeliveryReady() {
  const status = await verifySmtpStatus();
  return Boolean(status.connected);
}

module.exports = {
  getEmailProvider,
  isEmailConfigured,
  isEmailDeliveryReady,
  generateVerificationCode,
  sendVerificationEmail,
  sendQuillaBuilderEmail,
  sendPasswordResetEmail,
  sendAdminLoginOtpEmail,
  verifyConnection,
  verifySmtpStatus,
};

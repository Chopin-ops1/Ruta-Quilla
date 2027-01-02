/**
 * ============================================
 * RutaQuilla - Controlador de Donaciones y Aportes
 * ============================================
 *
 * 1. Webhook oficial Ko-fi (100% automático):
 *    Verifica `verification_token` en tiempo constante, busca la cuenta
 *    por correo en el mensaje o correo del donante, activa Quilla-Pass +
 *    insignia Impulsor Quilla, suma a la meta y notifica in-app.
 * 2. Avisos de transferencia Bre-B / Nequi / Daviplata:
 *    Permite al usuario reportar su transferencia ligada a su cuenta real
 *    y al admin aprobar en 1 clic desde Admin -> Usuarios.
 */

const crypto = require('crypto');
const Donation = require('../models/DonationModel');
const User = require('../models/UserModel');
const Notification = require('../models/NotificationModel');
const { logAdminAction } = require('../models/AdminLogModel');
const { logAuthEvent, extractClientIp } = require('../middleware/security');
const { sendTelegramAlert } = require('../services/telegramAlertService');
const {
  SystemConfig,
  getSystemConfig,
  invalidateSystemConfigCache,
} = require('../models/SystemConfigModel');

const LEGAL_POLICY_VERSION = '2026-12-24';
const ALLOWED_SURFACES = new Set(['web_desktop', 'web_mobile', 'android']);

const COP_PER_USD = 4000;
const EMAIL_EXTRACT_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const EMAIL_VALID_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_CHANNELS = new Set(['kofi', 'breb', 'nequi', 'daviplata']);

function safeCompareTokens(provided, expected) {
  const a = Buffer.from(String(provided || '').trim(), 'utf8');
  const b = Buffer.from(String(expected || '').trim(), 'utf8');
  if (!a.length || !b.length || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function extractEmailsFromText(text) {
  const raw = String(text || '');
  const matches = raw.match(EMAIL_EXTRACT_RE) || [];
  return Array.from(new Set(matches.map((m) => m.trim().toLowerCase())));
}

function convertAmountForGoal(amount, fromCurrency, goalCurrency) {
  const num = Number(amount) || 0;
  if (num <= 0) return 0;
  const from = String(fromCurrency || 'USD').toUpperCase() === 'COP' ? 'COP' : 'USD';
  const to = String(goalCurrency || 'USD').toUpperCase() === 'COP' ? 'COP' : 'USD';
  if (from === to) return Math.round(num * 100) / 100;
  if (from === 'COP' && to === 'USD') return Math.round((num / COP_PER_USD) * 100) / 100;
  return Math.round(num * COP_PER_USD);
}

async function incrementDonationGoal(amount, currency) {
  const cfg = await getSystemConfig();
  const goalCurrency = cfg.donation?.goalCurrency === 'COP' ? 'COP' : 'USD';
  const delta = convertAmountForGoal(amount, currency, goalCurrency);
  if (delta <= 0) return 0;

  await SystemConfig.findOneAndUpdate(
    { key: 'global' },
    { $inc: { 'donation.goalCurrent': delta }, $setOnInsert: { key: 'global' } },
    { upsert: true }
  );
  invalidateSystemConfigCache();
  return delta;
}

async function grantImpulsorBenefits(user) {
  if (!user) return;
  if (user.role !== 'admin') {
    user.role = 'premium';
    user.isPremium = true;
  }
  if (!Array.isArray(user.badges)) {
    user.badges = [];
  }
  if (!user.badges.includes('impulsor_quilla')) {
    user.badges.push('impulsor_quilla');
  }
  await user.save();

  try {
    await Notification.create({
      userId: user._id,
      type: 'system',
      title: '💛 ¡Quilla-Pass e insignia activados!',
      body: 'Gracias por apoyar a RutaQuilla. Ya tienes Quilla-Pass activo, estilos libres y la insignia Impulsor Quilla.',
      linkType: 'profile',
    });
  } catch (err) {
    console.warn('No se pudo crear notificación de Quilla-Pass:', err.message);
  }
}

async function notifyAdmins(title, body) {
  try {
    const admins = await User.find({
      role: 'admin',
      isSuspended: { $ne: true },
    })
      .select('_id')
      .lean();
    if (!admins.length) return;
    const docs = admins.map((a) => ({
      userId: a._id,
      type: 'system',
      title: String(title || '').slice(0, 100),
      body: String(body || '').slice(0, 200),
      linkType: 'none',
    }));
    await Notification.insertMany(docs, { ordered: false });
  } catch (err) {
    console.warn('No se pudo notificar a administradores:', err.message);
  }
}

function formatMoney(amount, currency) {
  const num = Number(amount) || 0;
  if (currency === 'COP') {
    return `$${Math.round(num).toLocaleString('es-CO')} COP`;
  }
  return `$${Number.isInteger(num) ? num : num.toFixed(2)} USD`;
}

/**
 * POST /api/donations/kofi-webhook
 * Recibe payloads oficiales de ko-fi.com/manage/webhooks
 */
async function handleKofiWebhook(req, res) {
  try {
    let payload = req.body;
    if (typeof req.body?.data === 'string') {
      try {
        payload = JSON.parse(req.body.data);
      } catch {
        return res.status(400).json({ success: false, message: 'JSON de webhook inválido' });
      }
    } else if (req.body?.data && typeof req.body.data === 'object') {
      payload = req.body.data;
    }

    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({ success: false, message: 'Payload vacío' });
    }

    const cfg = await getSystemConfig();
    const expectedToken = String(
      cfg.donation?.kofiWebhookToken ||
      process.env.KOFI_WEBHOOK_TOKEN ||
      process.env.KOFI_VERIFICATION_TOKEN ||
      ''
    ).trim();

    if (!expectedToken) {
      logAuthEvent('KOFI_WEBHOOK_UNCONFIGURED', 'kofi-webhook', extractClientIp(req), false);
      void logAdminAction({
        req,
        action: 'KOFI_WEBHOOK_INVALID_TOKEN',
        category: 'security',
        summary: 'Intento de webhook Ko-fi rechazado (token no configurado en servidor)',
        adminEmailOverride: 'kofi-webhook',
      }).catch(() => {});
      return res.status(401).json({
        success: false,
        message: 'Webhook de Ko-fi no configurado',
      });
    }

    if (!safeCompareTokens(payload.verification_token, expectedToken)) {
      logAuthEvent('KOFI_WEBHOOK_INVALID_TOKEN', 'kofi-webhook', extractClientIp(req), false);
      void logAdminAction({
        req,
        action: 'KOFI_WEBHOOK_INVALID_TOKEN',
        category: 'security',
        summary: 'Intento de webhook Ko-fi con token inválido rechazado',
        adminEmailOverride: 'kofi-webhook',
      }).catch(() => {});
      return res.status(401).json({
        success: false,
        message: 'Token de verificación inválido',
      });
    }

    const kofiTxId = String(payload.kofi_transaction_id || payload.message_id || '').trim().slice(0, 120);
    if (kofiTxId) {
      const existing = await Donation.findOne({ kofiTransactionId: kofiTxId }).lean();
      if (existing) {
        return res.status(200).json({ success: true, duplicate: true });
      }
    }

    const amount = Math.max(0, Number(payload.amount) || 0);
    const currency = String(payload.currency || 'USD').trim().toUpperCase() === 'COP' ? 'COP' : 'USD';
    const donorName = String(payload.from_name || 'Donante Ko-fi').trim().slice(0, 100);
    const donorEmail = String(payload.email || '').trim().toLowerCase().slice(0, 140);
    const message = String(payload.message || '').trim().slice(0, 300);

    let matchedUser = null;
    let matchedBy = 'none';

    const messageEmails = extractEmailsFromText(message);
    for (const candidate of messageEmails) {
      const found = await User.findOne({ email: candidate });
      if (found) {
        matchedUser = found;
        matchedBy = 'message_email';
        break;
      }
    }

    if (!matchedUser && donorEmail && EMAIL_VALID_RE.test(donorEmail)) {
      const found = await User.findOne({ email: donorEmail });
      if (found) {
        matchedUser = found;
        matchedBy = 'email_exact';
      }
    }

    let goalIncremented = false;
    if (amount > 0) {
      try {
        await incrementDonationGoal(amount, currency);
        goalIncremented = true;
      } catch (err) {
        console.warn('Error sumando meta Ko-fi:', err.message);
      }
    }

    const donationData = {
      channel: 'kofi',
      status: matchedUser ? 'auto_approved' : 'pending_match',
      amount,
      currency,
      donorName,
      donorEmail,
      reference: kofiTxId,
      message,
      ...(kofiTxId ? { kofiTransactionId: kofiTxId } : {}),
      userId: matchedUser ? matchedUser._id : null,
      userEmail: matchedUser ? matchedUser.email : '',
      userName: matchedUser ? matchedUser.name : '',
      matchedBy,
      goalIncremented,
      ...(matchedUser
        ? {
            reviewedBy: 'kofi_webhook',
            reviewedAt: new Date(),
            reviewNote: 'Activado automáticamente por Webhook de Ko-fi',
          }
        : {}),
    };

    const donation = await Donation.create(donationData);

    if (matchedUser && amount > 0) {
      await grantImpulsorBenefits(matchedUser);
      await notifyAdmins(
        '💛 Ko-fi auto-activado',
        `${matchedUser.name} (${matchedUser.email}) donó ${formatMoney(amount, currency)}. Quilla-Pass e insignia activados automáticamente.`
      );
      void sendTelegramAlert(
        `donation_kofi_auto_${donation._id}`,
        '💛 Donación Ko-fi (auto-activada)',
        [
          'Estado: ✅ Quilla-Pass e insignia activados automáticamente',
          `Usuario: ${matchedUser.name} (${matchedUser.email})`,
          `Donante Ko-fi: ${donorName}${donorEmail ? ` (${donorEmail})` : ''}`,
          `Monto: ${formatMoney(amount, currency)}`,
          `Vinculación: ${matchedBy === 'message_email' ? 'Correo en el mensaje' : 'Correo exacto de Ko-fi'}`,
          ...(kofiTxId ? [`ID Tx: ${kofiTxId}`] : []),
          ...(message ? [`Mensaje: ${message}`] : []),
        ],
        { bypassCooldown: true }
      ).catch(() => {});
    } else if (!matchedUser) {
      await notifyAdmins(
        '💛 Donación Ko-fi sin cuenta vinculada',
        `${donorName} (${donorEmail || 'sin correo'}) donó ${formatMoney(amount, currency)}. Vincúlala en 1 clic desde Admin → Usuarios.`
      );
      void sendTelegramAlert(
        `donation_kofi_manual_${donation._id}`,
        '💛 Donación Ko-fi (revisión manual)',
        [
          'Estado: ⚠️ Sin cuenta vinculada — revisa si debes activar Quilla-Pass manualmente',
          `Donante Ko-fi: ${donorName} (${donorEmail || 'sin correo'})`,
          `Monto: ${formatMoney(amount, currency)}`,
          ...(kofiTxId ? [`ID Tx: ${kofiTxId}`] : []),
          ...(message ? [`Mensaje: ${message}`] : []),
          'Acción: Admin → Usuarios',
        ],
        { bypassCooldown: true }
      ).catch(() => {});
    }

    return res.status(200).json({
      success: true,
      data: {
        id: donation._id,
        status: donation.status,
        matched: Boolean(matchedUser),
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(200).json({ success: true, duplicate: true });
    }
    console.error('Error en handleKofiWebhook:', error);
    return res.status(500).json({ success: false, message: 'Error procesando webhook de Ko-fi' });
  }
}

/**
 * POST /api/donations/claim
 * Aviso de transferencia enviado por el usuario (Bre-B / Nequi / Daviplata / Ko-fi)
 */
async function submitDonationClaim(req, res) {
  try {
    const rawChannel = String(req.body?.channel || 'breb').trim().toLowerCase();
    const channel = VALID_CHANNELS.has(rawChannel) ? rawChannel : 'breb';

    if (req.body?.acceptedTerms !== true || req.body?.acceptedPrivacy !== true) {
      return res.status(400).json({
        success: false,
        code: 'CONSENT_REQUIRED',
        message: 'Debes aceptar los Términos y Condiciones y la Política de Privacidad por separado para enviar el aviso.',
      });
    }

    const rawSurface = String(req.headers['x-rutaquilla-client'] || '').trim().toLowerCase();
    const safeSurface = ALLOWED_SURFACES.has(rawSurface) ? rawSurface : 'web_desktop';
    const consentIp = extractClientIp(req);
    const consentNow = new Date();

    const rawAmount = Number(req.body?.amount);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 50000000) {
      return res.status(400).json({
        success: false,
        message: 'Ingresa un monto válido mayor a 0.',
      });
    }

    const currency = String(req.body?.currency || (channel === 'kofi' ? 'USD' : 'COP'))
      .trim()
      .toUpperCase() === 'USD'
      ? 'USD'
      : 'COP';

    const donorName = String(req.body?.donorName || req.user?.name || '').trim().slice(0, 100);
    if (donorName.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Ingresa el nombre del titular desde donde realizaste el envío.',
      });
    }

    const providedEmail = String(req.body?.email || '').trim().toLowerCase().slice(0, 140);
    if (!req.user && (!providedEmail || !EMAIL_VALID_RE.test(providedEmail))) {
      return res.status(400).json({
        success: false,
        message: 'Ingresa el correo electrónico de tu cuenta en RutaQuilla.',
      });
    }

    const reference = String(req.body?.reference || '').trim().slice(0, 120);
    const message = String(req.body?.message || '').trim().slice(0, 300);

    let targetUser = req.user || null;
    let matchedBy = req.user ? 'auth_session' : 'none';
    const lookupEmail = req.user ? req.user.email : providedEmail;

    if (!targetUser && lookupEmail && EMAIL_VALID_RE.test(lookupEmail)) {
      const found = await User.findOne({ email: lookupEmail });
      if (found) {
        targetUser = found;
        matchedBy = 'email_exact';
      }
    }

    // Anti-duplicado rápido (últimos 10 minutos, mismo correo, monto y canal)
    const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000);
    const dupQuery = {
      channel,
      amount: rawAmount,
      status: 'pending',
      createdAt: { $gte: tenMinsAgo },
      $or: [
        ...(lookupEmail ? [{ donorEmail: lookupEmail }, { userEmail: lookupEmail }] : []),
      ],
    };
    if (dupQuery.$or.length > 0) {
      const duplicate = await Donation.findOne(dupQuery).lean();
      if (duplicate) {
        return res.status(200).json({
          success: true,
          duplicate: true,
          message:
            'Ya tenemos registrado tu aviso reciente. Validaremos la transferencia muy pronto para activar tu Quilla-Pass.',
          data: { id: duplicate._id, status: duplicate.status },
        });
      }
    }

    const donation = await Donation.create({
      channel,
      status: 'pending',
      amount: rawAmount,
      currency,
      donorName,
      donorEmail: lookupEmail,
      reference,
      message,
      userId: targetUser ? targetUser._id : null,
      userEmail: targetUser ? targetUser.email : '',
      userName: targetUser ? targetUser.name : '',
      matchedBy,
      goalIncremented: false,
      legalConsent: {
        termsAccepted: true,
        privacyAccepted: true,
        version: LEGAL_POLICY_VERSION,
        acceptedAt: consentNow,
        ip: consentIp,
        surface: safeSurface,
      },
    });

    const channelLabel =
      channel === 'breb'
        ? 'Bre-B'
        : channel === 'nequi'
        ? 'Nequi'
        : channel === 'daviplata'
        ? 'Daviplata'
        : 'Ko-fi';

    await notifyAdmins(
      '💛 Nuevo aviso de aporte',
      `${donorName} reportó ${formatMoney(rawAmount, currency)} por ${channelLabel} (${targetUser ? targetUser.email : lookupEmail}). Aprueba en Admin → Usuarios.`
    );
    void sendTelegramAlert(
      `donation_claim_${donation._id}`,
      `💛 Nuevo aviso de aporte (${channelLabel})`,
      [
        'Estado: ⏳ Pendiente de verificación y activación de Quilla-Pass',
        `Canal: ${channelLabel}`,
        `Titular: ${donorName}`,
        `Correo: ${targetUser ? `${targetUser.email} (cuenta encontrada)` : `${lookupEmail} (sin cuenta exacta aún)`}`,
        `Monto: ${formatMoney(rawAmount, currency)}`,
        ...(reference ? [`Referencia: ${reference}`] : []),
        ...(message ? [`Mensaje: ${message}`] : []),
        'Acción: Verificar pago y aprobar en Admin → Usuarios',
      ],
      { bypassCooldown: true }
    ).catch(() => {});

    return res.status(201).json({
      success: true,
      message:
        '¡Recibimos tu aviso de aporte! Validaremos la transferencia para activar tu Quilla-Pass y avisarte en tus notificaciones.',
      data: {
        id: donation._id,
        status: donation.status,
      },
    });
  } catch (error) {
    console.error('Error en submitDonationClaim:', error);
    return res.status(500).json({
      success: false,
      message: 'No pudimos registrar tu aviso en este momento. Intenta de nuevo.',
    });
  }
}

/**
 * GET /api/admin/donations?status=pending|all
 */
async function getDonationsAdmin(req, res) {
  try {
    const statusFilter = String(req.query?.status || 'all').trim().toLowerCase();
    const filter =
      statusFilter === 'pending'
        ? { status: { $in: ['pending', 'pending_match'] } }
        : {};

    const [donations, pendingCount] = await Promise.all([
      Donation.find(filter).sort({ createdAt: -1 }).limit(60).lean(),
      Donation.countDocuments({ status: { $in: ['pending', 'pending_match'] } }),
    ]);

    return res.json({
      success: true,
      data: donations,
      pendingCount,
    });
  } catch (error) {
    console.error('Error en getDonationsAdmin:', error);
    return res.status(500).json({
      success: false,
      message: 'Error al consultar donaciones',
    });
  }
}

/**
 * POST /api/admin/donations/:id/approve
 */
async function approveDonationAdmin(req, res) {
  try {
    const { userEmail, updateGoal = true, note = '' } = req.body || {};
    const donation = await Donation.findById(req.params.id);

    if (!donation) {
      return res.status(404).json({
        success: false,
        message: 'Aporte no encontrado',
      });
    }

    if (donation.status === 'approved' || donation.status === 'auto_approved') {
      return res.status(400).json({
        success: false,
        message: 'Este aporte ya fue aprobado anteriormente',
      });
    }

    let targetUser = null;
    const overrideEmail = String(userEmail || '').trim().toLowerCase();

    if (overrideEmail) {
      targetUser = await User.findOne({ email: overrideEmail });
      if (targetUser) {
        donation.matchedBy = 'admin_manual';
      }
    } else if (donation.userId) {
      targetUser = await User.findById(donation.userId);
    }

    if (!targetUser && !overrideEmail) {
      const fallbackEmail = donation.userEmail || donation.donorEmail;
      if (fallbackEmail) {
        targetUser = await User.findOne({ email: fallbackEmail });
      }
    }

    if (!targetUser) {
      return res.status(400).json({
        success: false,
        message:
          'No se encontró una cuenta de RutaQuilla vinculada. Escribe el correo exacto del usuario para aprobar y activar Quilla-Pass.',
      });
    }

    const lockedDonation = await Donation.findOneAndUpdate(
      { _id: req.params.id, status: { $nin: ['approved', 'auto_approved'] } },
      {
        $set: {
          status: 'approved',
          reviewedBy: req.user?.email || 'admin',
          reviewedAt: new Date(),
          reviewNote: String(note || '').trim().slice(0, 200),
          userId: targetUser._id,
          userEmail: targetUser.email,
          userName: targetUser.name,
          matchedBy: overrideEmail ? 'admin_manual' : donation.matchedBy,
        },
      },
      { new: false }
    );

    if (!lockedDonation) {
      return res.status(409).json({
        success: false,
        message: 'Este aporte ya fue aprobado anteriormente',
      });
    }

    await grantImpulsorBenefits(targetUser);

    let goalIncremented = Boolean(lockedDonation.goalIncremented);
    if (updateGoal !== false && !goalIncremented && lockedDonation.amount > 0) {
      try {
        await incrementDonationGoal(lockedDonation.amount, lockedDonation.currency);
        goalIncremented = true;
        await Donation.updateOne({ _id: lockedDonation._id }, { $set: { goalIncremented: true } });
      } catch (err) {
        console.warn('Error actualizando meta al aprobar aporte:', err.message);
      }
    }

    const updatedDonation = await Donation.findById(lockedDonation._id).lean();

    await logAdminAction({
      req,
      action: 'donation_approved',
      category: 'user',
      summary: `Aporte ${formatMoney(lockedDonation.amount, lockedDonation.currency)} (${lockedDonation.channel}) aprobado para ${targetUser.email}`,
      metadata: {
        donationId: String(lockedDonation._id),
        channel: lockedDonation.channel,
        amount: lockedDonation.amount,
        currency: lockedDonation.currency,
        targetUserId: String(targetUser._id),
        targetUserEmail: targetUser.email,
      },
    });

    return res.json({
      success: true,
      message: `Aporte aprobado · Quilla-Pass e insignia activados para ${targetUser.name}`,
      data: updatedDonation,
    });
  } catch (error) {
    console.error('Error en approveDonationAdmin:', error);
    return res.status(500).json({
      success: false,
      message: 'Error al aprobar aporte',
    });
  }
}

/**
 * POST /api/admin/donations/:id/reject
 */
async function rejectDonationAdmin(req, res) {
  try {
    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      return res.status(404).json({
        success: false,
        message: 'Aporte no encontrado',
      });
    }

    donation.status = 'rejected';
    donation.reviewedBy = req.user?.email || 'admin';
    donation.reviewedAt = new Date();
    donation.reviewNote = String(req.body?.note || '').trim().slice(0, 200);
    await donation.save();

    await logAdminAction({
      req,
      action: 'donation_rejected',
      category: 'user',
      summary: `Aporte ${formatMoney(donation.amount, donation.currency)} (${donation.channel}) rechazado`,
      metadata: {
        donationId: String(donation._id),
        channel: donation.channel,
        amount: donation.amount,
        currency: donation.currency,
      },
    });

    return res.json({
      success: true,
      message: 'Aviso de aporte marcado como rechazado',
      data: donation,
    });
  } catch (error) {
    console.error('Error en rejectDonationAdmin:', error);
    return res.status(500).json({
      success: false,
      message: 'Error al rechazar aporte',
    });
  }
}

module.exports = {
  handleKofiWebhook,
  submitDonationClaim,
  getDonationsAdmin,
  approveDonationAdmin,
  rejectDonationAdmin,
};

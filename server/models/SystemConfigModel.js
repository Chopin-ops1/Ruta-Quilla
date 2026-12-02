/**
 * ============================================
 * RutaQuilla - Configuración Global del Sistema
 * ============================================
 *
 * Documento singleton (`key: 'global'`) administrable en vivo
 * desde el panel de Seguridad de Admin sin reiniciar el servidor.
 */

const mongoose = require('mongoose');
const crypto = require('crypto');

const SystemConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
    },
    registrationEnabled: {
      type: Boolean,
      default: true,
    },
    botShieldEnabled: {
      type: Boolean,
      default: true,
    },
    strictEmailValidation: {
      type: Boolean,
      default: true,
    },
    requireEmailVerification: {
      type: Boolean,
      default: true,
    },
    adminLogin2FA: {
      type: Boolean,
      default: false,
    },
    turnstileEnabled: {
      type: Boolean,
      default: false,
    },
    turnstileSiteKey: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    googleClientId: {
      type: String,
      default: '',
      trim: true,
      maxlength: 160,
    },
    reportsEnabled: {
      type: Boolean,
      default: true,
    },
    capturesEnabled: {
      type: Boolean,
      default: true,
    },
    maxFreeSearches: {
      type: Number,
      default: 3,
      min: 0,
      max: 999,
    },
    bannerEnabled: {
      type: Boolean,
      default: false,
    },
    bannerType: {
      type: String,
      enum: ['info', 'warning', 'carnaval'],
      default: 'info',
    },
    bannerText: {
      type: String,
      default: '',
      trim: true,
      maxlength: 220,
    },
    blockedEmailDomains: {
      type: [String],
      default: [],
    },
    appRelease: {
      versionName: { type: String, default: '2.4.0', trim: true },
      androidVersionCode: { type: Number, default: 9 },
      title: { type: String, default: 'RutaQuilla 2.4.0 ya está disponible', trim: true },
      summary: {
        type: String,
        default: 'Blindaje completo de seguridad, telemetría mejorada, recordatorio diario de comunidad (@ruta.quilla) y mejoras de estabilidad.',
        trim: true,
      },
      downloadUrl: {
        type: String,
        default: 'https://rutaquilla.me/downloads/RutaQuilla.apk',
        trim: true,
      },
      publishedAt: { type: String, default: '2026-12-01', trim: true },
      highlights: {
        type: [
          {
            category: { type: String, default: 'Mejoras', trim: true },
            text: { type: String, default: '', trim: true },
          },
        ],
        default: undefined,
      },
    },
    donation: {
      enabled: { type: Boolean, default: true },
      title: { type: String, default: 'Apoya a RutaQuilla', trim: true, maxlength: 90 },
      message: {
        type: String,
        default: 'RutaQuilla es gratuita e independiente. Tu aporte voluntario nos ayuda a pagar servidores, mapas y mantener la app activa para toda Barranquilla.',
        trim: true,
        maxlength: 320,
      },
      primaryUrl: { type: String, default: '', trim: true, maxlength: 260 },
      primaryLabel: { type: String, default: 'Realizar donación', trim: true, maxlength: 45 },
      nequiNumber: { type: String, default: '', trim: true, maxlength: 40 },
      daviplataNumber: { type: String, default: '', trim: true, maxlength: 40 },
      llaveBreB: { type: String, default: '0093752088', trim: true, maxlength: 80 },
      accountHolder: { type: String, default: 'Rutaquilla · Daniel Barraza', trim: true, maxlength: 80 },
    },
    dailyReminder: {
      enabled: { type: Boolean, default: true },
      instagramHandle: { type: String, default: '@ruta.quilla', trim: true, maxlength: 60 },
      instagramUrl: { type: String, default: 'https://instagram.com/ruta.quilla', trim: true, maxlength: 220 },
      title: { type: String, default: '¡Gracias por moverte con RutaQuilla!', trim: true, maxlength: 90 },
      message: {
        type: String,
        default: 'RutaQuilla es gratis e independiente para toda Barranquilla. Síguenos en Instagram para novedades de rutas y apóyanos si puedes para mantener los servidores 24/7.',
        trim: true,
        maxlength: 320,
      },
      donationCtaLabel: { type: String, default: 'Apoyar con una donación', trim: true, maxlength: 50 },
      instagramCtaLabel: { type: String, default: 'Seguir en Instagram', trim: true, maxlength: 50 },
    },
    marketing: {
      enabled: { type: Boolean, default: true },
      publishHourColombia: { type: Number, default: 10, min: 0, max: 23 },
      publicBaseUrl: {
        type: String,
        default: 'https://rutaquilla-api.onrender.com',
        trim: true,
        maxlength: 220,
      },
      zapierWebhookUrl: { type: String, default: '', trim: true, maxlength: 300 },
      zapierFeedSecret: { type: String, default: '', trim: true, maxlength: 80 },
    },
    updatedBy: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

const SystemConfig = mongoose.model('SystemConfig', SystemConfigSchema);

const CACHE_TTL_MS = 30 * 1000;
let cachedConfig = null;
let cachedAt = 0;

const DEFAULT_APP_RELEASE = {
  versionName: '2.4.0',
  androidVersionCode: 9,
  title: 'RutaQuilla 2.4.0 ya está disponible',
  summary: 'Blindaje completo de seguridad, telemetría mejorada, recordatorio diario de comunidad (@ruta.quilla) y mejoras de estabilidad.',
  downloadUrl: 'https://rutaquilla.me/downloads/RutaQuilla.apk',
  publishedAt: '2026-12-01',
  highlights: [
    {
      category: 'Seguridad',
      text: 'Endurecimiento completo de sesiones, 2FA también con Google y protección contra ataques en toda la plataforma.',
    },
    {
      category: 'Comunidad',
      text: 'Recordatorio diario de comunidad para seguir @ruta.quilla en Instagram y apoyar el proyecto.',
    },
    {
      category: 'Panel Admin',
      text: 'Nueva telemetría persistente (24h/7d/30d), revamp visual y Estudio de Marketing automático.',
    },
    {
      category: 'Mejoras',
      text: 'Optimización general en versión web, PWA móvil y app Android nativa.',
    },
  ],
};

function normalizeAppRelease(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_APP_RELEASE,
      highlights: DEFAULT_APP_RELEASE.highlights.map((h) => ({ ...h })),
    };
  }
  const rawCode = Number(raw.androidVersionCode);
  // Si en BD quedó una versión anterior a este despliegue, usar los valores por defecto vigentes
  if (!Number.isFinite(rawCode) || rawCode < DEFAULT_APP_RELEASE.androidVersionCode) {
    return {
      ...DEFAULT_APP_RELEASE,
      highlights: DEFAULT_APP_RELEASE.highlights.map((h) => ({ ...h })),
    };
  }
  const cleanHighlights = Array.isArray(raw.highlights)
    ? raw.highlights
        .map((item) => ({
          category: String(item?.category || 'Mejoras').trim().slice(0, 24) || 'Mejoras',
          text: String(item?.text || '').trim().slice(0, 180),
        }))
        .filter((item) => item.text.length > 0)
        .slice(0, 8)
    : [];

  return {
    versionName: String(raw.versionName || DEFAULT_APP_RELEASE.versionName).trim().slice(0, 24) || DEFAULT_APP_RELEASE.versionName,
    androidVersionCode: Math.max(1, Math.round(rawCode)),
    title: String(raw.title || DEFAULT_APP_RELEASE.title).trim().slice(0, 90) || DEFAULT_APP_RELEASE.title,
    summary: String(raw.summary || DEFAULT_APP_RELEASE.summary).trim().slice(0, 220) || DEFAULT_APP_RELEASE.summary,
    downloadUrl: String(raw.downloadUrl || DEFAULT_APP_RELEASE.downloadUrl).trim().slice(0, 240) || DEFAULT_APP_RELEASE.downloadUrl,
    publishedAt: String(raw.publishedAt || DEFAULT_APP_RELEASE.publishedAt).trim().slice(0, 24) || DEFAULT_APP_RELEASE.publishedAt,
    highlights: cleanHighlights.length > 0
      ? cleanHighlights
      : DEFAULT_APP_RELEASE.highlights.map((h) => ({ ...h })),
  };
}

function normalizeDonation(raw) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const rawUrl = String(d.primaryUrl || '').trim().slice(0, 260);
  const safeUrl = /^https:\/\//i.test(rawUrl) ? rawUrl : '';
  return {
    enabled: d.enabled !== false,
    title: String(d.title || 'Apoya a RutaQuilla').trim().slice(0, 90) || 'Apoya a RutaQuilla',
    message:
      String(
        d.message ||
          'RutaQuilla es gratuita e independiente. Tu aporte voluntario nos ayuda a pagar servidores, mapas y mantener la app activa para toda Barranquilla.'
      )
        .trim()
        .slice(0, 320),
    primaryUrl: safeUrl,
    primaryLabel: String(d.primaryLabel || 'Realizar donación').trim().slice(0, 45) || 'Realizar donación',
    nequiNumber: String(d.nequiNumber || '').trim().slice(0, 40),
    daviplataNumber: String(d.daviplataNumber || '').trim().slice(0, 40),
    llaveBreB: (d.llaveBreB === undefined ? '0093752088' : String(d.llaveBreB || '')).trim().slice(0, 80),
    accountHolder: (d.accountHolder === undefined ? 'Rutaquilla · Daniel Barraza' : String(d.accountHolder || '')).trim().slice(0, 80),
  };
}

function normalizeDailyReminder(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const rawUrl = String(r.instagramUrl || 'https://instagram.com/ruta.quilla').trim().slice(0, 220);
  const safeUrl = /^https:\/\//i.test(rawUrl) ? rawUrl : 'https://instagram.com/ruta.quilla';
  const rawHandle = String(r.instagramHandle || '@ruta.quilla').trim().slice(0, 60) || '@ruta.quilla';
  return {
    enabled: r.enabled !== false,
    instagramHandle: rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`,
    instagramUrl: safeUrl,
    title: String(r.title || '¡Gracias por moverte con RutaQuilla!').trim().slice(0, 90) || '¡Gracias por moverte con RutaQuilla!',
    message:
      String(
        r.message ||
          'RutaQuilla es gratis e independiente para toda Barranquilla. Síguenos en Instagram para novedades de rutas y apóyanos si puedes para mantener los servidores 24/7.'
      )
        .trim()
        .slice(0, 320),
    donationCtaLabel: String(r.donationCtaLabel || 'Apoyar con una donación').trim().slice(0, 50) || 'Apoyar con una donación',
    instagramCtaLabel: String(r.instagramCtaLabel || 'Seguir en Instagram').trim().slice(0, 50) || 'Seguir en Instagram',
  };
}

function normalizeMarketing(raw, existingSecret = '') {
  const m = raw && typeof raw === 'object' ? raw : {};
  const rawBase = String(m.publicBaseUrl || 'https://rutaquilla-api.onrender.com').trim().replace(/\/+$/, '').slice(0, 220);
  const safeBase = /^https?:\/\//i.test(rawBase) ? rawBase : 'https://rutaquilla-api.onrender.com';
  const rawHook = String(m.zapierWebhookUrl || '').trim().slice(0, 300);
  const safeHook = /^https:\/\//i.test(rawHook) ? rawHook : '';
  const rawHour = Number(m.publishHourColombia);
  const safeHour = Number.isFinite(rawHour) ? Math.max(0, Math.min(23, Math.round(rawHour))) : 10;
  const secret = String(m.zapierFeedSecret || existingSecret || '').trim().slice(0, 80);

  return {
    enabled: m.enabled !== false,
    publishHourColombia: safeHour,
    publicBaseUrl: safeBase,
    zapierWebhookUrl: safeHook,
    zapierFeedSecret: secret,
  };
}

function normalizeConfigDoc(doc) {
  return {
    registrationEnabled: doc?.registrationEnabled !== false,
    botShieldEnabled: doc?.botShieldEnabled !== false,
    strictEmailValidation: doc?.strictEmailValidation !== false,
    requireEmailVerification: doc?.requireEmailVerification !== false,
    adminLogin2FA: Boolean(doc?.adminLogin2FA),
    turnstileEnabled: Boolean(doc?.turnstileEnabled),
    turnstileSiteKey: typeof doc?.turnstileSiteKey === 'string' ? doc.turnstileSiteKey.trim() : '',
    googleClientId: typeof doc?.googleClientId === 'string' ? doc.googleClientId.trim() : '',
    reportsEnabled: doc?.reportsEnabled !== false,
    capturesEnabled: doc?.capturesEnabled !== false,
    maxFreeSearches: Number.isFinite(Number(doc?.maxFreeSearches))
      ? Math.max(0, Math.min(999, Math.round(Number(doc.maxFreeSearches))))
      : 3,
    bannerEnabled: Boolean(doc?.bannerEnabled),
    bannerType: ['info', 'warning', 'carnaval'].includes(doc?.bannerType) ? doc.bannerType : 'info',
    bannerText: typeof doc?.bannerText === 'string' ? doc.bannerText.trim() : '',
    blockedEmailDomains: Array.isArray(doc?.blockedEmailDomains)
      ? doc.blockedEmailDomains
          .map((d) => String(d || '').trim().toLowerCase())
          .filter(Boolean)
      : [],
    appRelease: normalizeAppRelease(doc?.appRelease),
    donation: normalizeDonation(doc?.donation),
    dailyReminder: normalizeDailyReminder(doc?.dailyReminder),
    marketing: normalizeMarketing(doc?.marketing),
    updatedBy: doc?.updatedBy || '',
    updatedAt: doc?.updatedAt || null,
  };
}

function invalidateSystemConfigCache() {
  cachedConfig = null;
  cachedAt = 0;
}

/**
 * Obtiene la configuración global vigente (con caché en memoria de 30s).
 */
async function getSystemConfig() {
  if (cachedConfig && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedConfig;
  }

  let doc = await SystemConfig.findOne({ key: 'global' }).lean();
  if (!doc) {
    try {
      const created = await SystemConfig.create({
        key: 'global',
        turnstileSiteKey: (process.env.TURNSTILE_SITE_KEY || '').trim(),
      });
      doc = created.toObject();
    } catch (err) {
      // Posible condición de carrera al inicializar en paralelo
      doc = await SystemConfig.findOne({ key: 'global' }).lean();
    }
  }

  cachedConfig = normalizeConfigDoc(doc || {});
  cachedAt = Date.now();
  return cachedConfig;
}

/**
 * Actualiza de forma segura la configuración global e invalida caché.
 */
async function updateSystemConfig(patch = {}, adminEmail = '') {
  const safeSet = {};

  const booleanFields = [
    'registrationEnabled',
    'botShieldEnabled',
    'strictEmailValidation',
    'requireEmailVerification',
    'adminLogin2FA',
    'turnstileEnabled',
    'reportsEnabled',
    'capturesEnabled',
    'bannerEnabled',
  ];

  for (const field of booleanFields) {
    if (patch[field] !== undefined) {
      safeSet[field] = Boolean(patch[field]);
    }
  }

  if (patch.turnstileSiteKey !== undefined) {
    safeSet.turnstileSiteKey = String(patch.turnstileSiteKey || '').trim().slice(0, 120);
  }

  if (patch.googleClientId !== undefined) {
    safeSet.googleClientId = String(patch.googleClientId || '').trim().slice(0, 160);
  }

  if (patch.maxFreeSearches !== undefined) {
    const num = Number(patch.maxFreeSearches);
    if (Number.isFinite(num)) {
      safeSet.maxFreeSearches = Math.max(0, Math.min(999, Math.round(num)));
    }
  }

  if (patch.bannerType !== undefined && ['info', 'warning', 'carnaval'].includes(patch.bannerType)) {
    safeSet.bannerType = patch.bannerType;
  }

  if (patch.bannerText !== undefined) {
    safeSet.bannerText = String(patch.bannerText || '').trim().slice(0, 220);
  }

  if (Array.isArray(patch.blockedEmailDomains)) {
    const cleaned = Array.from(
      new Set(
        patch.blockedEmailDomains
          .map((d) => String(d || '').trim().toLowerCase().replace(/^@+/, ''))
          .filter((d) => d.length >= 3 && d.includes('.') && /^[a-z0-9.-]+$/.test(d))
      )
    ).slice(0, 100);
    safeSet.blockedEmailDomains = cleaned;
  }

  if (patch.appRelease && typeof patch.appRelease === 'object') {
    const ar = patch.appRelease;
    const codeNum = Number(ar.androidVersionCode);
    const cleanedHighlights = Array.isArray(ar.highlights)
      ? ar.highlights
          .map((item) => ({
            category: String(item?.category || 'Mejoras').trim().slice(0, 24) || 'Mejoras',
            text: String(item?.text || '').trim().slice(0, 180),
          }))
          .filter((item) => item.text.length > 0)
          .slice(0, 8)
      : DEFAULT_APP_RELEASE.highlights;

    safeSet.appRelease = {
      versionName: String(ar.versionName || DEFAULT_APP_RELEASE.versionName).trim().slice(0, 24) || DEFAULT_APP_RELEASE.versionName,
      androidVersionCode: Number.isFinite(codeNum)
        ? Math.max(1, Math.min(999999, Math.round(codeNum)))
        : DEFAULT_APP_RELEASE.androidVersionCode,
      title: String(ar.title || DEFAULT_APP_RELEASE.title).trim().slice(0, 90) || DEFAULT_APP_RELEASE.title,
      summary: String(ar.summary || DEFAULT_APP_RELEASE.summary).trim().slice(0, 220) || DEFAULT_APP_RELEASE.summary,
      downloadUrl: /^https?:\/\//i.test(String(ar.downloadUrl || '').trim())
        ? String(ar.downloadUrl).trim().slice(0, 240)
        : DEFAULT_APP_RELEASE.downloadUrl,
      publishedAt: String(ar.publishedAt || new Date().toISOString().slice(0, 10)).trim().slice(0, 24),
      highlights: cleanedHighlights.length > 0 ? cleanedHighlights : DEFAULT_APP_RELEASE.highlights,
    };
  }

  if (patch.donation && typeof patch.donation === 'object') {
    safeSet.donation = normalizeDonation(patch.donation);
  }

  if (patch.dailyReminder && typeof patch.dailyReminder === 'object') {
    safeSet.dailyReminder = normalizeDailyReminder(patch.dailyReminder);
  }

  if (patch.marketing && typeof patch.marketing === 'object') {
    const existing = await SystemConfig.findOne({ key: 'global' }).select('marketing.zapierFeedSecret').lean();
    const currentSecret = existing?.marketing?.zapierFeedSecret || crypto.randomBytes(18).toString('hex');
    const nextSecret = patch.marketing.rotateFeedSecret
      ? crypto.randomBytes(18).toString('hex')
      : currentSecret;
    safeSet.marketing = normalizeMarketing({ ...patch.marketing, zapierFeedSecret: nextSecret }, currentSecret);
  }

  if (adminEmail) {
    safeSet.updatedBy = String(adminEmail).trim().slice(0, 120);
  }

  const updated = await SystemConfig.findOneAndUpdate(
    { key: 'global' },
    { $set: safeSet, $setOnInsert: { key: 'global' } },
    { new: true, upsert: true }
  ).lean();

  cachedConfig = normalizeConfigDoc(updated);
  cachedAt = Date.now();
  return cachedConfig;
}

module.exports = {
  SystemConfig,
  getSystemConfig,
  updateSystemConfig,
  invalidateSystemConfigCache,
  normalizeDailyReminder,
};

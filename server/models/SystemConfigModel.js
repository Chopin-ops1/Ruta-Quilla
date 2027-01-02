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
      versionName: { type: String, default: '2.12.0', trim: true },
      androidVersionCode: { type: Number, default: 47 },
      title: { type: String, default: 'RutaQuilla 2.12.0 · Tus datos, licencias y más transparencia', trim: true },
      summary: {
        type: String,
        default: 'Actualizamos nuestras políticas de privacidad, términos y cookies, estrenamos una sección de licencias y añadimos herramientas para descargar o eliminar tus datos desde tu cuenta.',
        trim: true,
      },
      downloadUrl: {
        type: String,
        default: 'https://app.rutaquilla.me/downloads/RutaQuilla-2.12.0.apk',
        trim: true,
      },
      publishedAt: { type: String, default: '2027-01-02', trim: true },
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
      llaveBreB: { type: String, default: '', trim: true, maxlength: 80 },
      accountHolder: { type: String, default: '', trim: true, maxlength: 80 },
      goalEnabled: { type: Boolean, default: true },
      goalTitle: { type: String, default: 'Meta Ko-fi · Servidores y dominio', trim: true, maxlength: 90 },
      goalDescription: {
        type: String,
        default: 'Ayúdanos a cubrir el alojamiento del servidor, el dominio rutaquilla.me, las bases de datos y las nuevas funciones de la web y app Android para toda Barranquilla.',
        trim: true,
        maxlength: 260,
      },
      goalCurrent: { type: Number, default: 0, min: 0, max: 100000000 },
      goalTarget: { type: Number, default: 50, min: 1, max: 100000000 },
      goalCurrency: { type: String, enum: ['USD', 'COP'], default: 'USD' },
      kofiWebhookToken: { type: String, default: '', trim: true, maxlength: 120 },
    },
    dailyReminder: {
      enabled: { type: Boolean, default: true },
      maxShowsPerDay: { type: Number, default: 2, min: 1, max: 6 },
      instagramHandle: { type: String, default: '@ruta.quilla', trim: true, maxlength: 60 },
      instagramUrl: { type: String, default: 'https://www.instagram.com/ruta.quilla/', trim: true, maxlength: 220 },
      title: { type: String, default: '¡Gracias por moverte con RutaQuilla!', trim: true, maxlength: 90 },
      message: {
        type: String,
        default: 'RutaQuilla es gratis e independiente para toda Barranquilla. Apóyanos si puedes para mantener los servidores 24/7 y seguir mejorando tus rutas.',
        trim: true,
        maxlength: 320,
      },
      donationCtaLabel: { type: String, default: 'Apoyar con una donación', trim: true, maxlength: 50 },
      instagramCtaLabel: { type: String, default: 'Seguir en Instagram', trim: true, maxlength: 50 },
    },
    socialLinks: {
      dailyPopupEnabled: { type: Boolean, default: true },
      instagramHandle: { type: String, default: '@ruta.quilla', trim: true, maxlength: 60 },
      instagramUrl: { type: String, default: 'https://www.instagram.com/ruta.quilla/', trim: true, maxlength: 220 },
      tiktokHandle: { type: String, default: '@rutaquilla', trim: true, maxlength: 60 },
      tiktokUrl: { type: String, default: 'https://www.tiktok.com/@rutaquilla', trim: true, maxlength: 220 },
      facebookName: { type: String, default: 'Ruta Quilla', trim: true, maxlength: 80 },
      facebookUrl: { type: String, default: 'https://www.facebook.com/profile.php?id=61596726377711', trim: true, maxlength: 240 },
    },
    marketing: {
      enabled: { type: Boolean, default: true },
      publishHourColombia: { type: Number, default: 10, min: 0, max: 23 },
      publicBaseUrl: {
        type: String,
        default: 'https://ruta-quilla2.onrender.com',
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
  versionName: '2.12.0',
  androidVersionCode: 47,
  title: 'RutaQuilla 2.12.0 · Tus datos, licencias y más transparencia',
  summary: 'Actualizamos nuestras políticas de privacidad, términos y cookies, estrenamos una sección de licencias y añadimos herramientas para descargar o eliminar tus datos desde tu cuenta.',
  downloadUrl: 'https://app.rutaquilla.me/downloads/RutaQuilla-2.12.0.apk',
  publishedAt: '2027-01-02',
  highlights: [
    {
      category: 'Privacidad',
      text: 'Descarga una copia de tus datos personales en formato JSON desde Mi perfil → Cuenta, cuando quieras y en cualquier plataforma.',
    },
    {
      category: 'Cuenta',
      text: 'Al eliminar tu cuenta se anonimizan tus comentarios, votos, reportes y aportes, y se borra tu foto de perfil para proteger tu privacidad.',
    },
    {
      category: 'Legal',
      text: 'Políticas de privacidad, términos y cookies actualizadas al 2 de enero de 2027, con información más clara sobre proveedores, retención y Quilla-Pass.',
    },
    {
      category: 'Licencias',
      text: 'Nueva sección de Licencias dentro de la app y en la web con los componentes open source, sus licencias y atribuciones.',
    },
  ],
};

const ALLOWED_APK_HOSTS = new Set(['rutaquilla.me', 'www.rutaquilla.me', 'app.rutaquilla.me', 'github.com']);

function sanitizeApkDownloadUrl(rawUrl) {
  const candidate = String(rawUrl || '').trim();
  if (!candidate) return DEFAULT_APP_RELEASE.downloadUrl;
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();
    if (
      parsed.protocol === 'https:' &&
      ALLOWED_APK_HOSTS.has(host) &&
      pathname.endsWith('.apk')
    ) {
      if (host !== 'github.com' || pathname.startsWith('/chopin-ops1/ruta-quilla/releases/')) {
        return parsed.toString().slice(0, 240);
      }
    }
  } catch {
    // URL inválida
  }
  return DEFAULT_APP_RELEASE.downloadUrl;
}

function sanitizeZapierWebhookUrl(rawUrl) {
  const candidate = String(rawUrl || '').trim();
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === 'hooks.zapier.com' &&
      parsed.pathname.startsWith('/hooks/')
    ) {
      return parsed.toString().slice(0, 300);
    }
  } catch {
    // URL inválida
  }
  return '';
}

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
    downloadUrl: sanitizeApkDownloadUrl(raw.downloadUrl),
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
  const rawCurrent = Number(d.goalCurrent);
  const rawTarget = Number(d.goalTarget);
  const safeCurrent = Number.isFinite(rawCurrent) ? Math.max(0, Math.min(100000000, Math.round(rawCurrent * 100) / 100)) : 0;
  const safeTarget = Number.isFinite(rawTarget) ? Math.max(1, Math.min(100000000, Math.round(rawTarget * 100) / 100)) : 50;
  const safeCurrency = ['USD', 'COP'].includes(String(d.goalCurrency || '').toUpperCase())
    ? String(d.goalCurrency).toUpperCase()
    : 'USD';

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
    llaveBreB: String(d.llaveBreB || '').trim().slice(0, 80),
    accountHolder: String(d.accountHolder || '').trim().slice(0, 80),
    goalEnabled: d.goalEnabled !== false,
    goalTitle: String(d.goalTitle || 'Meta Ko-fi · Servidores y dominio').trim().slice(0, 90) || 'Meta Ko-fi · Servidores y dominio',
    goalDescription:
      String(
        d.goalDescription ||
          'Ayúdanos a cubrir el alojamiento del servidor, el dominio rutaquilla.me, las bases de datos y las nuevas funciones de la web y app Android para toda Barranquilla.'
      )
        .trim()
        .slice(0, 260),
    goalCurrent: safeCurrent,
    goalTarget: safeTarget,
    goalCurrency: safeCurrency,
    kofiWebhookToken: String(d.kofiWebhookToken || '').trim().slice(0, 120),
  };
}

const DEFAULT_SOCIAL_LINKS = {
  dailyPopupEnabled: true,
  instagramHandle: '@ruta.quilla',
  instagramUrl: 'https://www.instagram.com/ruta.quilla/',
  tiktokHandle: '@rutaquilla',
  tiktokUrl: 'https://www.tiktok.com/@rutaquilla',
  facebookName: 'Ruta Quilla',
  facebookUrl: 'https://www.facebook.com/profile.php?id=61596726377711',
};

function normalizeSocialLinks(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const rawIgUrl = String(s.instagramUrl || DEFAULT_SOCIAL_LINKS.instagramUrl).trim().slice(0, 220);
  const rawTtUrl = String(s.tiktokUrl || DEFAULT_SOCIAL_LINKS.tiktokUrl).trim().slice(0, 220);
  const rawFbUrl = String(s.facebookUrl || DEFAULT_SOCIAL_LINKS.facebookUrl).trim().slice(0, 240);
  const rawIgHandle = String(s.instagramHandle || DEFAULT_SOCIAL_LINKS.instagramHandle).trim().slice(0, 60) || DEFAULT_SOCIAL_LINKS.instagramHandle;
  const rawTtHandle = String(s.tiktokHandle || DEFAULT_SOCIAL_LINKS.tiktokHandle).trim().slice(0, 60) || DEFAULT_SOCIAL_LINKS.tiktokHandle;
  const rawFbName = String(s.facebookName || DEFAULT_SOCIAL_LINKS.facebookName).trim().slice(0, 80) || DEFAULT_SOCIAL_LINKS.facebookName;
  return {
    dailyPopupEnabled: s.dailyPopupEnabled !== false,
    instagramHandle: rawIgHandle.startsWith('@') ? rawIgHandle : `@${rawIgHandle}`,
    instagramUrl: /^https:\/\//i.test(rawIgUrl) ? rawIgUrl : DEFAULT_SOCIAL_LINKS.instagramUrl,
    tiktokHandle: rawTtHandle.startsWith('@') ? rawTtHandle : `@${rawTtHandle}`,
    tiktokUrl: /^https:\/\//i.test(rawTtUrl) ? rawTtUrl : DEFAULT_SOCIAL_LINKS.tiktokUrl,
    facebookName: rawFbName,
    facebookUrl: /^https:\/\//i.test(rawFbUrl) ? rawFbUrl : DEFAULT_SOCIAL_LINKS.facebookUrl,
  };
}

function normalizeDailyReminder(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const rawUrl = String(r.instagramUrl || DEFAULT_SOCIAL_LINKS.instagramUrl).trim().slice(0, 220);
  const safeUrl = /^https:\/\//i.test(rawUrl) ? rawUrl : DEFAULT_SOCIAL_LINKS.instagramUrl;
  const rawHandle = String(r.instagramHandle || DEFAULT_SOCIAL_LINKS.instagramHandle).trim().slice(0, 60) || DEFAULT_SOCIAL_LINKS.instagramHandle;
  const rawShows = Number(r.maxShowsPerDay);
  const safeShows = Number.isFinite(rawShows) ? Math.max(1, Math.min(6, Math.round(rawShows))) : 2;
  return {
    enabled: r.enabled !== false,
    maxShowsPerDay: safeShows,
    instagramHandle: rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`,
    instagramUrl: safeUrl,
    title: String(r.title || '¡Gracias por moverte con RutaQuilla!').trim().slice(0, 90) || '¡Gracias por moverte con RutaQuilla!',
    message:
      String(
        r.message ||
          'RutaQuilla es gratis e independiente para toda Barranquilla. Apóyanos si puedes para mantener los servidores 24/7 y seguir mejorando tus rutas.'
      )
        .trim()
        .slice(0, 320),
    donationCtaLabel: String(r.donationCtaLabel || 'Apoyar con una donación').trim().slice(0, 50) || 'Apoyar con una donación',
    instagramCtaLabel: String(r.instagramCtaLabel || 'Seguir en Instagram').trim().slice(0, 50) || 'Seguir en Instagram',
  };
}

function normalizeMarketing(raw, existingSecret = '') {
  const m = raw && typeof raw === 'object' ? raw : {};
  const rawBase = String(m.publicBaseUrl || 'https://ruta-quilla2.onrender.com').trim().replace(/\/+$/, '').slice(0, 220);
  const safeBase = /^https?:\/\//i.test(rawBase) ? rawBase : 'https://ruta-quilla2.onrender.com';
  const safeHook = sanitizeZapierWebhookUrl(m.zapierWebhookUrl);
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
    socialLinks: normalizeSocialLinks(doc?.socialLinks),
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
      downloadUrl: sanitizeApkDownloadUrl(ar.downloadUrl),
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

  if (patch.socialLinks && typeof patch.socialLinks === 'object') {
    safeSet.socialLinks = normalizeSocialLinks(patch.socialLinks);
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
  normalizeSocialLinks,
  sanitizeApkDownloadUrl,
  sanitizeZapierWebhookUrl,
};

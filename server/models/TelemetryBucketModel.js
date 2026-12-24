/**
 * ============================================
 * RutaQuilla - Modelo de Telemetría Persistente
 * ============================================
 *
 * Almacena cubetas horarias agregadas (1 documento por hora UTC)
 * para métricas del sistema, rendimiento, cobertura de rutas y embudo.
 * Incluye TTL automático de 45 días para cuidar la cuota de Atlas.
 */

const mongoose = require('mongoose');

const telemetryBucketSchema = new mongoose.Schema(
  {
    hourKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    bucketDate: {
      type: Date,
      required: true,
      expires: 60 * 60 * 24 * 45, // 45 días de retención automática
    },
    requests: { type: Number, default: 0, min: 0 },
    status2xx: { type: Number, default: 0, min: 0 },
    status3xx: { type: Number, default: 0, min: 0 },
    status4xx: { type: Number, default: 0, min: 0 },
    status5xx: { type: Number, default: 0, min: 0 },
    rateLimited: { type: Number, default: 0, min: 0 },
    slowRequests: { type: Number, default: 0, min: 0 },
    totalLatencyMs: { type: Number, default: 0, min: 0 },
    maxLatencyMs: { type: Number, default: 0, min: 0 },
    platforms: {
      web: { type: Number, default: 0, min: 0 },
      webDesktop: { type: Number, default: 0, min: 0 },
      webMobile: { type: Number, default: 0, min: 0 },
      android: { type: Number, default: 0, min: 0 },
      other: { type: Number, default: 0, min: 0 },
    },
    uniqueVisitors: { type: Number, default: 0, min: 0 },
    navigation: {
      searches: { type: Number, default: 0, min: 0 },
      covered: { type: Number, default: 0, min: 0 },
      uncovered: { type: Number, default: 0, min: 0 },
    },
    funnel: {
      donationClicks: { type: Number, default: 0, min: 0 },
      instagramClicks: { type: Number, default: 0, min: 0 },
      tiktokClicks: { type: Number, default: 0, min: 0 },
      facebookClicks: { type: Number, default: 0, min: 0 },
      apkDownloads: { type: Number, default: 0, min: 0 },
    },
    endpoints: {
      type: Map,
      of: Number,
      default: {},
    },
    topRoutes: {
      type: Map,
      of: Number,
      default: {},
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

telemetryBucketSchema.index({ bucketDate: -1 });

module.exports = mongoose.models.TelemetryBucket || mongoose.model('TelemetryBucket', telemetryBucketSchema);

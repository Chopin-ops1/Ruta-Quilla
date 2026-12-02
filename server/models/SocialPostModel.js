/**
 * ============================================
 * RutaQuilla - Modelo de Contenido Social (IG)
 * ============================================
 *
 * Cola programada y bitácora de publicaciones diarias para Instagram (@ruta.quilla):
 * - Posts individuales (1080x1350)
 * - Carruseles multi-lámina (1080x1350)
 * - Historias verticales (1080x1920)
 * - Reels / Videos naturales (guion + portada + mediaUrl MP4)
 */

const mongoose = require('mongoose');

const slideSchema = new mongoose.Schema(
  {
    badge: { type: String, default: 'RUTAQUILLA', trim: true, maxlength: 40 },
    headline: { type: String, default: '', trim: true, maxlength: 140 },
    subheadline: { type: String, default: '', trim: true, maxlength: 220 },
    accentColor: { type: String, default: '#FFC21A', trim: true, maxlength: 20 },
    routeCode: { type: String, default: '', trim: true, maxlength: 30 },
    routeName: { type: String, default: '', trim: true, maxlength: 100 },
    operator: { type: String, default: '', trim: true, maxlength: 80 },
    origin: { type: String, default: '', trim: true, maxlength: 100 },
    destination: { type: String, default: '', trim: true, maxlength: 100 },
    fareLabel: { type: String, default: '', trim: true, maxlength: 60 },
    highlights: { type: [String], default: [] },
    coords: { type: [[Number]], default: [] },
    cta: { type: String, default: 'rutaquilla.me · @ruta.quilla', trim: true, maxlength: 80 },
  },
  { _id: false }
);

const socialPostSchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: ['post', 'carousel', 'story', 'reel'],
      default: 'post',
      index: true,
    },
    template: {
      type: String,
      enum: ['route_spotlight', 'how_to_get', 'fare_tip', 'risk_alert', 'app_promo', 'custom_video'],
      default: 'route_spotlight',
    },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'published', 'failed'],
      default: 'scheduled',
      index: true,
    },
    scheduledFor: {
      type: Date,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    caption: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2200,
    },
    hashtags: {
      type: [String],
      default: [],
    },
    slides: {
      type: [slideSchema],
      default: [],
    },
    mediaUrl: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    videoScript: {
      hook: { type: String, default: '', trim: true, maxlength: 220 },
      scenes: { type: [String], default: [] },
      cta: { type: String, default: '', trim: true, maxlength: 180 },
      durationSec: { type: Number, default: 15, min: 5, max: 90 },
    },
    routeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Route',
      default: null,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    publishedVia: {
      type: String,
      enum: ['', 'zapier', 'meta_api', 'manual'],
      default: '',
    },
    externalPostId: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    lastError: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
  },
  { timestamps: true }
);

socialPostSchema.index({ status: 1, scheduledFor: 1 });

module.exports = mongoose.models.SocialPost || mongoose.model('SocialPost', socialPostSchema);

/**
 * ============================================
 * RutaQuilla - Modelo de Donaciones y Aportes
 * ============================================
 *
 * Registra aportes provenientes de:
 * - Ko-fi webhook automático (verificado por verification_token)
 * - Avisos de transferencia reportados por usuarios (Bre-B / Nequi / Daviplata)
 */

const mongoose = require('mongoose');

const donationSchema = new mongoose.Schema(
  {
    channel: {
      type: String,
      enum: ['kofi', 'breb', 'nequi', 'daviplata'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'pending_match', 'auto_approved', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      enum: ['COP', 'USD'],
      default: 'COP',
    },
    donorName: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100,
    },
    donorEmail: {
      type: String,
      default: '',
      trim: true,
      lowercase: true,
      maxlength: 140,
    },
    reference: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    message: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    kofiTransactionId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    userEmail: {
      type: String,
      default: '',
      trim: true,
      lowercase: true,
      maxlength: 140,
    },
    userName: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100,
    },
    matchedBy: {
      type: String,
      enum: ['auth_session', 'email_exact', 'message_email', 'admin_manual', 'none'],
      default: 'none',
    },
    goalIncremented: {
      type: Boolean,
      default: false,
    },
    reviewedBy: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewNote: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    legalConsent: {
      termsAccepted: { type: Boolean, default: false },
      privacyAccepted: { type: Boolean, default: false },
      version: { type: String, default: '', trim: true, maxlength: 24 },
      acceptedAt: { type: Date, default: null },
      ip: { type: String, default: '', trim: true, maxlength: 80 },
      surface: { type: String, default: '', trim: true, maxlength: 24 },
    },
  },
  {
    timestamps: true,
  }
);

donationSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Donation', donationSchema);

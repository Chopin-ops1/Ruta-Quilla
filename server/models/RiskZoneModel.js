/**
 * ============================================
 * RutaQuilla - Modelo de Zonas de Riesgo
 * ============================================
 *
 * Permite registrar y visualizar zonas de precaución o riesgo
 * en Barranquilla y su área metropolitana (arroyos/inundación,
 * inseguridad, riesgo vial, obras/cierres).
 */

const mongoose = require('mongoose');

const RISK_CATEGORIES = ['inundacion', 'inseguridad', 'vial', 'obra', 'otro'];
const RISK_SEVERITIES = ['bajo', 'medio', 'alto'];

const riskZoneSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'El nombre o sector de la zona es obligatorio'],
      trim: true,
      minlength: [3, 'El nombre debe tener al menos 3 caracteres'],
      maxlength: [90, 'El nombre no puede exceder 90 caracteres'],
    },
    category: {
      type: String,
      enum: RISK_CATEGORIES,
      default: 'inundacion',
    },
    severity: {
      type: String,
      enum: RISK_SEVERITIES,
      default: 'medio',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [260, 'La descripción no puede exceder 260 caracteres'],
      default: '',
    },
    scheduleNote: {
      type: String,
      trim: true,
      maxlength: [100, 'La nota de horario no puede exceder 100 caracteres'],
      default: '',
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        required: [true, 'Las coordenadas de la zona son obligatorias'],
      },
    },
    radiusMeters: {
      type: Number,
      default: 180,
      min: 50,
      max: 1500,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
    verified: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdByName: {
      type: String,
      trim: true,
      default: 'Pasajero',
    },
  },
  { timestamps: true }
);

riskZoneSchema.index({ location: '2dsphere' });
riskZoneSchema.index({ active: 1, createdAt: -1 });

riskZoneSchema.statics.CATEGORIES = RISK_CATEGORIES;
riskZoneSchema.statics.SEVERITIES = RISK_SEVERITIES;

module.exports = mongoose.models.RiskZone || mongoose.model('RiskZone', riskZoneSchema);

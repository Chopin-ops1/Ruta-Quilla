/**
 * RutaQuilla - Router de Mapas
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const {
  getAndroidOfflinePack,
  getSponsoredLocations,
  geocodePlaces,
  reverseGeocodePoint,
  getMapPOIs,
  getTransmetroStops,
  getRoadSafetyLayer,
  getPublicConfig,
  getRiskZones,
  createRiskZone,
  trackPublicTelemetryEvent,
  recordPresenceHeartbeat,
  synthesizeSpeech,
} = require('../controllers/mapController');
const { verifyToken, requirePremium } = require('../middleware/authMiddleware');

const telemetryEventLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { success: false, message: 'Límite de eventos alcanzado.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const heartbeatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: { success: false, message: 'Demasiados pulsos de presencia.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const riskZoneCreateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  message: {
    success: false,
    message: 'Has registrado varias zonas recientemente. Intenta en unos minutos.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const ttsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  message: {
    success: false,
    message: 'Demasiadas solicitudes de voz. Intenta en unos momentos.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// GET /api/maps/public-config - Configuración pública en vivo + formToken anti-bot
router.get('/public-config', getPublicConfig);

// GET /api/maps/geocode?q=... - Búsqueda y autocompletado geocodificado (público, con caché)
router.get('/geocode', geocodePlaces);

// GET /api/maps/reverse?lat=...&lng=... - Geocodificación inversa (público, con caché)
router.get('/reverse', reverseGeocodePoint);

// GET /api/maps/pois?south=...&west=...&north=...&east=... - POIs OSM en vivo con caché
router.get('/pois', getMapPOIs);

// GET /api/maps/transmetro-stops - Paraderos oficiales Transmetro (datos.gov.co)
router.get('/transmetro-stops', getTransmetroStops);

// GET /api/maps/road-safety - Capa opcional de seguridad vial (datos.gov.co)
router.get('/road-safety', getRoadSafetyLayer);

// GET /api/maps/risk-zones - Zonas de riesgo activas en Barranquilla
router.get('/risk-zones', getRiskZones);

// POST /api/maps/risk-zones - Agregar nueva zona de riesgo (usuario autenticado)
router.post('/risk-zones', verifyToken, riskZoneCreateLimiter, createRiskZone);

// GET /api/maps/download - Descarga directa de GeoJSON/JSON deshabilitada
router.get('/download', (_req, res) => {
  res.status(410).json({
    success: false,
    message: 'La descarga directa de rutas en formato JSON fue deshabilitada.',
  });
});

// GET /api/maps/offline-pack - Paquete privado offline exclusivo para Android (IndexedDB)
router.get('/offline-pack', verifyToken, requirePremium, getAndroidOfflinePack);

// GET /api/maps/sponsored - Ubicaciones patrocinadas (público)
router.get('/sponsored', getSponsoredLocations);

// POST /api/maps/telemetry-event - Evento anónimo de embudo (donación, Instagram, APK)
router.post('/telemetry-event', telemetryEventLimiter, trackPublicTelemetryEvent);

// POST /api/maps/heartbeat - Pulso ligero de presencia en vivo
router.post('/heartbeat', heartbeatLimiter, recordPresenceHeartbeat);

// GET /api/maps/tts?text=... - Voz neuronal colombiana para navegación
router.get('/tts', ttsLimiter, synthesizeSpeech);

module.exports = router;

/**
 * RutaQuilla - Router de Rutas de Transporte
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const {
  captureRoute, getNearbyRoutes, getAllRoutes, getRouteAudit,
  getRouteById, navigateRoute, createRoute, updateRoute,
  toggleRouteActive, deleteRoute, deleteAllRoutes,
} = require('../controllers/routeController');
const { verifyToken, requireAdmin, optionalAuth } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/security');
const { routeHarvestingGuard } = require('../middleware/antiScraping');

const navigateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 180 : 500,
  message: {
    success: false,
    message: 'Has realizado muchas consultas de ruta seguidas. Espera un momento e intenta de nuevo.',
    code: 'NAVIGATE_RATE_LIMIT',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const adminRouteWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 80,
  message: {
    success: false,
    message: 'Límite de cambios administrativos alcanzado. Espera unos minutos.',
    code: 'ADMIN_RATE_LIMIT',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const catalogLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 35 : 300,
  skip: (req) => req.user?.role === 'admin',
  message: {
    success: false,
    message: 'Demasiadas consultas al catálogo de rutas. Intenta más tarde.',
    code: 'CATALOG_RATE_LIMIT',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const routeDetailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 35 : 300,
  skip: (req) => req.user?.role === 'admin',
  message: {
    success: false,
    message: 'Demasiadas consultas de detalle de rutas. Intenta más tarde.',
    code: 'ROUTE_DETAIL_RATE_LIMIT',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// ---- Public endpoints ----

// GET /api/routes - Listar todas las rutas (público)
router.get('/', optionalAuth, catalogLimiter, getAllRoutes);

// GET /api/routes/auditoria - Auditoría de rutas (solo admin)
router.get('/auditoria', verifyToken, requireAdmin, getRouteAudit);

// GET /api/routes/nearby - Búsqueda radial geoespacial (público)
router.get('/nearby', optionalAuth, catalogLimiter, getNearbyRoutes);

// POST /api/routes/navigate - Buscar ruta entre dos puntos (público)
router.post('/navigate', navigateLimiter, navigateRoute);

// POST /api/routes/capture - Capturar nueva ruta GPS (requiere autenticación)
router.post('/capture', verifyToken, captureRoute);

// ---- Admin endpoints (requieren token + rol admin) ----

// POST /api/routes/admin/create - Crear ruta oficial
router.post('/admin/create', adminRouteWriteLimiter, verifyToken, requireAdmin, createRoute);

// DELETE /api/routes/admin/all - Eliminar TODAS las rutas
router.delete('/admin/all', adminRouteWriteLimiter, verifyToken, requireAdmin, deleteAllRoutes);

// PATCH /api/routes/:id/toggle-active - Pausar o reactivar ruta rápidamente
router.patch('/:id/toggle-active', adminRouteWriteLimiter, validateObjectId, verifyToken, requireAdmin, toggleRouteActive);

// PUT /api/routes/:id - Actualizar ruta
router.put('/:id', adminRouteWriteLimiter, validateObjectId, verifyToken, requireAdmin, updateRoute);

// DELETE /api/routes/:id - Eliminar una ruta
router.delete('/:id', adminRouteWriteLimiter, validateObjectId, verifyToken, requireAdmin, deleteRoute);

// GET /api/routes/:id - Detalle de una ruta (público)
router.get('/:id', validateObjectId, optionalAuth, routeDetailLimiter, routeHarvestingGuard, getRouteById);

module.exports = router;

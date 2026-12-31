/**
 * ============================================
 * RutaQuilla - Route Comment Routes
 * ============================================
 */

const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const {
  getCounts,
  listByRoute,
  createComment,
  addReply,
  toggleUpvote,
  reportComment,
  deleteComment,
  deleteReply,
  togglePin,
  adminListModeration,
  adminUpdateStatus,
} = require('../controllers/routeCommentController');
const { verifyToken, optionalAuth, requireAdmin } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/security');

const routeCommentWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 15 : 60,
  message: {
    success: false,
    code: 'ROUTE_COMMENT_RATE_LIMIT',
    message: 'Has comentado muy seguido. Espera unos minutos antes de continuar.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rutas estáticas primero para evitar conflictos con parámetros
router.get('/counts', getCounts);
router.get('/admin/moderation', verifyToken, requireAdmin, adminListModeration);
router.patch('/admin/:commentId/status', validateObjectId, verifyToken, requireAdmin, adminUpdateStatus);

// Rutas por routeId
router.get('/route/:routeId', validateObjectId, optionalAuth, listByRoute);
router.post('/route/:routeId', validateObjectId, verifyToken, routeCommentWriteLimiter, createComment);

// Rutas por commentId / replyId
router.post('/:commentId/reply', validateObjectId, verifyToken, routeCommentWriteLimiter, addReply);
router.delete('/:commentId/reply/:replyId', validateObjectId, verifyToken, deleteReply);
router.post('/:commentId/upvote', validateObjectId, verifyToken, toggleUpvote);
router.post('/:commentId/report', validateObjectId, verifyToken, reportComment);
router.patch('/:commentId/pin', validateObjectId, verifyToken, requireAdmin, togglePin);
router.delete('/:commentId', validateObjectId, verifyToken, deleteComment);

module.exports = router;

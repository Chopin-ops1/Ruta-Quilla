/**
 * RutaQuilla - Community Routes
 * 
 * Rutas del sistema comunitario Quilla XP.
 * El leaderboard, feed y perfiles públicos no requieren auth.
 * El perfil propio requiere autenticación.
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const {
  getLeaderboard,
  getMyProfile,
  getLevelsInfo,
  getPublicProfile,
  getActivityFeed,
  listForumPosts,
  getForumPost,
  createForumPost,
  broadcastForumPost,
  replyForumPost,
  toggleForumUpvote,
  toggleReplyUpvote,
  toggleVerifiedReply,
  toggleForumResolved,
  toggleForumPinned,
  deleteForumPost,
  deleteForumReply,
} = require('../controllers/communityController');
const { verifyToken, optionalAuth, requireAdmin } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/security');

const forumWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 25 : 100,
  message: {
    success: false,
    code: 'FORUM_RATE_LIMIT',
    message: 'Has publicado muy seguido. Espera unos minutos antes de continuar.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Públicos — no requieren token
router.get('/leaderboard', getLeaderboard);
router.get('/levels', getLevelsInfo);
router.get('/feed', getActivityFeed);
router.get('/user/:id', validateObjectId, getPublicProfile);

// Foro comunitario (lectura abierta con estado opcional de voto; escritura autenticada)
router.get('/forum', optionalAuth, listForumPosts);
router.get('/forum/:id', validateObjectId, optionalAuth, getForumPost);
router.post('/forum', verifyToken, forumWriteLimiter, createForumPost);
router.post('/forum/:id/broadcast', validateObjectId, verifyToken, requireAdmin, broadcastForumPost);
router.post('/forum/:id/reply', validateObjectId, verifyToken, forumWriteLimiter, replyForumPost);
router.post('/forum/:id/reply/:replyId/upvote', validateObjectId, verifyToken, toggleReplyUpvote);
router.patch('/forum/:id/reply/:replyId/verify', validateObjectId, verifyToken, toggleVerifiedReply);
router.post('/forum/:id/upvote', validateObjectId, verifyToken, toggleForumUpvote);
router.patch('/forum/:id/resolve', validateObjectId, verifyToken, toggleForumResolved);
router.patch('/forum/:id/pin', validateObjectId, verifyToken, requireAdmin, toggleForumPinned);
router.delete('/forum/:id', validateObjectId, verifyToken, deleteForumPost);
router.delete('/forum/:id/reply/:replyId', validateObjectId, verifyToken, deleteForumReply);

// Privado — requiere token JWT
router.get('/me', verifyToken, getMyProfile);

module.exports = router;

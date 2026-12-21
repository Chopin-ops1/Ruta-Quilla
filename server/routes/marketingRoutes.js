/**
 * RutaQuilla - Marketing & Instagram Automation Routes
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const {
  getPostSlideMedia,
  getPostReelVideo,
  getZapierNextDue,
  markZapierPublished,
  listMarketingPosts,
  generateWeekPosts,
  createMarketingPost,
  updateMarketingPost,
  deleteMarketingPost,
  publishMarketingPostNow,
  updateMarketingConfig,
  getKofiReleaseKit,
  getKofiReleaseBanner,
  getKofiReleaseGif,
  getKofiReleaseMp4,
} = require('../controllers/marketingController');
const { verifyToken, requireAdmin } = require('../middleware/authMiddleware');
const { validateObjectId, noStoreHeaders } = require('../middleware/security');

const marketingMediaLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { success: false, message: 'Límite de generación multimedia alcanzado. Intenta más tarde.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const zapierFeedLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 45,
  message: { success: false, message: 'Límite de consultas de feed alcanzado.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Público: video MP4 automático para Reels e imagen JPEG renderizada del slide
router.get('/media/:id/video.mp4', marketingMediaLimiter, validateObjectId, getPostReelVideo);
router.get('/media/:id/:slideIdx.jpg', marketingMediaLimiter, validateObjectId, getPostSlideMedia);

// Público: piezas visuales editoriales de la versión vigente para Ko-fi
router.get('/kofi-release/banner.png', marketingMediaLimiter, getKofiReleaseBanner);
router.get('/kofi-release/animation.gif', marketingMediaLimiter, getKofiReleaseGif);
router.get('/kofi-release/animation.mp4', marketingMediaLimiter, getKofiReleaseMp4);

// Pull endpoint protegido por zapierFeedSecret (para Zapier Schedule / Webhooks)
router.get('/zapier/next-due', zapierFeedLimiter, noStoreHeaders, getZapierNextDue);
router.post('/zapier/mark-published', zapierFeedLimiter, noStoreHeaders, markZapierPublished);

// Rutas exclusivas de Admin
router.use(verifyToken, requireAdmin, noStoreHeaders);

router.get('/posts', listMarketingPosts);
router.get('/kofi-release', getKofiReleaseKit);
router.post('/generate-week', generateWeekPosts);
router.post('/posts', createMarketingPost);
router.patch('/posts/:id', validateObjectId, updateMarketingPost);
router.delete('/posts/:id', validateObjectId, deleteMarketingPost);
router.post('/posts/:id/publish-now', validateObjectId, publishMarketingPostNow);
router.put('/config', updateMarketingConfig);

module.exports = router;

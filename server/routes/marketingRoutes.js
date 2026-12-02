/**
 * RutaQuilla - Marketing & Instagram Automation Routes
 */
const express = require('express');
const router = express.Router();
const {
  getPostSlideMedia,
  getZapierNextDue,
  markZapierPublished,
  listMarketingPosts,
  generateWeekPosts,
  createMarketingPost,
  updateMarketingPost,
  deleteMarketingPost,
  publishMarketingPostNow,
  updateMarketingConfig,
} = require('../controllers/marketingController');
const { verifyToken, requireAdmin } = require('../middleware/authMiddleware');
const { validateObjectId, noStoreHeaders } = require('../middleware/security');

// Público: imagen JPEG renderizada del slide (usado por Zapier / Meta API / vista previa)
router.get('/media/:id/:slideIdx.jpg', validateObjectId, getPostSlideMedia);

// Pull endpoint protegido por zapierFeedSecret (para Zapier Schedule / Webhooks)
router.get('/zapier/next-due', noStoreHeaders, getZapierNextDue);
router.post('/zapier/mark-published', noStoreHeaders, markZapierPublished);

// Rutas exclusivas de Admin
router.use(verifyToken, requireAdmin, noStoreHeaders);

router.get('/posts', listMarketingPosts);
router.post('/generate-week', generateWeekPosts);
router.post('/posts', createMarketingPost);
router.patch('/posts/:id', validateObjectId, updateMarketingPost);
router.delete('/posts/:id', validateObjectId, deleteMarketingPost);
router.post('/posts/:id/publish-now', validateObjectId, publishMarketingPostNow);
router.put('/config', updateMarketingConfig);

module.exports = router;

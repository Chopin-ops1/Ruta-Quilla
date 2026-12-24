const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { optionalAuth } = require('../middleware/authMiddleware');
const {
  handleKofiWebhook,
  submitDonationClaim,
} = require('../controllers/donationController');

const kofiWebhookLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: {
    success: false,
    message: 'Demasiadas solicitudes al webhook de Ko-fi. Intenta más tarde.',
    code: 'KOFI_WEBHOOK_RATE_LIMIT',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post('/kofi-webhook', kofiWebhookLimiter, handleKofiWebhook);
router.post('/claim', optionalAuth, submitDonationClaim);

module.exports = router;

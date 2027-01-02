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

const donationClaimLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 10 : 40,
  message: {
    success: false,
    message: 'Has enviado muchos avisos de aporte recientemente. Intenta más tarde.',
    code: 'DONATION_CLAIM_RATE_LIMIT',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post('/kofi-webhook', kofiWebhookLimiter, handleKofiWebhook);
router.post('/claim', donationClaimLimiter, optionalAuth, submitDonationClaim);

module.exports = router;

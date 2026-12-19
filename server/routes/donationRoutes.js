const express = require('express');
const router = express.Router();
const { optionalAuth } = require('../middleware/authMiddleware');
const {
  handleKofiWebhook,
  submitDonationClaim,
} = require('../controllers/donationController');

router.post('/kofi-webhook', handleKofiWebhook);
router.post('/claim', optionalAuth, submitDonationClaim);

module.exports = router;

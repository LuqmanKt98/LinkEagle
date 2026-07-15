const express = require('express');
const {
  getOverview,
  getLinkAnalytics,
  getCampaignAnalytics,
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/overview', getOverview);
router.get('/link/:id', getLinkAnalytics);
router.get('/campaign/:id', getCampaignAnalytics);

module.exports = router;

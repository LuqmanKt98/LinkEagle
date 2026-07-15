const express = require('express');
const authRoutes = require('./authRoutes');
const linkRoutes = require('./linkRoutes');
const campaignRoutes = require('./campaignRoutes');
const analyticsRoutes = require('./analyticsRoutes');
const { recordConversion } = require('../controllers/trackingController');

const router = express.Router();

// Health check.
router.get('/health', (_req, res) => res.json({ status: 'ok', service: 'linkeagle-api' }));

router.use('/auth', authRoutes);
router.use('/links', linkRoutes);
router.use('/campaigns', campaignRoutes);
router.use('/analytics', analyticsRoutes);

// Public conversion endpoint: GET /api/convert/:code (also supports pixel mode).
router.get('/convert/:code', recordConversion);

module.exports = router;

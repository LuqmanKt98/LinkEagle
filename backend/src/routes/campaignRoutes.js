const express = require('express');
const {
  listCampaigns,
  createCampaign,
  getCampaign,
  updateCampaign,
  deleteCampaign,
} = require('../controllers/campaignController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.route('/').get(listCampaigns).post(createCampaign);
router.route('/:id').get(getCampaign).put(updateCampaign).delete(deleteCampaign);

module.exports = router;

const express = require('express');
const {
  listLinks,
  getLink,
  createLink,
  updateLink,
  deleteLink,
} = require('../controllers/linkController');
const { protect } = require('../middleware/auth');

const router = express.Router();

// All link routes require authentication and are scoped to the current user.
router.use(protect);

router.route('/').get(listLinks).post(createLink);
router.route('/:id').get(getLink).put(updateLink).delete(deleteLink);

module.exports = router;

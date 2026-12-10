const express = require('express');
const router = express.Router();
const { getHistory } = require('../controllers/historyController');
const { protect, authorize } = require('../middleware/auth');

// All history routes require authentication
router.use(protect);

// GET /api/history - View finalized change history (Admin, Editor, Viewer)
router.route('/')
  .get(authorize('admin', 'editor', 'viewer'), getHistory);

module.exports = router;

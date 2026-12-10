const express = require('express');
const router = express.Router();
const { getDashboardStats } = require('../controllers/dashboardController');
const { protect, authorize } = require('../middleware/auth');

// All dashboard routes require authentication
router.use(protect);

// GET /api/dashboard/stats - View overview statistics (Admin, Editor, Viewer)
router.route('/stats')
  .get(authorize('admin', 'editor', 'viewer'), getDashboardStats);

module.exports = router;

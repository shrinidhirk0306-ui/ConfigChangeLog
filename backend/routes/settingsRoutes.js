const express = require('express');
const router = express.Router();
const {
  getSettings,
  getSettingById,
  createSetting,
} = require('../controllers/settingsController');
const validateObjectId = require('../middleware/validateObjectId');
const { protect, authorize } = require('../middleware/auth');

// All setting routes require authentication
router.use(protect);

// GET /api/settings - View all settings (Admin, Editor, Viewer)
// POST /api/settings - Create a setting (Admin ONLY)
router.route('/')
  .get(authorize('admin', 'editor', 'viewer'), getSettings)
  .post(authorize('admin'), createSetting);

// GET /api/settings/:id - View one setting (Admin, Editor, Viewer)
router.route('/:id')
  .get(validateObjectId('id'), authorize('admin', 'editor', 'viewer'), getSettingById);

module.exports = router;

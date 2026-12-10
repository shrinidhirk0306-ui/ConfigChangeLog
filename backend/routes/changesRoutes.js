const express = require('express');
const router = express.Router();
const {
  getChanges,
  getChangeById,
  createChange,
  approveChange,
  rejectChange,
} = require('../controllers/changesController');
const validateObjectId = require('../middleware/validateObjectId');
const { protect, authorize } = require('../middleware/auth');

// All change routes require authentication
router.use(protect);

// GET /api/changes - View all change requests (Admin, Editor)
// POST /api/changes - Propose a change (Admin, Editor)
router.route('/')
  .get(authorize('admin', 'editor'), getChanges)
  .post(authorize('admin', 'editor'), createChange);

// GET /api/changes/:id - View single change request (Admin, Editor)
router.route('/:id')
  .get(validateObjectId('id'), authorize('admin', 'editor'), getChangeById);

// PATCH /api/changes/:id/approve - Approve pending change (Admin ONLY)
router.route('/:id/approve')
  .patch(validateObjectId('id'), authorize('admin'), approveChange);

// PATCH /api/changes/:id/reject - Reject pending change (Admin ONLY)
router.route('/:id/reject')
  .patch(validateObjectId('id'), authorize('admin'), rejectChange);

module.exports = router;

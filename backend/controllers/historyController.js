const mongoose = require('mongoose');
const { ChangeRequest } = require('../models');

/**
 * @desc    Retrieve historical change requests (approved & rejected only)
 * @route   GET /api/history
 * @access  Public (in dev) / Authenticated (Phase 4)
 */
const getHistory = async (req, res, next) => {
  try {
    const { setting, status, search } = req.query;

    // By definition, History only includes finalized changes (approved or rejected)
    const filter = {
      status: { $in: ['approved', 'rejected'] },
    };

    // Filter by specific status if requested (approved or rejected)
    if (status && ['approved', 'rejected'].includes(status.toLowerCase())) {
      filter.status = status.toLowerCase();
    }

    // Filter by specific setting ObjectId
    if (setting && mongoose.Types.ObjectId.isValid(setting)) {
      filter.setting = setting;
    }

    // Optional text search in reason or reviewComment
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { reason: searchRegex },
        { reviewComment: searchRegex },
      ];
    }

    const history = await ChangeRequest.find(filter)
      .populate('setting', 'settingName settingKey category dataType')
      .populate('requestedBy', 'name email role')
      .populate('reviewedBy', 'name email role')
      .sort({ reviewedAt: -1, updatedAt: -1 });

    res.status(200).json({
      success: true,
      count: history.length,
      data: history,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getHistory,
};


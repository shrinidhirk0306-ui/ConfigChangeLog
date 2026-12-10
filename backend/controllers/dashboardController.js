const { Setting, ChangeRequest } = require('../models');

/**
 * @desc    Retrieve statistics for dashboard overview
 * @route   GET /api/dashboard/stats
 * @access  Public (in dev) / Authenticated (Phase 4)
 */
const getDashboardStats = async (req, res, next) => {
  try {
    // Execute aggregate counts concurrently for optimal response time
    const [
      totalSettings,
      pendingRequests,
      approvedRequests,
      rejectedRequests,
      recentChanges,
      categoriesCount,
    ] = await Promise.all([
      Setting.countDocuments(),
      ChangeRequest.countDocuments({ status: 'pending' }),
      ChangeRequest.countDocuments({ status: 'approved' }),
      ChangeRequest.countDocuments({ status: 'rejected' }),
      ChangeRequest.find()
        .populate('setting', 'settingName settingKey category dataType')
        .populate('requestedBy', 'name email role')
        .populate('reviewedBy', 'name email role')
        .sort({ createdAt: -1 })
        .limit(5),
      Setting.distinct('category'),
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalSettings,
        totalCategories: categoriesCount.length,
        categories: categoriesCount,
        requests: {
          pending: pendingRequests,
          approved: approvedRequests,
          rejected: rejectedRequests,
          total: pendingRequests + approvedRequests + rejectedRequests,
        },
        recentChanges,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardStats,
};


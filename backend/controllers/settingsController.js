const { Setting } = require('../models');

/**
 * @desc    Retrieve all settings with category filtering and keyword search
 * @route   GET /api/settings
 * @access  Public (in dev) / Authenticated (Phase 4)
 */
const getSettings = async (req, res, next) => {
  try {
    const { category, search } = req.query;
    const filter = {};

    // Filter by category if supplied
    if (category && category.trim() !== '' && category.toLowerCase() !== 'all') {
      filter.category = new RegExp(`^${category.trim()}$`, 'i');
    }

    // Search by settingName or settingKey
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { settingName: searchRegex },
        { settingKey: searchRegex },
        { description: searchRegex },
      ];
    }

    const settings = await Setting.find(filter)
      .populate('createdBy', 'name email role')
      .populate('updatedBy', 'name email role')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: settings.length,
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Retrieve a single setting by ID
 * @route   GET /api/settings/:id
 * @access  Public (in dev) / Authenticated (Phase 4)
 */
const getSettingById = async (req, res, next) => {
  try {
    const setting = await Setting.findById(req.params.id)
      .populate('createdBy', 'name email role')
      .populate('updatedBy', 'name email role');

    if (!setting) {
      return res.status(404).json({
        success: false,
        message: `Setting with ID '${req.params.id}' was not found.`,
      });
    }

    res.status(200).json({
      success: true,
      data: setting,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new application setting
 * @route   POST /api/settings
 * @access  Public (in dev) / Authenticated (Phase 4, Admin/Editor)
 */
const createSetting = async (req, res, next) => {
  try {
    const { settingName, settingKey, description, currentValue, dataType, category } = req.body;

    // Validate required fields explicitly before submission
    if (!settingName || typeof settingName !== 'string' || !settingName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'settingName is required and must be a non-empty string.',
      });
    }

    if (!settingKey || typeof settingKey !== 'string' || !settingKey.trim()) {
      return res.status(400).json({
        success: false,
        message: 'settingKey is required and must be a non-empty string.',
      });
    }

    if (currentValue === undefined || currentValue === null) {
      return res.status(400).json({
        success: false,
        message: 'currentValue is required.',
      });
    }

    const validDataTypes = ['string', 'number', 'boolean', 'JSON'];
    if (!dataType || !validDataTypes.includes(dataType)) {
      return res.status(400).json({
        success: false,
        message: `dataType is required and must be one of: ${validDataTypes.join(', ')}.`,
      });
    }

    // Check if key already exists (case-insensitive check)
    const normalizedKey = settingKey.trim().toUpperCase();
    const existingKey = await Setting.findOne({ settingKey: normalizedKey });
    if (existingKey) {
      return res.status(409).json({
        success: false,
        message: `A setting with key '${normalizedKey}' already exists in the register.`,
      });
    }

    // Capture requesting actor for audit trail
    const creatorId = req.user?._id || null;

    const newSetting = await Setting.create({
      settingName: settingName.trim(),
      settingKey: normalizedKey,
      description: description ? description.trim() : '',
      currentValue,
      dataType,
      category: category && category.trim() ? category.trim() : 'General',
      createdBy: creatorId,
      updatedBy: creatorId,
    });

    const populatedSetting = await Setting.findById(newSetting._id)
      .populate('createdBy', 'name email role')
      .populate('updatedBy', 'name email role');

    res.status(201).json({
      success: true,
      message: `Setting '${normalizedKey}' registered successfully.`,
      data: populatedSetting,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSettings,
  getSettingById,
  createSetting,
};


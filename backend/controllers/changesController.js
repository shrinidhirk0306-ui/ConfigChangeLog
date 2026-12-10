const mongoose = require('mongoose');
const { ChangeRequest, Setting } = require('../models');

/**
 * Validate that proposed value conforms to the setting's declared data type
 */
const validateValueType = (value, dataType) => {
  if (value === undefined || value === null) return false;
  switch (dataType) {
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && !isNaN(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'JSON':
      return typeof value === 'object';
    default:
      return true;
  }
};

/**
 * @desc    Retrieve all change requests (optional status filtering)
 * @route   GET /api/changes
 * @access  Public (in dev) / Authenticated (Phase 4)
 */
const getChanges = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = {};

    if (status && ['pending', 'approved', 'rejected'].includes(status.toLowerCase())) {
      filter.status = status.toLowerCase();
    }

    const changes = await ChangeRequest.find(filter)
      .populate('setting', 'settingName settingKey category dataType currentValue')
      .populate('requestedBy', 'name email role')
      .populate('reviewedBy', 'name email role')
      .sort({ requestedAt: -1 });

    res.status(200).json({
      success: true,
      count: changes.length,
      data: changes,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Retrieve a single change request by ID
 * @route   GET /api/changes/:id
 * @access  Public (in dev) / Authenticated (Phase 4)
 */
const getChangeById = async (req, res, next) => {
  try {
    const change = await ChangeRequest.findById(req.params.id)
      .populate('setting', 'settingName settingKey category dataType currentValue description')
      .populate('requestedBy', 'name email role')
      .populate('reviewedBy', 'name email role');

    if (!change) {
      return res.status(404).json({
        success: false,
        message: `Change request with ID '${req.params.id}' was not found.`,
      });
    }

    res.status(200).json({
      success: true,
      data: change,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Submit a new configuration change request
 * @route   POST /api/changes
 * @access  Public (in dev) / Authenticated (Phase 4, Editor/Admin)
 */
const createChange = async (req, res, next) => {
  try {
    const settingId = req.body.setting || req.body.settingId;
    const { proposedValue, reason } = req.body;

    // Validate setting reference
    if (!settingId || !mongoose.Types.ObjectId.isValid(settingId)) {
      return res.status(400).json({
        success: false,
        message: 'A valid setting ObjectId is required.',
      });
    }

    // Target setting existence check
    const targetSetting = await Setting.findById(settingId);
    if (!targetSetting) {
      return res.status(404).json({
        success: false,
        message: `Target setting with ID '${settingId}' does not exist in the register.`,
      });
    }

    // Validate proposedValue presence
    if (proposedValue === undefined || proposedValue === null) {
      return res.status(400).json({
        success: false,
        message: 'proposedValue is required.',
      });
    }

    // Validate that proposedValue matches the setting's dataType
    if (!validateValueType(proposedValue, targetSetting.dataType)) {
      return res.status(400).json({
        success: false,
        message: `proposedValue (${JSON.stringify(proposedValue)}) does not match setting's required dataType '${targetSetting.dataType}'.`,
      });
    }

    // Validate mandatory reason (min 5 characters)
    if (!reason || typeof reason !== 'string' || reason.trim().length < 5) {
      return res.status(400).json({
        success: false,
        message: 'A mandatory reason of at least 5 characters is required for every proposed change.',
      });
    }

    // Capture requester actor ID
    const requesterId = req.user?._id;
    if (!requesterId) {
      return res.status(401).json({
        success: false,
        message: 'Could not determine authenticated requester identity.',
      });
    }

    // Snapshot currentValue as oldValue
    const oldValueSnapshot = targetSetting.currentValue;

    const newChangeRequest = await ChangeRequest.create({
      setting: targetSetting._id,
      oldValue: oldValueSnapshot,
      proposedValue,
      reason: reason.trim(),
      requestedBy: requesterId,
      status: 'pending',
    });

    const populatedRequest = await ChangeRequest.findById(newChangeRequest._id)
      .populate('setting', 'settingName settingKey category dataType currentValue')
      .populate('requestedBy', 'name email role');

    res.status(201).json({
      success: true,
      message: 'Change request submitted successfully and queued for review.',
      data: populatedRequest,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Approve a pending change request and apply value to Setting
 * @route   PATCH /api/changes/:id/approve
 * @access  Public (in dev) / Authenticated (Phase 4, Admin)
 */
const approveChange = async (req, res, next) => {
  let session = null;
  try {
    const { id } = req.params;
    const { reviewComment } = req.body;
    const reviewerId = req.user?._id;

    if (!reviewerId) {
      return res.status(401).json({
        success: false,
        message: 'Reviewer authentication context required for approval.',
      });
    }

    // Find the change request
    const changeRequest = await ChangeRequest.findById(id);
    if (!changeRequest) {
      return res.status(404).json({
        success: false,
        message: `Change request with ID '${id}' was not found.`,
      });
    }

    // Prevent approving an already finalized request
    if (changeRequest.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Cannot approve a change request that has already been finalized as '${changeRequest.status}'.`,
      });
    }

    // Find target setting
    const targetSetting = await Setting.findById(changeRequest.setting);
    if (!targetSetting) {
      return res.status(404).json({
        success: false,
        message: 'The setting associated with this change request no longer exists.',
      });
    }

    // Check if connected MongoDB deployment supports multi-document transactions (ReplicaSet or Sharded)
    const topologyType = mongoose.connection.client?.topology?.description?.type;
    const canUseTransactions = topologyType === 'ReplicaSetWithPrimary' || topologyType === 'Sharded';

    let usedTransaction = false;

    if (canUseTransactions) {
      try {
        session = await mongoose.startSession();
        session.startTransaction();

        // 1. Update Setting
        targetSetting.currentValue = changeRequest.proposedValue;
        targetSetting.updatedBy = reviewerId;
        await targetSetting.save({ session });

        // 2. Finalize ChangeRequest
        changeRequest.status = 'approved';
        changeRequest.reviewedBy = reviewerId;
        changeRequest.reviewedAt = new Date();
        if (reviewComment) {
          changeRequest.reviewComment = reviewComment.trim();
        }
        await changeRequest.save({ session });

        await session.commitTransaction();
        usedTransaction = true;
      } catch (txError) {
        if (session && session.inTransaction()) {
          await session.abortTransaction();
        }
        // If transaction fails specifically because of single-node/standalone environment, fallback to sequential execution
        const isStandaloneError =
          txError.code === 20 ||
          txError.codeName === 'IllegalOperation' ||
          (txError.message && (
            txError.message.includes('Transaction numbers are only allowed') ||
            txError.message.includes('replica set') ||
            txError.message.includes('standalone')
          ));

        if (isStandaloneError) {
          targetSetting.currentValue = changeRequest.proposedValue;
          targetSetting.updatedBy = reviewerId;
          await targetSetting.save();

          changeRequest.status = 'approved';
          changeRequest.reviewedBy = reviewerId;
          changeRequest.reviewedAt = new Date();
          if (reviewComment) {
            changeRequest.reviewComment = reviewComment.trim();
          }
          await changeRequest.save();
        } else {
          throw txError;
        }
      } finally {
        if (session) {
          await session.endSession();
        }
      }
    } else {
      // Standalone MongoDB execution (transactions require replica sets)
      targetSetting.currentValue = changeRequest.proposedValue;
      targetSetting.updatedBy = reviewerId;
      await targetSetting.save();

      changeRequest.status = 'approved';
      changeRequest.reviewedBy = reviewerId;
      changeRequest.reviewedAt = new Date();
      if (reviewComment) {
        changeRequest.reviewComment = reviewComment.trim();
      }
      await changeRequest.save();
    }

    const updatedChange = await ChangeRequest.findById(changeRequest._id)
      .populate('setting', 'settingName settingKey category dataType currentValue')
      .populate('requestedBy', 'name email role')
      .populate('reviewedBy', 'name email role');

    res.status(200).json({
      success: true,
      message: `Change request approved successfully and applied to setting '${targetSetting.settingKey}'.`,
      transactional: usedTransaction,
      data: updatedChange,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Reject a pending change request (setting value is NEVER modified)
 * @route   PATCH /api/changes/:id/reject
 * @access  Public (in dev) / Authenticated (Phase 4, Admin)
 */
const rejectChange = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reviewComment } = req.body;
    const reviewerId = req.user?._id;

    if (!reviewerId) {
      return res.status(401).json({
        success: false,
        message: 'Reviewer authentication context required for rejection.',
      });
    }

    const changeRequest = await ChangeRequest.findById(id);
    if (!changeRequest) {
      return res.status(404).json({
        success: false,
        message: `Change request with ID '${id}' was not found.`,
      });
    }

    // Prevent rejecting an already finalized request
    if (changeRequest.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Cannot reject a change request that has already been finalized as '${changeRequest.status}'.`,
      });
    }

    // Update ChangeRequest status only - Target Setting is explicitly NEVER modified
    changeRequest.status = 'rejected';
    changeRequest.reviewedBy = reviewerId;
    changeRequest.reviewedAt = new Date();
    if (reviewComment && reviewComment.trim()) {
      changeRequest.reviewComment = reviewComment.trim();
    }
    await changeRequest.save();

    const updatedChange = await ChangeRequest.findById(changeRequest._id)
      .populate('setting', 'settingName settingKey category dataType currentValue')
      .populate('requestedBy', 'name email role')
      .populate('reviewedBy', 'name email role');

    res.status(200).json({
      success: true,
      message: 'Change request has been rejected. The active setting was not modified.',
      data: updatedChange,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getChanges,
  getChangeById,
  createChange,
  approveChange,
  rejectChange,
};

const mongoose = require('mongoose');

/**
 * ChangeRequest Schema
 * Represents a proposed configuration modification.
 * Preserves a permanent, immutable before-and-after audit trail.
 */
const changeRequestSchema = new mongoose.Schema(
  {
    setting: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Setting',
      required: [true, 'Associated setting reference is required.'],
      index: true,
    },
    oldValue: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, 'Old value snapshot is required to maintain audit history.'],
    },
    proposedValue: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, 'Proposed new value is required.'],
    },
    reason: {
      type: String,
      required: [true, 'A mandatory reason must be provided for every proposed change.'],
      trim: true,
      minlength: [5, 'Reason must be at least 5 characters long to provide meaningful context.'],
      maxlength: [1000, 'Reason cannot exceed 1000 characters.'],
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'The user requesting the change must be specified.'],
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'approved', 'rejected'],
        message: '{VALUE} is not a valid status. Allowed values: pending, approved, rejected.',
      },
      default: 'pending',
      index: true,
    },
    reviewComment: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Review comment cannot exceed 1000 characters.'],
    },
    requestedAt: {
      type: Date,
      default: Date.now,
      immutable: true, // Prevent tampering with original submission date
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true, // Automatically manages createdAt and updatedAt
  }
);

/**
 * Capture original status when document is initialized/loaded from the database
 */
changeRequestSchema.post('init', function () {
  this._originalStatus = this.status;
});

/**
 * Pre-save hook:
 * Automatically stamps reviewedAt when moving from 'pending' to 'approved' or 'rejected',
 * and strictly prevents tampering with historical audit records.
 */
changeRequestSchema.pre('save', function (next) {
  const origStatus = this._originalStatus || (this.isNew ? 'pending' : this.status);

  // Prevent editing finalized requests (approved or rejected)
  if (!this.isNew && origStatus !== 'pending') {
    if (this.isModified('status')) {
      return next(
        new Error(`Audit integrity violation: Cannot alter status of an already ${origStatus} change request.`)
      );
    }
    if (this.isModified('proposedValue')) {
      return next(
        new Error(`Audit integrity violation: Cannot alter proposedValue on an already ${origStatus} change request.`)
      );
    }
    if (this.isModified('reason')) {
      return next(
        new Error(`Audit integrity violation: Cannot alter reason on an already ${origStatus} change request.`)
      );
    }
    if (this.isModified('setting')) {
      return next(
        new Error('Audit integrity violation: setting reference cannot be modified once created.')
      );
    }
    if (this.isModified('requestedBy')) {
      return next(
        new Error('Audit integrity violation: requestedBy cannot be modified once created.')
      );
    }
  }

  // Prevent modifying oldValue or setting reference even while in pending state
  if (!this.isNew && this.isModified('oldValue')) {
    return next(new Error('Audit integrity violation: oldValue cannot be modified once created.'));
  }
  if (!this.isNew && this.isModified('setting')) {
    return next(new Error('Audit integrity violation: setting reference cannot be modified once created.'));
  }

  // If moving out of pending to approved/rejected, ensure reviewedAt is populated
  if (this.isModified('status') && this.status !== 'pending' && !this.reviewedAt) {
    this.reviewedAt = new Date();
  }

  next();
});

/**
 * Instance Method: Approve Request
 * Safely applies the proposed change to the referenced Setting and locks the change record.
 * 
 * @param {ObjectId} reviewerId - User ID of the reviewer/admin
 * @param {string} [comment=''] - Optional review comments
 * @returns {Promise<{changeRequest: ChangeRequest, updatedSetting: Setting}>}
 */
changeRequestSchema.methods.approveAndApply = async function (reviewerId, comment = '') {
  if (this.status !== 'pending') {
    throw new Error(`Cannot approve a change request that is already ${this.status}.`);
  }

  const Setting = mongoose.model('Setting');
  let targetSetting;

  // Use populated setting object if available, otherwise query from database
  if (this.setting && typeof this.setting === 'object' && this.setting.currentValue !== undefined) {
    targetSetting = this.setting;
  } else {
    targetSetting = await Setting.findById(this.setting);
  }

  if (!targetSetting) {
    throw new Error('Target setting does not exist in the register.');
  }

  // 1. Update the actual setting with the proposed value
  targetSetting.currentValue = this.proposedValue;
  targetSetting.updatedBy = reviewerId;
  if (mongoose.connection.readyState === 1 && typeof targetSetting.save === 'function') {
    await targetSetting.save();
  }

  // 2. Mark this change request as approved
  this.status = 'approved';
  this.reviewedBy = reviewerId;
  this.reviewedAt = new Date();
  if (comment) this.reviewComment = comment;
  if (mongoose.connection.readyState === 1 && typeof this.save === 'function') {
    await this.save();
  }

  return {
    changeRequest: this,
    updatedSetting: targetSetting,
  };
};

/**
 * Instance Method: Reject Request
 * Rejects the change request WITHOUT modifying the referenced Setting.
 * 
 * @param {ObjectId} reviewerId - User ID of the reviewer/admin
 * @param {string} [comment=''] - Optional review explanation
 * @returns {Promise<ChangeRequest>}
 */
changeRequestSchema.methods.rejectRequest = async function (reviewerId, comment = '') {
  if (this.status !== 'pending') {
    throw new Error(`Cannot reject a change request that is already ${this.status}.`);
  }

  // Mark as rejected - target setting is explicitly NOT modified
  this.status = 'rejected';
  this.reviewedBy = reviewerId;
  this.reviewedAt = new Date();
  if (comment) this.reviewComment = comment;
  if (mongoose.connection.readyState === 1 && typeof this.save === 'function') {
    await this.save();
  }

  return this;
};

const ChangeRequest = mongoose.model('ChangeRequest', changeRequestSchema);

module.exports = ChangeRequest;

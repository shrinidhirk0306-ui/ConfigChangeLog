const mongoose = require('mongoose');

/**
 * Setting Schema
 * Represents an individual application setting/configuration key in the register.
 */
const settingSchema = new mongoose.Schema(
  {
    settingName: {
      type: String,
      required: [true, 'Setting display name is required.'],
      trim: true,
      maxlength: [120, 'Setting name cannot exceed 120 characters.'],
    },
    settingKey: {
      type: String,
      required: [true, 'Setting key identifier is required.'],
      unique: true,
      trim: true,
      uppercase: true, // Standardize config keys to uppercase (e.g. AUTH_SESSION_TIMEOUT, MAX_RETRIES)
      match: [
        /^[A-Z0-9_.-]+$/,
        'Setting key may only contain uppercase letters, numbers, underscores, dashes, and periods.',
      ],
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters.'],
    },
    currentValue: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, 'Current value is required.'],
    },
    dataType: {
      type: String,
      required: [true, 'Data type specification is required.'],
      enum: {
        values: ['string', 'number', 'boolean', 'JSON'],
        message: '{VALUE} is not a valid data type. Allowed: string, number, boolean, JSON.',
      },
      default: 'string',
    },
    category: {
      type: String,
      trim: true,
      default: 'General',
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true, // Automatically manages createdAt and updatedAt
  }
);

/**
 * Custom Validator to verify that currentValue matches the specified dataType
 */
settingSchema.path('currentValue').validate(function (value) {
  if (value === undefined || value === null) {
    return false;
  }

  switch (this.dataType) {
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
}, 'The currentValue does not conform to the specified dataType ({PATH}).');

const Setting = mongoose.model('Setting', settingSchema);

module.exports = Setting;


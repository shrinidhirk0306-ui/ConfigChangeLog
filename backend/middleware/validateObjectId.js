const mongoose = require('mongoose');

/**
 * Middleware to validate MongoDB ObjectId URL parameters
 * 
 * @param {string} [paramName='id'] - The route parameter name to validate
 */
const validateObjectId = (paramName = 'id') => {
  return (req, res, next) => {
    const id = req.params[paramName];

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: `Invalid ID parameter '${paramName}': "${id}". Must be a 24-character hexadecimal ObjectId.`,
      });
    }

    next();
  };
};

module.exports = validateObjectId;


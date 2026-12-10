const jwt = require('jsonwebtoken');
const { User } = require('../models');

/**
 * Authentication Middleware
 * Validates JWT bearer token, rejects invalid/expired tokens, and populates req.user.
 */
const protect = async (req, res, next) => {
  let token = null;

  // Extract token from Authorization header (Bearer <token>)
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  // Reject missing token
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized. Authentication token is missing from Authorization header.',
    });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    const configError = new Error('Server configuration error: JWT_SECRET environment variable is required.');
    configError.statusCode = 500;
    return next(configError);
  }

  try {
    // Verify token signature and expiration
    const decoded = jwt.verify(token, secret);

    // Fetch user from database (excluding password hash)
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'The user belonging to this token no longer exists.',
      });
    }

    // Attach authenticated user to request
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Authentication token has expired. Please log in again.',
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token. Signature verification failed.',
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route.',
    });
  }
};

/**
 * Role-Based Access Control (RBAC) Middleware
 * Restricts access to specific user roles (admin, editor, viewer).
 * 
 * @param {...string} allowedRoles - e.g. 'admin', 'editor'
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required before checking permissions.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: User role '${req.user.role}' is not authorized to access this resource. Allowed roles: ${allowedRoles.join(', ')}.`,
      });
    }

    next();
  };
};

module.exports = {
  protect,
  authorize,
};


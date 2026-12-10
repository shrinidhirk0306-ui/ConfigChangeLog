const jwt = require('jsonwebtoken');

/**
 * Generate a signed JSON Web Token (JWT)
 * 
 * @param {Object} user - User document containing _id, role, email, name
 * @returns {string} Signed JWT token string
 */
const generateToken = (user) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('Server configuration error: JWT_SECRET environment variable is required.');
  }

  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

  return jwt.sign(
    {
      id: user._id,
      role: user.role,
      email: user.email,
      name: user.name,
    },
    secret,
    { expiresIn }
  );
};

module.exports = generateToken;


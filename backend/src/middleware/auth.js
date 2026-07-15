const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Protect a route: require a valid Bearer JWT and attach the user to req.user.
 * Rejects unauthenticated requests with 401 so protected data is never exposed.
 */
async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Not authorized: missing token' });
    }

    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Confirm the user still exists (token could reference a deleted account).
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'Not authorized: user not found' });
    }

    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Not authorized: invalid or expired token' });
  }
}

module.exports = { protect };

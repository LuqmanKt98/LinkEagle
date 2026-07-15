const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

/** Sign a JWT for a given user id. */
function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

/**
 * POST /api/auth/register
 * Create a new account and return a token. Passwords are hashed by the model.
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email and password are required' });
  }

  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    return res.status(409).json({ message: 'An account with that email already exists' });
  }

  const user = await User.create({ name, email, password });
  const token = signToken(user._id);

  return res.status(201).json({
    token,
    user: user.toJSON(),
  });
});

/**
 * POST /api/auth/login
 * Verify credentials and return a token.
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  // password has select:false, so ask for it explicitly.
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  const token = signToken(user._id);
  return res.json({ token, user: user.toJSON() });
});

/**
 * GET /api/auth/me
 * Return the currently authenticated user (used to restore a session).
 */
const getMe = asyncHandler(async (req, res) => {
  return res.json({ user: req.user.toJSON() });
});

/**
 * POST /api/auth/logout
 * With stateless JWTs the client simply discards the token; this endpoint
 * exists so the frontend has a symmetric call and for future extensibility.
 */
const logout = asyncHandler(async (_req, res) => {
  return res.json({ message: 'Logged out' });
});

module.exports = { register, login, getMe, logout };

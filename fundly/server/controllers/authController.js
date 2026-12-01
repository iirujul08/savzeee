const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const signToken = (userId) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new AppError('Server JWT configuration missing.', 500);
  }
  return jwt.sign({ id: userId }, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

const formatUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  avatarInitials: user.avatarInitials,
  defaultSettlementPreference: user.defaultSettlementPreference,
  createdAt: user.createdAt,
});

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    throw new AppError('Name, email, and password are required.', 400);
  }

  if (password.length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
  });

  const token = signToken(user._id);

  res.status(201).json({
    success: true,
    token,
    user: formatUserResponse(user),
  });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new AppError('Email and password are required.', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(user._id);

  res.json({
    success: true,
    token,
    user: formatUserResponse(user),
  });
});

exports.getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: formatUserResponse(req.user),
  });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, defaultSettlementPreference } = req.body;
  const user = await User.findById(req.user._id);

  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (name !== undefined) {
    if (!name.trim() || name.trim().length < 2) {
      throw new AppError('Name must be at least 2 characters.', 400);
    }
    user.name = name.trim();
  }

  if (defaultSettlementPreference !== undefined) {
    if (!['proportional', 'equal'].includes(defaultSettlementPreference)) {
      throw new AppError('Invalid settlement preference.', 400);
    }
    user.defaultSettlementPreference = defaultSettlementPreference;
  }

  await user.save();

  res.json({
    success: true,
    user: formatUserResponse(user),
  });
});

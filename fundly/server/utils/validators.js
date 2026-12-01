const mongoose = require('mongoose');
const AppError = require('./AppError');

const assertValidObjectId = (id, label = 'ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
};

const parsePositiveAmount = (rawAmount, fieldName = 'Amount') => {
  const amount = Number(rawAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError(`${fieldName} must be a positive number greater than 0.`, 400);
  }
  return Math.round((amount + Number.EPSILON) * 100) / 100;
};

module.exports = { assertValidObjectId, parsePositiveAmount };

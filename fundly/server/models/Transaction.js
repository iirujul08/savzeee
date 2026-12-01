const mongoose = require('mongoose');

const TRANSACTION_TYPES = [
  'personal_contribution',
  'group_contribution',
  'group_spending',
  'refund',
  'charity_allocation',
];

const TRANSACTION_STATUSES = ['completed', 'pending', 'rejected'];

const transactionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: TRANSACTION_TYPES,
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    status: {
      type: String,
      enum: TRANSACTION_STATUSES,
      default: 'completed',
      index: true,
    },
    description: {
      type: String,
      trim: true,
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    goal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SavingsGoal',
      default: null,
    },
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TripGroup',
      default: null,
      index: true,
    },
    spendingRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SpendingRequest',
      default: null,
    },
    isSimulated: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

transactionSchema.index({ user: 1, createdAt: -1 });
transactionSchema.index({ participants: 1, createdAt: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);
module.exports.TRANSACTION_TYPES = TRANSACTION_TYPES;
module.exports.TRANSACTION_STATUSES = TRANSACTION_STATUSES;

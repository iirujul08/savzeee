const mongoose = require('mongoose');

const PERMISSION_MODES = [
  'ASK_EVERY_TIME',
  'LIMITED_TRANSACTIONS',
  'AMOUNT_LIMITED',
  'NO_AUTHORIZATION',
];

const spendingPermissionSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TripGroup',
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    grantee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    mode: {
      type: String,
      enum: PERMISSION_MODES,
      default: 'ASK_EVERY_TIME',
      required: true,
    },
    maxTransactions: {
      type: Number,
      min: [1, 'Transaction limit must be at least 1'],
      default: null,
    },
    usedTransactions: {
      type: Number,
      min: 0,
      default: 0,
    },
    maxAmountPerTx: {
      type: Number,
      min: [1, 'Amount limit must be at least ₹1'],
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

spendingPermissionSchema.index({ group: 1, owner: 1, grantee: 1 }, { unique: true });

module.exports = mongoose.model('SpendingPermission', spendingPermissionSchema);
module.exports.PERMISSION_MODES = PERMISSION_MODES;

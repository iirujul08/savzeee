const mongoose = require('mongoose');

const allocationSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    status: {
      type: String,
      enum: ['pending', 'auto_approved', 'approved', 'rejected'],
      default: 'pending',
    },
    authorizationMode: {
      type: String,
      default: 'ASK_EVERY_TIME',
    },
    permissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SpendingPermission',
      default: null,
    },
    decidedAt: {
      type: Date,
      default: null,
    },
    decisionNote: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const spendingRequestSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TripGroup',
      required: true,
      index: true,
    },
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Spending amount is required'],
      min: [0.01, 'Spending amount must be greater than 0'],
    },
    purpose: {
      type: String,
      required: [true, 'Purpose is required'],
      trim: true,
      maxlength: [160, 'Purpose cannot exceed 160 characters'],
    },
    category: {
      type: String,
      trim: true,
      default: 'Trip Expense',
    },
    allocations: {
      type: [allocationSchema],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    isAutoApproved: {
      type: Boolean,
      default: false,
    },
    executedAt: {
      type: Date,
      default: null,
    },
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    rejectedAt: {
      type: Date,
      default: null,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

spendingRequestSchema.index({ group: 1, status: 1, createdAt: -1 });
spendingRequestSchema.index({ 'allocations.owner': 1, status: 1 });

module.exports = mongoose.model('SpendingRequest', spendingRequestSchema);

const mongoose = require('mongoose');

const memberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['admin', 'member'],
      default: 'member',
    },
    totalContributed: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalSpent: {
      type: Number,
      default: 0,
      min: 0,
    },
    remainingBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const settlementBreakdownItemSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    originalContributed: { type: Number, required: true },
    totalSpent: { type: Number, required: true },
    unspentBalance: { type: Number, required: true },
    refundAmount: { type: Number, required: true },
  },
  { _id: false }
);

const tripGroupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Trip name is required'],
      trim: true,
      maxlength: [100, 'Trip name cannot exceed 100 characters'],
    },
    destination: {
      type: String,
      required: [true, 'Destination is required'],
      trim: true,
      maxlength: [120, 'Destination cannot exceed 120 characters'],
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    targetBudget: {
      type: Number,
      required: [true, 'Target budget is required'],
      min: [1, 'Target budget must be at least ₹1'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: {
      type: [memberSchema],
      default: [],
    },
    totalContributed: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalSpent: {
      type: Number,
      default: 0,
      min: 0,
    },
    currentBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['Planning', 'Active', 'Completed'],
      default: 'Planning',
    },
    settlementSummary: {
      policy: {
        type: String,
        enum: ['proportional', 'equal'],
      },
      settledAt: Date,
      settledBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
      totalContributed: Number,
      totalSpent: Number,
      remainingPool: Number,
      charityAllocated: Boolean,
      charityAmount: Number,
      charityNote: String,
      memberBreakdown: [settlementBreakdownItemSchema],
    },
  },
  {
    timestamps: true,
  }
);

tripGroupSchema.index({ 'members.user': 1 });
tripGroupSchema.index({ status: 1, startDate: 1 });

module.exports = mongoose.model('TripGroup', tripGroupSchema);

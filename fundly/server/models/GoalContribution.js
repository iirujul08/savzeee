const mongoose = require('mongoose');

const goalContributionSchema = new mongoose.Schema(
  {
    goal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SavingsGoal',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Contribution amount is required'],
      min: [0.01, 'Contribution must be greater than 0'],
    },
    note: {
      type: String,
      trim: true,
      maxlength: [240, 'Note cannot exceed 240 characters'],
      default: '',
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

goalContributionSchema.index({ goal: 1, createdAt: -1 });

module.exports = mongoose.model('GoalContribution', goalContributionSchema);

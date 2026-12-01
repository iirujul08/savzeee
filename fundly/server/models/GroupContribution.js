const mongoose = require('mongoose');

const groupContributionSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TripGroup',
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

groupContributionSchema.index({ group: 1, createdAt: -1 });

module.exports = mongoose.model('GroupContribution', groupContributionSchema);

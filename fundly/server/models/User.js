const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    avatarInitials: {
      type: String,
      trim: true,
      maxlength: 3,
    },
    defaultSettlementPreference: {
      type: String,
      enum: ['proportional', 'equal'],
      default: 'proportional',
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre('save', function setInitials(next) {
  if (this.isModified('name') || !this.avatarInitials) {
    const parts = this.name.trim().split(/\s+/);
    this.avatarInitials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
        : this.name.slice(0, 2).toUpperCase();
  }
  next();
});

userSchema.methods.comparePassword = async function comparePassword(plainTextPassword) {
  return bcrypt.compare(plainTextPassword, this.passwordHash);
};

module.exports = mongoose.model('User', userSchema);

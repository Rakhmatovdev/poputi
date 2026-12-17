'use strict';

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true,
      match: [/^\+998\d{9}$/, 'Invalid Uzbekistan phone number format (+998XXXXXXXXX)'],
    },
    firstName: {
      type: String,
      trim: true,
      maxlength: [50, 'First name cannot exceed 50 characters'],
    },
    lastName: {
      type: String,
      trim: true,
      maxlength: [50, 'Last name cannot exceed 50 characters'],
    },
    birthMonth: {
      type: String,
      trim: true,
    },
    passportSeries: {
      type: String,
      trim: true,
    },
    role: {
      type: String,      default: 'user',
    },
    avatar: {
      type: String,
      default: null,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isOnline: {
      type: Boolean,
      default: false,
    },
    lastSeen: {
      type: Date,
      default: null,
    },
    fcmToken: {
      type: String,
      default: null,
    },
    preferredLanguage: {
      type: String,
      enum: ['uz', 'uz-Cyrl', 'ru', 'en'],
      default: 'uz',
    },
    themePreference: {
      type: String,
      enum: ['light', 'dark', 'system'],
      default: 'system',
    },
    gender: {
      type: String,
      enum: ['male', 'female', null],
      default: null,
    },
    emergencyContacts: {
      type: [
        new mongoose.Schema(
          {
            name: { type: String, trim: true, maxlength: 60, required: true },
            phoneNumber: { type: String, trim: true, maxlength: 25, required: true },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    autoShareSos: {
      type: Boolean,
      default: true,
    },
    blockedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        delete ret.passportSeries;
        return ret;
      },
    },
  }
);

// Text index for search
userSchema.index(
  { firstName: 'text', lastName: 'text', phoneNumber: 'text' },
  { weights: { phoneNumber: 3, firstName: 2, lastName: 1 } }
);

// Additional indexes
userSchema.index({ role: 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ createdAt: -1 });

const User = mongoose.model('User', userSchema);

module.exports = User;

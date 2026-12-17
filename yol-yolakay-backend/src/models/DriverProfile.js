'use strict';

const mongoose = require('mongoose');

const driverProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    carBrand: {
      type: String,
      required: [true, 'Car brand is required'],
      trim: true,
    },
    carColor: {
      type: String,
      required: [true, 'Car color is required'],
      trim: true,
    },
    carNumber: {
      type: String,
      required: [true, 'Car number is required'],
      trim: true,
      uppercase: true,
    },
    carYear: {
      type: Number,
      required: [true, 'Car year is required'],
      min: [1990, 'Car year must be 1990 or later'],
      max: [new Date().getFullYear() + 1, 'Car year cannot be in the future'],
    },
    totalSeats: {
      type: Number,
      required: [true, 'Total seats is required'],
      min: [1, 'Must have at least 1 seat'],
      max: [8, 'Cannot have more than 8 seats'],
      default: 4,
    },
    licenseImage: {
      type: String,
      default: null,
    },
    carImage: {
      type: String,
      default: null,
    },
    licenseExpiry: {
      type: Date,
      default: null,
    },
    insuranceExpiry: {
      type: Date,
      default: null,
    },
    inspectionExpiry: {
      type: Date,
      default: null,
    },
    rating: {
      type: Number,
      default: 5,
      min: 0,
      max: 5,
    },
    totalRides: {
      type: Number,
      default: 0,
    },
    isApproved: {
      type: Boolean,
      default: false,
    },
    currentLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: [0, 0],
      },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  }
);

// 2dsphere index for geospatial queries
driverProfileSchema.index({ currentLocation: '2dsphere' });

// Text index for search
driverProfileSchema.index(
  { carNumber: 'text', carBrand: 'text' },
  { weights: { carNumber: 3, carBrand: 1 } }
);

driverProfileSchema.index({ isApproved: 1 });
driverProfileSchema.index({ rating: -1 });

const DriverProfile = mongoose.model('DriverProfile', driverProfileSchema);

module.exports = DriverProfile;

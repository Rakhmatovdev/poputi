'use strict';

const mongoose = require('mongoose');

const offerSchema = new mongoose.Schema(
  {
    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      required: [true, 'Ride reference is required'],
    },
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Driver reference is required'],
    },
    driverTrip: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DriverTrip',
      default: null,
    },
    offeredPrice: {
      type: Number,
      required: [true, 'Offered price is required'],
      min: [1000, 'Price must be at least 1000'],
    },
    availableSeats: {
      type: Number,
      required: [true, 'Available seats is required'],
      min: [1, 'Must have at least 1 available seat'],
    },
    carInfo: {
      brand: {
        type: String,
        trim: true,
      },
      color: {
        type: String,
        trim: true,
      },
      number: {
        type: String,
        trim: true,
        uppercase: true,
      },
      year: {
        type: Number,
      },
      totalSeats: {
        type: Number,
        min: 1,
        max: 8,
      },
      rating: {
        type: Number,
        min: 0,
        max: 5,
      },
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected'],
      default: 'pending',
    },
    message: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    counterOffer: {
      type: new mongoose.Schema(
        {
          price: { type: Number, min: 1000, required: true },
          message: { type: String, trim: true, maxlength: 300, default: '' },
          proposedBy: { type: String, enum: ['passenger', 'driver'], required: true },
          proposedAt: { type: Date, default: Date.now },
          status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
        },
        { _id: false }
      ),
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  }
);

// Indexes
offerSchema.index({ ride: 1, driver: 1 }, { unique: true }); // One offer per driver per ride
offerSchema.index({ ride: 1, status: 1 });
offerSchema.index({ ride: 1, offeredPrice: 1, createdAt: 1 });
offerSchema.index({ driver: 1, status: 1 });
offerSchema.index({ driver: 1, createdAt: -1 });
offerSchema.index({ driverTrip: 1, status: 1 });
offerSchema.index({ createdAt: -1 });

const Offer = mongoose.model('Offer', offerSchema);

module.exports = Offer;

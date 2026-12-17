'use strict';

const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      required: true,
    },
  },
  { _id: false }
);

const rideSchema = new mongoose.Schema(
  {
    firstOfferAt: Date,
    acceptedAt: Date,
    arrivedAt: {
      type: Date,
      default: null,
    },
    cashPayment: {
      type: new mongoose.Schema({
        amount: { type: Number, required: true },
        receivedAt: { type: Date, required: true },
        receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      }, { _id: false }),
      default: undefined,
    },
    passenger: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Passenger is required'],
    },
    startPoint: {
      address: {
        type: String,
        required: [true, 'Start address is required'],
        trim: true,
      },
      location: {
        type: locationSchema,
        required: [true, 'Start location coordinates are required'],
      },
    },
    endPoint: {
      address: {
        type: String,
        required: [true, 'End address is required'],
        trim: true,
      },
      location: {
        type: locationSchema,
        required: [true, 'End location coordinates are required'],
      },
    },
    originCity: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    destinationCity: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    proposedPrice: {
      type: Number,
      required: [true, 'Proposed price is required'],
      min: [1000, 'Price must be at least 1000'],
    },
    dropoffType: {
      type: String,
      enum: ['city_center', 'exact_address'],
      default: 'city_center',
    },
    passengerCount: {
      type: Number,
      default: 1,
      min: [1, 'At least 1 passenger required'],
      max: [8, 'Cannot exceed 8 passengers'],
    },
    status: {
      type: String,
      enum: ['pending', 'offered', 'accepted', 'in_progress', 'completed', 'cancelled'],
      default: 'pending',
    },
    acceptedOffer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offer',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    amenities: {
      ac: { type: Boolean, default: false },
      luggage: { type: Boolean, default: false },
      femaleOnly: { type: Boolean, default: false },
      nonSmoking: { type: Boolean, default: false },
    },
    scheduledAt: {
      type: Date,
      default: null,
      index: true,
    },
    rideType: {
      type: String,
      enum: ['passenger', 'parcel'],
      default: 'passenger',
    },
    parcelDetails: {
      weightKg: { type: Number, min: 0.1, max: 100, default: null },
      description: { type: String, trim: true, maxlength: 200, default: null },
      receiverPhone: { type: String, trim: true, maxlength: 30, default: null },
    },
    shareToken: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    estimatedDistance: {
      type: Number, // km
      default: null,
    },
    estimatedDuration: {
      type: Number, // minutes
      default: null,
    },
    cancelledBy: {
      type: String,
      enum: ['passenger', 'driver', 'admin', null],
      default: null,
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: null,
    },
    isReviewed: {
      type: Boolean,
      default: false,
    },
    passengerRating: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    reviewComment: {
      type: String,
      trim: true,
      maxlength: 400,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  }
);

// 2dsphere indexes for geospatial queries
rideSchema.index({ 'startPoint.location': '2dsphere' });
rideSchema.index({ 'endPoint.location': '2dsphere' });

// Additional indexes
rideSchema.index({ passenger: 1, status: 1, createdAt: -1, _id: -1 });
rideSchema.index({ status: 1, updatedAt: -1 });
rideSchema.index({ originCity: 1, destinationCity: 1, status: 1 });
rideSchema.index({ createdAt: -1 });

// Text index for address search
rideSchema.index(
  { 'startPoint.address': 'text', 'endPoint.address': 'text' },
  { weights: { 'startPoint.address': 2, 'endPoint.address': 2 } }
);

const Ride = mongoose.model('Ride', rideSchema);

module.exports = Ride;

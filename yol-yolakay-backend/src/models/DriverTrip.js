'use strict';

const mongoose = require('mongoose');

const driverTripSchema = new mongoose.Schema(
  {
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    originCity: {
      type: String,
      required: [true, 'Origin city is required'],
      trim: true,
      maxlength: 80,
    },
    destinationCity: {
      type: String,
      required: [true, 'Destination city is required'],
      trim: true,
      maxlength: 80,
    },
    departureTime: {
      type: Date,
      required: [true, 'Departure time is required'],
    },
    availableSeats: {
      type: Number,
      required: true,
      min: 1,
      max: 8,
    },
    pricePerSeat: {
      type: Number,
      required: true,
      min: 1000,
    },
    exactAddressAvailable: {
      type: Boolean,
      default: false,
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
    status: {
      type: String,
      enum: ['scheduled', 'full', 'completed', 'cancelled'],
      default: 'scheduled',
    },
    recurrence: {
      enabled: { type: Boolean, default: false },
      daysOfWeek: [{ type: Number, min: 0, max: 6 }],
      seriesId: { type: String, default: null },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  }
);

driverTripSchema.index({ driver: 1, status: 1, departureTime: 1 });
driverTripSchema.index({
  originCity: 1,
  destinationCity: 1,
  status: 1,
  departureTime: 1,
});

module.exports = mongoose.model('DriverTrip', driverTripSchema);
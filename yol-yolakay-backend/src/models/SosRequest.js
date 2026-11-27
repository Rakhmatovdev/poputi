'use strict';

const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  ride: { type: mongoose.Schema.Types.ObjectId, ref: 'Ride', required: true },
  requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  location: { lat: Number, lng: Number },
  reviewedAt: Date,
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

schema.index({ ride: 1, requester: 1, reviewedAt: 1 }, {
  unique: true, partialFilterExpression: { reviewedAt: null },
});
schema.index({ reviewedAt: 1, createdAt: -1 });

module.exports = mongoose.model('SosRequest', schema);

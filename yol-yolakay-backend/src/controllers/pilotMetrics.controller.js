'use strict';

const Ride = require('../models/Ride');
const { success } = require('../utils/apiResponse');

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

async function getPilotMetrics(req, res, next) {
  try {
    const until = Date.now();
    const weeks = await Promise.all(Array.from({ length: 4 }, async (_, index) => {
      const from = new Date(until - (index + 1) * WEEK_MS);
      const to = new Date(until - index * WEEK_MS);
      const [timing, accepted, completed] = await Promise.all([
        Ride.aggregate([
          { $match: { createdAt: { $gte: from, $lt: to }, firstOfferAt: { $type: 'date' } } },
          { $group: { _id: null, avgMs: { $avg: { $subtract: ['$firstOfferAt', '$createdAt'] } }, sample: { $sum: 1 } } },
        ]),
        Ride.countDocuments({ acceptedAt: { $gte: from, $lt: to } }),
        Ride.countDocuments({ acceptedAt: { $gte: from, $lt: to }, status: 'completed' }),
      ]);
      return {
        from, to, firstOfferAvgSeconds: timing.length ? Math.round(timing[0].avgMs / 1000) : null,
        firstOfferSample: timing[0]?.sample ?? 0,
        accepted, completed,
      };
    }));
    return success(res, { weeks });
  } catch (err) {
    next(err);
  }
}

module.exports = { getPilotMetrics };

'use strict';

const Ride = require('../models/Ride');
const Offer = require('../models/Offer');
const { success } = require('../utils/apiResponse');

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const WEEK_COUNT = 4;

async function summarizeRequests(from, until) {
  const cohorts = Array.from({ length: WEEK_COUNT }, () => ({ requested: 0, delays: [] }));
  const requests = Ride.aggregate([
    { $match: { createdAt: { $gte: from, $lt: until } } },
    { $project: {
      createdAt: 1,
      firstRecordedOffer: { $cond: [
        { $and: [
          { $eq: [{ $type: '$firstOfferAt' }, 'date'] },
          { $gte: ['$firstOfferAt', '$createdAt'] },
          { $lt: ['$firstOfferAt', until] },
        ] },
        '$firstOfferAt',
        null,
      ] },
    } },
    { $set: { legacyRideId: { $cond: [{ $eq: ['$firstRecordedOffer', null] }, '$_id', null] } } },
    { $lookup: {
      from: Offer.collection.name,
      localField: 'legacyRideId',
      foreignField: 'ride',
      let: { requestedAt: '$createdAt' },
      pipeline: [
        { $match: { createdAt: { $type: 'date', $lt: until }, $expr: { $gte: ['$createdAt', '$$requestedAt'] } } },
        { $sort: { createdAt: 1 } },
        { $limit: 1 },
        { $project: { _id: 0, createdAt: 1 } },
      ],
      as: 'legacyOffer',
    } },
    { $project: {
      _id: 0,
      createdAt: 1,
      firstOfferAt: { $ifNull: ['$firstRecordedOffer', { $arrayElemAt: ['$legacyOffer.createdAt', 0] }] },
    } },
  ]).cursor({ batchSize: 500 });

  for await (const { createdAt, firstOfferAt } of requests) {
    const index = Math.floor((until - createdAt - 1) / WEEK_MS);
    const cohort = cohorts[index];
    cohort.requested++;
    if (firstOfferAt) cohort.delays.push(firstOfferAt - createdAt);
  }

  return cohorts.map(({ requested, delays }) => {
    const count = delays.length;
    delays.sort((a, b) => a - b);
    const percentile = (fraction) => count ? Math.round(delays[Math.ceil(count * fraction) - 1] / 1000) : null;
    return {
      requested,
      withoutOffer: requested - count,
      firstOfferSample: count,
      firstOfferAvgSeconds: count ? Math.round(delays.reduce((total, delay) => total + delay, 0) / count / 1000) : null,
      firstOfferP50Seconds: percentile(0.5),
      firstOfferP90Seconds: percentile(0.9),
    };
  });
}

async function getPilotMetrics(req, res, next) {
  try {
    const asOf = new Date();
    const boundaries = Array.from({ length: WEEK_COUNT + 1 }, (_, index) => (
      new Date(asOf.getTime() - (WEEK_COUNT - index) * WEEK_MS)
    ));
    const [requests, outcomes] = await Promise.all([
      summarizeRequests(boundaries[0], asOf),
      Ride.aggregate([
        { $match: { acceptedAt: { $gte: boundaries[0], $lt: asOf } } },
        { $bucket: {
          groupBy: '$acceptedAt',
          boundaries,
          output: {
            accepted: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          },
        } },
      ]),
    ]);
    const outcomesByWeek = new Map(outcomes.map(({ _id, accepted, completed }) => [_id.getTime(), { accepted, completed }]));
    const weeks = requests.map((summary, index) => {
      const boundary = WEEK_COUNT - index - 1;
      const from = boundaries[boundary];
      return {
        from,
        to: boundaries[boundary + 1],
        ...summary,
        ...(outcomesByWeek.get(from.getTime()) ?? { accepted: 0, completed: 0 }),
      };
    });
    return success(res, { asOf, weeks });
  } catch (err) {
    next(err);
  }
}

module.exports = { getPilotMetrics };

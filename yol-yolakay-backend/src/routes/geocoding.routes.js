'use strict';

const express = require('express');
const Joi = require('joi');
const authenticate = require('../middlewares/auth.middleware');
const { geocodingRateLimiter } = require('../middlewares/rateLimiter');
const { geocode } = require('../services/geocoding');
const { success, error } = require('../utils/apiResponse');

const router = express.Router();
const search = Joi.object({ q: Joi.string().trim().min(3).max(180).required() });
const reverse = Joi.object({
  lat: Joi.number().min(-90).max(90).required(),
  lng: Joi.number().min(-180).max(180).required(),
});

router.use(authenticate);
router.use(geocodingRateLimiter);
router.get('/search', async (req, res, next) => {
  const { error: invalid, value } = search.validate(req.query);
  if (invalid) return error(res, 'Enter at least three address characters', 400);
  try {
    const places = await geocode({ q: `${value.q}, O‘zbekiston` });
    return success(res, { places });
  } catch (err) {
    next(err);
  }
});

router.get('/reverse', async (req, res, next) => {
  const { error: invalid, value } = reverse.validate(req.query);
  if (invalid) return error(res, 'Invalid coordinates', 400);
  try {
    const [place] = await geocode({ lat: value.lat, lon: value.lng });
    return success(res, { address: place?.address ?? null });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

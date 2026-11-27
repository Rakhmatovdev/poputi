'use strict';

const { error } = require('../utils/apiResponse');

/**
 * Joi validation middleware factory
 * @param {Object} schema - Joi schema to validate req.body against
 * @param {string} [target='body'] - What to validate: 'body', 'query', or 'params'
 */
const validate = (schema, target = 'body') => {
  return (req, res, next) => {
    const data = req[target];

    const { error: validationError, value } = schema.validate(data, {
      abortEarly: false,       // Return all errors, not just first
      stripUnknown: true,      // Remove unknown keys
      allowUnknown: false,     // Reject unknown keys
    });

    if (validationError) {
      const messages = validationError.details.map((detail) => detail.message.replace(/"/g, "'"));
      return error(res, `Validation failed: ${messages.join('; ')}`, 400);
    }

    // Replace with sanitized/validated value
    req[target] = value;
    next();
  };
};

module.exports = validate;

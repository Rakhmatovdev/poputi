'use strict';

/**
 * Send a successful JSON response
 * @param {Object} res - Express response object
 * @param {*} data - Response data
 * @param {string} [message='Success'] - Success message
 * @param {number} [statusCode=200] - HTTP status code
 */
function success(res, data = null, message = 'Success', statusCode = 200) {
  const response = {
    success: true,
    message,
  };

  if (data !== null && data !== undefined) {
    response.data = data;
  }

  return res.status(statusCode).json(response);
}

/**
 * Send an error JSON response
 * @param {Object} res - Express response object
 * @param {string} [message='An error occurred'] - Error message
 * @param {number} [statusCode=500] - HTTP status code
 * @param {*} [errors=null] - Additional error details
 */
function error(res, message = 'An error occurred', statusCode = 500, errors = null) {
  const response = {
    success: false,
    message,
  };

  if (errors !== null && errors !== undefined) {
    response.errors = errors;
  }

  return res.status(statusCode).json(response);
}

/**
 * Send a paginated response
 * @param {Object} res - Express response object
 * @param {Array} data - Array of items
 * @param {number} total - Total count
 * @param {number} page - Current page
 * @param {number} limit - Items per page
 * @param {string} [message='Success']
 */
function paginated(res, data, total, page, limit, message = 'Success') {
  return res.status(200).json({
    success: true,
    message,
    data,
    pagination: {
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  });
}

module.exports = { success, error, paginated };

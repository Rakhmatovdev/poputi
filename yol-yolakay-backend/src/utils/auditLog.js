'use strict';

const AuditLog = require('../models/AuditLog');
const logger = require('./logger');

async function writeAuditLog(req, { action, entityType, entityId = null, metadata = {} }, session) {
  try {
    if (!req.user?._id) return;
    await new AuditLog({
      actor: req.user._id,
      action,
      entityType,
      entityId,
      metadata,
      ipAddress: req.ip || req.headers['x-forwarded-for'] || null,
    }).save({ session });
  } catch (err) {
    if (session) throw err;
    logger.error(`Audit log write failed: ${err.message}`);
  }
}

module.exports = { writeAuditLog };

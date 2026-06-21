const crypto = require('crypto');
const { logger: defaultLogger } = require('../config/logger');

const createRequestId = () => {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}`;
};

const requestContext =
  ({ logger = defaultLogger } = {}) =>
  (req, res, next) => {
    const requestId = req.get('x-request-id') || createRequestId();
    const requestLogger =
      typeof logger.child === 'function' ? logger.child({ requestId }) : logger;

    req.id = requestId;
    req.log = requestLogger;
    res.set('x-request-id', requestId);

    const startedAt = process.hrtime.bigint();
    const baseMeta = {
      requestId,
      method: req.method,
      path: req.originalUrl || req.url,
    };

    requestLogger.info('http_request_started', baseMeta);

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1000000;
      requestLogger.info('http_request_completed', {
        ...baseMeta,
        statusCode: res.statusCode,
        durationMs: Math.round(durationMs),
      });
    });

    next();
  };

module.exports = requestContext;

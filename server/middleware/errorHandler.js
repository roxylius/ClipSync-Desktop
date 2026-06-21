const { logger: defaultLogger } = require('../config/logger');

// _next must stay in signature. Express identifies error handlers by 4-arity.
const errorHandler = (err, req, res, _next) => {
  if (res.headersSent) {
    return _next(err);
  }

  const status = err.status || err.statusCode || 500;
  const requestId = req.id;
  const log = req.log || defaultLogger;
  const message =
    status >= 500 ? 'Internal Server Error' : err.message || 'Request failed';
  const logMethod = status >= 500 ? 'error' : 'warn';

  log[logMethod]('request_failed', {
    requestId,
    method: req.method,
    path: req.originalUrl || req.url,
    statusCode: status,
    error: err,
  });

  res.status(status).json({ message, requestId });
};

module.exports = errorHandler;

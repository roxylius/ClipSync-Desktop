const { logger: defaultLogger } = require('../config/logger');

const requireAuth = (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }
  const log = req.log || defaultLogger;
  log.warn('auth_required_rejected', {
    requestId: req.id,
    method: req.method,
    path: req.originalUrl || req.url,
  });
  res.status(401).json({ message: 'Authentication required' });
};

module.exports = requireAuth;

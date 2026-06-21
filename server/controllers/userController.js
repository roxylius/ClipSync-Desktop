const { logger: defaultLogger } = require('../config/logger');

const getUser = (req, res) => {
  const log = req.log || defaultLogger;
  log.info('user_get_entered');

  if (req.isAuthenticated()) {
    log.info('user_get_exited', { userId: req.user && req.user.id });
    return res.status(200).json({
      _id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      provider: req.user.provider,
    });
  }
  log.warn('user_get_rejected');
  res.status(401).json({ message: 'Authentication Error!' });
};

module.exports = { getUser };

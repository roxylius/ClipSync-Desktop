const session = require('express-session');
const MongoDBStore = require('connect-mongodb-session')(session);
const { logger: defaultLogger } = require('./logger');

/**
 * @param {Object} opts
 * @param {string} opts.mongoUri - MongoDB connection string for session store
 * @param {string} opts.collectionName - collection name to persist sessions
 * @param {string} opts.secret - session signing secret
 * @param {string} opts.cookieName - browser cookie name for the session ID
 * @param {boolean} opts.cookieSecure - true when the app is served over HTTPS
 * @param {Object} opts.logger - structured logger instance
 * @returns {Function} Express session middleware
 */
const createSessionMiddleware = ({
  mongoUri,
  collectionName,
  secret,
  cookieName = 'clipsync.sid',
  cookieSecure = false,
  logger = defaultLogger,
}) => {
  const store = new MongoDBStore({
    uri: mongoUri,
    collection: collectionName,
  });

  store.on('error', (error) => {
    logger.error('session_store_error', { error });
  });

  return session({
    name: cookieName,
    secret,
    resave: false,
    saveUninitialized: false, // Don't persist empty sessions — saves DB writes
    cookie: {
      sameSite: cookieSecure ? 'none' : 'lax',
      secure: cookieSecure,
      maxAge: 1000 * 60 * 60 * 24 * 180, // 180 days — matches mobile app's refresh cycle
    },
    store,
  });
};

module.exports = { createSessionMiddleware };

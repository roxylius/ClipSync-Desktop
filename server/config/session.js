const session = require('express-session');
const MongoDBStore = require('connect-mongodb-session')(session);

/**
 * @param {Object} opts
 * @param {string} opts.mongoUri - MongoDB connection string for session store
 * @param {string} opts.collectionName - collection name to persist sessions
 * @param {string} opts.secret - session signing secret
 * @returns {Function} Express session middleware
 */
const createSessionMiddleware = ({ mongoUri, collectionName, secret }) => {
  const store = new MongoDBStore({
    uri: mongoUri,
    collection: collectionName,
  });

  store.on('error', (error) => {
    console.error('Session store error:', error);
  });

  return session({
    secret,
    resave: false,
    saveUninitialized: false, // Don't persist empty sessions — saves DB writes
    cookie: {
      sameSite: 'none', // Required for cross-origin requests from the Electron client
      secure: true,
      maxAge: 1000 * 60 * 60 * 24 * 180, // 180 days — matches mobile app's refresh cycle
    },
    store,
  });
};

module.exports = { createSessionMiddleware };

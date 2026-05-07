const session = require('express-session');
const MongoDBStore = require('connect-mongodb-session')(session);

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
    saveUninitialized: false,
    cookie: {
      sameSite: 'none',
      secure: true,
      maxAge: 1000 * 60 * 60 * 24 * 180,
    },
    store,
  });
};

module.exports = { createSessionMiddleware };

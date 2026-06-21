const express = require('express');
const cors = require('cors');
const passport = require('passport');
const { configurePassport } = require('./config/passport');
const { createSessionMiddleware } = require('./config/session');
const { logger: defaultLogger } = require('./config/logger');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const { createSyncRoutes } = require('./routes/syncRoutes');
const requestContext = require('./middleware/requestContext');
const errorHandler = require('./middleware/errorHandler');
const { createAllowedOrigins } = require('./config/origins');

/**
 * creates the Express app with all middleware, routes, and session wiring
 * @param {Object} opts
 * @param {Object} opts.env - validated env config from config/env.js
 * @param {Object} opts.logger - structured logger instance
 * @returns {{ app: import('express').Express, sessionMiddleware: Function }}
 */
const createApp = ({ env, logger = defaultLogger }) => {
  const app = express();

  const allowedOrigins = createAllowedOrigins(env);

  app.use(requestContext({ logger }));
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'DELETE'],
    })
  );
  app.use(express.urlencoded({ extended: true }));
  app.use(express.json());

  app.set('trust proxy', 1); // Required behind reverse proxy for secure cookies to work

  const sessionMiddleware = createSessionMiddleware({
    mongoUri: env.MONGODB_ATLAS,
    collectionName: env.MONGODB_SESSION,
    secret: env.SESSION_SECRET,
    cookieName: env.SESSION_COOKIE_NAME,
    cookieSecure: env.SESSION_COOKIE_SECURE,
    logger,
  });
  app.use(sessionMiddleware);

  configurePassport({ env });
  app.use(passport.initialize());
  app.use(passport.session());

  app.get('/', (req, res) => {
    res.send('server is up and running!');
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/user', userRoutes);
  app.use('/api/sync', createSyncRoutes({ secret: env.SESSION_SECRET }));

  // Backwards-compatible route aliases so existing clients still work
  // (signup.jsx posts to /api/login and /api/signup, not /api/auth/*)
  app.post('/api/login', require('./controllers/authController').login);
  app.get('/api/login/fail', require('./controllers/authController').loginFail);
  app.get('/api/login/success', require('./controllers/authController').loginSuccess);
  app.post('/api/signup', require('./controllers/authController').signup);
  app.delete('/api/logout', require('./controllers/authController').logout);

  app.use(errorHandler);

  // sessionMiddleware is returned so socketService can share the same session store
  return { app, sessionMiddleware };
};

module.exports = { createApp };

require('dotenv').config();

const { env } = require('./config/env');
const { connectDatabase } = require('./config/database');
const { logger } = require('./config/logger');
const { createApp } = require('./app');
const { createAllowedOrigins } = require('./config/origins');
const { createSocketService } = require('./services/socketService');

const start = async () => {
  await connectDatabase(env.MONGODB_ATLAS, { logger });

  const { app, sessionMiddleware } = createApp({ env, logger });
  const allowedOrigins = createAllowedOrigins(env);

  const server = app.listen(env.PORT, () => {
    logger.info('server_listening', { port: env.PORT });
  });

  // pass sessionMiddleware so sockets authenticate with the same session as HTTP
  createSocketService(server, sessionMiddleware, {
    logger,
    allowedOrigins,
    syncTokenSecret: env.SESSION_SECRET,
  });

  // Graceful shutdown lets in-flight requests finish before the process exits.
  const shutdown = () => {
    logger.info('server_shutdown_started');
    server.close(() => {
      logger.info('server_shutdown_completed');
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
};

start().catch((error) => {
  logger.error('server_start_failed', { error });
  process.exit(1);
});

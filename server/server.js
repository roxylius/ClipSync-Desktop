require('dotenv').config();

const { env } = require('./config/env');
const { connectDatabase } = require('./config/database');
const { createApp } = require('./app');
const { createSocketService } = require('./services/socketService');

const start = async () => {
  await connectDatabase(env.MONGODB_ATLAS);

  const { app, sessionMiddleware } = createApp({ env });

  const server = app.listen(env.PORT, () => {
    console.log('Server listening on port:', env.PORT);
  });

  // pass sessionMiddleware so sockets authenticate with the same session as HTTP
  createSocketService(server, sessionMiddleware);

  //graceful shutdown on SIGTERM/SIGINT — lets in-flight requests finish
  const shutdown = () => {
    console.log('Shutting down...');
    server.close(() => {
      console.log('Server closed');
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
};

start();

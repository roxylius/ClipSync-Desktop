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

  createSocketService(server, sessionMiddleware);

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

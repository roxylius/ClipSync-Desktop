const mongoose = require('mongoose');
const { logger: defaultLogger } = require('./logger');

/** @param {string} uri - MongoDB connection string */
const connectDatabase = async (uri, { logger = defaultLogger } = {}) => {
  try {
    await mongoose.connect(uri);
    logger.info('database_connected');
  } catch (err) {
    logger.error('database_connection_failed', { error: err });
    process.exit(1); // Hard exit — nothing works without the DB
  }
};

module.exports = { connectDatabase };

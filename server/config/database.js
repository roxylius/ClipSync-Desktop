const mongoose = require('mongoose');

/** @param {string} uri - MongoDB connection string */
const connectDatabase = async (uri) => {
  try {
    await mongoose.connect(uri);
    console.log('Successfully connected to database');
  } catch (err) {
    console.error('Database connection error:', err.message);
    process.exit(1); // Hard exit — nothing works without the DB
  }
};

module.exports = { connectDatabase };

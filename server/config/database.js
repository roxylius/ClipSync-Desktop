const mongoose = require('mongoose');

const connectDatabase = async (uri) => {
  try {
    await mongoose.connect(uri);
    console.log('Successfully connected to database');
  } catch (err) {
    console.error('Database connection error:', err.message);
    process.exit(1);
  }
};

module.exports = { connectDatabase };

const mongoose = require('mongoose');
const { config } = require('./env');

async function connectDatabase() {
  try {
    await mongoose.connect(config.MONGODB_URI);
    console.log(`Connected to MongoDB at ${config.MONGODB_URI}`);
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    throw err;
  }
}

module.exports = connectDatabase;


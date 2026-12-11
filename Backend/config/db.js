const mongoose = require('mongoose');
const config = require('./env');

const connectDB = async () => {
  if (!config.mongoUri) {
    throw new Error('MONGO_URI environment variable is not configured.');
  }

  const conn = await mongoose.connect(config.mongoUri);
  if (config.nodeEnv !== 'test') {
    console.log(`MongoDB connected: ${conn.connection.host}`);
  }
  return conn;
};

module.exports = connectDB;


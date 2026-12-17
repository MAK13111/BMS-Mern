import mongoose from 'mongoose';
import logger from '../core/logger.js';
import env from './env.js';

const PLACEHOLDER_URI = 'your_mongodb_connection_string';

/**
 * Connects to MongoDB using Mongoose and the MONGO_URI environment variable.
 * @returns {Promise<boolean>} True if connected, false if skipped or failed.
 */
export async function connectDB() {
  const mongoUri = env.mongoUri.trim();

  if (!mongoUri || mongoUri === PLACEHOLDER_URI) {
    logger.warn('MongoDB connection skipped: set a valid MONGO_URI in backend/.env');
    return false;
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    logger.info(`MongoDB connected: ${conn.connection.host}`);
    return true;
  } catch (error) {
    logger.error('MongoDB connection error', { message: error.message });
    return false;
  }
}

export default connectDB;

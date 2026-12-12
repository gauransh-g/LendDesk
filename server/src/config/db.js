import mongoose from 'mongoose';

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Connects Mongoose to MongoDB using modern default driver settings.
 */
export async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB');
  }
  await mongoose.connect(uri);
  return mongoose.connection;
}

/**
 * Closes the active Mongoose connection if open.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

/**
 * Returns a human-readable Mongoose connection status label.
 */
export function getDbStatus() {
  return DB_STATES[mongoose.connection.readyState] || 'unknown';
}

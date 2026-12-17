import mongoose from 'mongoose';
import createApp from './app.js';
import connectDB from './config/db.js';
import env from './config/env.js';
import logger from './core/logger.js';

let server;

/**
 * Gracefully shuts down the HTTP server and MongoDB connection.
 * @param {string} signal
 */
async function shutdown(signal) {
  logger.info(`Received ${signal}; shutting down gracefully`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
  process.exit(0);
}

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', {
    message: reason instanceof Error ? reason.message : String(reason),
  });
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', { message: error.message });
  process.exit(1);
});

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

async function startServer() {
  const app = await createApp();

  server = app.listen(env.port, () => {
    logger.info(`BMS backend server running on port ${env.port} (${env.nodeEnv})`);
  });

  await connectDB();
}

startServer();

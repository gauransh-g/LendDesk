import { env, getJwtSecret } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import app from './app.js';

async function startServer() {
  try {
    getJwtSecret();
    await connectDB(env.mongoUri);
    console.log('Connected to MongoDB');

    const server = app.listen(env.port, () => {
      console.log(`Server listening on http://localhost:${env.port} (${env.nodeEnv})`);
    });

    const shutdown = async (signal) => {
      console.log(`Received ${signal}, shutting down gracefully...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();

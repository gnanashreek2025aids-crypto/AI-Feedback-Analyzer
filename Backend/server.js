const app = require('./app');
const config = require('./config/env');
const connectDB = require('./config/db');
const { initRedis, closeRedis } = require('./config/redis');

const startServer = async () => {
  try {
    if (!config.jwtSecret) {
      throw new Error('JWT_SECRET environment variable must be set before starting the server.');
    }

    await connectDB();
    await initRedis();

    const server = app.listen(config.port, () => {
      console.log(`AI Feedback Analyzer API listening on port ${config.port} (${config.nodeEnv})`);
    });

    const shutdown = async (signal) => {
      console.log(`Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await closeRedis();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
};

startServer();


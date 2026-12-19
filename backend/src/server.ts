import 'dotenv/config';
import mongoose from 'mongoose';
import { app } from './app.js';
import { connectDatabase } from './config/db.js';
import { validateEnvironment } from './config/validateEnv.js';

const port = Number(process.env.PORT || 4000);

try {
  validateEnvironment();
  await connectDatabase();

  const server = app.listen(port, () => {
    console.info(`CampusLoop API listening on port ${port}.`);
  });
  server.on('error', (error: NodeJS.ErrnoException) => {
    console.error(error.code === 'EADDRINUSE'
      ? `Port ${port} is already in use. Stop the other process or change PORT in backend/.env.`
      : 'CampusLoop API could not start its HTTP server.');
    process.exit(1);
  });

  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = 45_000;

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.info(`CampusLoop API received ${signal}; shutting down gracefully.`);

    const forceExit = setTimeout(() => {
      console.error('Graceful shutdown timed out.');
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    server.close(async (error) => {
      try {
        await mongoose.disconnect();
        clearTimeout(forceExit);
        if (error) {
          console.error('HTTP server shutdown reported an error.');
          process.exitCode = 1;
        }
      } catch {
        process.exitCode = 1;
      }
    });
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
} catch (error) {
  console.error('CampusLoop API startup failed. Check backend environment and database connectivity.');
  if (process.env.NODE_ENV !== 'production' && error instanceof Error) {
    console.error(error.message);
  }
  process.exit(1);
}

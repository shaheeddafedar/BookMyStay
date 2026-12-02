import connectDb from "./config/db.js";
import { getEnv } from "./config/env.js";
import logger from "./config/logger.js";
import createApp from "./app.js";

const startServer = async () => {
  const env = getEnv();
  await connectDb(env.MONGODB_URI);
  
  
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "Server started");
  });

  const shutdown = (signal) => {
    logger.info({ signal }, "Shutting down server");
    server.close(() => {
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
};

startServer().catch((error) => {
  logger.error({ err: error }, "Failed to start server");
  process.exit(1);
});

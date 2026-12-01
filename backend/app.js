import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import pinoHttp from "pino-http";

import { getEnv } from "./config/env.js";
import logger from "./config/logger.js";
import { getDbHealth } from "./config/db.js";
import { sanitizeMongoInput } from "./middleware/validate.js";
import { apiLimiter } from "./middleware/rateLimiter.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import authRouter from "./routes/authroute.js";
import userRouter from "./routes/userroute.js";
import listingRouter from "./routes/listingroute.js";
import bookingRouter from "./routes/bookingroute.js";
import paymentRouter from "./routes/payment.route.js";
import aiRouter from "./routes/ai.route.js";

export const createApp = () => {
  const env = getEnv();
  const app = express();

  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    }),
  );

  if (env.NODE_ENV === "production") {
    app.use(pinoHttp({ logger }));
  }

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));
  app.use(cookieParser());
  app.use(sanitizeMongoInput);

  app.get("/api/v1/health", async (req, res) => {
    const db = await getDbHealth();
    const statusCode = db.connected && (!env.REQUIRE_TRANSACTIONS || db.transactionsSupported) ? 200 : 503;
    return res.status(statusCode).json({
      success: statusCode === 200,
      status: statusCode === 200 ? "ok" : "degraded",
      uptimeSeconds: Math.floor(process.uptime()),
      database: db,
    });
  });

  app.use("/api", apiLimiter);

  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/user", userRouter);
  app.use("/api/v1/users", userRouter);
  app.use("/api/v1/listing", listingRouter);
  app.use("/api/v1/listings", listingRouter);
  app.use("/api/v1/booking", bookingRouter);
  app.use("/api/v1/bookings", bookingRouter);
  app.use("/api/v1/payments", paymentRouter);
  app.use("/api/v1/ai", aiRouter);

  app.use("/api/auth", authRouter);
  app.use("/api/user", userRouter);
  app.use("/api/listing", listingRouter);
  app.use("/api/booking", bookingRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

export default createApp;

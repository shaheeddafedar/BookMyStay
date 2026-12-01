import pino from "pino";

const isTest = (process.env.NODE_ENV || process.env.NODE_ENVIRONMENT) === "test";

const logger = pino({
  level: process.env.LOG_LEVEL || (isTest ? "silent" : "info"),
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "*.password",
      "*.token",
      "*.JWT_SECRET",
      "*.GEMINI_API_KEY",
      "*.API_SECRET",
    ],
    censor: "[REDACTED]",
  },
});

export default logger;

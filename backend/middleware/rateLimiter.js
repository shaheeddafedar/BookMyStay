import rateLimit from "express-rate-limit";

const createLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        code: "RATE_LIMIT_EXCEEDED",
        message,
      });
    },
  });

export const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: "Too many authentication attempts, please try again later",
});

export const aiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "AI assistant rate limit reached, please try again shortly",
});

export const apiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 500,
  message: "Too many requests, please try again later",
});

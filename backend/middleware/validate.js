import { AppError } from "../utils/appError.js";

const stripDangerousKeys = (value) => {
  if (Array.isArray(value)) {
    return value.map(stripDangerousKeys);
  }
  if (value !== null && typeof value === "object" && !(value instanceof Date)) {
    const clean = {};
    for (const [key, nested] of Object.entries(value)) {
      if (key.startsWith("$") || key.includes(".")) {
        continue;
      }
      clean[key] = stripDangerousKeys(nested);
    }
    return clean;
  }
  return value;
};

export const sanitizeMongoInput = (req, res, next) => {
  if (req.body && typeof req.body === "object") {
    req.body = stripDangerousKeys(req.body);
  }
  if (req.params && typeof req.params === "object") {
    req.params = stripDangerousKeys(req.params);
  }
  if (req.query && typeof req.query === "object") {
    req.sanitizedQuery = stripDangerousKeys(req.query);
  }
  next();
};

export const validate = (schemas = {}) => {
  return (req, res, next) => {
    try {
      req.validated = {};

      if (schemas.params) {
        const parsedParams = schemas.params.parse(req.params);
        req.params = parsedParams;
        req.validated.params = parsedParams;
      }

      if (schemas.query) {
        const sourceQuery = req.sanitizedQuery || req.query;
        const parsedQuery = schemas.query.parse(sourceQuery);
        req.validated.query = parsedQuery;
      }

      if (schemas.body) {
        const parsedBody = schemas.body.parse(req.body);
        req.body = parsedBody;
        req.validated.body = parsedBody;
      }

      return next();
    } catch (error) {
      if (error.name === "ZodError") {
        return next(
          new AppError("Request validation failed", 400, "VALIDATION_ERROR", error.issues),
        );
      }
      return next(error);
    }
  };
};

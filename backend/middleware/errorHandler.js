import multer from "multer";
import logger from "../config/logger.js";
import { AppError } from "../utils/appError.js";
import { cleanupTempFiles } from "./multer.js";

const gatherFiles = (req) => {
  if (req.file) return [req.file];
  if (Array.isArray(req.files)) return req.files;
  if (req.files && typeof req.files === "object") {
    return Object.values(req.files).flat();
  }
  return [];
};

export const notFoundHandler = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, "ROUTE_NOT_FOUND"));
};

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const uploaded = gatherFiles(req);
  if (uploaded.length > 0) {
    cleanupTempFiles(uploaded);
  }

  if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && err.status === 400)) {
    return res.status(400).json({
      success: false,
      code: "INVALID_JSON",
      message: "Malformed JSON request payload",
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Uploaded file exceeds maximum allowed size"
        : err.message;
    return res.status(400).json({
      success: false,
      code: "UPLOAD_ERROR",
      message,
    });
  }

  if (err?.name === "CastError") {
    return res.status(400).json({
      success: false,
      code: "INVALID_ID",
      message: "Invalid resource identifier",
    });
  }

  if (err?.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      code: "SCHEMA_VALIDATION_ERROR",
      message: "Data validation failed",
      details: Object.values(err.errors || {}).map((e) => e.message),
    });
  }

  if (err?.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || {})[0] || "field";
    return res.status(409).json({
      success: false,
      code: "DUPLICATE_RESOURCE",
      message: `${duplicateField} already exists`,
    });
  }

  logger.error({ err, path: req.originalUrl, method: req.method }, "Unhandled server error");

  return res.status(500).json({
    success: false,
    code: "INTERNAL_SERVER_ERROR",
    message: "An unexpected server error occurred",
  });
};

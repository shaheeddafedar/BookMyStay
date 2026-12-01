import { AppError } from "../utils/appError.js";

export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.userRole) {
      return next(new AppError("Authentication required", 401, "AUTH_REQUIRED"));
    }
    if (!allowedRoles.includes(req.userRole)) {
      return next(new AppError("Insufficient permissions", 403, "FORBIDDEN"));
    }
    return next();
  };
};

export const requireOwnership = (loadResource, ownerField = "host") => {
  return async (req, res, next) => {
    try {
      const resource = await loadResource(req);
      if (!resource) {
        return next(new AppError("Resource not found", 404, "NOT_FOUND"));
      }
      if (req.userRole === "admin") {
        req.resource = resource;
        return next();
      }
      const ownerId = resource[ownerField]?._id || resource[ownerField];
      if (!ownerId || String(ownerId) !== String(req.userId)) {
        return next(new AppError("You do not have permission to access this resource", 403, "FORBIDDEN"));
      }
      req.resource = resource;
      return next();
    } catch (error) {
      return next(error);
    }
  };
};

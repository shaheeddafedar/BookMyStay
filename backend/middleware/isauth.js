import User from "../model/user.model.js";
import { verifyAuthToken } from "../config/token.js";
import { AppError } from "../utils/appError.js";

const extractToken = (req) => {
  if (req.cookies?.token) {
    return req.cookies.token;
  }
  const authHeader = req.headers?.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
};

const isAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(new AppError("Authentication required", 401, "AUTH_REQUIRED"));
    }

    let decoded;
    try {
      decoded = verifyAuthToken(token);
    } catch {
      return next(new AppError("Invalid or expired authentication token", 401, "INVALID_TOKEN"));
    }

    if (!decoded?.userId) {
      return next(new AppError("Invalid authentication payload", 401, "INVALID_TOKEN"));
    }

    const user = await User.findById(decoded.userId).select("_id name email role");
    if (!user) {
      return next(new AppError("User account no longer exists", 401, "USER_NOT_FOUND"));
    }

    req.userId = String(user._id);
    req.userRole = user.role;
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

export default isAuth;

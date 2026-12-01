import jwt from "jsonwebtoken";
import { getEnv } from "./env.js";

export const genToken = (userId, role = "guest") => {
  const { JWT_SECRET } = getEnv();
  return jwt.sign({ userId: String(userId), role }, JWT_SECRET, {
    expiresIn: "7d",
  });
};

export const verifyAuthToken = (token) => {
  const { JWT_SECRET } = getEnv();
  return jwt.verify(token, JWT_SECRET);
};

export const getAuthCookieOptions = () => {
  const { NODE_ENV } = getEnv();
  const isProd = NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  };
};

export const getClearAuthCookieOptions = () => {
  const { NODE_ENV } = getEnv();
  const isProd = NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
  };
};

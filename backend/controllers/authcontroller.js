import { getAuthCookieOptions, getClearAuthCookieOptions } from "../config/token.js";
import { authenticateUser, registerUser } from "../services/auth.service.js";

export const signup = async (req, res, next) => {
  try {
    const { user, token } = await registerUser(req.body);
    res.cookie("token", token, getAuthCookieOptions());
    return res.status(201).json(user);
  } catch (error) {
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { user, token } = await authenticateUser(req.body);
    res.cookie("token", token, getAuthCookieOptions());
    return res.status(200).json(user);
  } catch (error) {
    return next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    res.clearCookie("token", getClearAuthCookieOptions());
    return res.status(200).json({ success: true, message: "Logged out successfully" });
  } catch (error) {
    return next(error);
  }
};

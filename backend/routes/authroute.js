import express from "express";
import { signup, login, logout } from "../controllers/authcontroller.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { validate } from "../middleware/validate.js";
import { loginSchema, signupSchema } from "../validators/auth.validator.js";

const authRouter = express.Router();

authRouter.post("/signup", authLimiter, validate({ body: signupSchema }), signup);
authRouter.post("/login", authLimiter, validate({ body: loginSchema }), login);
authRouter.post("/logout", logout);

export default authRouter;

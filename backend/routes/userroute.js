import express from "express";
import isAuth from "../middleware/isauth.js";
import { validate } from "../middleware/validate.js";
import {
  changePasswordSchema,
  favoriteParamSchema,
  updateProfileSchema,
} from "../validators/user.validator.js";
import {
  getcurrentUser,
  getFavorites,
  getMe,
  toggleFavorite,
  updateMe,
  updateMyPassword,
} from "../controllers/usercontroller.js";

const userRouter = express.Router();

userRouter.get("/currentuser", isAuth, getcurrentUser);
userRouter.get("/me", isAuth, getMe);
userRouter.patch("/me", isAuth, validate({ body: updateProfileSchema }), updateMe);
userRouter.patch(
  "/me/password",
  isAuth,
  validate({ body: changePasswordSchema }),
  updateMyPassword,
);
userRouter.get("/me/favorites", isAuth, getFavorites);
userRouter.post(
  "/me/favorites/:listingId",
  isAuth,
  validate({ params: favoriteParamSchema }),
  toggleFavorite,
);

export default userRouter;

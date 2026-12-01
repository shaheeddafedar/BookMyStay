import bcrypt from "bcrypt";
import User from "../model/user.model.js";
import { genToken } from "../config/token.js";
import { AppError } from "../utils/appError.js";

const toPublicUser = (userDoc) => {
  const obj = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
  delete obj.password;
  return obj;
};

export const registerUser = async ({ name, email, password, role = "guest" }) => {
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError("An account with this email already exists", 409, "EMAIL_ALREADY_EXISTS");
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const created = await User.create({
    name,
    email,
    password: hashedPassword,
    role,
  });

  const token = genToken(created._id, created.role);
  return {
    user: toPublicUser(created),
    token,
  };
};

export const authenticateUser = async ({ email, password }) => {
  const user = await User.findOne({ email })
    .select("+password")
    .populate(
      "listing",
      "title image1 image2 image3 description rent rentPerNight rentPerMonth pricingModel category city landMark",
    );

  if (!user) {
    throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  const token = genToken(user._id, user.role);
  return {
    user: toPublicUser(user),
    token,
  };
};

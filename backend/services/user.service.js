import bcrypt from "bcrypt";
import Listing from "../model/listing.model.js";
import User from "../model/user.model.js";
import { AppError } from "../utils/appError.js";

export const getUserProfile = async (userId) => {
  const user = await User.findById(userId)
    .select("-password")
    .populate({
      path: "listing",
      select:
        "title image1 image2 image3 description rent rentPerNight rentPerMonth pricingModel category city landMark ratingsAverage ratingsCount virtualTours propertyVideo blockedDates",
      options: { sort: { createdAt: -1 } },
    })
    .populate({
      path: "favorites",
      select:
        "title image1 image2 image3 rentPerNight rentPerMonth pricingModel category city landMark ratingsAverage ratingsCount",
    });

  if (!user) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }
  return user;
};

export const updateUserProfile = async ({ userId, body }) => {
  const updates = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.phone !== undefined) updates.phone = body.phone;
  if (body.bio !== undefined) updates.bio = body.bio;
  if (body.becomeHost === true) updates.role = "host";

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updates },
    { returnDocument: "after", runValidators: true },
  ).select("-password");

  if (!user) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }

  return user;
};

export const changeUserPassword = async ({ userId, currentPassword, newPassword }) => {
  const user = await User.findById(userId).select("+password");
  if (!user) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) {
    throw new AppError("Current password is incorrect", 401, "INVALID_PASSWORD");
  }

  user.password = await bcrypt.hash(newPassword, 10);
  await user.save();
};

export const getUserFavorites = async (userId) => {
  const user = await User.findById(userId)
    .select("favorites")
    .populate("favorites");
  if (!user) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }
  return user.favorites || [];
};

export const toggleUserFavorite = async ({ userId, listingId }) => {
  const listingExists = await Listing.exists({ _id: listingId });
  if (!listingExists) {
    throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
  }

  const user = await User.findById(userId).select("favorites");
  if (!user) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }

  const alreadySaved = user.favorites.some((favId) => String(favId) === String(listingId));
  if (alreadySaved) {
    user.favorites = user.favorites.filter((favId) => String(favId) !== String(listingId));
  } else {
    user.favorites.push(listingId);
  }
  await user.save();

  return {
    favorited: !alreadySaved,
    favorites: user.favorites,
  };
};

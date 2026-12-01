import Booking from "../model/booking.model.js";
import {
  changeUserPassword,
  getUserFavorites,
  getUserProfile,
  toggleUserFavorite,
  updateUserProfile,
} from "../services/user.service.js";

export const getcurrentUser = async (req, res, next) => {
  try {
    const user = await getUserProfile(req.userId);
    const activeBookings = await Booking.find({
      guest: req.userId,
      status: { $in: ["pending_payment", "pending_host", "confirmed"] },
    })
      .populate("listing")
      .sort({ createdAt: -1 });

    const responseUser = user.toObject();
    responseUser.booking = activeBookings.map((b) => b.listing).filter(Boolean);

    return res.status(200).json(responseUser);
  } catch (error) {
    return next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await getUserProfile(req.userId);
    return res.status(200).json({ success: true, user });
  } catch (error) {
    return next(error);
  }
};

export const updateMe = async (req, res, next) => {
  try {
    const user = await updateUserProfile({ userId: req.userId, body: req.body });
    return res.status(200).json({ success: true, user });
  } catch (error) {
    return next(error);
  }
};

export const updateMyPassword = async (req, res, next) => {
  try {
    await changeUserPassword({
      userId: req.userId,
      currentPassword: req.body.currentPassword,
      newPassword: req.body.newPassword,
    });
    return res.status(200).json({ success: true, message: "Password updated successfully" });
  } catch (error) {
    return next(error);
  }
};

export const getFavorites = async (req, res, next) => {
  try {
    const favorites = await getUserFavorites(req.userId);
    return res.status(200).json({ success: true, favorites });
  } catch (error) {
    return next(error);
  }
};

export const toggleFavorite = async (req, res, next) => {
  try {
    const result = await toggleUserFavorite({
      userId: req.userId,
      listingId: req.params.listingId,
    });
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

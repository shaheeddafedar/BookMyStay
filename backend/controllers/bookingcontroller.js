import Booking from "../model/booking.model.js";
import {
  cancelBookingById,
  createBookingHold,
  getBookingDetailsForUser,
  getGuestBookings,
  getHostBookingsAndStats,
  processHostBookingAction,
  releasePendingHold,
} from "../services/booking.service.js";
import { AppError } from "../utils/appError.js";

export const createBooking = async (req, res, next) => {
  try {
    const listingId = req.params.id || req.body.listingId;
    if (!listingId) {
      return next(new AppError("Listing ID is required", 400, "MISSING_LISTING_ID"));
    }

    const booking = await createBookingHold({
      listingId,
      guestId: req.userId,
      checkIn: req.body.checkIn,
      checkOut: req.body.checkOut,
      guestsCount: req.body.guestsCount,
      pricingModel: req.body.pricingModel,
    });

    return res.status(201).json({ success: true, booking });
  } catch (error) {
    return next(error);
  }
};

export const getMyBookings = async (req, res, next) => {
  try {
    const bookings = await getGuestBookings(req.userId);
    return res.status(200).json({ success: true, bookings });
  } catch (error) {
    return next(error);
  }
};

export const getHostBookings = async (req, res, next) => {
  try {
    const result = await getHostBookingsAndStats(req.userId);
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

export const getBookingById = async (req, res, next) => {
  try {
    const booking = await getBookingDetailsForUser({
      bookingId: req.params.id,
      userId: req.userId,
      userRole: req.userRole,
    });
    return res.status(200).json({ success: true, booking });
  } catch (error) {
    return next(error);
  }
};

export const getBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findOne({
      listing: req.params.id,
      guest: req.userId,
      status: { $in: ["pending_payment", "pending_host", "confirmed"] },
    })
      .sort({ createdAt: -1 })
      .populate("host", "-password")
      .populate("guest", "-password")
      .populate("listing");

    if (!booking) {
      return next(new AppError("Booking not found", 404, "BOOKING_NOT_FOUND"));
    }

    return res.status(200).json(booking);
  } catch (error) {
    return next(error);
  }
};

export const hostAction = async (req, res, next) => {
  try {
    const booking = await processHostBookingAction({
      bookingId: req.params.id,
      hostId: req.userId,
      userRole: req.userRole,
      action: req.body.action,
    });
    return res.status(200).json({ success: true, booking });
  } catch (error) {
    return next(error);
  }
};

export const cancelBooking = async (req, res, next) => {
  try {
    let targetBooking = await Booking.findById(req.params.id);
    if (!targetBooking) {
      targetBooking = await Booking.findOne({
        listing: req.params.id,
        guest: req.userId,
        status: { $in: ["pending_payment", "pending_host", "confirmed"] },
      }).sort({ createdAt: -1 });
    }
    if (!targetBooking) {
      targetBooking = await Booking.findOne({
        listing: req.params.id,
        status: { $in: ["pending_payment", "pending_host", "confirmed"] },
      }).sort({ createdAt: -1 });
    }
    if (!targetBooking) {
      return next(new AppError("Booking not found", 404, "BOOKING_NOT_FOUND"));
    }

    const booking = await cancelBookingById({
      bookingId: targetBooking._id,
      userId: req.userId,
      userRole: req.userRole,
      reason: req.body?.reason,
    });
    return res.status(200).json({ success: true, message: "Booking cancelled", booking });
  } catch (error) {
    return next(error);
  }
};

export const releaseHold = async (req, res, next) => {
  try {
    const booking = await releasePendingHold({
      bookingId: req.params.id,
      userId: req.userId,
      userRole: req.userRole,
    });
    return res.status(200).json({ success: true, message: "Hold released", booking });
  } catch (error) {
    return next(error);
  }
};

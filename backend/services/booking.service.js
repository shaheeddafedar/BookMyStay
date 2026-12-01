import crypto from "crypto";
import { runInTransaction } from "../config/db.js";
import Booking from "../model/booking.model.js";
import Listing from "../model/listing.model.js";
import { AppError } from "../utils/appError.js";
import { calculateBookingQuote, getTodayUtc, normalizeUtcDate } from "../utils/pricing.js";

export const HOLD_DURATION_MS = 15 * 60 * 1000;
const DEFAULT_LOCK_TTL_MS = 30 * 1000;
const DEFAULT_HEARTBEAT_INTERVAL_MS = 10 * 1000;
const DEFAULT_WAIT_TIMEOUT_MS = 4 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const acquireListingLock = async (
  listingId,
  { lockTtlMs = DEFAULT_LOCK_TTL_MS, waitTimeoutMs = DEFAULT_WAIT_TIMEOUT_MS } = {},
) => {
  const token = crypto.randomUUID();
  const deadline = Date.now() + waitTimeoutMs;

  while (true) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + lockTtlMs);
    const locked = await Listing.findOneAndUpdate(
      {
        _id: listingId,
        $or: [{ bookingLockExpiresAt: null }, { bookingLockExpiresAt: { $lte: now } }],
      },
      {
        $set: {
          bookingLockToken: token,
          bookingLockExpiresAt: expiresAt,
        },
      },
      { returnDocument: "after" },
    );

    if (locked) {
      return { token, expiresAt };
    }

    const exists = await Listing.exists({ _id: listingId });
    if (!exists) {
      throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
    }

    if (Date.now() >= deadline) {
      throw new AppError(
        "Property is currently processing another reservation, please try again",
        409,
        "BOOKING_LOCK_BUSY",
      );
    }

    await sleep(40 + Math.floor(Math.random() * 40));
  }
};

export const startLockHeartbeat = (
  listingId,
  token,
  { lockTtlMs = DEFAULT_LOCK_TTL_MS, heartbeatIntervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS } = {},
) => {
  if (heartbeatIntervalMs <= 0) {
    return () => {};
  }

  let active = true;
  const timer = setInterval(async () => {
    if (!active) return;
    try {
      const nextExpiry = new Date(Date.now() + lockTtlMs);
      await Listing.updateOne(
        { _id: listingId, bookingLockToken: token },
        { $set: { bookingLockExpiresAt: nextExpiry } },
      );
    } catch {
      active = false;
    }
  }, heartbeatIntervalMs);

  if (typeof timer.unref === "function") {
    timer.unref();
  }

  return () => {
    active = false;
    clearInterval(timer);
  };
};

export const releaseListingLock = async (listingId, token) => {
  if (!token) return;
  await Listing.updateOne(
    { _id: listingId, bookingLockToken: token },
    { $set: { bookingLockToken: null, bookingLockExpiresAt: null } },
  );
};

export const expireStaleHolds = async (listingId = null, session = null) => {
  const now = new Date();
  const filter = {
    status: "pending_payment",
    holdExpiresAt: { $lte: now },
  };
  if (listingId) {
    filter.listing = listingId;
  }

  const query = Booking.updateMany(filter, {
    $set: {
      status: "expired",
      "paymentSummary.status": "expired",
    },
  });

  if (session) {
    query.session(session);
  }

  return query;
};

export const createBookingHold = async (
  { listingId, guestId, checkIn, checkOut, guestsCount = 1, pricingModel },
  options = {},
) => {
  const checkInUtc = normalizeUtcDate(checkIn);
  const checkOutUtc = normalizeUtcDate(checkOut);
  if (checkInUtc.getTime() < getTodayUtc().getTime()) {
    throw new AppError("Check-in date cannot be in the past", 400, "PAST_CHECKIN_DATE");
  }

  const lockTtlMs = options.lockTtlMs ?? DEFAULT_LOCK_TTL_MS;
  const heartbeatIntervalMs = options.heartbeatIntervalMs ?? DEFAULT_HEARTBEAT_INTERVAL_MS;
  const waitTimeoutMs = options.waitTimeoutMs ?? DEFAULT_WAIT_TIMEOUT_MS;

  const { token } = await acquireListingLock(listingId, { lockTtlMs, waitTimeoutMs });
  const stopHeartbeat = startLockHeartbeat(listingId, token, { lockTtlMs, heartbeatIntervalMs });

  try {
    if (typeof options.onBeforeTransaction === "function") {
      await options.onBeforeTransaction(token);
    }

    const booking = await runInTransaction(async (session) => {
      const now = new Date();
      await expireStaleHolds(listingId, session);

      const listing = await Listing.findById(listingId).session(session);
      if (!listing || listing.isActive === false) {
        throw new AppError("Listing not found or unavailable", 404, "LISTING_NOT_FOUND");
      }

      if (String(listing.host) === String(guestId)) {
        throw new AppError("Hosts cannot book their own property", 400, "SELF_BOOKING_FORBIDDEN");
      }

      if (guestsCount > listing.maxGuests) {
        throw new AppError(
          `Guest count cannot exceed maximum capacity of ${listing.maxGuests}`,
          400,
          "MAX_GUESTS_EXCEEDED",
        );
      }

      const blockedConflict = (listing.blockedDates || []).some(
        (range) => new Date(range.startDate) < checkOutUtc && new Date(range.endDate) > checkInUtc,
      );
      if (blockedConflict) {
        throw new AppError("Selected dates are blocked by the host", 409, "DATES_BLOCKED");
      }

      const quote = calculateBookingQuote({
        listing,
        checkIn: checkInUtc,
        checkOut: checkOutUtc,
        pricingModel,
      });

      const overlappingBooking = await Booking.findOne({
        listing: listingId,
        checkIn: { $lt: checkOutUtc },
        checkOut: { $gt: checkInUtc },
        $or: [
          { status: { $in: ["confirmed", "pending_host"] } },
          { status: "pending_payment", holdExpiresAt: { $gt: now } },
        ],
      }).session(session);

      if (overlappingBooking) {
        throw new AppError("Selected dates are no longer available", 409, "DATES_UNAVAILABLE");
      }

      if (typeof options.onBeforeCommit === "function") {
        await options.onBeforeCommit({ token, session });
      }

      const commitTime = new Date();
      const verifiedLock = await Listing.findOneAndUpdate(
        {
          _id: listingId,
          bookingLockToken: token,
          bookingLockExpiresAt: { $gt: commitTime },
        },
        {
          $set: {
            bookingLockToken: null,
            bookingLockExpiresAt: null,
          },
        },
        { session, returnDocument: "after" },
      );

      if (!verifiedLock) {
        throw new AppError(
          "Booking lock expired or was superseded before commit",
          409,
          "LOCK_EXPIRED",
        );
      }

      const holdExpiresAt = new Date(commitTime.getTime() + HOLD_DURATION_MS);
      const [created] = await Booking.create(
        [
          {
            host: listing.host,
            guest: guestId,
            listing: listing._id,
            status: "pending_payment",
            pricingModel: quote.pricingModel,
            checkIn: checkInUtc,
            checkOut: checkOutUtc,
            nights: quote.nights,
            months: quote.months,
            guestsCount,
            holdExpiresAt,
            lockTokenUsed: token,
            priceBreakdown: quote,
            totalRent: quote.totalAmount,
            paymentSummary: {
              status: "pending",
              isSimulated: true,
              attemptCount: 0,
            },
          },
        ],
        { session },
      );

      await created.populate([
        { path: "host", select: "name email avatar" },
        { path: "listing", select: "title city landMark image1 pricingModel bookingMode cancellationPolicy" },
      ]);

      return created;
    });

    return booking;
  } finally {
    stopHeartbeat();
    await releaseListingLock(listingId, token).catch(() => {});
  }
};

export const getGuestBookings = async (guestId) => {
  await expireStaleHolds();
  return Booking.find({ guest: guestId })
    .populate("listing", "title city landMark image1 rentPerNight rentPerMonth pricingModel cancellationPolicy ratingsAverage")
    .populate("host", "name email avatar")
    .sort({ createdAt: -1 });
};

export const getHostBookingsAndStats = async (hostId) => {
  await expireStaleHolds();
  const bookings = await Booking.find({ host: hostId })
    .populate("listing", "title city landMark image1 pricingModel bookingMode")
    .populate("guest", "name email avatar phone")
    .sort({ createdAt: -1 });

  let confirmedSimulatedTotal = 0;
  let confirmedCount = 0;
  let pendingApprovalCount = 0;
  let cancelledCount = 0;

  for (const booking of bookings) {
    if (booking.status === "confirmed" || booking.status === "completed") {
      confirmedCount += 1;
      confirmedSimulatedTotal += Number(booking.totalRent || 0);
    } else if (booking.status === "pending_host") {
      pendingApprovalCount += 1;
    } else if (booking.status === "cancelled") {
      cancelledCount += 1;
    }
  }

  return {
    bookings,
    stats: {
      totalReservations: bookings.length,
      confirmedCount,
      pendingApprovalCount,
      cancelledCount,
      confirmedSimulatedBookingVolume: confirmedSimulatedTotal,
      isSimulatedVolume: true,
      note: "All booking amounts reflect simulated test transactions only (no real money received).",
    },
  };
};

export const getBookingDetailsForUser = async ({ bookingId, userId, userRole }) => {
  await expireStaleHolds();
  const booking = await Booking.findById(bookingId)
    .populate("host", "name email avatar")
    .populate("guest", "name email avatar")
    .populate("listing");

  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  const isParticipant =
    String(booking.guest?._id || booking.guest) === String(userId) ||
    String(booking.host?._id || booking.host) === String(userId);

  if (!isParticipant && userRole !== "admin") {
    throw new AppError("You are not authorized to view this booking", 403, "FORBIDDEN");
  }

  return booking;
};

export const processHostBookingAction = async ({ bookingId, hostId, userRole, action }) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  if (String(booking.host) !== String(hostId) && userRole !== "admin") {
    throw new AppError("Only the property host can respond to this reservation", 403, "FORBIDDEN");
  }

  if (booking.status !== "pending_host") {
    throw new AppError(
      `Cannot ${action} booking in '${booking.status}' state`,
      409,
      "INVALID_BOOKING_STATE",
    );
  }

  if (action === "accept") {
    booking.status = "confirmed";
  } else {
    booking.status = "rejected";
    booking.paymentSummary.status = "refunded";
    booking.cancellation = {
      cancelledAt: new Date(),
      cancelledBy: hostId,
      reason: "Rejected by host",
      simulatedRefundAmount: booking.totalRent,
    };
  }

  await booking.save();
  return booking;
};

const computeSimulatedRefund = ({ booking, policy, cancelledByHost }) => {
  if (booking.status === "pending_payment") {
    return 0;
  }
  if (cancelledByHost) {
    return booking.totalRent;
  }
  const hoursUntilCheckIn = (new Date(booking.checkIn).getTime() - Date.now()) / (60 * 60 * 1000);
  if (policy === "flexible") {
    return hoursUntilCheckIn >= 24 ? booking.totalRent : Math.round(booking.totalRent * 0.5);
  }
  if (policy === "moderate") {
    if (hoursUntilCheckIn >= 120) return booking.totalRent;
    if (hoursUntilCheckIn >= 24) return Math.round(booking.totalRent * 0.5);
    return 0;
  }
  return hoursUntilCheckIn >= 168 ? Math.round(booking.totalRent * 0.5) : 0;
};

export const cancelBookingById = async ({ bookingId, userId, userRole, reason }) => {
  const booking = await Booking.findById(bookingId).populate("listing", "cancellationPolicy");
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  const isGuest = String(booking.guest) === String(userId);
  const isHost = String(booking.host) === String(userId);
  if (!isGuest && !isHost && userRole !== "admin") {
    throw new AppError("You are not authorized to cancel this booking", 403, "FORBIDDEN");
  }

  if (!["pending_payment", "pending_host", "confirmed"].includes(booking.status)) {
    throw new AppError(`Booking is already '${booking.status}'`, 409, "INVALID_BOOKING_STATE");
  }

  const policy = booking.listing?.cancellationPolicy || "flexible";
  const simulatedRefundAmount = computeSimulatedRefund({
    booking,
    policy,
    cancelledByHost: isHost && !isGuest,
  });

  if (booking.status === "pending_payment") {
    booking.status = "cancelled";
    booking.paymentSummary.status = "expired";
    booking.holdExpiresAt = new Date();
  } else {
    booking.status = "cancelled";
    if (simulatedRefundAmount > 0 && booking.paymentSummary.status === "succeeded") {
      booking.paymentSummary.status = "refunded";
    }
  }

  booking.cancellation = {
    cancelledAt: new Date(),
    cancelledBy: userId,
    reason: reason || "Cancelled by user",
    simulatedRefundAmount,
  };

  await booking.save();
  return booking;
};

export const releasePendingHold = async ({ bookingId, userId, userRole }) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  if (String(booking.guest) !== String(userId) && userRole !== "admin") {
    throw new AppError("You are not authorized to release this hold", 403, "FORBIDDEN");
  }

  if (booking.status !== "pending_payment") {
    throw new AppError(
      `Only pending_payment holds can be released (current: '${booking.status}')`,
      409,
      "INVALID_BOOKING_STATE",
    );
  }

  booking.status = "expired";
  booking.holdExpiresAt = new Date();
  booking.paymentSummary.status = "expired";
  await booking.save();
  return booking;
};

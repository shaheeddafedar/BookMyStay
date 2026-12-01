import crypto from "crypto";
import { runInTransaction } from "../config/db.js";
import Booking from "../model/booking.model.js";
import Listing from "../model/listing.model.js";
import Payment from "../model/payment.model.js";
import { AppError } from "../utils/appError.js";

export class SimulatedPaymentProvider {
  async execute({ amount, method, outcome, failureReason }) {
    const transactionRef = `SIM-${Date.now()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    if (outcome === "success") {
      return {
        status: "succeeded",
        transactionRef,
        amount,
        method,
        failureReason: "",
      };
    }
    return {
      status: "failed",
      transactionRef,
      amount,
      method,
      failureReason: failureReason || "Simulated payment failure",
    };
  }
}

const defaultPaymentProvider = new SimulatedPaymentProvider();

export const simulateBookingPayment = async (
  { bookingId, userId, outcome, method = "simulated_card", idempotencyKey, failureReason },
  provider = defaultPaymentProvider,
) => {
  const txResult = await runInTransaction(async (session) => {
    const now = new Date();

    if (idempotencyKey) {
      const existingPayment = await Payment.findOne({ idempotencyKey }).session(session);
      if (existingPayment) {
        if (String(existingPayment.user) !== String(userId)) {
          throw new AppError("Idempotency key belongs to another user", 403, "FORBIDDEN");
        }
        const existingBooking = await Booking.findById(existingPayment.booking)
          .populate("listing", "title city landMark image1 pricingModel bookingMode")
          .populate("host", "name email avatar")
          .session(session);
        return {
          idempotentReplay: true,
          expired: false,
          payment: existingPayment,
          booking: existingBooking,
        };
      }
    }

    const booking = await Booking.findById(bookingId).session(session);
    if (!booking) {
      throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
    }

    if (String(booking.guest) !== String(userId)) {
      throw new AppError("You are not authorized to pay for this booking", 403, "FORBIDDEN");
    }

    if (booking.status !== "pending_payment") {
      throw new AppError(
        `Payment cannot be processed for booking with status '${booking.status}'`,
        409,
        "INVALID_BOOKING_STATE",
      );
    }

    if (!booking.holdExpiresAt || booking.holdExpiresAt.getTime() <= now.getTime()) {
      booking.status = "expired";
      booking.paymentSummary.status = "expired";
      await booking.save({ session });
      return {
        expired: true,
        booking,
      };
    }

    const providerResult = await provider.execute({
      amount: booking.totalRent,
      method,
      outcome,
      failureReason,
    });

    const [payment] = await Payment.create(
      [
        {
          booking: booking._id,
          user: userId,
          amount: booking.totalRent,
          currency: "INR",
          provider: "simulated",
          method,
          status: providerResult.status,
          isSimulated: true,
          label: "SIMULATED_TEST_TRANSACTION",
          transactionRef: providerResult.transactionRef,
          ...(idempotencyKey ? { idempotencyKey } : {}),
          failureReason: providerResult.failureReason,
          processedAt: now,
        },
      ],
      { session },
    );

    booking.paymentSummary.attemptCount = Number(booking.paymentSummary.attemptCount || 0) + 1;
    booking.paymentSummary.latestTransactionRef = payment.transactionRef;
    booking.paymentSummary.isSimulated = true;

    if (providerResult.status === "succeeded") {
      const listing = await Listing.findById(booking.listing).select("bookingMode").session(session);
      const nextStatus = listing?.bookingMode === "request" ? "pending_host" : "confirmed";
      booking.status = nextStatus;
      booking.holdExpiresAt = null;
      booking.paymentSummary.status = "succeeded";
      booking.paymentSummary.lastFailureReason = "";
      booking.paymentSummary.paidAt = now;
    } else {
      booking.status = "pending_payment";
      booking.paymentSummary.status = "failed";
      booking.paymentSummary.lastFailureReason = providerResult.failureReason;
    }

    await booking.save({ session });
    await booking.populate([
      { path: "listing", select: "title city landMark image1 pricingModel bookingMode" },
      { path: "host", select: "name email avatar" },
    ]);

    return {
      expired: false,
      idempotentReplay: false,
      payment,
      booking,
    };
  });

  if (txResult.expired) {
    throw new AppError(
      "Your 15-minute reservation hold has expired and dates were released",
      410,
      "HOLD_EXPIRED",
    );
  }

  return txResult;
};

export const getPaymentsForBooking = async ({ bookingId, userId, userRole }) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  const isParticipant =
    String(booking.guest) === String(userId) || String(booking.host) === String(userId);
  if (!isParticipant && userRole !== "admin") {
    throw new AppError("You are not authorized to view payments for this booking", 403, "FORBIDDEN");
  }

  return Payment.find({ booking: bookingId }).sort({ createdAt: -1 });
};

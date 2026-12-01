import mongoose from "mongoose";

export const BOOKING_STATUSES = [
  "pending_payment",
  "pending_host",
  "confirmed",
  "rejected",
  "cancelled",
  "expired",
  "completed",
];

const priceBreakdownSchema = new mongoose.Schema(
  {
    pricingModel: {
      type: String,
      enum: ["nightly", "monthly"],
      required: true,
    },
    unitRate: { type: Number, required: true, min: 0 },
    unitsCount: { type: Number, required: true, min: 0 },
    nights: { type: Number, required: true, min: 1 },
    months: { type: Number, default: 0, min: 0 },
    extraNights: { type: Number, default: 0, min: 0 },
    proratedAmount: { type: Number, default: 0, min: 0 },
    baseAmount: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    serviceFee: { type: Number, required: true, min: 0 },
    tax: { type: Number, required: true, min: 0 },
    securityDeposit: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const bookingSchema = new mongoose.Schema(
  {
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    guest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Listing",
      required: true,
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: "pending_payment",
    },
    pricingModel: {
      type: String,
      enum: ["nightly", "monthly"],
      default: "nightly",
      required: true,
    },
    checkIn: {
      type: Date,
      required: true,
    },
    checkOut: {
      type: Date,
      required: true,
    },
    nights: {
      type: Number,
      default: 1,
      min: 1,
    },
    months: {
      type: Number,
      default: 0,
      min: 0,
    },
    guestsCount: {
      type: Number,
      default: 1,
      min: 1,
    },
    holdExpiresAt: {
      type: Date,
      default: null,
    },
    lockTokenUsed: {
      type: String,
      default: null,
    },
    priceBreakdown: {
      type: priceBreakdownSchema,
      default: undefined,
    },
    totalRent: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentSummary: {
      status: {
        type: String,
        enum: ["pending", "succeeded", "failed", "refunded", "expired"],
        default: "pending",
      },
      isSimulated: {
        type: Boolean,
        default: true,
      },
      latestTransactionRef: {
        type: String,
        default: "",
      },
      attemptCount: {
        type: Number,
        default: 0,
      },
      lastFailureReason: {
        type: String,
        default: "",
      },
      paidAt: {
        type: Date,
        default: null,
      },
    },
    cancellation: {
      cancelledAt: { type: Date, default: null },
      cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
      reason: { type: String, default: "" },
      simulatedRefundAmount: { type: Number, default: 0 },
    },
  },
  { timestamps: true },
);

bookingSchema.index({ listing: 1, status: 1, checkIn: 1, checkOut: 1 });
bookingSchema.index({ guest: 1, createdAt: -1 });
bookingSchema.index({ host: 1, status: 1, createdAt: -1 });
bookingSchema.index({ status: 1, holdExpiresAt: 1 });

const Booking = mongoose.model("Booking", bookingSchema);

export default Booking;

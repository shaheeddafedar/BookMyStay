import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: "INR",
    },
    provider: {
      type: String,
      enum: ["simulated"],
      default: "simulated",
    },
    method: {
      type: String,
      enum: ["simulated_card", "simulated_upi", "simulated_netbanking"],
      default: "simulated_card",
    },
    status: {
      type: String,
      enum: ["initiated", "succeeded", "failed", "refunded"],
      required: true,
    },
    isSimulated: {
      type: Boolean,
      default: true,
      immutable: true,
    },
    label: {
      type: String,
      default: "SIMULATED_TEST_TRANSACTION",
      immutable: true,
    },
    transactionRef: {
      type: String,
      required: true,
    },
    idempotencyKey: {
      type: String,
      default: undefined,
    },
    failureReason: {
      type: String,
      default: "",
    },
    processedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

paymentSchema.index({ booking: 1, createdAt: -1 });
paymentSchema.index({ transactionRef: 1 }, { unique: true });
paymentSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;

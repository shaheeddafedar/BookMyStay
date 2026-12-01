import { z } from "zod";
import { objectIdSchema } from "./common.validator.js";

export const simulatePaymentBodySchema = z.object({
  bookingId: objectIdSchema,
  outcome: z.enum(["success", "failure"]),
  method: z
    .enum(["simulated_card", "simulated_upi", "simulated_netbanking"])
    .optional()
    .default("simulated_card"),
  idempotencyKey: z.string().trim().min(4).max(100).optional(),
  failureReason: z.string().trim().max(200).optional(),
});

export const paymentBookingParamSchema = z.object({
  bookingId: objectIdSchema,
});

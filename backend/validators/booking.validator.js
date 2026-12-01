import { z } from "zod";
import { objectIdSchema } from "./common.validator.js";

export const createBookingBodySchema = z.object({
  listingId: objectIdSchema.optional(),
  checkIn: z.union([z.string().trim().min(1), z.date()]),
  checkOut: z.union([z.string().trim().min(1), z.date()]),
  guestsCount: z.coerce.number().int().min(1).max(50).optional().default(1),
  pricingModel: z.enum(["nightly", "monthly"]).optional(),
});

export const cancelBookingBodySchema = z
  .object({
    reason: z.string().trim().max(300).optional(),
  })
  .optional()
  .default({});

export const hostActionBodySchema = z.object({
  action: z.enum(["accept", "reject"]),
});

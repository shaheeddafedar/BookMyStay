import { z } from "zod";
import { objectIdSchema } from "./common.validator.js";

const parseRetainMediaIds = (val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (Array.isArray(val)) return val.map((item) => String(item).trim()).filter(Boolean);
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      return val
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return undefined;
};

export const createReviewBodySchema = z.object({
  bookingId: objectIdSchema.optional(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().default(""),
});

export const updateReviewBodySchema = z.object({
  rating: z.coerce.number().int().min(1).max(5).optional(),
  comment: z.string().trim().max(1000).optional(),
  retainMediaIds: z.any().transform(parseRetainMediaIds).optional(),
});

export const reviewItemParamSchema = z.object({
  id: objectIdSchema,
  reviewId: objectIdSchema,
});

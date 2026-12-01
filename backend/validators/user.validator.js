import { z } from "zod";
import { objectIdSchema } from "./common.validator.js";

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(25).optional(),
  bio: z.string().trim().max(500).optional(),
  becomeHost: z.boolean().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters").max(128),
});

export const favoriteParamSchema = z.object({
  listingId: objectIdSchema,
});

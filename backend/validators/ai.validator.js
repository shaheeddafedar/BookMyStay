import { z } from "zod";
import { objectIdSchema } from "./common.validator.js";

const amenitiesInputSchema = z.union([
  z.array(z.string().trim().min(1).max(40)),
  z
    .string()
    .trim()
    .transform((val) =>
      val
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    ),
]);

export const aiRequirementsSchema = z.object({
  city: z.string().trim().max(80).optional(),
  checkIn: z.string().trim().optional(),
  checkOut: z.string().trim().optional(),
  guests: z.coerce.number().int().min(1).max(30).optional(),
  bedrooms: z.coerce.number().int().min(0).max(20).optional(),
  maxBudget: z.coerce.number().positive().max(10000000).optional(),
  pricingModel: z.enum(["nightly", "monthly", "any"]).optional(),
  category: z
    .enum(["all", "villa", "farmHouse", "poolHouse", "rooms", "apartment", "pg", "cabin", "shop"])
    .optional(),
  amenities: amenitiesInputSchema.optional(),
});

export const recommendBodySchema = z
  .object({
    message: z.string().trim().max(1500).optional().default(""),
    requirements: aiRequirementsSchema.optional().default({}),
  })
  .refine(
    (data) =>
      data.message.length > 0 || Object.keys(data.requirements || {}).some((k) => data.requirements[k] !== undefined),
    { message: "Provide a search prompt or at least one stay requirement" },
  );

export const chatBodySchema = z.object({
  sessionId: objectIdSchema.optional(),
  message: z.string().trim().min(1, "Message is required").max(1500),
  requirements: aiRequirementsSchema.optional(),
});

export const sessionIdParamSchema = z.object({
  sessionId: objectIdSchema,
});

export const listSessionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(30).default(15),
});

export const geminiResponseSchema = z.object({
  reply: z.string().trim().min(1).max(2000),
  recommendations: z
    .array(
      z.object({
        listingId: z.string().trim().min(1),
        reason: z.string().trim().min(1).max(300),
      }),
    )
    .max(5)
    .default([]),
});

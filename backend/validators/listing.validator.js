import { z } from "zod";
import {
  BOOKING_MODES,
  CANCELLATION_POLICIES,
  LISTING_CATEGORIES,
  PRICING_MODELS,
} from "../model/listing.model.js";

const optionalPositiveNumber = z.preprocess(
  (val) => (val === "" || val === undefined || val === null ? undefined : Number(val)),
  z.number().finite().positive().optional(),
);

const optionalNonNegativeNumber = z.preprocess(
  (val) => (val === "" || val === undefined || val === null ? undefined : Number(val)),
  z.number().finite().min(0).optional(),
);

const optionalStringArray = z.preprocess((val) => {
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
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }
  return undefined;
}, z.array(z.string().max(60)).optional());

export const createListingBodySchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(140),
  description: z.string().trim().min(5, "Description is required").max(3000),
  city: z.string().trim().min(2, "City is required").max(100),
  landMark: z.string().trim().min(2, "Landmark is required").max(150),
  category: z.enum(LISTING_CATEGORIES),
  pricingModel: z.enum(PRICING_MODELS).optional().default("nightly"),
  rent: optionalPositiveNumber,
  rentPerNight: optionalPositiveNumber,
  rentPerMonth: optionalPositiveNumber,
  minStayNights: optionalPositiveNumber,
  minStayMonths: optionalPositiveNumber,
  weeklyDiscountPercent: optionalNonNegativeNumber,
  monthlyDiscountPercent: optionalNonNegativeNumber,
  securityDeposit: optionalNonNegativeNumber,
  maxGuests: optionalPositiveNumber,
  bedrooms: optionalNonNegativeNumber,
  bathrooms: optionalNonNegativeNumber,
  amenities: optionalStringArray,
  houseRules: optionalStringArray,
  bookingMode: z.enum(BOOKING_MODES).optional(),
  cancellationPolicy: z.enum(CANCELLATION_POLICIES).optional(),
});

export const updateListingBodySchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  description: z.string().trim().min(5).max(3000).optional(),
  city: z.string().trim().min(2).max(100).optional(),
  landMark: z.string().trim().min(2).max(150).optional(),
  category: z.enum(LISTING_CATEGORIES).optional(),
  pricingModel: z.enum(PRICING_MODELS).optional(),
  rent: optionalPositiveNumber,
  rentPerNight: optionalPositiveNumber,
  rentPerMonth: optionalPositiveNumber,
  minStayNights: optionalPositiveNumber,
  minStayMonths: optionalPositiveNumber,
  weeklyDiscountPercent: optionalNonNegativeNumber,
  monthlyDiscountPercent: optionalNonNegativeNumber,
  securityDeposit: optionalNonNegativeNumber,
  maxGuests: optionalPositiveNumber,
  bedrooms: optionalNonNegativeNumber,
  bathrooms: optionalNonNegativeNumber,
  amenities: optionalStringArray,
  houseRules: optionalStringArray,
  bookingMode: z.enum(BOOKING_MODES).optional(),
  cancellationPolicy: z.enum(CANCELLATION_POLICIES).optional(),
  isActive: z.preprocess(
    (v) => (v === "true" ? true : v === "false" ? false : v),
    z.boolean().optional(),
  ),
});

export const listListingsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  category: z.string().trim().max(40).optional(),
  pricingModel: z.enum(["nightly", "monthly"]).optional(),
  minPrice: optionalNonNegativeNumber,
  maxPrice: optionalPositiveNumber,
  guests: optionalPositiveNumber,
  bedrooms: optionalNonNegativeNumber,
  amenities: optionalStringArray,
  checkIn: z.string().trim().optional(),
  checkOut: z.string().trim().optional(),
  sort: z.enum(["newest", "price_asc", "price_desc", "rating_desc"]).optional().default("newest"),
  page: optionalPositiveNumber,
  limit: optionalPositiveNumber,
});

export const quoteQuerySchema = z.object({
  checkIn: z.string().trim().min(1, "checkIn is required"),
  checkOut: z.string().trim().min(1, "checkOut is required"),
  pricingModel: z.enum(["nightly", "monthly"]).optional(),
});

export const blockedDatesSchema = z.object({
  blockedDates: z.array(
    z.object({
      startDate: z.string().trim().min(1),
      endDate: z.string().trim().min(1),
      reason: z.string().trim().max(120).optional(),
    }),
  ),
});

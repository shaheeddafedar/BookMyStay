import { AppError } from "./appError.js";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const BILLING_MONTH_DAYS = 30;
export const SERVICE_FEE_RATE = 0.07;
export const TAX_RATE = 0.07;

const ISO_DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const normalizeUtcDate = (input) => {
  if (typeof input === "string") {
    const trimmed = input.trim();
    const match = ISO_DATE_ONLY_RE.exec(trimmed);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const utc = new Date(Date.UTC(year, month - 1, day));
      if (
        utc.getUTCFullYear() !== year ||
        utc.getUTCMonth() !== month - 1 ||
        utc.getUTCDate() !== day
      ) {
        throw new AppError("Invalid calendar date provided", 400, "INVALID_DATE");
      }
      return utc;
    }
  }

  const parsed = input instanceof Date ? new Date(input.getTime()) : new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError("Invalid date provided", 400, "INVALID_DATE");
  }
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
};

export const getTodayUtc = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
};

export const calculateNights = (checkIn, checkOut) => {
  const inUtc = normalizeUtcDate(checkIn);
  const outUtc = normalizeUtcDate(checkOut);
  const diff = Math.round((outUtc.getTime() - inUtc.getTime()) / MS_PER_DAY);
  if (diff <= 0) {
    throw new AppError("Check-out date must be after check-in date", 400, "INVALID_DATE_RANGE");
  }
  return diff;
};

export const addDaysUtc = (date, days) => {
  const utc = normalizeUtcDate(date);
  return new Date(utc.getTime() + days * MS_PER_DAY);
};

const clampDiscountPercent = (value) => {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return 0;
  return Math.min(100, Math.max(0, num));
};

export const calculateBookingQuote = ({ listing, checkIn, checkOut, pricingModel }) => {
  if (!listing) {
    throw new AppError("Listing is required for quote calculation", 400, "MISSING_LISTING");
  }

  const resolvedModel = pricingModel || (listing.pricingModel === "monthly" ? "monthly" : "nightly");
  if (resolvedModel !== "nightly" && resolvedModel !== "monthly") {
    throw new AppError("Pricing model must be nightly or monthly", 400, "INVALID_PRICING_MODEL");
  }

  const listingModel = listing.pricingModel || "nightly";
  if (listingModel !== "both" && listingModel !== resolvedModel) {
    throw new AppError(
      `This property does not support ${resolvedModel} bookings`,
      400,
      "UNSUPPORTED_PRICING_MODEL",
    );
  }

  const nights = calculateNights(checkIn, checkOut);

  if (resolvedModel === "nightly") {
    const unitRate = Number(listing.rentPerNight ?? listing.rent);
    if (!Number.isFinite(unitRate) || unitRate <= 0) {
      throw new AppError("Property nightly rate is not configured", 400, "INVALID_RATE");
    }

    const minStayNights = Number(listing.minStayNights || 1);
    if (nights < minStayNights) {
      throw new AppError(
        `Minimum stay for nightly bookings is ${minStayNights} night(s)`,
        400,
        "MIN_STAY_NOT_MET",
      );
    }

    const baseAmount = Math.round(nights * unitRate);
    const weeklyDiscount = clampDiscountPercent(listing.weeklyDiscountPercent);
    const monthlyDiscount = clampDiscountPercent(listing.monthlyDiscountPercent);

    let discountPercent = 0;
    if (nights >= 28) {
      discountPercent = Math.max(monthlyDiscount, weeklyDiscount);
    } else if (nights >= 7) {
      discountPercent = weeklyDiscount;
    }

    const discountAmount = Math.round((baseAmount * discountPercent) / 100);
    const discountedBase = baseAmount - discountAmount;
    const serviceFee = Math.round(discountedBase * SERVICE_FEE_RATE);
    const tax = Math.round(discountedBase * TAX_RATE);
    const securityDeposit = 0;
    const totalAmount = discountedBase + serviceFee + tax;

    return {
      pricingModel: "nightly",
      unitRate,
      unitsCount: nights,
      nights,
      months: 0,
      extraNights: 0,
      proratedAmount: 0,
      baseAmount,
      discountPercent,
      discountAmount,
      serviceFee,
      tax,
      securityDeposit,
      totalAmount,
    };
  }

  const unitRate = Number(listing.rentPerMonth ?? listing.rent);
  if (!Number.isFinite(unitRate) || unitRate <= 0) {
    throw new AppError("Property monthly rate is not configured", 400, "INVALID_RATE");
  }

  const minStayMonths = Number(listing.minStayMonths || 1);
  const minNightsRequired = minStayMonths * BILLING_MONTH_DAYS;
  if (nights < minNightsRequired) {
    throw new AppError(
      `Minimum stay for monthly rentals is ${minStayMonths} month(s) (${minNightsRequired} days)`,
      400,
      "MIN_STAY_NOT_MET",
    );
  }

  const months = Math.floor(nights / BILLING_MONTH_DAYS);
  const extraNights = nights % BILLING_MONTH_DAYS;
  const proratedAmount = Math.round((unitRate * extraNights) / BILLING_MONTH_DAYS);
  const baseAmount = Math.round(months * unitRate) + proratedAmount;
  const discountPercent = months >= 3 ? clampDiscountPercent(listing.monthlyDiscountPercent) : 0;
  const discountAmount = Math.round((baseAmount * discountPercent) / 100);
  const discountedBase = baseAmount - discountAmount;
  const serviceFee = Math.round(discountedBase * SERVICE_FEE_RATE);
  const tax = Math.round(discountedBase * TAX_RATE);
  const securityDeposit = Math.max(0, Math.round(Number(listing.securityDeposit || 0)));
  const totalAmount = discountedBase + serviceFee + tax + securityDeposit;

  return {
    pricingModel: "monthly",
    unitRate,
    unitsCount: Number((nights / BILLING_MONTH_DAYS).toFixed(2)),
    nights,
    months,
    extraNights,
    proratedAmount,
    baseAmount,
    discountPercent,
    discountAmount,
    serviceFee,
    tax,
    securityDeposit,
    totalAmount,
  };
};

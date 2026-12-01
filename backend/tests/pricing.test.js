import { describe, expect, it } from "vitest";
import { BILLING_MONTH_DAYS, calculateBookingQuote } from "../utils/pricing.js";

describe("Pricing and Monthly Proration Engine", () => {
  const dualListing = {
    pricingModel: "both",
    rentPerNight: 2000,
    rentPerMonth: 30000,
    minStayNights: 2,
    minStayMonths: 1,
    weeklyDiscountPercent: 10,
    monthlyDiscountPercent: 20,
    securityDeposit: 10000,
  };

  it("calculates nightly quote with fees and taxes", () => {
    const quote = calculateBookingQuote({
      listing: dualListing,
      checkIn: "2027-01-10",
      checkOut: "2027-01-13",
      pricingModel: "nightly",
    });

    expect(quote.pricingModel).toBe("nightly");
    expect(quote.nights).toBe(3);
    expect(quote.baseAmount).toBe(6000);
    expect(quote.discountAmount).toBe(0);
    expect(quote.serviceFee).toBe(420);
    expect(quote.tax).toBe(420);
    expect(quote.securityDeposit).toBe(0);
    expect(quote.totalAmount).toBe(6840);
  });

  it("applies weekly discount for nightly stays of 7 to 27 nights", () => {
    const quote = calculateBookingQuote({
      listing: dualListing,
      checkIn: "2027-02-01",
      checkOut: "2027-02-08",
      pricingModel: "nightly",
    });

    expect(quote.nights).toBe(7);
    expect(quote.baseAmount).toBe(14000);
    expect(quote.discountPercent).toBe(10);
    expect(quote.discountAmount).toBe(1400);
    expect(quote.serviceFee).toBe(Math.round(12600 * 0.07));
    expect(quote.tax).toBe(Math.round(12600 * 0.07));
  });

  it("calculates exact 30-day monthly stay without partial-period proration", () => {
    const quote = calculateBookingQuote({
      listing: dualListing,
      checkIn: "2027-03-01",
      checkOut: "2027-03-31",
      pricingModel: "monthly",
    });

    expect(BILLING_MONTH_DAYS).toBe(30);
    expect(quote.pricingModel).toBe("monthly");
    expect(quote.nights).toBe(30);
    expect(quote.months).toBe(1);
    expect(quote.extraNights).toBe(0);
    expect(quote.proratedAmount).toBe(0);
    expect(quote.baseAmount).toBe(30000);
    expect(quote.discountAmount).toBe(0);
    expect(quote.serviceFee).toBe(2100);
    expect(quote.tax).toBe(2100);
    expect(quote.securityDeposit).toBe(10000);
    expect(quote.totalAmount).toBe(44200);
  });

  it("applies consistent 30-day partial-period proration rule for 45 nights", () => {
    const quote = calculateBookingQuote({
      listing: dualListing,
      checkIn: "2027-04-01",
      checkOut: "2027-05-16",
      pricingModel: "monthly",
    });

    expect(quote.nights).toBe(45);
    expect(quote.months).toBe(1);
    expect(quote.extraNights).toBe(15);
    expect(quote.proratedAmount).toBe(15000);
    expect(quote.baseAmount).toBe(45000);
    expect(quote.serviceFee).toBe(3150);
    expect(quote.tax).toBe(3150);
    expect(quote.securityDeposit).toBe(10000);
    expect(quote.totalAmount).toBe(61300);
  });

  it("applies monthly discount for rentals of 3 or more full months", () => {
    const quote = calculateBookingQuote({
      listing: dualListing,
      checkIn: "2027-06-01",
      checkOut: "2027-08-30",
      pricingModel: "monthly",
    });

    expect(quote.nights).toBe(90);
    expect(quote.months).toBe(3);
    expect(quote.baseAmount).toBe(90000);
    expect(quote.discountPercent).toBe(20);
    expect(quote.discountAmount).toBe(18000);
    expect(quote.serviceFee).toBe(Math.round(72000 * 0.07));
    expect(quote.tax).toBe(Math.round(72000 * 0.07));
    expect(quote.totalAmount).toBe(72000 + 5040 + 5040 + 10000);
  });

  it("rejects bookings violating minimum stay or unsupported pricing model", () => {
    expect(() =>
      calculateBookingQuote({
        listing: dualListing,
        checkIn: "2027-01-10",
        checkOut: "2027-01-11",
        pricingModel: "nightly",
      }),
    ).toThrow(/Minimum stay for nightly bookings/);

    expect(() =>
      calculateBookingQuote({
        listing: dualListing,
        checkIn: "2027-01-01",
        checkOut: "2027-01-20",
        pricingModel: "monthly",
      }),
    ).toThrow(/Minimum stay for monthly rentals/);

    expect(() =>
      calculateBookingQuote({
        listing: { pricingModel: "nightly", rentPerNight: 1500 },
        checkIn: "2027-01-01",
        checkOut: "2027-02-05",
        pricingModel: "monthly",
      }),
    ).toThrow(/does not support monthly/);
  });

  it("rejects impossible calendar dates like Feb 30", () => {
    expect(() =>
      calculateBookingQuote({
        listing: dualListing,
        checkIn: "2027-02-30",
        checkOut: "2027-03-05",
        pricingModel: "nightly",
      }),
    ).toThrow(/Invalid calendar date/);
  });

  it("prevents discount inversion for 28+ night stays and clamps discount percent", () => {
    const weeklyOnlyListing = {
      pricingModel: "nightly",
      rentPerNight: 1000,
      weeklyDiscountPercent: 15,
      monthlyDiscountPercent: 0,
    };

    const quote = calculateBookingQuote({
      listing: weeklyOnlyListing,
      checkIn: "2027-05-01",
      checkOut: "2027-05-29",
      pricingModel: "nightly",
    });

    expect(quote.nights).toBe(28);
    expect(quote.discountPercent).toBe(15);
    expect(quote.discountAmount).toBe(4200);

    const extremeDiscount = calculateBookingQuote({
      listing: {
        pricingModel: "nightly",
        rentPerNight: 1000,
        weeklyDiscountPercent: 150,
      },
      checkIn: "2027-05-01",
      checkOut: "2027-05-08",
      pricingModel: "nightly",
    });

    expect(extremeDiscount.discountPercent).toBe(100);
    expect(extremeDiscount.totalAmount).toBe(0);
  });

  it("supports legacy rent field fallback on lean monthly listings", () => {
    const quote = calculateBookingQuote({
      listing: { pricingModel: "monthly", rent: 24000 },
      checkIn: "2027-08-01",
      checkOut: "2027-08-31",
      pricingModel: "monthly",
    });

    expect(quote.unitRate).toBe(24000);
    expect(quote.baseAmount).toBe(24000);
  });
});

import mongoose from "mongoose";

export const LISTING_CATEGORIES = [
  "villa",
  "farmHouse",
  "poolHouse",
  "rooms",
  "apartment",
  "pg",
  "cabin",
  "shop",
];

export const PRICING_MODELS = ["nightly", "monthly", "both"];
export const BOOKING_MODES = ["instant", "request"];
export const CANCELLATION_POLICIES = ["flexible", "moderate", "strict"];

const virtualTourSchema = new mongoose.Schema(
  {
    roomName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },
    imageUrl: {
      type: String,
      required: true,
      trim: true,
    },
    publicId: {
      type: String,
      required: true,
      trim: true,
    },
    order: {
      type: Number,
      default: 0,
      min: 0,
    },
    width: {
      type: Number,
      default: 0,
    },
    height: {
      type: Number,
      default: 0,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true },
);

const propertyVideoSchema = new mongoose.Schema(
  {
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
    posterUrl: { type: String, default: "" },
    duration: { type: Number, default: 0, min: 0, max: 30 },
    format: { type: String, default: "" },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    uploadedAt: { type: Date, default: null },
  },
  { _id: false },
);

const blockedDateRangeSchema = new mongoose.Schema(
  {
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "Host unavailable",
    },
  },
  { _id: true },
);

const listingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    image1: {
      type: String,
      required: true,
      trim: true,
    },
    image2: {
      type: String,
      required: true,
      trim: true,
    },
    image3: {
      type: String,
      required: true,
      trim: true,
    },
    imagePublicIds: {
      image1: { type: String, default: "" },
      image2: { type: String, default: "" },
      image3: { type: String, default: "" },
    },
    extraImages: [
      {
        url: { type: String, required: true },
        publicId: { type: String, default: "" },
      },
    ],
    virtualTours: {
      type: [virtualTourSchema],
      default: [],
    },
    propertyVideo: {
      type: propertyVideoSchema,
      default: () => ({}),
    },
    pricingModel: {
      type: String,
      enum: PRICING_MODELS,
      default: "nightly",
      required: true,
    },
    rentPerNight: {
      type: Number,
      min: 1,
    },
    rentPerMonth: {
      type: Number,
      min: 1,
    },
    rent: {
      type: Number,
      min: 1,
    },
    minStayNights: {
      type: Number,
      default: 1,
      min: 1,
    },
    minStayMonths: {
      type: Number,
      default: 1,
      min: 1,
    },
    weeklyDiscountPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 50,
    },
    monthlyDiscountPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 60,
    },
    securityDeposit: {
      type: Number,
      default: 0,
      min: 0,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    landMark: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: LISTING_CATEGORIES,
      required: true,
    },
    maxGuests: {
      type: Number,
      default: 2,
      min: 1,
      max: 50,
    },
    bedrooms: {
      type: Number,
      default: 1,
      min: 0,
      max: 30,
    },
    bathrooms: {
      type: Number,
      default: 1,
      min: 0,
      max: 30,
    },
    amenities: {
      type: [String],
      default: [],
    },
    houseRules: {
      type: [String],
      default: [],
    },
    bookingMode: {
      type: String,
      enum: BOOKING_MODES,
      default: "instant",
    },
    cancellationPolicy: {
      type: String,
      enum: CANCELLATION_POLICIES,
      default: "flexible",
    },
    blockedDates: {
      type: [blockedDateRangeSchema],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isBooked: {
      type: Boolean,
      default: false,
    },
    guest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    bookingLockToken: {
      type: String,
      default: null,
    },
    bookingLockExpiresAt: {
      type: Date,
      default: null,
    },
    ratingsAverage: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },
    ratingsCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    ratings: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },
  },
  { timestamps: true },
);

listingSchema.pre("validate", function () {
  if (this.isNew) {
    if (!this.rentPerNight && this.rent && (this.pricingModel === "nightly" || this.pricingModel === "both")) {
      this.rentPerNight = this.rent;
    }
    if (!this.rentPerMonth && this.rent && this.pricingModel === "monthly") {
      this.rentPerMonth = this.rent;
    }
  }
  if (!this.rent) {
    this.rent = this.rentPerNight || this.rentPerMonth;
  }

  if ((this.pricingModel === "nightly" || this.pricingModel === "both") && !(this.rentPerNight > 0)) {
    this.invalidate("rentPerNight", "rentPerNight is required for nightly pricing");
  }
  if ((this.pricingModel === "monthly" || this.pricingModel === "both") && !(this.rentPerMonth > 0)) {
    this.invalidate("rentPerMonth", "rentPerMonth is required for monthly pricing");
  }
});

listingSchema.index({ city: 1, category: 1, pricingModel: 1, rentPerNight: 1, rentPerMonth: 1, maxGuests: 1 });
listingSchema.index({ host: 1, createdAt: -1 });
listingSchema.index({ isActive: 1, createdAt: -1 });
listingSchema.index({ _id: 1, bookingLockToken: 1, bookingLockExpiresAt: 1 });
listingSchema.index({ title: "text", city: "text", landMark: "text", description: "text" });

const Listing = mongoose.model("Listing", listingSchema);

export default Listing;

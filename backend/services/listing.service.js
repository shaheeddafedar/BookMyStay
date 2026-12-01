import { runInTransaction } from "../config/db.js";
import Booking from "../model/booking.model.js";
import Listing from "../model/listing.model.js";
import Review from "../model/review.model.js";
import User from "../model/user.model.js";
import { AppError } from "../utils/appError.js";
import { calculateBookingQuote, normalizeUtcDate } from "../utils/pricing.js";
import {
  deleteCloudinaryAssetsQuietly,
  deleteCloudinaryVideoQuietly,
  uploadListingPhoto,
} from "./media.service.js";

const ACTIVE_BOOKING_FILTER = (now = new Date()) => ({
  $or: [
    { status: { $in: ["confirmed", "pending_host"] } },
    { status: "pending_payment", holdExpiresAt: { $gt: now } },
  ],
});

const buildSearchFilter = (query) => {
  const filter = { isActive: { $ne: false } };

  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ title: regex }, { city: regex }, { landMark: regex }, { description: regex }];
  }

  if (query.city) {
    const cityRegex = new RegExp(query.city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.city = cityRegex;
  }

  if (query.category && query.category !== "all" && query.category !== "trending") {
    filter.category = query.category;
  }

  if (query.pricingModel === "nightly") {
    filter.pricingModel = { $in: ["nightly", "both"] };
  } else if (query.pricingModel === "monthly") {
    filter.pricingModel = { $in: ["monthly", "both"] };
  }

  if (query.guests) {
    filter.maxGuests = { $gte: Number(query.guests) };
  }

  if (query.bedrooms) {
    filter.bedrooms = { $gte: Number(query.bedrooms) };
  }

  if (query.amenities && query.amenities.length > 0) {
    filter.amenities = { $all: query.amenities };
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const priceField = query.pricingModel === "monthly" ? "rentPerMonth" : "rentPerNight";
    const range = {};
    if (query.minPrice !== undefined) range.$gte = Number(query.minPrice);
    if (query.maxPrice !== undefined) range.$lte = Number(query.maxPrice);
    filter[priceField] = range;
  }

  return filter;
};

const getSortOption = (sort) => {
  switch (sort) {
    case "price_asc":
      return { rentPerNight: 1, rentPerMonth: 1, createdAt: -1 };
    case "price_desc":
      return { rentPerNight: -1, rentPerMonth: -1, createdAt: -1 };
    case "rating_desc":
      return { ratingsAverage: -1, ratingsCount: -1, createdAt: -1 };
    default:
      return { createdAt: -1 };
  }
};

export const listPublicListings = async (query = {}) => {
  const filter = buildSearchFilter(query);
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 12)));
  const skip = (page - 1) * limit;

  if (query.checkIn && query.checkOut) {
    const checkInUtc = normalizeUtcDate(query.checkIn);
    const checkOutUtc = normalizeUtcDate(query.checkOut);
    if (checkOutUtc <= checkInUtc) {
      throw new AppError("Check-out date must be after check-in date", 400, "INVALID_DATE_RANGE");
    }

    const now = new Date();
    const unavailableBookingListingIds = await Booking.distinct("listing", {
      checkIn: { $lt: checkOutUtc },
      checkOut: { $gt: checkInUtc },
      ...ACTIVE_BOOKING_FILTER(now),
    });

    const blockedListings = await Listing.distinct("_id", {
      blockedDates: {
        $elemMatch: {
          startDate: { $lt: checkOutUtc },
          endDate: { $gt: checkInUtc },
        },
      },
    });

    const excludedIds = [...unavailableBookingListingIds, ...blockedListings];
    if (excludedIds.length > 0) {
      filter._id = { $nin: excludedIds };
    }
  }

  const [items, total] = await Promise.all([
    Listing.find(filter)
      .sort(getSortOption(query.sort))
      .skip(skip)
      .limit(limit)
      .populate("host", "name avatar ratings"),
    Listing.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

export const getListingUnavailableRanges = async (listingId) => {
  const now = new Date();
  const [listing, bookings] = await Promise.all([
    Listing.findById(listingId).select("blockedDates"),
    Booking.find({
      listing: listingId,
      ...ACTIVE_BOOKING_FILTER(now),
    }).select("checkIn checkOut status holdExpiresAt"),
  ]);

  if (!listing) {
    throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
  }

  const bookingRanges = bookings.map((b) => ({
    startDate: b.checkIn,
    endDate: b.checkOut,
    type: b.status === "pending_payment" ? "hold" : "booked",
  }));

  const blockedRanges = (listing.blockedDates || []).map((r) => ({
    _id: r._id,
    startDate: r.startDate,
    endDate: r.endDate,
    reason: r.reason,
    type: "blocked",
  }));

  return [...bookingRanges, ...blockedRanges];
};

export const getListingDetails = async (listingId) => {
  const listing = await Listing.findById(listingId).populate("host", "name email avatar bio createdAt");
  if (!listing) {
    throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
  }

  const [unavailableDates, reviews] = await Promise.all([
    getListingUnavailableRanges(listingId),
    Review.find({ listing: listingId })
      .populate("guest", "name avatar")
      .sort({ createdAt: -1 })
      .limit(20),
  ]);

  return {
    listing,
    unavailableDates,
    reviews,
  };
};

export const getListingPriceQuote = async ({ listingId, checkIn, checkOut, pricingModel }) => {
  const listing = await Listing.findById(listingId);
  if (!listing) {
    throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
  }
  const unavailable = await getListingUnavailableRanges(listingId);
  const checkInUtc = normalizeUtcDate(checkIn);
  const checkOutUtc = normalizeUtcDate(checkOut);
  const hasConflict = unavailable.some(
    (range) => new Date(range.startDate) < checkOutUtc && new Date(range.endDate) > checkInUtc,
  );
  const quote = calculateBookingQuote({ listing, checkIn: checkInUtc, checkOut: checkOutUtc, pricingModel });
  return {
    available: !hasConflict,
    quote,
  };
};

export const createListingForHost = async ({ hostId, body, files }) => {
  if (!files?.image1?.[0] || !files?.image2?.[0] || !files?.image3?.[0]) {
    throw new AppError("A minimum of 3 standard property photos is required", 400, "MIN_PHOTOS_REQUIRED");
  }

  const uploadedPublicIds = [];
  try {
    const [img1, img2, img3] = await Promise.all([
      uploadListingPhoto(files.image1[0].path),
      uploadListingPhoto(files.image2[0].path),
      uploadListingPhoto(files.image3[0].path),
    ]);
    uploadedPublicIds.push(img1.publicId, img2.publicId, img3.publicId);

    return await runInTransaction(async (session) => {
      const [created] = await Listing.create(
        [
          {
            ...body,
            rent: body.rent ?? body.rentPerNight ?? body.rentPerMonth,
            rentPerNight:
              body.rentPerNight ??
              (body.pricingModel !== "monthly" ? body.rent : undefined),
            rentPerMonth:
              body.rentPerMonth ??
              (body.pricingModel === "monthly" ? body.rent : undefined),
            image1: img1.url,
            image2: img2.url,
            image3: img3.url,
            imagePublicIds: {
              image1: img1.publicId,
              image2: img2.publicId,
              image3: img3.publicId,
            },
            host: hostId,
          },
        ],
        { session },
      );

      const user = await User.findByIdAndUpdate(
        hostId,
        { $push: { listing: created._id }, $set: { role: "host" } },
        { returnDocument: "after", session },
      );
      if (!user) {
        throw new AppError("User not found", 404, "USER_NOT_FOUND");
      }
      return created;
    });
  } catch (error) {
    await deleteCloudinaryAssetsQuietly(uploadedPublicIds);
    throw error;
  }
};

export const updateListingByHost = async ({ listingId, body, files }) => {
  const newlyUploadedPublicIds = [];
  const replacedPublicIds = [];

  try {
    const listing = await Listing.findById(listingId);
    if (!listing) {
      throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
    }

    const mutableFields = [
      "title",
      "description",
      "city",
      "landMark",
      "category",
      "pricingModel",
      "minStayNights",
      "minStayMonths",
      "weeklyDiscountPercent",
      "monthlyDiscountPercent",
      "securityDeposit",
      "maxGuests",
      "bedrooms",
      "bathrooms",
      "amenities",
      "houseRules",
      "bookingMode",
      "cancellationPolicy",
      "isActive",
    ];

    for (const field of mutableFields) {
      if (body[field] !== undefined) {
        listing[field] = body[field];
      }
    }

    if (body.rentPerNight !== undefined) {
      listing.rentPerNight = body.rentPerNight;
    } else if (body.rent !== undefined && (listing.pricingModel === "nightly" || listing.pricingModel === "both")) {
      listing.rentPerNight = body.rent;
    }

    if (body.rentPerMonth !== undefined) {
      listing.rentPerMonth = body.rentPerMonth;
    } else if (body.rent !== undefined && listing.pricingModel === "monthly") {
      listing.rentPerMonth = body.rent;
    }

    if (body.rent !== undefined) {
      listing.rent = body.rent;
    } else if (body.rentPerNight !== undefined || body.rentPerMonth !== undefined) {
      listing.rent = listing.rentPerNight || listing.rentPerMonth;
    }

    for (const key of ["image1", "image2", "image3"]) {
      if (files?.[key]?.[0]) {
        const uploaded = await uploadListingPhoto(files[key][0].path);
        newlyUploadedPublicIds.push(uploaded.publicId);
        if (listing.imagePublicIds?.[key]) {
          replacedPublicIds.push(listing.imagePublicIds[key]);
        }
        listing[key] = uploaded.url;
        listing.imagePublicIds[key] = uploaded.publicId;
      }
    }

    if (!listing.image1 || !listing.image2 || !listing.image3) {
      throw new AppError("A minimum of 3 standard property photos is required", 400, "MIN_PHOTOS_REQUIRED");
    }

    await listing.save();
    await deleteCloudinaryAssetsQuietly(replacedPublicIds);
    return listing;
  } catch (error) {
    await deleteCloudinaryAssetsQuietly(newlyUploadedPublicIds);
    throw error;
  }
};

export const deleteListingByHost = async (listingId) => {
  const now = new Date();
  const activeBooking = await Booking.findOne({
    listing: listingId,
    checkOut: { $gt: now },
    ...ACTIVE_BOOKING_FILTER(now),
  });

  if (activeBooking) {
    throw new AppError(
      "Cannot delete listing while active or pending reservations exist",
      409,
      "ACTIVE_BOOKINGS_EXIST",
    );
  }

  const deletedListing = await runInTransaction(async (session) => {
    const listing = await Listing.findByIdAndDelete(listingId, { session });
    if (!listing) {
      throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
    }
    await User.findByIdAndUpdate(
      listing.host,
      { $pull: { listing: listing._id } },
      { session },
    );
    return listing;
  });

  const publicIds = [
    deletedListing.imagePublicIds?.image1,
    deletedListing.imagePublicIds?.image2,
    deletedListing.imagePublicIds?.image3,
    ...(deletedListing.extraImages || []).map((img) => img.publicId),
    ...(deletedListing.virtualTours || []).map((tour) => tour.publicId),
  ];
  await deleteCloudinaryAssetsQuietly(publicIds);
  if (deletedListing.propertyVideo?.publicId) {
    await deleteCloudinaryVideoQuietly(deletedListing.propertyVideo.publicId);
  }
  return deletedListing;
};

export const updateListingBlockedDates = async ({ listingId, blockedDates }) => {
  const normalizedRanges = blockedDates.map((range) => {
    const startDate = normalizeUtcDate(range.startDate);
    const endDate = normalizeUtcDate(range.endDate);
    if (endDate <= startDate) {
      throw new AppError("Blocked end date must be after start date", 400, "INVALID_DATE_RANGE");
    }
    return {
      startDate,
      endDate,
      reason: range.reason || "Host unavailable",
    };
  });

  const now = new Date();
  for (const range of normalizedRanges) {
    const conflict = await Booking.findOne({
      listing: listingId,
      checkIn: { $lt: range.endDate },
      checkOut: { $gt: range.startDate },
      ...ACTIVE_BOOKING_FILTER(now),
    });
    if (conflict) {
      throw new AppError(
        "Blocked date range conflicts with an existing booking or active payment hold",
        409,
        "BLOCK_CONFLICTS_WITH_BOOKING",
      );
    }
  }

  const listing = await Listing.findByIdAndUpdate(
    listingId,
    { $set: { blockedDates: normalizedRanges } },
    { returnDocument: "after", runValidators: true },
  );

  if (!listing) {
    throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
  }

  return listing;
};

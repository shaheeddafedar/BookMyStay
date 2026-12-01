import {
  createListingForHost,
  deleteListingByHost,
  getListingDetails,
  getListingPriceQuote,
  getListingUnavailableRanges,
  listPublicListings,
  updateListingBlockedDates,
  updateListingByHost,
} from "../services/listing.service.js";
import Listing from "../model/listing.model.js";
import { AppError } from "../utils/appError.js";

export const addListing = async (req, res, next) => {
  try {
    const listing = await createListingForHost({
      hostId: req.userId,
      body: req.body,
      files: req.files,
    });
    return res.status(201).json(listing);
  } catch (error) {
    return next(error);
  }
};

export const getListing = async (req, res, next) => {
  try {
    const listings = await Listing.find({ isActive: { $ne: false } }).sort({ createdAt: -1 });
    return res.status(200).json(listings);
  } catch (error) {
    return next(error);
  }
};

export const searchListings = async (req, res, next) => {
  try {
    const result = await listPublicListings(req.validated?.query || req.query);
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

export const findListing = async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) {
      return next(new AppError("Listing not found", 404, "LISTING_NOT_FOUND"));
    }
    return res.status(200).json(listing);
  } catch (error) {
    return next(error);
  }
};

export const getListingDetail = async (req, res, next) => {
  try {
    const data = await getListingDetails(req.params.id);
    return res.status(200).json({ success: true, ...data });
  } catch (error) {
    return next(error);
  }
};

export const getAvailability = async (req, res, next) => {
  try {
    const unavailableDates = await getListingUnavailableRanges(req.params.id);
    return res.status(200).json({ success: true, unavailableDates });
  } catch (error) {
    return next(error);
  }
};

export const getQuote = async (req, res, next) => {
  try {
    const query = req.validated?.query || req.query;
    const result = await getListingPriceQuote({
      listingId: req.params.id,
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      pricingModel: query.pricingModel,
    });
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

export const updateListing = async (req, res, next) => {
  try {
    const listing = await updateListingByHost({
      listingId: req.params.id,
      body: req.body,
      files: req.files,
    });
    return res.status(200).json(listing);
  } catch (error) {
    return next(error);
  }
};

export const deleListing = async (req, res, next) => {
  try {
    await deleteListingByHost(req.params.id);
    return res.status(200).json({ success: true, message: "Listing deleted" });
  } catch (error) {
    return next(error);
  }
};

export const updateAvailability = async (req, res, next) => {
  try {
    const listing = await updateListingBlockedDates({
      listingId: req.params.id,
      blockedDates: req.body.blockedDates,
    });
    return res.status(200).json({
      success: true,
      blockedDates: listing.blockedDates,
    });
  } catch (error) {
    return next(error);
  }
};

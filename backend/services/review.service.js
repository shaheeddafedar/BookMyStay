import mongoose from "mongoose";
import { runInTransaction } from "../config/db.js";
import { cleanupTempFiles } from "../middleware/multer.js";
import Booking from "../model/booking.model.js";
import Listing from "../model/listing.model.js";
import Review from "../model/review.model.js";
import { AppError } from "../utils/appError.js";
import {
  deleteCloudinaryAssetsQuietly,
  deleteCloudinaryVideoQuietly,
  uploadReviewPhoto,
  uploadReviewVideo,
} from "./media.service.js";

const MAX_REVIEW_IMAGES = 4;
const MAX_REVIEW_VIDEOS = 1;

const recalculateListingRating = async (listingId, session) => {
  const stats = await Review.aggregate([
    { $match: { listing: new mongoose.Types.ObjectId(String(listingId)) } },
    {
      $group: {
        _id: "$listing",
        avgRating: { $avg: "$rating" },
        count: { $sum: 1 },
      },
    },
  ]).session(session);

  const avg = stats[0] ? Number(stats[0].avgRating.toFixed(2)) : 0;
  const count = stats[0] ? stats[0].count : 0;

  await Listing.findByIdAndUpdate(
    listingId,
    {
      $set: {
        ratingsAverage: avg,
        ratingsCount: count,
        ratings: avg,
      },
    },
    { session },
  );

  return { ratingsAverage: avg, ratingsCount: count };
};

const flattenMulterFiles = (files) => {
  if (!files) return [];
  if (Array.isArray(files)) return files;
  return [...(files.images || []), ...(files.video || [])];
};

const cleanupReviewMediaItems = async (mediaItems = []) => {
  const imageIds = mediaItems
    .filter((item) => item.type === "image" && item.publicId)
    .map((item) => item.publicId);
  const videoIds = mediaItems
    .filter((item) => item.type === "video" && item.publicId)
    .map((item) => item.publicId);

  if (imageIds.length > 0) {
    await deleteCloudinaryAssetsQuietly(imageIds);
  }
  for (const vidId of videoIds) {
    await deleteCloudinaryVideoQuietly(vidId);
  }
};

const uploadIncomingReviewMedia = async (listingId, files = {}) => {
  const imageFiles = files?.images || [];
  const videoFiles = files?.video || [];

  const uploaded = [];
  try {
    for (const imgFile of imageFiles) {
      const res = await uploadReviewPhoto(imgFile.path, listingId);
      uploaded.push({
        type: "image",
        url: res.url,
        publicId: res.publicId,
        posterUrl: "",
        duration: 0,
        width: res.width || 0,
        height: res.height || 0,
      });
    }

    for (const vidFile of videoFiles) {
      const res = await uploadReviewVideo(
        vidFile.path,
        listingId,
        vidFile.detectedDuration || 0,
      );
      uploaded.push({
        type: "video",
        url: res.url,
        publicId: res.publicId,
        posterUrl: res.posterUrl || "",
        duration: res.duration || 0,
        width: res.width || 0,
        height: res.height || 0,
      });
    }

    return uploaded;
  } catch (error) {
    cleanupTempFiles(flattenMulterFiles(files));
    await cleanupReviewMediaItems(uploaded);
    throw error;
  }
};

export const listReviewsForListing = async (listingId) => {
  const exists = await Listing.exists({ _id: listingId });
  if (!exists) {
    throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
  }

  return Review.find({ listing: listingId })
    .populate("guest", "name avatar")
    .sort({ createdAt: -1 });
};

export const createReviewForListing = async ({
  listingId,
  guestId,
  bookingId,
  rating,
  comment = "",
  files = {},
}) => {
  const trimmedComment = String(comment || "").trim();
  const imageCount = (files?.images || []).length;
  const videoCount = (files?.video || []).length;

  if (imageCount > MAX_REVIEW_IMAGES) {
    cleanupTempFiles(flattenMulterFiles(files));
    throw new AppError(`Maximum ${MAX_REVIEW_IMAGES} review photos allowed`, 400, "REVIEW_MEDIA_LIMIT_EXCEEDED");
  }
  if (videoCount > MAX_REVIEW_VIDEOS) {
    cleanupTempFiles(flattenMulterFiles(files));
    throw new AppError("At most 1 review video is allowed", 400, "REVIEW_MEDIA_LIMIT_EXCEEDED");
  }

  if (trimmedComment.length < 5 && imageCount === 0 && videoCount === 0) {
    cleanupTempFiles(flattenMulterFiles(files));
    throw new AppError(
      "Review must include at least 5 characters or attach photos/video",
      400,
      "REVIEW_CONTENT_REQUIRED",
    );
  }

  const eligibilityFilter = bookingId
    ? { _id: bookingId, listing: listingId, guest: guestId }
    : { listing: listingId, guest: guestId, status: { $in: ["confirmed", "completed"] } };

  const preCheckBooking = await Booking.findOne(eligibilityFilter).sort({ checkIn: -1 });
  if (!preCheckBooking || !["confirmed", "completed"].includes(preCheckBooking.status)) {
    cleanupTempFiles(flattenMulterFiles(files));
    throw new AppError(
      "Only guests with a confirmed or completed stay can leave a review",
      403,
      "REVIEW_NOT_ELIGIBLE",
    );
  }

  const alreadyReviewed = await Review.exists({ booking: preCheckBooking._id });
  if (alreadyReviewed) {
    cleanupTempFiles(flattenMulterFiles(files));
    throw new AppError("A review has already been submitted for this stay", 409, "REVIEW_EXISTS");
  }

  const uploadedMedia = await uploadIncomingReviewMedia(listingId, files);

  try {
    return await runInTransaction(async (session) => {
      const eligibleBooking = await Booking.findOne(eligibilityFilter)
        .sort({ checkIn: -1 })
        .session(session);

      if (!eligibleBooking || !["confirmed", "completed"].includes(eligibleBooking.status)) {
        throw new AppError(
          "Only guests with a confirmed or completed stay can leave a review",
          403,
          "REVIEW_NOT_ELIGIBLE",
        );
      }

      const existingReview = await Review.findOne({ booking: eligibleBooking._id }).session(session);
      if (existingReview) {
        throw new AppError("A review has already been submitted for this stay", 409, "REVIEW_EXISTS");
      }

      const [created] = await Review.create(
        [
          {
            listing: listingId,
            booking: eligibleBooking._id,
            guest: guestId,
            rating,
            comment: trimmedComment,
            media: uploadedMedia,
          },
        ],
        { session },
      );

      const ratingSummary = await recalculateListingRating(listingId, session);
      await created.populate("guest", "name avatar");

      return {
        review: created,
        ratingSummary,
      };
    });
  } catch (error) {
    await cleanupReviewMediaItems(uploadedMedia);
    throw error;
  }
};

export const editReviewForListing = async ({
  listingId,
  reviewId,
  userId,
  rating,
  comment,
  retainMediaIds,
  files = {},
}) => {
  const existing = await Review.findOne({ _id: reviewId, listing: listingId });
  if (!existing) {
    cleanupTempFiles(flattenMulterFiles(files));
    throw new AppError("Review not found", 404, "REVIEW_NOT_FOUND");
  }

  if (String(existing.guest) !== String(userId)) {
    cleanupTempFiles(flattenMulterFiles(files));
    throw new AppError("You are not authorized to edit this review", 403, "FORBIDDEN");
  }

  const retainSet = retainMediaIds ? new Set(retainMediaIds) : null;
  const keptMedia = retainSet
    ? (existing.media || []).filter(
        (m) => retainSet.has(String(m._id)) || retainSet.has(m.publicId),
      )
    : [...(existing.media || [])];

  const removedMedia = retainSet
    ? (existing.media || []).filter(
        (m) => !retainSet.has(String(m._id)) && !retainSet.has(m.publicId),
      )
    : [];

  const totalImages = keptMedia.filter((m) => m.type === "image").length + (files?.images || []).length;
  const totalVideos = keptMedia.filter((m) => m.type === "video").length + (files?.video || []).length;

  if (totalImages > MAX_REVIEW_IMAGES) {
    cleanupTempFiles(flattenMulterFiles(files));
    throw new AppError(`Maximum ${MAX_REVIEW_IMAGES} review photos allowed`, 400, "REVIEW_MEDIA_LIMIT_EXCEEDED");
  }
  if (totalVideos > MAX_REVIEW_VIDEOS) {
    cleanupTempFiles(flattenMulterFiles(files));
    throw new AppError("At most 1 review video is allowed", 400, "REVIEW_MEDIA_LIMIT_EXCEEDED");
  }

  const nextComment = comment !== undefined ? String(comment).trim() : existing.comment;
  const hasAnyMedia = totalImages + totalVideos > 0;
  if (nextComment.length < 5 && !hasAnyMedia) {
    cleanupTempFiles(flattenMulterFiles(files));
    throw new AppError(
      "Review must include at least 5 characters or keep/attach photos/video",
      400,
      "REVIEW_CONTENT_REQUIRED",
    );
  }

  const newlyUploaded = await uploadIncomingReviewMedia(listingId, files);
  const nextMedia = [...keptMedia, ...newlyUploaded];

  let result;
  try {
    result = await runInTransaction(async (session) => {
      const reviewDoc = await Review.findOne({ _id: reviewId, listing: listingId }).session(session);
      if (!reviewDoc) {
        throw new AppError("Review not found", 404, "REVIEW_NOT_FOUND");
      }
      if (rating !== undefined) reviewDoc.rating = rating;
      if (comment !== undefined) reviewDoc.comment = nextComment;
      reviewDoc.media = nextMedia;
      reviewDoc.editedAt = new Date();
      await reviewDoc.save({ session });

      const ratingSummary = await recalculateListingRating(listingId, session);
      await reviewDoc.populate("guest", "name avatar");
      return {
        review: reviewDoc,
        ratingSummary,
      };
    });
  } catch (error) {
    await cleanupReviewMediaItems(newlyUploaded);
    throw error;
  }

  if (removedMedia.length > 0) {
    await cleanupReviewMediaItems(removedMedia);
  }

  return result;
};

export const deleteReviewById = async ({ listingId, reviewId, userId, userRole }) => {
  let removedMedia = [];
  const ratingSummary = await runInTransaction(async (session) => {
    const review = await Review.findOne({ _id: reviewId, listing: listingId }).session(session);
    if (!review) {
      throw new AppError("Review not found", 404, "REVIEW_NOT_FOUND");
    }

    if (String(review.guest) !== String(userId) && userRole !== "admin") {
      throw new AppError("You are not authorized to delete this review", 403, "FORBIDDEN");
    }

    removedMedia = [...(review.media || [])];
    await Review.deleteOne({ _id: review._id }).session(session);
    return recalculateListingRating(listingId, session);
  });

  if (removedMedia.length > 0) {
    await cleanupReviewMediaItems(removedMedia);
  }

  return ratingSummary;
};

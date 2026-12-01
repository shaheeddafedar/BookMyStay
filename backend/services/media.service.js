import {
  deleteFromCloudinary,
  deleteVideoFromCloudinary,
  uploadImageToCloudinary,
  uploadVideoToCloudinary,
} from "../config/cloudinary.js";
import logger from "../config/logger.js";

export const uploadListingPhoto = (filepath, folder = "bookmystay/listings") =>
  uploadImageToCloudinary(filepath, { folder });

export const uploadPanoramaPhoto = (filepath, listingId) =>
  uploadImageToCloudinary(filepath, {
    folder: `bookmystay/tours/${listingId}`,
    transformation: [{ width: 4096, crop: "limit", quality: "auto", fetch_format: "auto" }],
  });

export const uploadShowcaseVideo = (filepath, listingId, fallbackDuration = 0) =>
  uploadVideoToCloudinary(filepath, {
    folder: `bookmystay/videos/${listingId}`,
    maxDurationSeconds: 30,
    fallbackDuration,
  });

export const uploadReviewPhoto = (filepath, listingId) =>
  uploadImageToCloudinary(filepath, {
    folder: `bookmystay/reviews/${listingId}/images`,
    transformation: [{ width: 1920, crop: "limit", quality: "auto", fetch_format: "auto" }],
  });

export const uploadReviewVideo = (filepath, listingId, fallbackDuration = 0) =>
  uploadVideoToCloudinary(filepath, {
    folder: `bookmystay/reviews/${listingId}/videos`,
    maxDurationSeconds: 30,
    fallbackDuration,
  });

export const deleteCloudinaryAssetsQuietly = async (publicIds) => {
  for (const publicId of publicIds) {
    if (!publicId) continue;
    try {
      await deleteFromCloudinary(publicId);
    } catch (err) {
      logger.warn({ err, publicId }, "Failed to delete Cloudinary image");
    }
  }
};

export const deleteCloudinaryVideoQuietly = async (publicId) => {
  if (!publicId) return;
  try {
    await deleteVideoFromCloudinary(publicId);
  } catch (err) {
    logger.warn({ err, publicId }, "Failed to delete Cloudinary video");
  }
};

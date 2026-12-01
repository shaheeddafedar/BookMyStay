import { v2 as cloudinary } from "cloudinary";
import fs from "fs";
import { getEnv } from "./env.js";
import { AppError } from "../utils/appError.js";

let configured = false;

const ensureCloudinaryConfigured = () => {
  if (configured) return;
  const env = getEnv();
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new AppError("Cloudinary credentials are not configured", 500, "MEDIA_CONFIG_ERROR");
  }
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });
  configured = true;
};

const safeUnlink = (filepath) => {
  if (filepath && fs.existsSync(filepath)) {
    fs.unlinkSync(filepath);
  }
};

export const uploadImageToCloudinary = async (filepath, options = {}) => {
  if (!filepath) {
    throw new AppError("File path is required for upload", 400, "MISSING_FILE");
  }

  ensureCloudinaryConfigured();

  try {
    const uploadResult = await cloudinary.uploader.upload(filepath, {
      folder: options.folder || "bookmystay/listings",
      resource_type: "image",
      transformation: options.transformation,
    });
    safeUnlink(filepath);
    return {
      url: uploadResult.secure_url,
      publicId: uploadResult.public_id,
      width: uploadResult.width,
      height: uploadResult.height,
    };
  } catch (error) {
    safeUnlink(filepath);
    if (error instanceof AppError) throw error;
    throw new AppError("Image upload failed", 502, "MEDIA_UPLOAD_FAILED");
  }
};

const deriveVideoPosterUrl = (secureUrl) => {
  if (!secureUrl || typeof secureUrl !== "string") return "";
  return secureUrl.replace(/\/video\/upload\//, "/video/upload/so_0,f_jpg,q_auto/").replace(/\.\w+$/, ".jpg");
};

export const uploadVideoToCloudinary = async (filepath, options = {}) => {
  if (!filepath) {
    throw new AppError("Video file path is required for upload", 400, "MISSING_FILE");
  }

  const maxDurationSeconds = options.maxDurationSeconds || 30;
  ensureCloudinaryConfigured();

  let uploadedPublicId = "";
  try {
    const uploadResult = await cloudinary.uploader.upload(filepath, {
      folder: options.folder || "bookmystay/videos",
      resource_type: "video",
      transformation: options.transformation || [
        { width: 1280, crop: "limit", quality: "auto", fetch_format: "mp4" },
      ],
    });
    uploadedPublicId = uploadResult.public_id || "";
    safeUnlink(filepath);

    const serverDuration = Number(uploadResult.duration ?? options.fallbackDuration ?? 0);
    if (serverDuration > maxDurationSeconds) {
      if (uploadedPublicId) {
        await cloudinary.uploader.destroy(uploadedPublicId, { resource_type: "video" }).catch(() => {});
      }
      throw new AppError(
        `Video duration (${serverDuration.toFixed(1)}s) exceeds maximum ${maxDurationSeconds}s limit`,
        400,
        "VIDEO_DURATION_EXCEEDED",
      );
    }

    return {
      url: uploadResult.secure_url,
      publicId: uploadResult.public_id,
      posterUrl: deriveVideoPosterUrl(uploadResult.secure_url),
      duration: serverDuration,
      format: uploadResult.format || "mp4",
      width: uploadResult.width || 0,
      height: uploadResult.height || 0,
    };
  } catch (error) {
    safeUnlink(filepath);
    if (error instanceof AppError) throw error;
    throw new AppError("Video upload failed", 502, "MEDIA_UPLOAD_FAILED");
  }
};

export const deleteFromCloudinary = async (publicId) => {
  if (!publicId) return;
  ensureCloudinaryConfigured();
  await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
};

export const deleteVideoFromCloudinary = async (publicId) => {
  if (!publicId) return;
  ensureCloudinaryConfigured();
  await cloudinary.uploader.destroy(publicId, { resource_type: "video" });
};

const uploadOnCloudinary = async (filepath) => {
  const result = await uploadImageToCloudinary(filepath);
  return result.url;
};

export default uploadOnCloudinary;

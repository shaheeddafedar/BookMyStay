import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import multer from "multer";
import { fileTypeFromFile } from "file-type";
import { parseFile } from "music-metadata";
import { AppError } from "../utils/appError.js";

export const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const ALLOWED_VIDEO_MIME_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const STANDARD_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PANORAMA_MAX_BYTES = 15 * 1024 * 1024;
export const SHOWCASE_VIDEO_MAX_BYTES = 50 * 1024 * 1024;
export const MAX_VIDEO_DURATION_SECONDS = 30;

const tempUploadDir = path.join(os.tmpdir(), "bookmystay-uploads");

const ensureUploadDir = () => {
  if (!fs.existsSync(tempUploadDir)) {
    fs.mkdirSync(tempUploadDir, { recursive: true });
  }
};

const mimeToExtension = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    ensureUploadDir();
    cb(null, tempUploadDir);
  },
  filename: (req, file, cb) => {
    const ext = mimeToExtension[file.mimetype] || ".bin";
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const imageFileFilter = (req, file, cb) => {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
    return cb(
      new AppError("Only JPG, PNG, and WEBP image files are allowed", 400, "INVALID_FILE_TYPE"),
    );
  }
  return cb(null, true);
};

const videoFileFilter = (req, file, cb) => {
  if (!ALLOWED_VIDEO_MIME_TYPES.includes(file.mimetype)) {
    return cb(
      new AppError("Only MP4, WEBM, and MOV video files are allowed", 400, "INVALID_FILE_TYPE"),
    );
  }
  return cb(null, true);
};

const mixedMediaFileFilter = (req, file, cb) => {
  if (file.fieldname === "video") {
    return videoFileFilter(req, file, cb);
  }
  return imageFileFilter(req, file, cb);
};

export const createImageUpload = (maxFileSizeBytes = STANDARD_PHOTO_MAX_BYTES) =>
  multer({
    storage,
    fileFilter: imageFileFilter,
    limits: {
      fileSize: maxFileSizeBytes,
      files: 10,
    },
  });

export const createVideoUpload = (maxFileSizeBytes = SHOWCASE_VIDEO_MAX_BYTES) =>
  multer({
    storage,
    fileFilter: videoFileFilter,
    limits: {
      fileSize: maxFileSizeBytes,
      files: 1,
    },
  });

export const createMixedMediaUpload = ({
  maxFileSizeBytes = SHOWCASE_VIDEO_MAX_BYTES,
  maxFiles = 6,
} = {}) =>
  multer({
    storage,
    fileFilter: mixedMediaFileFilter,
    limits: {
      fileSize: maxFileSizeBytes,
      files: maxFiles,
    },
  });

const collectUploadedFiles = (req) => {
  const files = [];
  if (req.file) {
    files.push(req.file);
  }
  if (Array.isArray(req.files)) {
    files.push(...req.files);
  } else if (req.files && typeof req.files === "object") {
    for (const group of Object.values(req.files)) {
      if (Array.isArray(group)) {
        files.push(...group);
      }
    }
  }
  return files;
};

export const cleanupTempFiles = (files) => {
  for (const file of files) {
    if (file?.path && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
  }
};

export const extractMp4DurationSeconds = (buffer) => {
  let offset = 0;
  const searchMvhd = (start, end) => {
    let pos = start;
    while (pos + 8 <= end) {
      let boxSize = buffer.readUInt32BE(pos);
      const boxType = buffer.toString("ascii", pos + 4, pos + 8);
      let headerSize = 8;
      if (boxSize === 1 && pos + 16 <= end) {
        boxSize = Number(buffer.readBigUInt64BE(pos + 8));
        headerSize = 16;
      } else if (boxSize === 0) {
        boxSize = end - pos;
      }
      if (boxSize < headerSize || pos + boxSize > end) break;

      if (boxType === "mvhd") {
        const version = buffer.readUInt8(pos + headerSize);
        if (version === 0 && pos + headerSize + 20 <= pos + boxSize) {
          const timescale = buffer.readUInt32BE(pos + headerSize + 12);
          const duration = buffer.readUInt32BE(pos + headerSize + 16);
          if (timescale > 0) return duration / timescale;
        } else if (version === 1 && pos + headerSize + 32 <= pos + boxSize) {
          const timescale = buffer.readUInt32BE(pos + headerSize + 20);
          const duration = Number(buffer.readBigUInt64BE(pos + headerSize + 24));
          if (timescale > 0) return duration / timescale;
        }
      }

      if (["moov", "trak", "mdia"].includes(boxType)) {
        const nested = searchMvhd(pos + headerSize, pos + boxSize);
        if (nested !== null) return nested;
      }

      pos += boxSize;
    }
    return null;
  };
  return searchMvhd(offset, buffer.length);
};

export const inspectVideoMetadata = async (filepath) => {
  let duration = null;
  try {
    const metadata = await parseFile(filepath, { duration: true });
    if (Number.isFinite(metadata?.format?.duration) && metadata.format.duration > 0) {
      duration = metadata.format.duration;
    }
  } catch {
    duration = null;
  }

  if (duration === null) {
    const buffer = fs.readFileSync(filepath);
    const mp4Duration = extractMp4DurationSeconds(buffer);
    if (Number.isFinite(mp4Duration) && mp4Duration > 0) {
      duration = mp4Duration;
    }
  }

  return { duration };
};

export const verifyUploadedImages = async (req, res, next) => {
  const files = collectUploadedFiles(req);
  if (files.length === 0) {
    return next();
  }

  try {
    for (const file of files) {
      const detected = await fileTypeFromFile(file.path);
      if (!detected || !ALLOWED_IMAGE_MIME_TYPES.includes(detected.mime)) {
        cleanupTempFiles(files);
        return next(
          new AppError(
            "Uploaded file content does not match an allowed image format (JPG, PNG, WEBP)",
            400,
            "INVALID_FILE_SIGNATURE",
          ),
        );
      }
    }
    return next();
  } catch (error) {
    cleanupTempFiles(files);
    return next(error);
  }
};

export const verifyUploadedMedia = async (req, res, next) => {
  const files = collectUploadedFiles(req);
  if (files.length === 0) {
    return next();
  }

  try {
    for (const file of files) {
      const detected = await fileTypeFromFile(file.path);
      if (file.fieldname === "video") {
        if (!detected || !ALLOWED_VIDEO_MIME_TYPES.includes(detected.mime)) {
          cleanupTempFiles(files);
          return next(
            new AppError(
              "Uploaded video content does not match MP4, WEBM, or MOV",
              400,
              "INVALID_FILE_SIGNATURE",
            ),
          );
        }
        const { duration } = await inspectVideoMetadata(file.path);
        if (duration === null || !Number.isFinite(duration) || duration <= 0) {
          cleanupTempFiles(files);
          return next(
            new AppError(
              "Could not verify video duration from uploaded file metadata",
              400,
              "UNREADABLE_VIDEO_DURATION",
            ),
          );
        }
        if (duration > MAX_VIDEO_DURATION_SECONDS) {
          cleanupTempFiles(files);
          return next(
            new AppError(
              `Video duration (${duration.toFixed(1)}s) exceeds the ${MAX_VIDEO_DURATION_SECONDS}-second limit`,
              400,
              "VIDEO_DURATION_EXCEEDED",
            ),
          );
        }
        file.verifiedDuration = Number(duration.toFixed(2));
        file.verifiedMime = detected.mime;
      } else {
        if (!detected || !ALLOWED_IMAGE_MIME_TYPES.includes(detected.mime)) {
          cleanupTempFiles(files);
          return next(
            new AppError(
              "Uploaded image content does not match JPG, PNG, or WEBP",
              400,
              "INVALID_FILE_SIGNATURE",
            ),
          );
        }
        if (file.size > STANDARD_PHOTO_MAX_BYTES && file.fieldname === "images") {
          cleanupTempFiles(files);
          return next(
            new AppError("Review image exceeds 5MB maximum size", 400, "UPLOAD_ERROR"),
          );
        }
        file.verifiedMime = detected.mime;
      }
    }
    return next();
  } catch (error) {
    cleanupTempFiles(files);
    return next(error);
  }
};

const upload = createImageUpload(STANDARD_PHOTO_MAX_BYTES);

export default upload;

import sharp from "sharp";
import { cleanupTempFiles } from "../middleware/multer.js";
import Listing from "../model/listing.model.js";
import { AppError } from "../utils/appError.js";
import {
  deleteCloudinaryAssetsQuietly,
  deleteCloudinaryVideoQuietly,
  uploadPanoramaPhoto,
  uploadShowcaseVideo,
} from "./media.service.js";

const MAX_TOUR_SCENES = 12;

const inspectImageDimensions = async (filepath) => {
  try {
    const meta = await sharp(filepath).metadata();
    if (!meta?.width || !meta?.height) {
      throw new AppError("Could not read panorama image dimensions", 400, "INVALID_PANORAMA_IMAGE");
    }
    return { width: meta.width, height: meta.height };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Invalid panorama image file", 400, "INVALID_PANORAMA_IMAGE");
  }
};

const sortScenes = (scenes = []) => [...scenes].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

export const getVirtualToursAndVideo = async (listingId) => {
  const listing = await Listing.findById(listingId).select("title virtualTours propertyVideo");
  if (!listing) {
    throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
  }
  return {
    virtualTours: sortScenes(listing.virtualTours),
    propertyVideo: listing.propertyVideo?.url ? listing.propertyVideo : null,
  };
};

export const addVirtualTourScenes = async ({ listingId, files, body }) => {
  if (!files || files.length === 0) {
    throw new AppError("At least one 360° panoramic image is required", 400, "MISSING_PANORAMA");
  }

  const listing = await Listing.findById(listingId);
  if (!listing) {
    cleanupTempFiles(files);
    throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
  }

  if ((listing.virtualTours?.length || 0) + files.length > MAX_TOUR_SCENES) {
    cleanupTempFiles(files);
    throw new AppError(
      `A property can have at most ${MAX_TOUR_SCENES} 360° tour scenes`,
      400,
      "MAX_TOUR_SCENES_EXCEEDED",
    );
  }

  const dimensionsList = [];
  try {
    for (const file of files) {
      const dims = await inspectImageDimensions(file.path);
      dimensionsList.push(dims);
    }
  } catch (error) {
    cleanupTempFiles(files);
    throw error;
  }

  const uploadedAssets = [];
  try {
    for (const file of files) {
      const uploaded = await uploadPanoramaPhoto(file.path, listingId);
      uploadedAssets.push(uploaded);
    }

    const startOrder = listing.virtualTours.length;
    const roomNames = body.roomNames || (body.roomName ? [body.roomName] : []);
    const descriptions = body.descriptions || (body.description ? [body.description] : []);

    uploadedAssets.forEach((asset, idx) => {
      const dims = dimensionsList[idx];
      listing.virtualTours.push({
        roomName: roomNames[idx] || `Room ${startOrder + idx + 1}`,
        description: descriptions[idx] || "",
        imageUrl: asset.url,
        publicId: asset.publicId,
        order: startOrder + idx,
        width: asset.width || dims.width,
        height: asset.height || dims.height,
        uploadedAt: new Date(),
      });
    });

    await listing.save();
    return sortScenes(listing.virtualTours);
  } catch (error) {
    await deleteCloudinaryAssetsQuietly(uploadedAssets.map((a) => a.publicId));
    throw error;
  }
};

export const updateVirtualTourScene = async ({ listingId, tourId, body, file }) => {
  const listing = await Listing.findById(listingId);
  if (!listing) {
    if (file) cleanupTempFiles([file]);
    throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
  }

  const scene = listing.virtualTours.id(tourId);
  if (!scene) {
    if (file) cleanupTempFiles([file]);
    throw new AppError("Virtual tour scene not found", 404, "TOUR_SCENE_NOT_FOUND");
  }

  let newAsset = null;
  let oldPublicId = "";
  try {
    if (file) {
      const dims = await inspectImageDimensions(file.path);
      newAsset = await uploadPanoramaPhoto(file.path, listingId);
      oldPublicId = scene.publicId;
      scene.imageUrl = newAsset.url;
      scene.publicId = newAsset.publicId;
      scene.width = newAsset.width || dims.width;
      scene.height = newAsset.height || dims.height;
      scene.uploadedAt = new Date();
    }

    if (body.roomName !== undefined) scene.roomName = body.roomName;
    if (body.description !== undefined) scene.description = body.description;
    if (body.order !== undefined) scene.order = body.order;

    await listing.save();
    if (oldPublicId) {
      await deleteCloudinaryAssetsQuietly([oldPublicId]);
    }
    return sortScenes(listing.virtualTours);
  } catch (error) {
    if (file) cleanupTempFiles([file]);
    if (newAsset?.publicId) {
      await deleteCloudinaryAssetsQuietly([newAsset.publicId]);
    }
    throw error;
  }
};

export const reorderVirtualTourScenes = async ({ listingId, sceneIds }) => {
  const listing = await Listing.findById(listingId);
  if (!listing) {
    throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
  }

  const existingIds = new Set(listing.virtualTours.map((s) => String(s._id)));
  if (sceneIds.length !== existingIds.size || sceneIds.some((id) => !existingIds.has(String(id)))) {
    throw new AppError(
      "sceneIds must match all virtual tour scenes of this listing",
      400,
      "INVALID_SCENE_ORDER",
    );
  }

  sceneIds.forEach((sceneId, index) => {
    const scene = listing.virtualTours.id(sceneId);
    if (scene) scene.order = index;
  });

  await listing.save();
  return sortScenes(listing.virtualTours);
};

export const deleteVirtualTourScene = async ({ listingId, tourId }) => {
  const listing = await Listing.findById(listingId);
  if (!listing) {
    throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
  }

  const scene = listing.virtualTours.id(tourId);
  if (!scene) {
    throw new AppError("Virtual tour scene not found", 404, "TOUR_SCENE_NOT_FOUND");
  }

  const deletedPublicId = scene.publicId;
  scene.deleteOne();

  sortScenes(listing.virtualTours).forEach((item, index) => {
    item.order = index;
  });

  await listing.save();
  await deleteCloudinaryAssetsQuietly([deletedPublicId]);
  return sortScenes(listing.virtualTours);
};

export const uploadOrReplacePropertyVideo = async ({ listingId, file }) => {
  if (!file) {
    throw new AppError("A showcase video file is required", 400, "MISSING_VIDEO");
  }

  const listing = await Listing.findById(listingId);
  if (!listing) {
    cleanupTempFiles([file]);
    throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
  }

  const oldVideoPublicId = listing.propertyVideo?.publicId || "";
  let uploaded = null;

  try {
    uploaded = await uploadShowcaseVideo(file.path, listingId, file.verifiedDuration || 0);
    listing.propertyVideo = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      posterUrl: uploaded.posterUrl,
      duration: uploaded.duration,
      format: uploaded.format,
      width: uploaded.width,
      height: uploaded.height,
      uploadedAt: new Date(),
    };
    await listing.save();

    if (oldVideoPublicId && oldVideoPublicId !== uploaded.publicId) {
      await deleteCloudinaryVideoQuietly(oldVideoPublicId);
    }

    return listing.propertyVideo;
  } catch (error) {
    if (uploaded?.publicId) {
      await deleteCloudinaryVideoQuietly(uploaded.publicId);
    }
    throw error;
  }
};

export const deletePropertyVideo = async (listingId) => {
  const listing = await Listing.findById(listingId);
  if (!listing) {
    throw new AppError("Listing not found", 404, "LISTING_NOT_FOUND");
  }

  const oldPublicId = listing.propertyVideo?.publicId || "";
  listing.propertyVideo = {};
  await listing.save();

  if (oldPublicId) {
    await deleteCloudinaryVideoQuietly(oldPublicId);
  }
  return null;
};

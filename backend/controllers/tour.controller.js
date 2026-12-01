import {
  addVirtualTourScenes,
  deletePropertyVideo,
  deleteVirtualTourScene,
  getVirtualToursAndVideo,
  reorderVirtualTourScenes,
  updateVirtualTourScene,
  uploadOrReplacePropertyVideo,
} from "../services/tour.service.js";

export const getListingTours = async (req, res, next) => {
  try {
    const data = await getVirtualToursAndVideo(req.params.id);
    return res.status(200).json({ success: true, ...data });
  } catch (error) {
    return next(error);
  }
};

export const addTourScenes = async (req, res, next) => {
  try {
    const virtualTours = await addVirtualTourScenes({
      listingId: req.params.id,
      files: req.files || [],
      body: req.body,
    });
    return res.status(201).json({ success: true, virtualTours });
  } catch (error) {
    return next(error);
  }
};

export const updateTourScene = async (req, res, next) => {
  try {
    const virtualTours = await updateVirtualTourScene({
      listingId: req.params.id,
      tourId: req.params.tourId,
      body: req.body,
      file: req.file || null,
    });
    return res.status(200).json({ success: true, virtualTours });
  } catch (error) {
    return next(error);
  }
};

export const reorderTourScenes = async (req, res, next) => {
  try {
    const virtualTours = await reorderVirtualTourScenes({
      listingId: req.params.id,
      sceneIds: req.body.sceneIds,
    });
    return res.status(200).json({ success: true, virtualTours });
  } catch (error) {
    return next(error);
  }
};

export const removeTourScene = async (req, res, next) => {
  try {
    const virtualTours = await deleteVirtualTourScene({
      listingId: req.params.id,
      tourId: req.params.tourId,
    });
    return res.status(200).json({ success: true, virtualTours });
  } catch (error) {
    return next(error);
  }
};

export const uploadShowcaseVideoHandler = async (req, res, next) => {
  try {
    const propertyVideo = await uploadOrReplacePropertyVideo({
      listingId: req.params.id,
      file: req.file || null,
    });
    return res.status(200).json({ success: true, propertyVideo });
  } catch (error) {
    return next(error);
  }
};

export const removeShowcaseVideoHandler = async (req, res, next) => {
  try {
    await deletePropertyVideo(req.params.id);
    return res.status(200).json({ success: true, propertyVideo: null });
  } catch (error) {
    return next(error);
  }
};

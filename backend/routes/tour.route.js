import express from "express";
import isAuth from "../middleware/isauth.js";
import { requireOwnership } from "../middleware/authorize.js";
import {
  createImageUpload,
  createVideoUpload,
  PANORAMA_MAX_BYTES,
  SHOWCASE_VIDEO_MAX_BYTES,
  verifyUploadedImages,
  verifyUploadedMedia,
} from "../middleware/multer.js";
import { validate } from "../middleware/validate.js";
import Listing from "../model/listing.model.js";
import { idParamSchema } from "../validators/common.validator.js";
import {
  addTourScenesBodySchema,
  reorderTourScenesBodySchema,
  tourSceneParamSchema,
  updateTourSceneBodySchema,
} from "../validators/tour.validator.js";
import {
  addTourScenes,
  getListingTours,
  removeShowcaseVideoHandler,
  removeTourScene,
  reorderTourScenes,
  updateTourScene,
  uploadShowcaseVideoHandler,
} from "../controllers/tour.controller.js";

const tourRouter = express.Router({ mergeParams: true });
const panoramaUpload = createImageUpload(PANORAMA_MAX_BYTES);
const videoUpload = createVideoUpload(SHOWCASE_VIDEO_MAX_BYTES);

const loadListingById = (req) => Listing.findById(req.params.id);

tourRouter.get("/tours", validate({ params: idParamSchema }), getListingTours);

tourRouter.post(
  "/tours",
  isAuth,
  validate({ params: idParamSchema }),
  requireOwnership(loadListingById, "host"),
  panoramaUpload.array("panoramas", 6),
  verifyUploadedImages,
  validate({ body: addTourScenesBodySchema }),
  addTourScenes,
);

tourRouter.patch(
  "/tours/reorder",
  isAuth,
  validate({ params: idParamSchema, body: reorderTourScenesBodySchema }),
  requireOwnership(loadListingById, "host"),
  reorderTourScenes,
);

tourRouter.patch(
  "/tours/:tourId",
  isAuth,
  validate({ params: tourSceneParamSchema }),
  requireOwnership(loadListingById, "host"),
  panoramaUpload.single("panorama"),
  verifyUploadedImages,
  validate({ body: updateTourSceneBodySchema }),
  updateTourScene,
);

tourRouter.delete(
  "/tours/:tourId",
  isAuth,
  validate({ params: tourSceneParamSchema }),
  requireOwnership(loadListingById, "host"),
  removeTourScene,
);

tourRouter.post(
  "/video",
  isAuth,
  validate({ params: idParamSchema }),
  requireOwnership(loadListingById, "host"),
  videoUpload.single("video"),
  verifyUploadedMedia,
  uploadShowcaseVideoHandler,
);

tourRouter.put(
  "/video",
  isAuth,
  validate({ params: idParamSchema }),
  requireOwnership(loadListingById, "host"),
  videoUpload.single("video"),
  verifyUploadedMedia,
  uploadShowcaseVideoHandler,
);

tourRouter.delete(
  "/video",
  isAuth,
  validate({ params: idParamSchema }),
  requireOwnership(loadListingById, "host"),
  removeShowcaseVideoHandler,
);

export default tourRouter;

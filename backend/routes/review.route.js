import express from "express";
import isAuth from "../middleware/isauth.js";
import {
  createMixedMediaUpload,
  SHOWCASE_VIDEO_MAX_BYTES,
  verifyUploadedMedia,
} from "../middleware/multer.js";
import { validate } from "../middleware/validate.js";
import { idParamSchema } from "../validators/common.validator.js";
import {
  createReviewBodySchema,
  reviewItemParamSchema,
  updateReviewBodySchema,
} from "../validators/review.validator.js";
import {
  createListingReview,
  deleteListingReview,
  editListingReview,
  getListingReviews,
} from "../controllers/review.controller.js";

const reviewRouter = express.Router({ mergeParams: true });
const reviewMediaUpload = createMixedMediaUpload({
  maxFileSizeBytes: SHOWCASE_VIDEO_MAX_BYTES,
  maxFiles: 5,
}).fields([
  { name: "images", maxCount: 4 },
  { name: "video", maxCount: 1 },
]);

reviewRouter.get("/", validate({ params: idParamSchema }), getListingReviews);
reviewRouter.post(
  "/",
  isAuth,
  validate({ params: idParamSchema }),
  reviewMediaUpload,
  verifyUploadedMedia,
  validate({ body: createReviewBodySchema }),
  createListingReview,
);
reviewRouter.patch(
  "/:reviewId",
  isAuth,
  validate({ params: reviewItemParamSchema }),
  reviewMediaUpload,
  verifyUploadedMedia,
  validate({ body: updateReviewBodySchema }),
  editListingReview,
);
reviewRouter.delete(
  "/:reviewId",
  isAuth,
  validate({ params: reviewItemParamSchema }),
  deleteListingReview,
);

export default reviewRouter;

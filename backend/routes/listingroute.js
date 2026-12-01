import express from "express";
import isAuth from "../middleware/isauth.js";
import { requireOwnership } from "../middleware/authorize.js";
import upload, { verifyUploadedImages } from "../middleware/multer.js";
import { validate } from "../middleware/validate.js";
import Listing from "../model/listing.model.js";
import { idParamSchema } from "../validators/common.validator.js";
import {
  blockedDatesSchema,
  createListingBodySchema,
  listListingsQuerySchema,
  quoteQuerySchema,
  updateListingBodySchema,
} from "../validators/listing.validator.js";
import {
  addListing,
  deleListing,
  findListing,
  getAvailability,
  getListing,
  getListingDetail,
  getQuote,
  searchListings,
  updateAvailability,
  updateListing,
} from "../controllers/listingcontroller.js";
import reviewRouter from "./review.route.js";
import tourRouter from "./tour.route.js";

const listingRouter = express.Router();

const loadListingById = (req) => Listing.findById(req.params.id);

listingRouter.get("/", validate({ query: listListingsQuerySchema }), searchListings);
listingRouter.get("/get", getListing);
listingRouter.get("/findlistingbyid/:id", validate({ params: idParamSchema }), findListing);
listingRouter.get("/:id/availability", validate({ params: idParamSchema }), getAvailability);
listingRouter.get(
  "/:id/quote",
  validate({ params: idParamSchema, query: quoteQuerySchema }),
  getQuote,
);
listingRouter.use("/:id", tourRouter);
listingRouter.get("/:id", validate({ params: idParamSchema }), getListingDetail);

listingRouter.post(
  "/",
  isAuth,
  upload.fields([
    { name: "image1", maxCount: 1 },
    { name: "image2", maxCount: 1 },
    { name: "image3", maxCount: 1 },
  ]),
  verifyUploadedImages,
  validate({ body: createListingBodySchema }),
  addListing,
);

listingRouter.post(
  "/add",
  isAuth,
  upload.fields([
    { name: "image1", maxCount: 1 },
    { name: "image2", maxCount: 1 },
    { name: "image3", maxCount: 1 },
  ]),
  verifyUploadedImages,
  validate({ body: createListingBodySchema }),
  addListing,
);

listingRouter.patch(
  "/:id",
  isAuth,
  validate({ params: idParamSchema }),
  requireOwnership(loadListingById, "host"),
  upload.fields([
    { name: "image1", maxCount: 1 },
    { name: "image2", maxCount: 1 },
    { name: "image3", maxCount: 1 },
  ]),
  verifyUploadedImages,
  validate({ body: updateListingBodySchema }),
  updateListing,
);

listingRouter.post(
  "/update/:id",
  isAuth,
  validate({ params: idParamSchema }),
  requireOwnership(loadListingById, "host"),
  upload.fields([
    { name: "image1", maxCount: 1 },
    { name: "image2", maxCount: 1 },
    { name: "image3", maxCount: 1 },
  ]),
  verifyUploadedImages,
  validate({ body: updateListingBodySchema }),
  updateListing,
);

listingRouter.patch(
  "/:id/availability",
  isAuth,
  validate({ params: idParamSchema, body: blockedDatesSchema }),
  requireOwnership(loadListingById, "host"),
  updateAvailability,
);

listingRouter.delete(
  "/delete/:id",
  isAuth,
  validate({ params: idParamSchema }),
  requireOwnership(loadListingById, "host"),
  deleListing,
);

listingRouter.delete(
  "/:id",
  isAuth,
  validate({ params: idParamSchema }),
  requireOwnership(loadListingById, "host"),
  deleListing,
);

listingRouter.use("/:id/reviews", reviewRouter);

export default listingRouter;

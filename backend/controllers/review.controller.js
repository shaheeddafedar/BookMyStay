import {
  createReviewForListing,
  deleteReviewById,
  editReviewForListing,
  listReviewsForListing,
} from "../services/review.service.js";

export const getListingReviews = async (req, res, next) => {
  try {
    const reviews = await listReviewsForListing(req.params.id);
    return res.status(200).json({ success: true, reviews });
  } catch (error) {
    return next(error);
  }
};

export const createListingReview = async (req, res, next) => {
  try {
    const payload = req.validated?.body || req.body;
    const result = await createReviewForListing({
      listingId: req.params.id,
      guestId: req.userId,
      bookingId: payload.bookingId,
      rating: payload.rating,
      comment: payload.comment,
      files: req.files || {},
    });
    return res.status(201).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

export const editListingReview = async (req, res, next) => {
  try {
    const payload = req.validated?.body || req.body;
    const result = await editReviewForListing({
      listingId: req.params.id,
      reviewId: req.params.reviewId,
      userId: req.userId,
      rating: payload.rating,
      comment: payload.comment,
      retainMediaIds: payload.retainMediaIds,
      files: req.files || {},
    });
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

export const deleteListingReview = async (req, res, next) => {
  try {
    const ratingSummary = await deleteReviewById({
      listingId: req.params.id,
      reviewId: req.params.reviewId,
      userId: req.userId,
      userRole: req.userRole,
    });
    return res.status(200).json({ success: true, ratingSummary });
  } catch (error) {
    return next(error);
  }
};

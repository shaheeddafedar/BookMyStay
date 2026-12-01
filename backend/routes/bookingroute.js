import express from "express";
import isAuth from "../middleware/isauth.js";
import { validate } from "../middleware/validate.js";
import { idParamSchema } from "../validators/common.validator.js";
import {
  cancelBookingBodySchema,
  createBookingBodySchema,
  hostActionBodySchema,
} from "../validators/booking.validator.js";
import {
  cancelBooking,
  createBooking,
  getBooking,
  getBookingById,
  getHostBookings,
  getMyBookings,
  hostAction,
  releaseHold,
} from "../controllers/bookingcontroller.js";

const bookingRouter = express.Router();

bookingRouter.post("/", isAuth, validate({ body: createBookingBodySchema }), createBooking);
bookingRouter.post(
  "/create/:id",
  isAuth,
  validate({ params: idParamSchema, body: createBookingBodySchema }),
  createBooking,
);
bookingRouter.get("/my", isAuth, getMyBookings);
bookingRouter.get("/host", isAuth, getHostBookings);
bookingRouter.get("/listing/:id", isAuth, validate({ params: idParamSchema }), getBooking);
bookingRouter.get("/:id", isAuth, validate({ params: idParamSchema }), getBookingById);
bookingRouter.patch(
  "/:id/host-action",
  isAuth,
  validate({ params: idParamSchema, body: hostActionBodySchema }),
  hostAction,
);
bookingRouter.patch(
  "/:id/cancel",
  isAuth,
  validate({ params: idParamSchema, body: cancelBookingBodySchema }),
  cancelBooking,
);
bookingRouter.patch("/:id/release", isAuth, validate({ params: idParamSchema }), releaseHold);
bookingRouter.delete(
  "/cancel/:id",
  isAuth,
  validate({ params: idParamSchema, body: cancelBookingBodySchema }),
  cancelBooking,
);

export default bookingRouter;

import express from "express";
import isAuth from "../middleware/isauth.js";
import { validate } from "../middleware/validate.js";
import {
  paymentBookingParamSchema,
  simulatePaymentBodySchema,
} from "../validators/payment.validator.js";
import { listBookingPayments, simulatePayment } from "../controllers/payment.controller.js";

const paymentRouter = express.Router();

paymentRouter.post("/simulate", isAuth, validate({ body: simulatePaymentBodySchema }), simulatePayment);
paymentRouter.get(
  "/booking/:bookingId",
  isAuth,
  validate({ params: paymentBookingParamSchema }),
  listBookingPayments,
);

export default paymentRouter;

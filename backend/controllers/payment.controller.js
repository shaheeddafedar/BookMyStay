import { getPaymentsForBooking, simulateBookingPayment } from "../services/payment.service.js";

export const simulatePayment = async (req, res, next) => {
  try {
    const result = await simulateBookingPayment({
      bookingId: req.body.bookingId,
      userId: req.userId,
      outcome: req.body.outcome,
      method: req.body.method,
      idempotencyKey: req.body.idempotencyKey,
      failureReason: req.body.failureReason,
    });
    return res.status(200).json({
      success: true,
      isSimulated: true,
      ...result,
    });
  } catch (error) {
    return next(error);
  }
};

export const listBookingPayments = async (req, res, next) => {
  try {
    const payments = await getPaymentsForBooking({
      bookingId: req.params.bookingId,
      userId: req.userId,
      userRole: req.userRole,
    });
    return res.status(200).json({ success: true, isSimulated: true, payments });
  } catch (error) {
    return next(error);
  }
};

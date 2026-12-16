import { asyncHandler } from "../../utils/asyncHandler.js";
import * as paymentService from "./payment.service.js";
import * as refundService from "./refund.service.js";

export const createOrder = asyncHandler(async (req, res) => {
  const order = await paymentService.createPaymentOrder(
    req.user._id,
    req.body.bookingId
  );
  res.status(201).json({
    success: true,
    data: order,
  });
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const result = await paymentService.verifyAndCapturePayment(
    req.user._id,
    req.body
  );
  res.status(200).json({
    success: true,
    message: "Payment verified and booking confirmed.",
    data: result,
  });
});

export const recordFailure = asyncHandler(async (req, res) => {
  const payment = await paymentService.recordPaymentFailure(
    req.user._id,
    req.body
  );
  res.status(200).json({
    success: true,
    data: payment,
  });
});

export const listBookingPayments = asyncHandler(async (req, res) => {
  const payments = await paymentService.getPaymentsForBooking(
    req.user._id,
    req.params.bookingId
  );
  res.status(200).json({
    success: true,
    data: payments,
  });
});

export const listMyRefunds = asyncHandler(async (req, res) => {
  const refunds = await refundService.listMyRefunds(req.user._id);
  res.status(200).json({
    success: true,
    data: refunds,
  });
});

export const getBookingRefund = asyncHandler(async (req, res) => {
  const refund = await refundService.getRefundForBooking(
    req.user._id,
    req.params.bookingId
  );
  res.status(200).json({
    success: true,
    data: refund,
  });
});

export const adminUpdateRefundStatus = asyncHandler(async (req, res) => {
  const refund = await refundService.updateRefundStatusByAdmin(
    req.params.refundId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: `Refund status updated to ${refund.status}.`,
    data: refund,
  });
});

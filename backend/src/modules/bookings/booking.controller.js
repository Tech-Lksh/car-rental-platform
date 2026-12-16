import { asyncHandler } from "../../utils/asyncHandler.js";
import * as bookingService from "./booking.service.js";

export const getQuote = asyncHandler(async (req, res) => {
  const quote = await bookingService.calculateBookingQuote(req.user._id, req.body);
  res.status(200).json({
    success: true,
    data: quote,
  });
});

export const createBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.createCustomerBooking(
    req.user._id,
    req.body
  );
  res.status(201).json({
    success: true,
    message: "Booking created successfully.",
    data: booking,
  });
});

export const listMyBookings = asyncHandler(async (req, res) => {
  const { bucket } = req.validatedQuery || {};
  const result = await bookingService.listCustomerBookings(req.user._id, bucket);
  res.status(200).json({
    success: true,
    data: result.bookings,
    counts: result.counts,
  });
});

export const getBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.getCustomerBookingById(
    req.user._id,
    req.params.bookingId
  );
  res.status(200).json({
    success: true,
    data: booking,
  });
});

export const getCancellationPreview = asyncHandler(async (req, res) => {
  const preview = await bookingService.getCancellationPreview(
    req.user._id,
    req.params.bookingId
  );
  res.status(200).json({
    success: true,
    data: preview,
  });
});

export const cancelBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.cancelCustomerBooking(
    req.user._id,
    req.params.bookingId,
    req.body?.reason
  );
  res.status(200).json({
    success: true,
    message: "Booking cancelled successfully.",
    data: result.booking,
    refund: result.refund,
    refundBreakdown: result.refundBreakdown,
  });
});

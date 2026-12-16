import { asyncHandler } from "../../utils/asyncHandler.js";
import * as vendorBookingService from "./vendorBooking.service.js";

export const listBookings = asyncHandler(async (req, res) => {
  const data = await vendorBookingService.listVendorBookings(
    req.user._id,
    req.validatedQuery
  );
  res.status(200).json({
    success: true,
    data,
  });
});

export const acceptBooking = asyncHandler(async (req, res) => {
  const booking = await vendorBookingService.acceptVendorBooking(
    req.user._id,
    req.params.bookingId
  );
  res.status(200).json({
    success: true,
    message: `Booking ${booking.bookingCode} accepted`,
    data: booking,
  });
});

export const rejectBooking = asyncHandler(async (req, res) => {
  const result = await vendorBookingService.rejectVendorBooking(
    req.user._id,
    req.params.bookingId,
    req.body.reason
  );
  res.status(200).json({
    success: true,
    message: `Booking ${result.booking.bookingCode} rejected`,
    data: result,
  });
});

export const startTrip = asyncHandler(async (req, res) => {
  const booking = await vendorBookingService.startVendorTrip(
    req.user._id,
    req.params.bookingId
  );
  res.status(200).json({
    success: true,
    message: `Trip ${booking.bookingCode} marked ongoing`,
    data: booking,
  });
});

export const completeTrip = asyncHandler(async (req, res) => {
  const booking = await vendorBookingService.completeVendorTrip(
    req.user._id,
    req.params.bookingId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: `Trip ${booking.bookingCode} completed`,
    data: booking,
  });
});

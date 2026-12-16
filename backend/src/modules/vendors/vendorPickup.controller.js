import { asyncHandler } from "../../utils/asyncHandler.js";
import * as vendorPickupService from "./vendorPickup.service.js";

export const getPickupConfig = asyncHandler(async (req, res) => {
  const data = await vendorPickupService.getVendorPickupConfig();
  res.status(200).json({
    success: true,
    data,
  });
});

export const listPickups = asyncHandler(async (req, res) => {
  const data = await vendorPickupService.listVendorPickups(
    req.user._id,
    req.validatedQuery
  );
  res.status(200).json({
    success: true,
    data,
  });
});

export const updateCoordination = asyncHandler(async (req, res) => {
  const booking = await vendorPickupService.updatePickupCoordination(
    req.user._id,
    req.params.bookingId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: "Pickup and return coordination updated",
    data: booking,
  });
});

export const recordHandover = asyncHandler(async (req, res) => {
  const booking = await vendorPickupService.recordPickupHandover(
    req.user._id,
    req.params.bookingId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: `Vehicle handed over (${booking.bookingCode})`,
    data: booking,
  });
});

export const recordReturn = asyncHandler(async (req, res) => {
  const booking = await vendorPickupService.recordReturnInspection(
    req.user._id,
    req.params.bookingId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: `Vehicle return inspection saved (${booking.bookingCode})`,
    data: booking,
  });
});

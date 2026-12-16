import { asyncHandler } from "../../utils/asyncHandler.js";
import * as driverService from "./driver.service.js";

export const getDriverConfig = asyncHandler(async (req, res) => {
  const data = await driverService.getVendorDriverConfig();
  res.status(200).json({
    success: true,
    data,
  });
});

export const createDriver = asyncHandler(async (req, res) => {
  const driver = await driverService.registerVendorDriver(req.user, req.body);
  res.status(201).json({
    success: true,
    message: "Driver submitted for verification.",
    data: driver,
  });
});

export const getVendorDrivers = asyncHandler(async (req, res) => {
  const { status } = req.validatedQuery || {};
  const result = await driverService.listVendorDrivers(req.user._id, status);
  res.status(200).json({
    success: true,
    data: result.drivers,
    meta: { summary: result.summary },
  });
});

export const updateDriver = asyncHandler(async (req, res) => {
  const driver = await driverService.updateVendorDriver(
    req.user._id,
    req.params.driverId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: "Driver profile updated successfully.",
    data: driver,
  });
});

export const toggleDriverAvailability = asyncHandler(async (req, res) => {
  const driver = await driverService.toggleVendorDriverAvailability(
    req.user._id,
    req.params.driverId
  );
  res.status(200).json({
    success: true,
    message: `Driver marked as ${driver.isAvailable ? "available" : "unavailable"}.`,
    data: driver,
  });
});

export const removeDriver = asyncHandler(async (req, res) => {
  const result = await driverService.deleteVendorDriver(
    req.user._id,
    req.params.driverId
  );
  res.status(200).json({
    success: true,
    message: "Driver removed from your roster.",
    data: result,
  });
});

export const adminListDrivers = asyncHandler(async (req, res) => {
  const { status } = req.validatedQuery || {};
  const drivers = await driverService.listDriversForAdmin(status);
  res.status(200).json({
    success: true,
    data: drivers,
  });
});

export const adminVerifyDriver = asyncHandler(async (req, res) => {
  const driver = await driverService.verifyDriverByAdmin(
    req.params.driverId,
    req.user._id,
    req.body
  );
  res.status(200).json({
    success: true,
    message: `Driver ${driver.verificationStatus}.`,
    data: driver,
  });
});

export const assignDriverToBooking = asyncHandler(async (req, res) => {
  const booking = await driverService.assignVerifiedDriverToBooking(
    req.user,
    req.params.bookingId,
    req.body.driverId
  );
  res.status(200).json({
    success: true,
    message: "Verified driver assigned to booking.",
    data: booking,
  });
});

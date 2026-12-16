import { asyncHandler } from "../../utils/asyncHandler.js";
import * as vehiclePricingService from "./vehiclePricing.service.js";

export const listFleetPricing = asyncHandler(async (req, res) => {
  const data = await vehiclePricingService.listVendorFleetPricing(req.user._id);
  res.status(200).json({
    success: true,
    data,
  });
});

export const updateCarPricing = asyncHandler(async (req, res) => {
  const car = await vehiclePricingService.updateVendorCarPricing(
    req.user._id,
    req.params.vehicleId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: "Car daily, weekend, and weekly pricing updated",
    data: car,
  });
});

export const bulkUpdatePricing = asyncHandler(async (req, res) => {
  const cars = await vehiclePricingService.bulkUpdateVendorFleetPricing(
    req.user._id,
    req.body
  );
  res.status(200).json({
    success: true,
    message: `Updated pricing for ${cars.length} car${cars.length === 1 ? "" : "s"}`,
    data: cars,
  });
});

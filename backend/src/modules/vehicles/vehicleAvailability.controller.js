import { asyncHandler } from "../../utils/asyncHandler.js";
import * as vehicleAvailabilityService from "./vehicleAvailability.service.js";

export const getCarAvailability = asyncHandler(async (req, res) => {
  const data = await vehicleAvailabilityService.getVendorCarAvailability(
    req.user._id,
    req.params.vehicleId,
    req.validatedQuery
  );
  res.status(200).json({
    success: true,
    data,
  });
});

export const blockCarDates = asyncHandler(async (req, res) => {
  const block = await vehicleAvailabilityService.blockVendorCarDates(
    req.user._id,
    req.params.vehicleId,
    req.body
  );
  res.status(201).json({
    success: true,
    message: `Dates ${block.startDate} to ${block.endDate} marked as ${block.status}`,
    data: block,
  });
});

export const unblockCarDates = asyncHandler(async (req, res) => {
  const result = await vehicleAvailabilityService.unblockVendorCarDates(
    req.user._id,
    req.params.vehicleId,
    req.params.blockId
  );
  res.status(200).json({
    success: true,
    message: "Blocked dates removed and car marked available",
    data: result,
  });
});

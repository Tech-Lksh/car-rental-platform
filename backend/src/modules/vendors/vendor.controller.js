import { asyncHandler } from "../../utils/asyncHandler.js";
import * as vendorService from "./vendor.service.js";
import * as vendorDashboardService from "./vendorDashboard.service.js";

export const getVendorConfig = asyncHandler(async (req, res) => {
  const data = await vendorService.getVendorRegistrationConfig();
  res.status(200).json({
    success: true,
    data,
  });
});

export const registerVendor = asyncHandler(async (req, res) => {
  const result = await vendorService.registerVendorAccount(req.body);
  res.status(201).json({
    success: true,
    ...result,
  });
});

export const getVendorDashboard = asyncHandler(async (req, res) => {
  const summary = await vendorDashboardService.getVendorDashboardSummary(
    req.user._id
  );
  res.status(200).json({
    success: true,
    data: summary,
  });
});

export const getMyVendorProfile = asyncHandler(async (req, res) => {
  const vendor = await vendorService.getMyVendorProfile(req.user._id);
  res.status(200).json({
    success: true,
    data: vendor,
  });
});

export const updateMyVendorProfile = asyncHandler(async (req, res) => {
  const vendor = await vendorService.updateMyVendorProfile(
    req.user._id,
    req.body
  );
  res.status(200).json({
    success: true,
    message: "Vendor registration profile updated",
    data: vendor,
  });
});

export const listVendorsAdmin = asyncHandler(async (req, res) => {
  const vendors = await vendorService.listVendorsForAdmin(req.validatedQuery);
  res.status(200).json({
    success: true,
    data: vendors,
  });
});

export const getVendorDetailsAdmin = asyncHandler(async (req, res) => {
  const data = await vendorService.getVendorDetailsForAdmin(req.params.vendorId);
  res.status(200).json({
    success: true,
    data,
  });
});

export const verifyVendorAdmin = asyncHandler(async (req, res) => {
  const vendor = await vendorService.verifyVendorByAdmin(
    req.params.vendorId,
    req.user._id,
    req.body
  );
  res.status(200).json({
    success: true,
    message: `Vendor status updated to ${vendor.approvalStatus}`,
    data: vendor,
  });
});

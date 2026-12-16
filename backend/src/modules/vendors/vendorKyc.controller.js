import { asyncHandler } from "../../utils/asyncHandler.js";
import * as vendorKycService from "./vendorKyc.service.js";

export const getMyKyc = asyncHandler(async (req, res) => {
  const data = await vendorKycService.getMyVendorKyc(req.user._id);
  res.status(200).json({
    success: true,
    data,
  });
});

export const submitMyKyc = asyncHandler(async (req, res) => {
  const kyc = await vendorKycService.submitMyVendorKyc(
    req.user._id,
    req.body
  );
  res.status(200).json({
    success: true,
    message: "Vendor KYC documents submitted for verification",
    data: kyc,
  });
});

export const listVendorKycAdmin = asyncHandler(async (req, res) => {
  const list = await vendorKycService.listVendorKycForAdmin(req.validatedQuery);
  res.status(200).json({
    success: true,
    data: list,
  });
});

export const reviewVendorKycAdmin = asyncHandler(async (req, res) => {
  const kyc = await vendorKycService.reviewVendorKycByAdmin(
    req.params.vendorId,
    req.user._id,
    req.body
  );
  res.status(200).json({
    success: true,
    message: `Vendor KYC status updated to ${kyc.overallStatus}`,
    data: kyc,
  });
});

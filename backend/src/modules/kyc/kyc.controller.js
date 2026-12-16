import { asyncHandler } from "../../utils/asyncHandler.js";
import * as kycService from "./kyc.service.js";

export const getMyKyc = asyncHandler(async (req, res) => {
  const result = await kycService.getCustomerKyc(req.user._id);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const submitMyKyc = asyncHandler(async (req, res) => {
  const kyc = await kycService.submitCustomerKyc(req.user._id, req.body);
  res.status(200).json({
    success: true,
    message: "KYC documents submitted for verification.",
    kyc,
  });
});

export const listSubmissions = asyncHandler(async (req, res) => {
  const { status } = req.validatedQuery || {};
  const submissions = await kycService.listKycSubmissions(status);
  res.status(200).json({
    success: true,
    data: submissions,
  });
});

export const reviewSubmission = asyncHandler(async (req, res) => {
  const kyc = await kycService.reviewCustomerKyc(
    req.params.kycId,
    req.user._id,
    req.body
  );
  res.status(200).json({
    success: true,
    message: `KYC ${kyc.status}.`,
    kyc,
  });
});

import { asyncHandler } from "../../utils/asyncHandler.js";
import * as vendorBranchService from "./vendorBranch.service.js";

export const listBranches = asyncHandler(async (req, res) => {
  const data = await vendorBranchService.listVendorBranches(
    req.user._id,
    req.validatedQuery
  );
  res.status(200).json({
    success: true,
    data,
  });
});

export const createBranch = asyncHandler(async (req, res) => {
  const branch = await vendorBranchService.createVendorBranch(
    req.user._id,
    req.body
  );
  res.status(201).json({
    success: true,
    message: "Rental branch created successfully",
    data: branch,
  });
});

export const updateBranch = asyncHandler(async (req, res) => {
  const branch = await vendorBranchService.updateVendorBranch(
    req.user._id,
    req.params.branchId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: "Rental branch updated successfully",
    data: branch,
  });
});

export const toggleBranchStatus = asyncHandler(async (req, res) => {
  const branch = await vendorBranchService.toggleVendorBranchStatus(
    req.user._id,
    req.params.branchId
  );
  res.status(200).json({
    success: true,
    message: `Branch is now ${branch.isActive ? "active" : "paused"}`,
    data: branch,
  });
});

export const deleteBranch = asyncHandler(async (req, res) => {
  const result = await vendorBranchService.deleteVendorBranch(
    req.user._id,
    req.params.branchId
  );
  res.status(200).json({
    success: true,
    message: "Rental branch deleted",
    data: result,
  });
});

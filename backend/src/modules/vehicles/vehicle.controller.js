import { asyncHandler } from "../../utils/asyncHandler.js";
import * as vehicleService from "./vehicle.service.js";

export const getVendorConfig = asyncHandler(async (req, res) => {
  const data = await vehicleService.getVendorVehicleConfig(req.user._id);
  res.status(200).json({
    success: true,
    data,
  });
});

export const getVendorVehicles = asyncHandler(async (req, res) => {
  const data = await vehicleService.listVendorVehicles(
    req.user._id,
    req.validatedQuery
  );
  res.status(200).json({
    success: true,
    data,
  });
});

export const createVehicle = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.createVendorVehicle(
    req.user._id,
    req.body
  );
  res.status(201).json({
    success: true,
    message: "Car added and submitted for admin approval",
    data: vehicle,
  });
});

export const updateVehicle = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.updateVendorVehicle(
    req.user._id,
    req.params.vehicleId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: "Car details updated successfully",
    data: vehicle,
  });
});

export const toggleVehicleStatus = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.toggleVendorVehicleStatus(
    req.user._id,
    req.params.vehicleId
  );
  res.status(200).json({
    success: true,
    message: `Car ${vehicle.isActive ? "activated" : "deactivated"} successfully`,
    data: vehicle,
  });
});

export const deleteVehicle = asyncHandler(async (req, res) => {
  const result = await vehicleService.deleteVendorVehicle(
    req.user._id,
    req.params.vehicleId
  );
  res.status(200).json({
    success: true,
    message: "Car removed from your fleet",
    data: result,
  });
});

export const listVehiclesAdmin = asyncHandler(async (req, res) => {
  const vehicles = await vehicleService.listVehiclesForAdmin(req.validatedQuery);
  res.status(200).json({
    success: true,
    data: vehicles,
  });
});

export const getVehicleDetailsAdmin = asyncHandler(async (req, res) => {
  const data = await vehicleService.getVehicleDetailsForAdmin(req.params.vehicleId);
  res.status(200).json({
    success: true,
    data,
  });
});

export const toggleVehicleStatusAdmin = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.toggleVehicleStatusByAdmin(
    req.params.vehicleId,
    req.user._id,
    req.body
  );
  res.status(200).json({
    success: true,
    message: `Car listing ${vehicle.isActive ? "activated" : "deactivated"} by Admin`,
    data: vehicle,
  });
});

export const verifyVehicleAdmin = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.verifyVehicleByAdmin(
    req.params.vehicleId,
    req.user._id,
    req.body
  );
  res.status(200).json({
    success: true,
    message: `Car ${vehicle.approvalStatus}`,
    data: vehicle,
  });
});

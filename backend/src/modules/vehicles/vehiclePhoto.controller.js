import { asyncHandler } from "../../utils/asyncHandler.js";
import * as vehiclePhotoService from "./vehiclePhoto.service.js";

export const getPhotos = asyncHandler(async (req, res) => {
  const data = await vehiclePhotoService.getVehiclePhotos(
    req.user._id,
    req.params.vehicleId
  );
  res.status(200).json({
    success: true,
    data,
  });
});

export const uploadPhotos = asyncHandler(async (req, res) => {
  const data = await vehiclePhotoService.addVehiclePhotos(
    req.user._id,
    req.params.vehicleId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: "Car photos uploaded successfully",
    data,
  });
});

export const setPrimaryPhoto = asyncHandler(async (req, res) => {
  const data = await vehiclePhotoService.setPrimaryVehiclePhoto(
    req.user._id,
    req.params.vehicleId,
    req.body.index
  );
  res.status(200).json({
    success: true,
    message: "Cover photo updated",
    data,
  });
});

export const reorderPhotos = asyncHandler(async (req, res) => {
  const data = await vehiclePhotoService.reorderVehiclePhotos(
    req.user._id,
    req.params.vehicleId,
    req.body.fromIndex,
    req.body.toIndex
  );
  res.status(200).json({
    success: true,
    message: "Photo order updated",
    data,
  });
});

export const removePhoto = asyncHandler(async (req, res) => {
  const data = await vehiclePhotoService.deleteVehiclePhoto(
    req.user._id,
    req.params.vehicleId,
    req.params.photoIndex
  );
  res.status(200).json({
    success: true,
    message: "Car photo deleted",
    data,
  });
});

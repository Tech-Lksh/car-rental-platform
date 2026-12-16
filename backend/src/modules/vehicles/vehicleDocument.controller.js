import { asyncHandler } from "../../utils/asyncHandler.js";
import * as vehicleDocumentService from "./vehicleDocument.service.js";

export const listMyFleetDocs = asyncHandler(async (req, res) => {
  const data = await vehicleDocumentService.listVendorFleetDocuments(
    req.user._id
  );
  res.status(200).json({
    success: true,
    data,
  });
});

export const getCarDocs = asyncHandler(async (req, res) => {
  const data = await vehicleDocumentService.getVendorVehicleDocuments(
    req.user._id,
    req.params.vehicleId
  );
  res.status(200).json({
    success: true,
    data,
  });
});

export const upsertCarDocs = asyncHandler(async (req, res) => {
  const doc = await vehicleDocumentService.upsertVendorVehicleDocuments(
    req.user._id,
    req.params.vehicleId,
    req.body
  );
  res.status(200).json({
    success: true,
    message: "Car RC, insurance, and permit documents submitted for verification",
    data: doc,
  });
});

export const listCarDocsAdmin = asyncHandler(async (req, res) => {
  const list = await vehicleDocumentService.listVehicleDocumentsForAdmin(
    req.validatedQuery
  );
  res.status(200).json({
    success: true,
    data: list,
  });
});

export const reviewCarDocsAdmin = asyncHandler(async (req, res) => {
  const doc = await vehicleDocumentService.reviewVehicleDocumentsByAdmin(
    req.params.vehicleId,
    req.user._id,
    req.body
  );
  res.status(200).json({
    success: true,
    message: `Car documents status updated to ${doc.overallStatus}`,
    data: doc,
  });
});

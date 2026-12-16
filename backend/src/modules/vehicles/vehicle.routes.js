import express from "express";
import { authorizeRoles, protect } from "../../middleware/auth.js";
import { validateRequest } from "../../middleware/validate.js";
import * as vehicleController from "./vehicle.controller.js";
import * as vehicleAvailabilityController from "./vehicleAvailability.controller.js";
import * as vehicleDocumentController from "./vehicleDocument.controller.js";
import * as vehicleMaintenanceController from "./vehicleMaintenance.controller.js";
import * as vehiclePhotoController from "./vehiclePhoto.controller.js";
import * as vehiclePricingController from "./vehiclePricing.controller.js";
import {
  adminToggleVehicleStatusSchema,
  createVehicleSchema,
  updateVehicleSchema,
  vehicleIdParamSchema,
  vendorVehicleListQuerySchema,
  verifyVehicleSchema,
} from "./vehicle.validation.js";
import {
  bulkPricingUpdateSchema,
  updateVehiclePricingSchema,
} from "./vehiclePricing.validation.js";
import {
  availabilityBlockParamSchema,
  availabilityQuerySchema,
  blockDatesSchema,
} from "./vehicleAvailability.validation.js";
import {
  reviewVehicleDocsSchema,
  submitVehicleDocsSchema,
  vehicleDocsAdminQuerySchema,
} from "./vehicleDocument.validation.js";
import {
  createMaintenanceSchema,
  maintenanceIdParamSchema,
  maintenanceListQuerySchema,
  updateMaintenanceSchema,
  updateMaintenanceStatusSchema,
} from "./vehicleMaintenance.validation.js";
import {
  photoIndexParamSchema,
  reorderCarPhotosSchema,
  setPrimaryPhotoSchema,
  uploadCarPhotosSchema,
} from "./vehiclePhoto.validation.js";

const router = express.Router();

router.use(protect);

router.get(
  "/vendor/config",
  authorizeRoles("vendor"),
  vehicleController.getVendorConfig
);

router.get(
  "/vendor/my",
  authorizeRoles("vendor"),
  validateRequest({ query: vendorVehicleListQuerySchema }),
  vehicleController.getVendorVehicles
);

router.get(
  "/documents/my",
  authorizeRoles("vendor"),
  vehicleDocumentController.listMyFleetDocs
);

router.get(
  "/pricing/my",
  authorizeRoles("vendor"),
  vehiclePricingController.listFleetPricing
);

router.post(
  "/pricing/bulk",
  authorizeRoles("vendor"),
  validateRequest({ body: bulkPricingUpdateSchema }),
  vehiclePricingController.bulkUpdatePricing
);

router.get(
  "/maintenance/config",
  authorizeRoles("vendor"),
  vehicleMaintenanceController.getMaintenanceConfig
);

router.get(
  "/maintenance",
  authorizeRoles("vendor"),
  validateRequest({ query: maintenanceListQuerySchema }),
  vehicleMaintenanceController.listMaintenance
);

router.post(
  "/maintenance",
  authorizeRoles("vendor"),
  validateRequest({ body: createMaintenanceSchema }),
  vehicleMaintenanceController.createMaintenance
);

router.put(
  "/maintenance/:maintenanceId",
  authorizeRoles("vendor"),
  validateRequest({
    params: maintenanceIdParamSchema,
    body: updateMaintenanceSchema,
  }),
  vehicleMaintenanceController.updateMaintenance
);

router.patch(
  "/maintenance/:maintenanceId/status",
  authorizeRoles("vendor"),
  validateRequest({
    params: maintenanceIdParamSchema,
    body: updateMaintenanceStatusSchema,
  }),
  vehicleMaintenanceController.updateMaintenanceStatus
);

router.delete(
  "/maintenance/:maintenanceId",
  authorizeRoles("vendor"),
  validateRequest({ params: maintenanceIdParamSchema }),
  vehicleMaintenanceController.deleteMaintenance
);

router.get(
  "/admin/list",
  authorizeRoles("admin"),
  validateRequest({ query: vendorVehicleListQuerySchema }),
  vehicleController.listVehiclesAdmin
);

router.get(
  "/admin/:vehicleId",
  authorizeRoles("admin"),
  validateRequest({ params: vehicleIdParamSchema }),
  vehicleController.getVehicleDetailsAdmin
);

router.patch(
  "/admin/:vehicleId/status",
  authorizeRoles("admin"),
  validateRequest({
    params: vehicleIdParamSchema,
    body: adminToggleVehicleStatusSchema,
  }),
  vehicleController.toggleVehicleStatusAdmin
);

router.patch(
  "/admin/:vehicleId/verify",
  authorizeRoles("admin"),
  validateRequest({ params: vehicleIdParamSchema, body: verifyVehicleSchema }),
  vehicleController.verifyVehicleAdmin
);

router.get(
  "/admin/documents/list",
  authorizeRoles("admin"),
  validateRequest({ query: vehicleDocsAdminQuerySchema }),
  vehicleDocumentController.listCarDocsAdmin
);

router.patch(
  "/admin/:vehicleId/documents/review",
  authorizeRoles("admin"),
  validateRequest({
    params: vehicleIdParamSchema,
    body: reviewVehicleDocsSchema,
  }),
  vehicleDocumentController.reviewCarDocsAdmin
);

router.get(
  "/:vehicleId/documents",
  authorizeRoles("vendor"),
  validateRequest({ params: vehicleIdParamSchema }),
  vehicleDocumentController.getCarDocs
);

router.post(
  "/:vehicleId/documents",
  authorizeRoles("vendor"),
  validateRequest({
    params: vehicleIdParamSchema,
    body: submitVehicleDocsSchema,
  }),
  vehicleDocumentController.upsertCarDocs
);

router.put(
  "/:vehicleId/documents",
  authorizeRoles("vendor"),
  validateRequest({
    params: vehicleIdParamSchema,
    body: submitVehicleDocsSchema,
  }),
  vehicleDocumentController.upsertCarDocs
);

router.get(
  "/:vehicleId/photos",
  authorizeRoles("vendor"),
  validateRequest({ params: vehicleIdParamSchema }),
  vehiclePhotoController.getPhotos
);

router.post(
  "/:vehicleId/photos",
  authorizeRoles("vendor"),
  validateRequest({
    params: vehicleIdParamSchema,
    body: uploadCarPhotosSchema,
  }),
  vehiclePhotoController.uploadPhotos
);

router.patch(
  "/:vehicleId/photos/primary",
  authorizeRoles("vendor"),
  validateRequest({
    params: vehicleIdParamSchema,
    body: setPrimaryPhotoSchema,
  }),
  vehiclePhotoController.setPrimaryPhoto
);

router.patch(
  "/:vehicleId/photos/reorder",
  authorizeRoles("vendor"),
  validateRequest({
    params: vehicleIdParamSchema,
    body: reorderCarPhotosSchema,
  }),
  vehiclePhotoController.reorderPhotos
);

router.delete(
  "/:vehicleId/photos/:photoIndex",
  authorizeRoles("vendor"),
  validateRequest({ params: photoIndexParamSchema }),
  vehiclePhotoController.removePhoto
);

router.get(
  "/:vehicleId/availability",
  authorizeRoles("vendor"),
  validateRequest({
    params: vehicleIdParamSchema,
    query: availabilityQuerySchema,
  }),
  vehicleAvailabilityController.getCarAvailability
);

router.post(
  "/:vehicleId/availability/block",
  authorizeRoles("vendor"),
  validateRequest({
    params: vehicleIdParamSchema,
    body: blockDatesSchema,
  }),
  vehicleAvailabilityController.blockCarDates
);

router.delete(
  "/:vehicleId/availability/:blockId",
  authorizeRoles("vendor"),
  validateRequest({ params: availabilityBlockParamSchema }),
  vehicleAvailabilityController.unblockCarDates
);

router.put(
  "/:vehicleId/pricing",
  authorizeRoles("vendor"),
  validateRequest({
    params: vehicleIdParamSchema,
    body: updateVehiclePricingSchema,
  }),
  vehiclePricingController.updateCarPricing
);

router.post(
  "/",
  authorizeRoles("vendor"),
  validateRequest({ body: createVehicleSchema }),
  vehicleController.createVehicle
);

router.put(
  "/:vehicleId",
  authorizeRoles("vendor"),
  validateRequest({ params: vehicleIdParamSchema, body: updateVehicleSchema }),
  vehicleController.updateVehicle
);

router.patch(
  "/:vehicleId/toggle",
  authorizeRoles("vendor"),
  validateRequest({ params: vehicleIdParamSchema }),
  vehicleController.toggleVehicleStatus
);

router.delete(
  "/:vehicleId",
  authorizeRoles("vendor"),
  validateRequest({ params: vehicleIdParamSchema }),
  vehicleController.deleteVehicle
);

export default router;

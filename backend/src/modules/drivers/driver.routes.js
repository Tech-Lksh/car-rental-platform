import express from "express";
import { z } from "zod";
import { authorizeRoles, protect } from "../../middleware/auth.js";
import { validateRequest } from "../../middleware/validate.js";
import * as driverController from "./driver.controller.js";
import {
  assignBookingParamSchema,
  assignDriverBodySchema,
  createDriverSchema,
  driverIdParamSchema,
  updateDriverSchema,
  verifyDriverSchema,
} from "./driver.validation.js";

const router = express.Router();

router.use(protect);

router.get(
  "/vendor/config",
  authorizeRoles("vendor", "admin"),
  driverController.getDriverConfig
);

router.post(
  "/",
  authorizeRoles("vendor", "admin"),
  validateRequest({ body: createDriverSchema }),
  driverController.createDriver
);

router.get(
  "/vendor/my",
  authorizeRoles("vendor", "admin"),
  validateRequest({
    query: z.object({
      status: z
        .enum(["all", "pending", "approved", "rejected"])
        .optional()
        .default("all"),
    }),
  }),
  driverController.getVendorDrivers
);

router.put(
  "/:driverId",
  authorizeRoles("vendor"),
  validateRequest({
    params: driverIdParamSchema,
    body: updateDriverSchema,
  }),
  driverController.updateDriver
);

router.patch(
  "/:driverId/toggle-availability",
  authorizeRoles("vendor"),
  validateRequest({ params: driverIdParamSchema }),
  driverController.toggleDriverAvailability
);

router.delete(
  "/:driverId",
  authorizeRoles("vendor"),
  validateRequest({ params: driverIdParamSchema }),
  driverController.removeDriver
);

router.post(
  "/assign/:bookingId",
  authorizeRoles("vendor", "admin"),
  validateRequest({
    params: assignBookingParamSchema,
    body: assignDriverBodySchema,
  }),
  driverController.assignDriverToBooking
);

router.get(
  "/admin/list",
  authorizeRoles("admin"),
  validateRequest({
    query: z.object({
      status: z
        .enum(["all", "pending", "approved", "rejected"])
        .optional()
        .default("all"),
    }),
  }),
  driverController.adminListDrivers
);

router.patch(
  "/admin/:driverId/verify",
  authorizeRoles("admin"),
  validateRequest({
    params: driverIdParamSchema,
    body: verifyDriverSchema,
  }),
  driverController.adminVerifyDriver
);

export default router;

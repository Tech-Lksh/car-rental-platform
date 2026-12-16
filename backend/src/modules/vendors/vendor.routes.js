import express from "express";
import { authorizeRoles, protect } from "../../middleware/auth.js";
import { authRateLimiter } from "../../middleware/rateLimiter.js";
import { validateRequest } from "../../middleware/validate.js";
import * as vendorController from "./vendor.controller.js";
import * as vendorAnalyticsController from "./vendorAnalytics.controller.js";
import * as vendorBookingController from "./vendorBooking.controller.js";
import * as vendorBranchController from "./vendorBranch.controller.js";
import * as vendorEarningsController from "./vendorEarnings.controller.js";
import * as vendorKycController from "./vendorKyc.controller.js";
import * as vendorPayoutController from "./vendorPayout.controller.js";
import * as vendorPickupController from "./vendorPickup.controller.js";
import {
  registerVendorSchema,
  updateVendorProfileSchema,
  vendorIdParamSchema,
  vendorListQuerySchema,
  verifyVendorSchema,
} from "./vendor.validation.js";
import { analyticsQuerySchema } from "./vendorAnalytics.validation.js";
import {
  completeTripSchema,
  rejectVendorBookingSchema,
  vendorBookingIdParamSchema,
  vendorBookingListQuerySchema,
} from "./vendorBooking.validation.js";
import {
  pickupQuerySchema,
  recordHandoverSchema,
  recordReturnSchema,
  updatePickupCoordinationSchema,
} from "./vendorPickup.validation.js";
import {
  branchIdParamSchema,
  branchListQuerySchema,
  createBranchSchema,
  updateBranchSchema,
} from "./vendorBranch.validation.js";
import { earningsQuerySchema } from "./vendorEarnings.validation.js";
import {
  payoutIdParamSchema,
  payoutListQuerySchema,
  processPayoutAdminSchema,
  requestPayoutSchema,
  updateBankAccountSchema,
} from "./vendorPayout.validation.js";
import {
  reviewVendorKycSchema,
  submitVendorKycSchema,
  vendorKycListQuerySchema,
} from "./vendorKyc.validation.js";

const router = express.Router();

router.get("/config", vendorController.getVendorConfig);

router.post(
  "/register",
  authRateLimiter,
  validateRequest({ body: registerVendorSchema }),
  vendorController.registerVendor
);

router.get(
  "/dashboard",
  protect,
  authorizeRoles("vendor"),
  vendorController.getVendorDashboard
);

router.get(
  "/analytics",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ query: analyticsQuerySchema }),
  vendorAnalyticsController.getVendorAnalytics
);

router.get(
  "/earnings",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ query: earningsQuerySchema }),
  vendorEarningsController.getVendorEarnings
);

router.get(
  "/payouts",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ query: payoutListQuerySchema }),
  vendorPayoutController.getPayoutsOverview
);

router.put(
  "/payouts/bank-account",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ body: updateBankAccountSchema }),
  vendorPayoutController.updateBankAccount
);

router.post(
  "/payouts/request",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ body: requestPayoutSchema }),
  vendorPayoutController.requestPayout
);

router.post(
  "/payouts/:payoutId/cancel",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ params: payoutIdParamSchema }),
  vendorPayoutController.cancelPayout
);

router.patch(
  "/payouts/admin/:payoutId/process",
  protect,
  authorizeRoles("admin"),
  validateRequest({
    params: payoutIdParamSchema,
    body: processPayoutAdminSchema,
  }),
  vendorPayoutController.processPayoutAdmin
);

router.get(
  "/me",
  protect,
  authorizeRoles("vendor", "admin"),
  vendorController.getMyVendorProfile
);

router.put(
  "/me",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ body: updateVendorProfileSchema }),
  vendorController.updateMyVendorProfile
);

router.get(
  "/branches",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ query: branchListQuerySchema }),
  vendorBranchController.listBranches
);

router.post(
  "/branches",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ body: createBranchSchema }),
  vendorBranchController.createBranch
);

router.put(
  "/branches/:branchId",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ params: branchIdParamSchema, body: updateBranchSchema }),
  vendorBranchController.updateBranch
);

router.patch(
  "/branches/:branchId/toggle",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ params: branchIdParamSchema }),
  vendorBranchController.toggleBranchStatus
);

router.delete(
  "/branches/:branchId",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ params: branchIdParamSchema }),
  vendorBranchController.deleteBranch
);

router.get(
  "/bookings",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ query: vendorBookingListQuerySchema }),
  vendorBookingController.listBookings
);

router.post(
  "/bookings/:bookingId/accept",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ params: vendorBookingIdParamSchema }),
  vendorBookingController.acceptBooking
);

router.post(
  "/bookings/:bookingId/reject",
  protect,
  authorizeRoles("vendor"),
  validateRequest({
    params: vendorBookingIdParamSchema,
    body: rejectVendorBookingSchema,
  }),
  vendorBookingController.rejectBooking
);

router.post(
  "/bookings/:bookingId/start-trip",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ params: vendorBookingIdParamSchema }),
  vendorBookingController.startTrip
);

router.post(
  "/bookings/:bookingId/complete-trip",
  protect,
  authorizeRoles("vendor"),
  validateRequest({
    params: vendorBookingIdParamSchema,
    body: completeTripSchema,
  }),
  vendorBookingController.completeTrip
);

router.get(
  "/pickups/config",
  protect,
  authorizeRoles("vendor"),
  vendorPickupController.getPickupConfig
);

router.get(
  "/pickups",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ query: pickupQuerySchema }),
  vendorPickupController.listPickups
);

router.put(
  "/pickups/:bookingId/coordination",
  protect,
  authorizeRoles("vendor"),
  validateRequest({
    params: vendorBookingIdParamSchema,
    body: updatePickupCoordinationSchema,
  }),
  vendorPickupController.updateCoordination
);

router.post(
  "/pickups/:bookingId/handover",
  protect,
  authorizeRoles("vendor"),
  validateRequest({
    params: vendorBookingIdParamSchema,
    body: recordHandoverSchema,
  }),
  vendorPickupController.recordHandover
);

router.post(
  "/pickups/:bookingId/return",
  protect,
  authorizeRoles("vendor"),
  validateRequest({
    params: vendorBookingIdParamSchema,
    body: recordReturnSchema,
  }),
  vendorPickupController.recordReturn
);

router.get(
  "/kyc",
  protect,
  authorizeRoles("vendor"),
  vendorKycController.getMyKyc
);

router.post(
  "/kyc",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ body: submitVendorKycSchema }),
  vendorKycController.submitMyKyc
);

router.put(
  "/kyc",
  protect,
  authorizeRoles("vendor"),
  validateRequest({ body: submitVendorKycSchema }),
  vendorKycController.submitMyKyc
);

router.get(
  "/kyc/admin/list",
  protect,
  authorizeRoles("admin"),
  validateRequest({ query: vendorKycListQuerySchema }),
  vendorKycController.listVendorKycAdmin
);

router.patch(
  "/kyc/admin/:vendorId/review",
  protect,
  authorizeRoles("admin"),
  validateRequest({ params: vendorIdParamSchema, body: reviewVendorKycSchema }),
  vendorKycController.reviewVendorKycAdmin
);

router.get(
  "/admin/list",
  protect,
  authorizeRoles("admin"),
  validateRequest({ query: vendorListQuerySchema }),
  vendorController.listVendorsAdmin
);

router.get(
  "/admin/:vendorId",
  protect,
  authorizeRoles("admin"),
  validateRequest({ params: vendorIdParamSchema }),
  vendorController.getVendorDetailsAdmin
);

router.patch(
  "/admin/:vendorId/verify",
  protect,
  authorizeRoles("admin"),
  validateRequest({ params: vendorIdParamSchema, body: verifyVendorSchema }),
  vendorController.verifyVendorAdmin
);

export default router;

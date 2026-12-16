import express from "express";
import { authorizeRoles, protect } from "../../middleware/auth.js";
import { validateRequest } from "../../middleware/validate.js";
import * as adminController from "./admin.controller.js";
import {
  adminApproveRefundSchema,
  adminBlockUserSchema,
  adminBookingIdParamSchema,
  adminBookingListQuerySchema,
  adminCancelBookingSchema,
  adminCategoryCommissionSchema,
  adminCategoryParamSchema,
  adminCityIdParamSchema,
  adminCompleteBookingSchema,
  adminCouponIdParamSchema,
  adminCouponListQuerySchema,
  adminCreateCitySchema,
  adminCreateCouponSchema,
  adminCreatePayoutSchema,
  adminCreateRefundSchema,
  adminDashboardQuerySchema,
  adminDriverIdParamSchema,
  adminDriverListQuerySchema,
  adminLocationListQuerySchema,
  adminModerateReviewSchema,
  adminPayoutIdParamSchema,
  adminPayoutListQuerySchema,
  adminProcessPayoutSchema,
  adminProcessRefundSchema,
  adminRefundIdParamSchema,
  adminRefundListQuerySchema,
  adminRejectRefundSchema,
  adminReportsQuerySchema,
  adminReviewIdParamSchema,
  adminReviewListQuerySchema,
  adminToggleCouponStatusSchema,
  adminToggleDriverStatusSchema,
  adminUpdateCitySchema,
  adminUpdateCommissionSchema,
  adminUpdateCouponSchema,
  adminUpdatePickupPointsSchema,
  adminUserIdParamSchema,
  adminUserListQuerySchema,
  adminVendorCommissionSchema,
  adminVendorParamSchema,
  adminVerifyDriverSchema,
} from "./admin.validation.js";

const router = express.Router();

router.use(protect, authorizeRoles("admin"));

router.get(
  "/dashboard",
  validateRequest({ query: adminDashboardQuerySchema }),
  adminController.getAdminDashboard
);

router.get(
  "/users",
  validateRequest({ query: adminUserListQuerySchema }),
  adminController.listUsers
);

router.get(
  "/users/:userId",
  validateRequest({ params: adminUserIdParamSchema }),
  adminController.getUserDetails
);

router.patch(
  "/users/:userId/block",
  validateRequest({
    params: adminUserIdParamSchema,
    body: adminBlockUserSchema,
  }),
  adminController.toggleUserBlock
);

router.get(
  "/bookings",
  validateRequest({ query: adminBookingListQuerySchema }),
  adminController.listBookings
);

router.get(
  "/bookings/:bookingId",
  validateRequest({ params: adminBookingIdParamSchema }),
  adminController.getBookingDetails
);

router.post(
  "/bookings/:bookingId/cancel",
  validateRequest({
    params: adminBookingIdParamSchema,
    body: adminCancelBookingSchema,
  }),
  adminController.cancelBooking
);

router.post(
  "/bookings/:bookingId/complete",
  validateRequest({
    params: adminBookingIdParamSchema,
    body: adminCompleteBookingSchema,
  }),
  adminController.completeBooking
);

router.post(
  "/bookings/:bookingId/start",
  validateRequest({
    params: adminBookingIdParamSchema,
  }),
  adminController.startBooking
);

router.get(
  "/refunds",
  validateRequest({ query: adminRefundListQuerySchema }),
  adminController.listRefunds
);

router.post(
  "/refunds",
  validateRequest({ body: adminCreateRefundSchema }),
  adminController.createRefund
);

router.get(
  "/refunds/:refundId",
  validateRequest({ params: adminRefundIdParamSchema }),
  adminController.getRefundDetails
);

router.post(
  "/refunds/:refundId/approve",
  validateRequest({
    params: adminRefundIdParamSchema,
    body: adminApproveRefundSchema,
  }),
  adminController.approveRefund
);

router.post(
  "/refunds/:refundId/process",
  validateRequest({
    params: adminRefundIdParamSchema,
    body: adminProcessRefundSchema,
  }),
  adminController.processRefund
);

router.post(
  "/refunds/:refundId/reject",
  validateRequest({
    params: adminRefundIdParamSchema,
    body: adminRejectRefundSchema,
  }),
  adminController.rejectRefund
);

router.get("/commission", adminController.getCommissionConfig);

router.put(
  "/commission",
  validateRequest({ body: adminUpdateCommissionSchema }),
  adminController.updateCommissionConfig
);

router.put(
  "/commission/overrides/category",
  validateRequest({ body: adminCategoryCommissionSchema }),
  adminController.upsertCategoryCommission
);

router.delete(
  "/commission/overrides/category/:category",
  validateRequest({ params: adminCategoryParamSchema }),
  adminController.deleteCategoryCommission
);

router.put(
  "/commission/overrides/vendor",
  validateRequest({ body: adminVendorCommissionSchema }),
  adminController.upsertVendorCommission
);

router.delete(
  "/commission/overrides/vendor/:vendorId",
  validateRequest({ params: adminVendorParamSchema }),
  adminController.deleteVendorCommission
);

router.get(
  "/payouts",
  validateRequest({ query: adminPayoutListQuerySchema }),
  adminController.listPayouts
);

router.post(
  "/payouts",
  validateRequest({ body: adminCreatePayoutSchema }),
  adminController.createPayout
);

router.get(
  "/payouts/:payoutId",
  validateRequest({ params: adminPayoutIdParamSchema }),
  adminController.getPayoutDetails
);

router.post(
  "/payouts/:payoutId/process",
  validateRequest({
    params: adminPayoutIdParamSchema,
    body: adminProcessPayoutSchema,
  }),
  adminController.processPayout
);

router.get(
  "/coupons",
  validateRequest({ query: adminCouponListQuerySchema }),
  adminController.listCoupons
);

router.post(
  "/coupons",
  validateRequest({ body: adminCreateCouponSchema }),
  adminController.createCoupon
);

router.patch(
  "/coupons/:couponId",
  validateRequest({
    params: adminCouponIdParamSchema,
    body: adminUpdateCouponSchema,
  }),
  adminController.updateCoupon
);

router.patch(
  "/coupons/:couponId/status",
  validateRequest({
    params: adminCouponIdParamSchema,
    body: adminToggleCouponStatusSchema,
  }),
  adminController.toggleCouponStatus
);

router.delete(
  "/coupons/:couponId",
  validateRequest({ params: adminCouponIdParamSchema }),
  adminController.deleteCoupon
);

router.get(
  "/reviews",
  validateRequest({ query: adminReviewListQuerySchema }),
  adminController.listReviews
);

router.post(
  "/reviews/:reviewId/moderate",
  validateRequest({
    params: adminReviewIdParamSchema,
    body: adminModerateReviewSchema,
  }),
  adminController.moderateReview
);

router.delete(
  "/reviews/:reviewId",
  validateRequest({ params: adminReviewIdParamSchema }),
  adminController.deleteReview
);

router.get(
  "/locations",
  validateRequest({ query: adminLocationListQuerySchema }),
  adminController.listLocations
);

router.post(
  "/locations/cities",
  validateRequest({ body: adminCreateCitySchema }),
  adminController.createCity
);

router.patch(
  "/locations/cities/:cityId",
  validateRequest({
    params: adminCityIdParamSchema,
    body: adminUpdateCitySchema,
  }),
  adminController.updateCity
);

router.put(
  "/locations/cities/:cityId/pickup-points",
  validateRequest({
    params: adminCityIdParamSchema,
    body: adminUpdatePickupPointsSchema,
  }),
  adminController.updateCityPickupPoints
);

router.delete(
  "/locations/cities/:cityId",
  validateRequest({ params: adminCityIdParamSchema }),
  adminController.deleteCity
);

router.get(
  "/drivers",
  validateRequest({ query: adminDriverListQuerySchema }),
  adminController.listDrivers
);

router.get(
  "/drivers/:driverId",
  validateRequest({ params: adminDriverIdParamSchema }),
  adminController.getDriverDetails
);

router.patch(
  "/drivers/:driverId/verify",
  validateRequest({
    params: adminDriverIdParamSchema,
    body: adminVerifyDriverSchema,
  }),
  adminController.verifyDriver
);

router.patch(
  "/drivers/:driverId/status",
  validateRequest({
    params: adminDriverIdParamSchema,
    body: adminToggleDriverStatusSchema,
  }),
  adminController.toggleDriverStatus
);

router.get(
  "/reports",
  validateRequest({ query: adminReportsQuerySchema }),
  adminController.getReports
);

export default router;

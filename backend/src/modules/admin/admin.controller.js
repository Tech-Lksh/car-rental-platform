import * as adminBookingsService from "./adminBookings.service.js";
import * as adminCommissionService from "./adminCommission.service.js";
import * as adminCouponsService from "./adminCoupons.service.js";
import * as adminDashboardService from "./adminDashboard.service.js";
import * as adminDriversService from "./adminDrivers.service.js";
import * as adminLocationsService from "./adminLocations.service.js";
import * as adminPayoutsService from "./adminPayouts.service.js";
import * as adminRefundsService from "./adminRefunds.service.js";
import * as adminReportsService from "./adminReports.service.js";
import * as adminReviewsService from "./adminReviews.service.js";
import * as adminUsersService from "./adminUsers.service.js";

export async function getAdminDashboard(req, res, next) {
  try {
    const data = await adminDashboardService.getAdminDashboardStats(
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function listUsers(req, res, next) {
  try {
    const data = await adminUsersService.listUsersForAdmin(
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getUserDetails(req, res, next) {
  try {
    const data = await adminUsersService.getUserDetailsForAdmin(
      req.params.userId
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function toggleUserBlock(req, res, next) {
  try {
    const user = await adminUsersService.toggleUserBlockByAdmin(
      req.user._id,
      req.params.userId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: user.isBlocked
        ? `${user.fullName} has been blocked and active sessions revoked.`
        : `${user.fullName} has been unblocked.`,
      data: user,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listBookings(req, res, next) {
  try {
    const data = await adminBookingsService.listBookingsForAdmin(
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getBookingDetails(req, res, next) {
  try {
    const data = await adminBookingsService.getBookingDetailsForAdmin(
      req.params.bookingId
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function cancelBooking(req, res, next) {
  try {
    const data = await adminBookingsService.cancelBookingByAdmin(
      req.user._id,
      req.params.bookingId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Booking ${data.booking.bookingCode} cancelled and vehicle dates released.`,
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function completeBooking(req, res, next) {
  try {
    const booking = await adminBookingsService.completeBookingByAdmin(
      req.user._id,
      req.params.bookingId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Booking ${booking.bookingCode} marked completed and deposit settled.`,
      data: booking,
    });
  } catch (error) {
    return next(error);
  }
}

export async function startBooking(req, res, next) {
  try {
    const booking = await adminBookingsService.startBookingByAdmin(
      req.user._id,
      req.params.bookingId
    );
    return res.status(200).json({
      success: true,
      message: `Booking ${booking.bookingCode} marked ongoing.`,
      data: booking,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listRefunds(req, res, next) {
  try {
    const data = await adminRefundsService.listRefundsForAdmin(
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getRefundDetails(req, res, next) {
  try {
    const data = await adminRefundsService.getRefundDetailsForAdmin(
      req.params.refundId
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function createRefund(req, res, next) {
  try {
    const refund = await adminRefundsService.createRefundByAdmin(
      req.user._id,
      req.body
    );
    return res.status(201).json({
      success: true,
      message: `Refund ${refund.refundCode} created (${refund.status}).`,
      data: refund,
    });
  } catch (error) {
    return next(error);
  }
}

export async function approveRefund(req, res, next) {
  try {
    const refund = await adminRefundsService.approveRefundByAdmin(
      req.user._id,
      req.params.refundId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Refund ${refund.refundCode} approved for INR ${refund.amount}.`,
      data: refund,
    });
  } catch (error) {
    return next(error);
  }
}

export async function processRefund(req, res, next) {
  try {
    const refund = await adminRefundsService.processRefundByAdmin(
      req.user._id,
      req.params.refundId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Refund ${refund.refundCode} ${refund.status}.`,
      data: refund,
    });
  } catch (error) {
    return next(error);
  }
}

export async function rejectRefund(req, res, next) {
  try {
    const refund = await adminRefundsService.rejectRefundByAdmin(
      req.user._id,
      req.params.refundId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Refund ${refund.refundCode} marked ${refund.status}.`,
      data: refund,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getCommissionConfig(req, res, next) {
  try {
    const data = await adminCommissionService.getCommissionConfigForAdmin();
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function updateCommissionConfig(req, res, next) {
  try {
    const config = await adminCommissionService.updateCommissionConfigByAdmin(
      req.user,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Platform commission configuration saved (${config.vendorCommissionPercent}% commission, ${config.currencySymbol}${config.platformFee} fee).`,
      data: config,
    });
  } catch (error) {
    return next(error);
  }
}

export async function upsertCategoryCommission(req, res, next) {
  try {
    const config = await adminCommissionService.upsertCategoryCommissionOverride(
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Category commission override saved for ${req.body.category}.`,
      data: config,
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteCategoryCommission(req, res, next) {
  try {
    const config = await adminCommissionService.removeCategoryCommissionOverride(
      req.params.category
    );
    return res.status(200).json({
      success: true,
      message: `Removed category commission override for ${decodeURIComponent(req.params.category)}.`,
      data: config,
    });
  } catch (error) {
    return next(error);
  }
}

export async function upsertVendorCommission(req, res, next) {
  try {
    const config = await adminCommissionService.upsertVendorCommissionOverride(
      req.body
    );
    return res.status(200).json({
      success: true,
      message: "Vendor commission override saved.",
      data: config,
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteVendorCommission(req, res, next) {
  try {
    const config = await adminCommissionService.removeVendorCommissionOverride(
      req.params.vendorId
    );
    return res.status(200).json({
      success: true,
      message: "Removed vendor commission override.",
      data: config,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listPayouts(req, res, next) {
  try {
    const data = await adminPayoutsService.listPayoutsForAdmin(
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getPayoutDetails(req, res, next) {
  try {
    const data = await adminPayoutsService.getPayoutDetailsForAdmin(
      req.params.payoutId
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function createPayout(req, res, next) {
  try {
    const payout = await adminPayoutsService.createPayoutByAdmin(
      req.user._id,
      req.body
    );
    return res.status(201).json({
      success: true,
      message: `Vendor payout ${payout.payoutCode} ${payout.status === "settled" ? "settled" : "created"}.`,
      data: payout,
    });
  } catch (error) {
    return next(error);
  }
}

export async function processPayout(req, res, next) {
  try {
    const payout = await adminPayoutsService.processPayoutByAdmin(
      req.user._id,
      req.params.payoutId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Payout ${payout.payoutCode} marked ${payout.status}.`,
      data: payout,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listCoupons(req, res, next) {
  try {
    const data = await adminCouponsService.listCouponsForAdmin(
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function createCoupon(req, res, next) {
  try {
    const coupon = await adminCouponsService.createCouponByAdmin(req.body);
    return res.status(201).json({
      success: true,
      message: `Coupon "${coupon.code}" created successfully.`,
      data: coupon,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateCoupon(req, res, next) {
  try {
    const coupon = await adminCouponsService.updateCouponByAdmin(
      req.params.couponId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Coupon "${coupon.code}" updated.`,
      data: coupon,
    });
  } catch (error) {
    return next(error);
  }
}

export async function toggleCouponStatus(req, res, next) {
  try {
    const coupon = await adminCouponsService.toggleCouponStatusByAdmin(
      req.params.couponId,
      req.body.isActive
    );
    return res.status(200).json({
      success: true,
      message: `Coupon "${coupon.code}" is now ${coupon.isActive ? "active" : "paused"}.`,
      data: coupon,
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteCoupon(req, res, next) {
  try {
    const removed = await adminCouponsService.deleteCouponByAdmin(
      req.params.couponId
    );
    return res.status(200).json({
      success: true,
      message: `Coupon "${removed.code}" deleted.`,
      data: removed,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listReviews(req, res, next) {
  try {
    const data = await adminReviewsService.listReviewsForAdmin(
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function moderateReview(req, res, next) {
  try {
    const review = await adminReviewsService.moderateReviewByAdmin(
      req.user._id,
      req.params.reviewId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Review moderation applied (${review.status}).`,
      data: review,
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteReview(req, res, next) {
  try {
    const removed = await adminReviewsService.deleteReviewByAdmin(
      req.params.reviewId
    );
    return res.status(200).json({
      success: true,
      message: "Review permanently deleted and vehicle rating recalculated.",
      data: removed,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listLocations(req, res, next) {
  try {
    const data = await adminLocationsService.listLocationsForAdmin(
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function createCity(req, res, next) {
  try {
    const city = await adminLocationsService.createCityWithPickupPoints(req.body);
    return res.status(201).json({
      success: true,
      message: `City "${city.name}" added with ${city.pickupPointsCount} pickup point(s).`,
      data: city,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateCity(req, res, next) {
  try {
    const city = await adminLocationsService.updateCityWithPickupPoints(
      req.params.cityId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `City "${city.name}" updated.`,
      data: city,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateCityPickupPoints(req, res, next) {
  try {
    const city = await adminLocationsService.updateCityPickupPoints(
      req.params.cityId,
      req.body.pickupPoints
    );
    return res.status(200).json({
      success: true,
      message: `Updated ${city.pickupPointsCount} pickup point(s) for ${city.name}.`,
      data: city,
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteCity(req, res, next) {
  try {
    const removed = await adminLocationsService.deleteCityByAdmin(
      req.params.cityId
    );
    return res.status(200).json({
      success: true,
      message: `City "${removed.name}" deleted.`,
      data: removed,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listDrivers(req, res, next) {
  try {
    const data = await adminDriversService.listDriversForAdmin(
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getDriverDetails(req, res, next) {
  try {
    const data = await adminDriversService.getDriverDetailsForAdmin(
      req.params.driverId
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function verifyDriver(req, res, next) {
  try {
    const driver = await adminDriversService.verifyDriverByAdmin(
      req.user._id,
      req.params.driverId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Driver ${driver.fullName} marked ${driver.verificationStatus}.`,
      data: driver,
    });
  } catch (error) {
    return next(error);
  }
}

export async function toggleDriverStatus(req, res, next) {
  try {
    const driver = await adminDriversService.toggleDriverStatusByAdmin(
      req.user._id,
      req.params.driverId,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: `Driver ${driver.fullName} is now ${driver.isActive ? "active" : "suspended"}.`,
      data: driver,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getReports(req, res, next) {
  try {
    const data = await adminReportsService.getAdminReports(
      req.validatedQuery || req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

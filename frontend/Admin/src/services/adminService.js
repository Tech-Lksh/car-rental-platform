import { encryptedRequest } from "./apiClient";

export function loginAdmin(email, password) {
  return encryptedRequest({
    method: "POST",
    path: "/auth/login",
    data: { email, password },
  });
}

export function logoutAdmin() {
  return encryptedRequest({
    method: "POST",
    path: "/auth/logout",
  });
}

export function fetchAdminDashboard(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/admin/dashboard",
    params,
    token,
  });
}

export function fetchAdminUsers(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/admin/users",
    params,
    token,
  });
}

export function fetchAdminUserDetails(token, userId) {
  return encryptedRequest({
    method: "GET",
    path: `/admin/users/${userId}`,
    token,
  });
}

export function toggleAdminUserBlock(token, userId, payload) {
  return encryptedRequest({
    method: "PATCH",
    path: `/admin/users/${userId}/block`,
    data: payload,
    token,
  });
}

export function fetchAdminVendorKycList(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/vendors/kyc/admin/list",
    params,
    token,
  });
}

export function reviewAdminVendorKyc(token, vendorId, payload) {
  return encryptedRequest({
    method: "PATCH",
    path: `/vendors/kyc/admin/${vendorId}/review`,
    data: payload,
    token,
  });
}

export function fetchAdminVendors(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/vendors/admin/list",
    params,
    token,
  });
}

export function fetchAdminVendorDetails(token, vendorId) {
  return encryptedRequest({
    method: "GET",
    path: `/vendors/admin/${vendorId}`,
    token,
  });
}

export function verifyAdminVendor(token, vendorId, payload) {
  return encryptedRequest({
    method: "PATCH",
    path: `/vendors/admin/${vendorId}/verify`,
    data: payload,
    token,
  });
}

export function fetchAdminVehicles(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/vehicles/admin/list",
    params,
    token,
  });
}

export function fetchAdminVehicleDetails(token, vehicleId) {
  return encryptedRequest({
    method: "GET",
    path: `/vehicles/admin/${vehicleId}`,
    token,
  });
}

export function toggleAdminVehicleStatus(token, vehicleId, payload) {
  return encryptedRequest({
    method: "PATCH",
    path: `/vehicles/admin/${vehicleId}/status`,
    data: payload,
    token,
  });
}

export function fetchAdminCategories(token) {
  return encryptedRequest({
    method: "GET",
    path: "/catalog/categories",
    params: { includeInactive: "true" },
    token,
  });
}

export function createAdminCategory(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/catalog/categories",
    data: payload,
    token,
  });
}

export function updateAdminCategory(token, categoryId, payload) {
  return encryptedRequest({
    method: "PATCH",
    path: `/catalog/categories/${categoryId}`,
    data: payload,
    token,
  });
}

export function deleteAdminCategory(token, categoryId) {
  return encryptedRequest({
    method: "DELETE",
    path: `/catalog/categories/${categoryId}`,
    token,
  });
}

export function fetchAdminBookings(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/admin/bookings",
    params,
    token,
  });
}

export function fetchAdminBookingDetails(token, bookingId) {
  return encryptedRequest({
    method: "GET",
    path: `/admin/bookings/${bookingId}`,
    token,
  });
}

export function cancelAdminBooking(token, bookingId, payload) {
  return encryptedRequest({
    method: "POST",
    path: `/admin/bookings/${bookingId}/cancel`,
    data: payload,
    token,
  });
}

export function completeAdminBooking(token, bookingId, payload) {
  return encryptedRequest({
    method: "POST",
    path: `/admin/bookings/${bookingId}/complete`,
    data: payload,
    token,
  });
}

export function startAdminBooking(token, bookingId) {
  return encryptedRequest({
    method: "POST",
    path: `/admin/bookings/${bookingId}/start`,
    token,
  });
}

export function verifyAdminVehicle(token, vehicleId, payload) {
  return encryptedRequest({
    method: "PATCH",
    path: `/vehicles/admin/${vehicleId}/verify`,
    data: payload,
    token,
  });
}

export function fetchAdminVehicleDocs(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/vehicles/admin/documents/list",
    params,
    token,
  });
}

export function reviewAdminVehicleDocs(token, vehicleId, payload) {
  return encryptedRequest({
    method: "PATCH",
    path: `/vehicles/admin/${vehicleId}/documents/review`,
    data: payload,
    token,
  });
}

export function fetchAdminRefunds(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/admin/refunds",
    params,
    token,
  });
}

export function fetchAdminRefundDetails(token, refundId) {
  return encryptedRequest({
    method: "GET",
    path: `/admin/refunds/${refundId}`,
    token,
  });
}

export function createAdminRefund(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/admin/refunds",
    data: payload,
    token,
  });
}

export function approveAdminRefund(token, refundId, payload) {
  return encryptedRequest({
    method: "POST",
    path: `/admin/refunds/${refundId}/approve`,
    data: payload,
    token,
  });
}

export function processAdminRefund(token, refundId, payload) {
  return encryptedRequest({
    method: "POST",
    path: `/admin/refunds/${refundId}/process`,
    data: payload,
    token,
  });
}

export function rejectAdminRefund(token, refundId, payload) {
  return encryptedRequest({
    method: "POST",
    path: `/admin/refunds/${refundId}/reject`,
    data: payload,
    token,
  });
}

export function fetchAdminCommissionConfig(token) {
  return encryptedRequest({
    method: "GET",
    path: "/admin/commission",
    token,
  });
}

export function updateAdminCommissionConfig(token, payload) {
  return encryptedRequest({
    method: "PUT",
    path: "/admin/commission",
    data: payload,
    token,
  });
}

export function upsertAdminCategoryCommission(token, payload) {
  return encryptedRequest({
    method: "PUT",
    path: "/admin/commission/overrides/category",
    data: payload,
    token,
  });
}

export function deleteAdminCategoryCommission(token, category) {
  return encryptedRequest({
    method: "DELETE",
    path: `/admin/commission/overrides/category/${encodeURIComponent(category)}`,
    token,
  });
}

export function upsertAdminVendorCommission(token, payload) {
  return encryptedRequest({
    method: "PUT",
    path: "/admin/commission/overrides/vendor",
    data: payload,
    token,
  });
}

export function deleteAdminVendorCommission(token, vendorId) {
  return encryptedRequest({
    method: "DELETE",
    path: `/admin/commission/overrides/vendor/${vendorId}`,
    token,
  });
}

export function fetchAdminPayouts(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/admin/payouts",
    params,
    token,
  });
}

export function fetchAdminPayoutDetails(token, payoutId) {
  return encryptedRequest({
    method: "GET",
    path: `/admin/payouts/${payoutId}`,
    token,
  });
}

export function createAdminPayout(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/admin/payouts",
    data: payload,
    token,
  });
}

export function processAdminPayout(token, payoutId, payload) {
  return encryptedRequest({
    method: "POST",
    path: `/admin/payouts/${payoutId}/process`,
    data: payload,
    token,
  });
}

export function fetchAdminCoupons(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/admin/coupons",
    params,
    token,
  });
}

export function createAdminCoupon(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/admin/coupons",
    data: payload,
    token,
  });
}

export function updateAdminCoupon(token, couponId, payload) {
  return encryptedRequest({
    method: "PATCH",
    path: `/admin/coupons/${couponId}`,
    data: payload,
    token,
  });
}

export function toggleAdminCouponStatus(token, couponId, payload) {
  return encryptedRequest({
    method: "PATCH",
    path: `/admin/coupons/${couponId}/status`,
    data: payload,
    token,
  });
}

export function deleteAdminCoupon(token, couponId) {
  return encryptedRequest({
    method: "DELETE",
    path: `/admin/coupons/${couponId}`,
    token,
  });
}

export function fetchAdminReviews(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/admin/reviews",
    params,
    token,
  });
}

export function moderateAdminReview(token, reviewId, payload) {
  return encryptedRequest({
    method: "POST",
    path: `/admin/reviews/${reviewId}/moderate`,
    data: payload,
    token,
  });
}

export function deleteAdminReview(token, reviewId) {
  return encryptedRequest({
    method: "DELETE",
    path: `/admin/reviews/${reviewId}`,
    token,
  });
}

export function fetchAdminLocations(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/admin/locations",
    params,
    token,
  });
}

export function createAdminCity(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/admin/locations/cities",
    data: payload,
    token,
  });
}

export function updateAdminCity(token, cityId, payload) {
  return encryptedRequest({
    method: "PATCH",
    path: `/admin/locations/cities/${cityId}`,
    data: payload,
    token,
  });
}

export function updateAdminCityPickupPoints(token, cityId, pickupPoints) {
  return encryptedRequest({
    method: "PUT",
    path: `/admin/locations/cities/${cityId}/pickup-points`,
    data: { pickupPoints },
    token,
  });
}

export function deleteAdminCity(token, cityId) {
  return encryptedRequest({
    method: "DELETE",
    path: `/admin/locations/cities/${cityId}`,
    token,
  });
}

export function fetchAdminDrivers(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/admin/drivers",
    params,
    token,
  });
}

export function fetchAdminDriverDetails(token, driverId) {
  return encryptedRequest({
    method: "GET",
    path: `/admin/drivers/${driverId}`,
    token,
  });
}

export function verifyAdminDriver(token, driverId, payload) {
  return encryptedRequest({
    method: "PATCH",
    path: `/admin/drivers/${driverId}/verify`,
    data: payload,
    token,
  });
}

export function toggleAdminDriverStatus(token, driverId, payload) {
  return encryptedRequest({
    method: "PATCH",
    path: `/admin/drivers/${driverId}/status`,
    data: payload,
    token,
  });
}

export function fetchAdminReports(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/admin/reports",
    params,
    token,
  });
}

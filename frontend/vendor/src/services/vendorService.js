import { encryptedRequest } from "./apiClient";

const STORAGE_KEY = "driveindia_vendor_session";

export function getStoredSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  try {
    if (session) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function fetchVendorConfig() {
  return encryptedRequest({
    method: "GET",
    path: "/vendors/config",
  });
}

export function registerVendor(payload) {
  return encryptedRequest({
    method: "POST",
    path: "/vendors/register",
    data: payload,
  });
}

export function loginVendor(payload) {
  return encryptedRequest({
    method: "POST",
    path: "/auth/login",
    data: payload,
  });
}

export function sendVendorOtp(payload) {
  return encryptedRequest({
    method: "POST",
    path: "/auth/send-otp",
    data: payload,
  });
}

export function verifyVendorOtp(payload) {
  return encryptedRequest({
    method: "POST",
    path: "/auth/verify-otp",
    data: payload,
  });
}

export function logoutVendor() {
  return encryptedRequest({
    method: "POST",
    path: "/auth/logout",
  });
}

export function fetchVendorDashboard(token) {
  return encryptedRequest({
    method: "GET",
    path: "/vendors/dashboard",
    token,
  });
}

export function fetchMyVendorProfile(token) {
  return encryptedRequest({
    method: "GET",
    path: "/vendors/me",
    token,
  });
}

export function updateMyVendorProfile(token, payload) {
  return encryptedRequest({
    method: "PUT",
    path: "/vendors/me",
    data: payload,
    token,
  });
}

export function fetchVendorKyc(token) {
  return encryptedRequest({
    method: "GET",
    path: "/vendors/kyc",
    token,
  });
}

export function submitVendorKyc(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/vendors/kyc",
    data: payload,
    token,
  });
}

export function fetchVendorBranches(token, params) {
  return encryptedRequest({
    method: "GET",
    path: "/vendors/branches",
    params,
    token,
  });
}

export function createVendorBranch(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/vendors/branches",
    data: payload,
    token,
  });
}

export function updateVendorBranch(token, branchId, payload) {
  return encryptedRequest({
    method: "PUT",
    path: `/vendors/branches/${branchId}`,
    data: payload,
    token,
  });
}

export function toggleVendorBranch(token, branchId) {
  return encryptedRequest({
    method: "PATCH",
    path: `/vendors/branches/${branchId}/toggle`,
    token,
  });
}

export function deleteVendorBranch(token, branchId) {
  return encryptedRequest({
    method: "DELETE",
    path: `/vendors/branches/${branchId}`,
    token,
  });
}

export function fetchVendorVehicleConfig(token) {
  return encryptedRequest({
    method: "GET",
    path: "/vehicles/vendor/config",
    token,
  });
}

export function fetchVendorVehicles(token, params) {
  return encryptedRequest({
    method: "GET",
    path: "/vehicles/vendor/my",
    params,
    token,
  });
}

export function createVendorVehicle(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/vehicles",
    data: payload,
    token,
  });
}

export function updateVendorVehicle(token, vehicleId, payload) {
  return encryptedRequest({
    method: "PUT",
    path: `/vehicles/${vehicleId}`,
    data: payload,
    token,
  });
}

export function toggleVendorVehicle(token, vehicleId) {
  return encryptedRequest({
    method: "PATCH",
    path: `/vehicles/${vehicleId}/toggle`,
    token,
  });
}

export function deleteVendorVehicle(token, vehicleId) {
  return encryptedRequest({
    method: "DELETE",
    path: `/vehicles/${vehicleId}`,
    token,
  });
}

export function fetchFleetDocuments(token) {
  return encryptedRequest({
    method: "GET",
    path: "/vehicles/documents/my",
    token,
  });
}

export function fetchCarDocuments(token, vehicleId) {
  return encryptedRequest({
    method: "GET",
    path: `/vehicles/${vehicleId}/documents`,
    token,
  });
}

export function submitCarDocuments(token, vehicleId, payload) {
  return encryptedRequest({
    method: "POST",
    path: `/vehicles/${vehicleId}/documents`,
    data: payload,
    token,
  });
}

export function fetchCarPhotos(token, vehicleId) {
  return encryptedRequest({
    method: "GET",
    path: `/vehicles/${vehicleId}/photos`,
    token,
  });
}

export function uploadCarPhotos(token, vehicleId, payload) {
  return encryptedRequest({
    method: "POST",
    path: `/vehicles/${vehicleId}/photos`,
    data: payload,
    token,
  });
}

export function setPrimaryCarPhoto(token, vehicleId, index) {
  return encryptedRequest({
    method: "PATCH",
    path: `/vehicles/${vehicleId}/photos/primary`,
    data: { index },
    token,
  });
}

export function reorderCarPhotos(token, vehicleId, fromIndex, toIndex) {
  return encryptedRequest({
    method: "PATCH",
    path: `/vehicles/${vehicleId}/photos/reorder`,
    data: { fromIndex, toIndex },
    token,
  });
}

export function deleteCarPhoto(token, vehicleId, photoIndex) {
  return encryptedRequest({
    method: "DELETE",
    path: `/vehicles/${vehicleId}/photos/${photoIndex}`,
    token,
  });
}

export function fetchCarAvailability(token, vehicleId, params) {
  return encryptedRequest({
    method: "GET",
    path: `/vehicles/${vehicleId}/availability`,
    params,
    token,
  });
}

export function blockCarDates(token, vehicleId, payload) {
  return encryptedRequest({
    method: "POST",
    path: `/vehicles/${vehicleId}/availability/block`,
    data: payload,
    token,
  });
}

export function unblockCarDates(token, vehicleId, blockId) {
  return encryptedRequest({
    method: "DELETE",
    path: `/vehicles/${vehicleId}/availability/${blockId}`,
    token,
  });
}

export function fetchFleetPricing(token) {
  return encryptedRequest({
    method: "GET",
    path: "/vehicles/pricing/my",
    token,
  });
}

export function updateCarPricing(token, vehicleId, payload) {
  return encryptedRequest({
    method: "PUT",
    path: `/vehicles/${vehicleId}/pricing`,
    data: payload,
    token,
  });
}

export function bulkUpdateFleetPricing(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/vehicles/pricing/bulk",
    data: payload,
    token,
  });
}

export function fetchVendorDriverConfig(token) {
  return encryptedRequest({
    method: "GET",
    path: "/drivers/vendor/config",
    token,
  });
}

export function fetchVendorDrivers(token, status = "all") {
  return encryptedRequest({
    method: "GET",
    path: "/drivers/vendor/my",
    params: { status },
    token,
  });
}

export function createVendorDriver(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/drivers",
    data: payload,
    token,
  });
}

export function updateVendorDriver(token, driverId, payload) {
  return encryptedRequest({
    method: "PUT",
    path: `/drivers/${driverId}`,
    data: payload,
    token,
  });
}

export function toggleVendorDriverAvailability(token, driverId) {
  return encryptedRequest({
    method: "PATCH",
    path: `/drivers/${driverId}/toggle-availability`,
    token,
  });
}

export function deleteVendorDriver(token, driverId) {
  return encryptedRequest({
    method: "DELETE",
    path: `/drivers/${driverId}`,
    token,
  });
}

export function fetchVendorBookings(token, params) {
  return encryptedRequest({
    method: "GET",
    path: "/vendors/bookings",
    params,
    token,
  });
}

export function acceptVendorBooking(token, bookingId) {
  return encryptedRequest({
    method: "POST",
    path: `/vendors/bookings/${bookingId}/accept`,
    token,
  });
}

export function rejectVendorBooking(token, bookingId, reason) {
  return encryptedRequest({
    method: "POST",
    path: `/vendors/bookings/${bookingId}/reject`,
    data: { reason },
    token,
  });
}

export function startVendorTrip(token, bookingId) {
  return encryptedRequest({
    method: "POST",
    path: `/vendors/bookings/${bookingId}/start-trip`,
    token,
  });
}

export function completeVendorTrip(token, bookingId, extraChargesDeducted = 0) {
  return encryptedRequest({
    method: "POST",
    path: `/vendors/bookings/${bookingId}/complete-trip`,
    data: { extraChargesDeducted },
    token,
  });
}

export function assignVerifiedDriverToBooking(token, bookingId, driverId) {
  return encryptedRequest({
    method: "POST",
    path: `/drivers/assign/${bookingId}`,
    data: { driverId },
    token,
  });
}

export function fetchVendorPickupQueue(token, focus = "all") {
  return encryptedRequest({
    method: "GET",
    path: "/vendors/pickups",
    params: { focus },
    token,
  });
}

export function updatePickupCoordination(token, bookingId, payload) {
  return encryptedRequest({
    method: "PUT",
    path: `/vendors/pickups/${bookingId}/coordination`,
    data: payload,
    token,
  });
}

export function recordPickupHandover(token, bookingId, payload) {
  return encryptedRequest({
    method: "POST",
    path: `/vendors/pickups/${bookingId}/handover`,
    data: payload,
    token,
  });
}

export function recordReturnInspection(token, bookingId, payload) {
  return encryptedRequest({
    method: "POST",
    path: `/vendors/pickups/${bookingId}/return`,
    data: payload,
    token,
  });
}

export function fetchVehicleMaintenanceConfig(token) {
  return encryptedRequest({
    method: "GET",
    path: "/vehicles/maintenance/config",
    token,
  });
}

export function fetchVehicleMaintenance(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/vehicles/maintenance",
    params,
    token,
  });
}

export function createVehicleMaintenance(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/vehicles/maintenance",
    data: payload,
    token,
  });
}

export function updateVehicleMaintenance(token, maintenanceId, payload) {
  return encryptedRequest({
    method: "PUT",
    path: `/vehicles/maintenance/${maintenanceId}`,
    data: payload,
    token,
  });
}

export function updateVehicleMaintenanceStatus(token, maintenanceId, payload) {
  return encryptedRequest({
    method: "PATCH",
    path: `/vehicles/maintenance/${maintenanceId}/status`,
    data: payload,
    token,
  });
}

export function deleteVehicleMaintenance(token, maintenanceId) {
  return encryptedRequest({
    method: "DELETE",
    path: `/vehicles/maintenance/${maintenanceId}`,
    token,
  });
}

export function fetchVendorEarnings(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/vendors/earnings",
    params,
    token,
  });
}

export function fetchVendorPayouts(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/vendors/payouts",
    params,
    token,
  });
}

export function updateVendorBankAccount(token, payload) {
  return encryptedRequest({
    method: "PUT",
    path: "/vendors/payouts/bank-account",
    data: payload,
    token,
  });
}

export function requestVendorPayout(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/vendors/payouts/request",
    data: payload,
    token,
  });
}

export function cancelVendorPayout(token, payoutId) {
  return encryptedRequest({
    method: "POST",
    path: `/vendors/payouts/${payoutId}/cancel`,
    token,
  });
}

export function fetchVendorAnalytics(token, params = {}) {
  return encryptedRequest({
    method: "GET",
    path: "/vendors/analytics",
    params,
    token,
  });
}

export function fetchVendorSupportOverview(token) {
  return encryptedRequest({
    method: "GET",
    path: "/support/vendor/overview",
    token,
  });
}

export function fetchMySupportTickets(token, status = "all") {
  return encryptedRequest({
    method: "GET",
    path: "/support/tickets/my",
    params: { status },
    token,
  });
}

export function createSupportTicket(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/support/tickets",
    data: payload,
    token,
  });
}

export function replyToSupportTicket(token, ticketId, text) {
  return encryptedRequest({
    method: "POST",
    path: `/support/tickets/${ticketId}/reply`,
    data: { text },
    token,
  });
}

export function closeSupportTicket(token, ticketId) {
  return encryptedRequest({
    method: "PATCH",
    path: `/support/tickets/${ticketId}/close`,
    token,
  });
}

export function readFileAsImagePayload(file) {
  return new Promise((resolve, reject) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      reject(new Error("Only JPG, PNG, or WebP images are allowed."));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      reject(new Error("Document image must be smaller than 2 MB."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        mimeType: file.type,
        dataBase64: String(reader.result || ""),
      });
    };
    reader.onerror = () => reject(new Error("Failed to read selected file."));
    reader.readAsDataURL(file);
  });
}

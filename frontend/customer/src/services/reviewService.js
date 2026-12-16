import { encryptedRequest } from "./apiClient";

export function fetchVehicleReviews(vehicleId) {
  return encryptedRequest({
    method: "GET",
    path: `/reviews/vehicle/${vehicleId}`,
  });
}

export function fetchMyReviews(token) {
  return encryptedRequest({
    method: "GET",
    path: "/reviews/my",
    token,
  });
}

export function submitBookingReview(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/reviews",
    data: payload,
    token,
  });
}

export function reportReview(token, reviewId, reason) {
  return encryptedRequest({
    method: "POST",
    path: `/reviews/${reviewId}/report`,
    data: { reason },
    token,
  });
}

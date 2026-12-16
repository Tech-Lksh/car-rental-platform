import { encryptedRequest } from "./apiClient";

export function fetchBookingQuote(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/bookings/quote",
    data: payload,
    token,
  });
}

export function createBooking(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/bookings",
    data: payload,
    token,
  });
}

export function fetchMyBookings(token, bucket = "all") {
  return encryptedRequest({
    method: "GET",
    path: "/bookings/my",
    params: { bucket },
    token,
  });
}

export function fetchBookingDetails(token, bookingId) {
  return encryptedRequest({
    method: "GET",
    path: `/bookings/${bookingId}`,
    token,
  });
}

export function fetchCancellationPreview(token, bookingId) {
  return encryptedRequest({
    method: "GET",
    path: `/bookings/${bookingId}/cancellation-preview`,
    token,
  });
}

export function cancelBooking(token, bookingId, reason = "") {
  return encryptedRequest({
    method: "POST",
    path: `/bookings/${bookingId}/cancel`,
    data: { reason },
    token,
  });
}

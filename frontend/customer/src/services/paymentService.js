import { encryptedRequest } from "./apiClient";

export function createPaymentOrder(token, bookingId) {
  return encryptedRequest({
    method: "POST",
    path: "/payments/create-order",
    data: { bookingId },
    token,
  });
}

export function verifyPayment(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/payments/verify",
    data: payload,
    token,
  });
}

export function recordPaymentFailure(token, payload) {
  return encryptedRequest({
    method: "POST",
    path: "/payments/failure",
    data: payload,
    token,
  });
}

export function fetchBookingPayments(token, bookingId) {
  return encryptedRequest({
    method: "GET",
    path: `/payments/booking/${bookingId}`,
    token,
  });
}

export function fetchMyRefunds(token) {
  return encryptedRequest({
    method: "GET",
    path: "/payments/refunds/my",
    token,
  });
}

export function fetchBookingRefund(token, bookingId) {
  return encryptedRequest({
    method: "GET",
    path: `/payments/refunds/booking/${bookingId}`,
    token,
  });
}

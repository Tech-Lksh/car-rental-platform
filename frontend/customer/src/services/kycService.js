import { encryptedRequest } from "./apiClient";

export function fetchMyKyc(token) {
  return encryptedRequest({
    method: "GET",
    path: "/kyc/me",
    token,
  });
}

export function submitMyKyc(token, payload) {
  return encryptedRequest({
    method: "PUT",
    path: "/kyc/submit",
    data: payload,
    token,
  });
}

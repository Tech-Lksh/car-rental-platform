import { encryptedRequest } from "./apiClient";

const STORAGE_SESSION_KEY = "driveindia_auth_session";

export const getStoredSession = () => {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_SESSION_KEY) || "null");
  } catch {
    return null;
  }
};

export const saveSession = (session) => {
  if (session) {
    sessionStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session));
  } else {
    sessionStorage.removeItem(STORAGE_SESSION_KEY);
  }
};

export function registerUser(payload) {
  return encryptedRequest({
    method: "POST",
    path: "/auth/register",
    data: payload,
  });
}

export function loginWithPassword({ identifier, password }) {
  return encryptedRequest({
    method: "POST",
    path: "/auth/login",
    data: { identifier, password },
  });
}

export function sendOtp({ identifier, purpose }) {
  return encryptedRequest({
    method: "POST",
    path: "/auth/send-otp",
    data: { identifier, purpose },
  });
}

export function verifyOtp({ identifier, otp, purpose }) {
  return encryptedRequest({
    method: "POST",
    path: "/auth/verify-otp",
    data: { identifier, otp, purpose },
  });
}

export function resetPassword({ identifier, otp, newPassword }) {
  return encryptedRequest({
    method: "POST",
    path: "/auth/reset-password",
    data: { identifier, otp, newPassword },
  });
}

export function logoutUser() {
  return encryptedRequest({
    method: "POST",
    path: "/auth/logout",
  });
}

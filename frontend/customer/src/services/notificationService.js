import { encryptedRequest } from "./apiClient";

export function fetchMyNotifications(token, category = "all") {
  return encryptedRequest({
    method: "GET",
    path: "/notifications/my",
    params: { category },
    token,
  });
}

export function markNotificationRead(token, notificationId) {
  return encryptedRequest({
    method: "PATCH",
    path: `/notifications/${notificationId}/read`,
    token,
  });
}

export function markAllNotificationsRead(token) {
  return encryptedRequest({
    method: "PATCH",
    path: "/notifications/read-all",
    token,
  });
}

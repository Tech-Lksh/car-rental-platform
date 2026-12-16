import { encryptedRequest } from "./apiClient";

export function fetchWishlist(token) {
  return encryptedRequest({
    method: "GET",
    path: "/users/wishlist",
    token,
  });
}

export function toggleWishlist(token, vehicleId) {
  return encryptedRequest({
    method: "POST",
    path: `/users/wishlist/${vehicleId}/toggle`,
    token,
  });
}

export function removeFromWishlist(token, vehicleId) {
  return encryptedRequest({
    method: "DELETE",
    path: `/users/wishlist/${vehicleId}`,
    token,
  });
}

import { encryptedRequest } from "./apiClient";
import { readImageAsPayload } from "../utils/fileReader";

export function fetchProfile(token) {
  return encryptedRequest({
    method: "GET",
    path: "/users/profile",
    token,
  });
}

export function updateProfile(token, payload) {
  return encryptedRequest({
    method: "PUT",
    path: "/users/profile",
    data: payload,
    token,
  });
}

export async function uploadProfilePhoto(token, file) {
  const { mimeType, dataBase64 } = await readImageAsPayload(file, "Profile photo");
  return encryptedRequest({
    method: "POST",
    path: "/users/profile/photo",
    data: {
      mimeType,
      dataBase64,
    },
    token,
  });
}

export function removeProfilePhoto(token) {
  return encryptedRequest({
    method: "DELETE",
    path: "/users/profile/photo",
    token,
  });
}

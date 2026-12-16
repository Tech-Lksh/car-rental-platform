import { encryptedRequest } from "./apiClient";

export function fetchHomeCatalog() {
  return encryptedRequest({
    method: "GET",
    path: "/catalog/home",
  });
}

export function fetchCities(params) {
  return encryptedRequest({
    method: "GET",
    path: "/catalog/cities",
    params,
  });
}

export function fetchLocations() {
  return encryptedRequest({
    method: "GET",
    path: "/catalog/locations",
  });
}

export function searchCatalogVehicles(params) {
  return encryptedRequest({
    method: "GET",
    path: "/catalog/vehicles",
    params,
  });
}

export function fetchVehicleDetails(vehicleId, params) {
  return encryptedRequest({
    method: "GET",
    path: `/catalog/vehicles/${vehicleId}`,
    params,
  });
}

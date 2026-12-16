import { AppError } from "../../utils/AppError.js";
import { validateAndNormalizeBase64Image } from "../../utils/imageValidation.js";
import Vendor from "../vendors/vendor.model.js";
import Vehicle from "./vehicle.model.js";

const MAX_CAR_PHOTOS = 8;

async function findOwnedCar(userId, vehicleId) {
  const vendor = await Vendor.findOne({ userId }).lean();
  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const vehicle = await Vehicle.findOne({
    _id: vehicleId,
    $or: [
      { vendorUserId: userId },
      { vendorId: vendor._id },
      { vendorName: vendor.businessName },
    ],
  });

  if (!vehicle) {
    throw new AppError("Car not found in your fleet", 404, "VEHICLE_NOT_FOUND");
  }

  return vehicle;
}

function formatPhotoResponse(vehicle) {
  return {
    vehicle: {
      id: vehicle._id.toString(),
      brand: vehicle.brand,
      name: vehicle.name,
      year: vehicle.year,
      category: vehicle.category,
      city: vehicle.city,
      registrationNumber: vehicle.registrationNumber || "",
    },
    images: vehicle.images || [],
    maxPhotos: MAX_CAR_PHOTOS,
  };
}

export async function getVehiclePhotos(userId, vehicleId) {
  const vehicle = await findOwnedCar(userId, vehicleId);
  return formatPhotoResponse(vehicle);
}

export async function addVehiclePhotos(
  userId,
  vehicleId,
  { imageFiles, makeFirstCover }
) {
  const vehicle = await findOwnedCar(userId, vehicleId);
  const current = Array.isArray(vehicle.images) ? [...vehicle.images] : [];

  if (current.length + imageFiles.length > MAX_CAR_PHOTOS) {
    throw new AppError(
      `A car can have at most ${MAX_CAR_PHOTOS} photos (${current.length} already uploaded).`,
      400,
      "PHOTO_LIMIT_EXCEEDED"
    );
  }

  const normalized = imageFiles.map((file, idx) =>
    validateAndNormalizeBase64Image(file, `Car photo #${idx + 1}`)
  );

  vehicle.images = makeFirstCover
    ? [...normalized, ...current]
    : [...current, ...normalized];
  await vehicle.save();

  return formatPhotoResponse(vehicle);
}

export async function setPrimaryVehiclePhoto(userId, vehicleId, index) {
  const vehicle = await findOwnedCar(userId, vehicleId);
  const current = Array.isArray(vehicle.images) ? [...vehicle.images] : [];

  if (index < 0 || index >= current.length) {
    throw new AppError("Photo index out of range", 400, "INVALID_PHOTO_INDEX");
  }

  const [selected] = current.splice(index, 1);
  vehicle.images = [selected, ...current];
  await vehicle.save();

  return formatPhotoResponse(vehicle);
}

export async function reorderVehiclePhotos(
  userId,
  vehicleId,
  fromIndex,
  toIndex
) {
  const vehicle = await findOwnedCar(userId, vehicleId);
  const current = Array.isArray(vehicle.images) ? [...vehicle.images] : [];

  if (
    fromIndex < 0 ||
    fromIndex >= current.length ||
    toIndex < 0 ||
    toIndex >= current.length
  ) {
    throw new AppError("Photo index out of range", 400, "INVALID_PHOTO_INDEX");
  }

  const [moved] = current.splice(fromIndex, 1);
  current.splice(toIndex, 0, moved);
  vehicle.images = current;
  await vehicle.save();

  return formatPhotoResponse(vehicle);
}

export async function deleteVehiclePhoto(userId, vehicleId, photoIndex) {
  const vehicle = await findOwnedCar(userId, vehicleId);
  const current = Array.isArray(vehicle.images) ? [...vehicle.images] : [];

  if (photoIndex < 0 || photoIndex >= current.length) {
    throw new AppError("Photo index out of range", 400, "INVALID_PHOTO_INDEX");
  }

  current.splice(photoIndex, 1);
  vehicle.images = current;
  await vehicle.save();

  return formatPhotoResponse(vehicle);
}

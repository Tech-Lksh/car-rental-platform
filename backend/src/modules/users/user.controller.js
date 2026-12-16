import { AppError } from "../../utils/AppError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { blindIndex } from "../../utils/crypto.js";
import { validateAndNormalizeBase64Image } from "../../utils/imageValidation.js";
import Vehicle from "../vehicles/vehicle.model.js";
import User from "./user.model.js";
import Wishlist from "./wishlist.model.js";

export const getProfile = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user.toSafeObject(),
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = req.user;
  const payload = req.body;

  const nextPhoneHash = blindIndex(payload.phone);
  if (nextPhoneHash !== user.phoneHash) {
    const duplicate = await User.findOne({
      phoneHash: nextPhoneHash,
      _id: { $ne: user._id },
    });
    if (duplicate) {
      throw new AppError(
        "This mobile number is already linked to another account",
        409,
        "DUPLICATE_PHONE"
      );
    }
    user.phone = payload.phone;
  }

  user.fullName = payload.fullName;
  user.dateOfBirth = payload.dateOfBirth;
  user.gender = payload.gender;
  user.city = payload.city;
  user.address = payload.address;
  user.pincode = payload.pincode;
  user.emergencyContactName = payload.emergencyContactName;
  user.emergencyContactPhone = payload.emergencyContactPhone;

  await user.save();

  res.status(200).json({
    success: true,
    message: "Personal information updated successfully.",
    user: user.toSafeObject(),
  });
});

export const uploadProfilePhoto = asyncHandler(async (req, res) => {
  const dataUri = validateAndNormalizeBase64Image(req.body, "Profile photo");
  req.user.profilePhoto = dataUri;
  await req.user.save();

  const safeUser = req.user.toSafeObject();
  res.status(200).json({
    success: true,
    message: "Profile photo updated.",
    photoUrl: safeUser.profilePhoto,
    user: safeUser,
  });
});

export const removeProfilePhoto = asyncHandler(async (req, res) => {
  req.user.profilePhoto = "";
  await req.user.save();

  res.status(200).json({
    success: true,
    message: "Profile photo removed.",
    user: req.user.toSafeObject(),
  });
});

export const getWishlist = asyncHandler(async (req, res) => {
  const entries = await Wishlist.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .populate({
      path: "vehicleId",
      match: { approvalStatus: "approved", isActive: true },
    })
    .lean();

  const vehicles = entries
    .map((entry) => entry.vehicleId)
    .filter(Boolean)
    .map((car) => ({
      ...car,
      id: car._id.toString(),
    }));

  res.status(200).json({
    success: true,
    data: vehicles,
    vehicleIds: vehicles.map((car) => car.id),
  });
});

export const toggleWishlistItem = asyncHandler(async (req, res) => {
  const { vehicleId } = req.params;

  const vehicle = await Vehicle.findOne({
    _id: vehicleId,
    approvalStatus: "approved",
    isActive: true,
  }).lean();

  if (!vehicle) {
    throw new AppError("Vehicle not found or unavailable", 404, "VEHICLE_NOT_FOUND");
  }

  const existing = await Wishlist.findOne({
    userId: req.user._id,
    vehicleId,
  });

  let isWishlisted;
  if (existing) {
    await existing.deleteOne();
    isWishlisted = false;
  } else {
    await Wishlist.create({
      userId: req.user._id,
      vehicleId,
    });
    isWishlisted = true;
  }

  const allEntries = await Wishlist.find({ userId: req.user._id })
    .select("vehicleId")
    .lean();

  res.status(200).json({
    success: true,
    isWishlisted,
    vehicleIds: allEntries.map((item) => item.vehicleId.toString()),
    message: isWishlisted
      ? "Added to your favourite cars."
      : "Removed from your favourite cars.",
  });
});

export const removeWishlistItem = asyncHandler(async (req, res) => {
  const { vehicleId } = req.params;
  await Wishlist.deleteOne({ userId: req.user._id, vehicleId });

  const allEntries = await Wishlist.find({ userId: req.user._id })
    .select("vehicleId")
    .lean();

  res.status(200).json({
    success: true,
    vehicleIds: allEntries.map((item) => item.vehicleId.toString()),
    message: "Removed from wishlist.",
  });
});

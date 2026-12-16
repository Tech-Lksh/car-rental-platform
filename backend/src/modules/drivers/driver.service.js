import { AppError } from "../../utils/AppError.js";
import { blindIndex } from "../../utils/crypto.js";
import { validateAndNormalizeBase64Image } from "../../utils/imageValidation.js";
import Booking from "../bookings/booking.model.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import { createNotification } from "../notifications/notification.service.js";
import Driver from "./driver.model.js";

export async function getVendorDriverConfig() {
  const config = await PlatformConfig.findOne({ key: "customer_site" }).lean();
  return {
    issuingStates: config?.kycIssuingStates || [],
    languages: config?.driverLanguages || [],
  };
}

export async function registerVendorDriver(vendorUser, payload) {
  const todayIso = new Date().toISOString().split("T")[0];
  if (payload.licenseExpiryDate <= todayIso) {
    throw new AppError(
      "Driver's driving licence expiry date must be in the future",
      400,
      "DRIVER_DL_EXPIRED"
    );
  }

  const normalizedDl = payload.licenseNumber
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  const licenseNumberHash = blindIndex(normalizedDl);

  const duplicate = await Driver.findOne({ licenseNumberHash }).lean();
  if (duplicate) {
    throw new AppError(
      "A driver with this driving licence number is already registered",
      409,
      "DUPLICATE_DRIVER_DL"
    );
  }

  const licenseFrontImage = validateAndNormalizeBase64Image(
    payload.licenseFrontImage,
    "Driver licence front image"
  );
  const aadhaarOrIdImage = validateAndNormalizeBase64Image(
    payload.aadhaarOrIdImage,
    "Driver ID proof image"
  );
  const licenseBackImage = payload.licenseBackImage
    ? validateAndNormalizeBase64Image(
        payload.licenseBackImage,
        "Driver licence back image"
      )
    : "";
  const photo = payload.photo
    ? validateAndNormalizeBase64Image(payload.photo, "Driver photo")
    : "";

  const safeVendor = vendorUser.toSafeObject();

  const driver = await Driver.create({
    vendorUserId: vendorUser._id,
    vendorName: safeVendor.fullName,
    fullName: payload.fullName,
    phone: payload.phone,
    phoneHash: blindIndex(payload.phone),
    licenseNumber: normalizedDl,
    licenseNumberHash,
    licenseExpiryDate: payload.licenseExpiryDate,
    issuingState: payload.issuingState,
    address: payload.address || "",
    experienceYears: payload.experienceYears,
    languages: payload.languages,
    photo,
    licenseFrontImage,
    licenseBackImage,
    aadhaarOrIdImage,
    verificationStatus: "pending",
  });

  return driver.toSafeObject();
}

export async function listVendorDrivers(vendorUserId, statusFilter) {
  const baseQuery = { vendorUserId, isActive: true };
  const query = { ...baseQuery };
  if (statusFilter && statusFilter !== "all") {
    query.verificationStatus = statusFilter;
  }
  const [drivers, allDrivers] = await Promise.all([
    Driver.find(query).sort({ createdAt: -1 }),
    Driver.find(baseQuery).select("verificationStatus isAvailable").lean(),
  ]);
  return {
    drivers: drivers.map((d) => d.toSafeObject()),
    summary: {
      total: allDrivers.length,
      approved: allDrivers.filter((d) => d.verificationStatus === "approved").length,
      pending: allDrivers.filter((d) => d.verificationStatus === "pending").length,
      rejected: allDrivers.filter((d) => d.verificationStatus === "rejected").length,
      available: allDrivers.filter((d) => d.isAvailable).length,
    },
  };
}

export async function updateVendorDriver(vendorUserId, driverId, payload) {
  const driver = await Driver.findOne({
    _id: driverId,
    vendorUserId,
    isActive: true,
  });

  if (!driver) {
    throw new AppError("Driver record not found", 404, "DRIVER_NOT_FOUND");
  }

  const todayIso = new Date().toISOString().split("T")[0];
  if (payload.licenseExpiryDate && payload.licenseExpiryDate <= todayIso) {
    throw new AppError(
      "Driver's driving licence expiry date must be in the future",
      400,
      "DRIVER_DL_EXPIRED"
    );
  }

  let requiresReverify = false;
  if (payload.licenseNumber) {
    const normalizedDl = payload.licenseNumber
      .trim()
      .toUpperCase()
      .replace(/\s+/g, "");
    const nextHash = blindIndex(normalizedDl);
    if (nextHash !== driver.licenseNumberHash) {
      const duplicate = await Driver.findOne({
        _id: { $ne: driver._id },
        licenseNumberHash: nextHash,
      }).lean();
      if (duplicate) {
        throw new AppError(
          "A driver with this driving licence number is already registered",
          409,
          "DUPLICATE_DRIVER_DL"
        );
      }
      driver.licenseNumber = normalizedDl;
      driver.licenseNumberHash = nextHash;
      requiresReverify = true;
    }
  }

  if (payload.fullName !== undefined) driver.fullName = payload.fullName;
  if (payload.phone !== undefined) {
    driver.phone = payload.phone;
    driver.phoneHash = blindIndex(payload.phone);
  }
  if (payload.licenseExpiryDate !== undefined) {
    driver.licenseExpiryDate = payload.licenseExpiryDate;
    requiresReverify = true;
  }
  if (payload.issuingState !== undefined) {
    driver.issuingState = payload.issuingState;
  }
  if (payload.address !== undefined) driver.address = payload.address;
  if (payload.experienceYears !== undefined) {
    driver.experienceYears = payload.experienceYears;
  }
  if (payload.languages !== undefined) driver.languages = payload.languages;
  if (payload.isAvailable !== undefined) driver.isAvailable = payload.isAvailable;

  if (payload.photo) {
    driver.photo = validateAndNormalizeBase64Image(payload.photo, "Driver photo");
  }
  if (payload.licenseFrontImage) {
    driver.licenseFrontImage = validateAndNormalizeBase64Image(
      payload.licenseFrontImage,
      "Driver licence front image"
    );
    requiresReverify = true;
  }
  if (payload.licenseBackImage) {
    driver.licenseBackImage = validateAndNormalizeBase64Image(
      payload.licenseBackImage,
      "Driver licence back image"
    );
  }
  if (payload.aadhaarOrIdImage) {
    driver.aadhaarOrIdImage = validateAndNormalizeBase64Image(
      payload.aadhaarOrIdImage,
      "Driver ID proof image"
    );
    requiresReverify = true;
  }

  if (driver.verificationStatus === "rejected" || requiresReverify) {
    driver.verificationStatus = "pending";
    driver.rejectionReason = "";
    driver.verifiedAt = undefined;
  }

  await driver.save();
  return driver.toSafeObject();
}

export async function toggleVendorDriverAvailability(vendorUserId, driverId) {
  const driver = await Driver.findOne({
    _id: driverId,
    vendorUserId,
    isActive: true,
  });
  if (!driver) {
    throw new AppError("Driver record not found", 404, "DRIVER_NOT_FOUND");
  }

  driver.isAvailable = !driver.isAvailable;
  await driver.save();
  return driver.toSafeObject();
}

export async function deleteVendorDriver(vendorUserId, driverId) {
  const driver = await Driver.findOne({
    _id: driverId,
    vendorUserId,
    isActive: true,
  });
  if (!driver) {
    throw new AppError("Driver record not found", 404, "DRIVER_NOT_FOUND");
  }

  const hasActiveBookings = await Booking.exists({
    driverId: driver._id,
    status: { $in: ["confirmed", "ongoing"] },
  });

  if (hasActiveBookings) {
    throw new AppError(
      "Cannot delete a driver assigned to active or upcoming trips. Mark them unavailable instead.",
      409,
      "DRIVER_HAS_ACTIVE_BOOKINGS"
    );
  }

  await Driver.deleteOne({ _id: driver._id });
  return { deletedId: driverId };
}

export async function listDriversForAdmin(statusFilter) {
  const query = {};
  if (statusFilter && statusFilter !== "all") {
    query.verificationStatus = statusFilter;
  }
  const drivers = await Driver.find(query).sort({ createdAt: -1 }).limit(100);
  return drivers.map((d) => d.toSafeObject());
}

export async function verifyDriverByAdmin(
  driverId,
  adminId,
  { status, rejectionReason }
) {
  if (status === "rejected" && !rejectionReason) {
    throw new AppError(
      "Rejection reason is required when rejecting a driver",
      400,
      "REJECTION_REASON_REQUIRED"
    );
  }

  const driver = await Driver.findById(driverId);
  if (!driver) {
    throw new AppError("Driver record not found", 404, "DRIVER_NOT_FOUND");
  }

  const safeBefore = driver.toSafeObject();
  if (status === "approved" && !safeBefore.licenseValid) {
    throw new AppError(
      `Cannot approve driver "${safeBefore.fullName}" because their driving licence expired on ${safeBefore.licenseExpiryDate}.`,
      400,
      "DRIVER_DL_EXPIRED"
    );
  }

  driver.verificationStatus = status;
  driver.rejectionReason = status === "rejected" ? rejectionReason : "";
  driver.verifiedAt = status === "approved" ? new Date() : undefined;
  driver.verifiedBy = adminId;
  await driver.save();

  const safeAfter = driver.toSafeObject();

  if (driver.vendorUserId) {
    await createNotification({
      userId: driver.vendorUserId,
      category: "kyc",
      title: `Driver ${status === "approved" ? "Approved" : "Rejected"} (${safeAfter.fullName})`,
      message:
        status === "approved"
          ? `Driver ${safeAfter.fullName} (DL: ${safeAfter.licenseNumber}) has been verified and can now be assigned to With Driver bookings.`
          : `Driver ${safeAfter.fullName} verification was rejected: ${rejectionReason}`,
      actionUrl: "/drivers",
    }).catch(() => {});
  }

  return safeAfter;
}

export async function assignVerifiedDriverToBooking(
  vendorUser,
  bookingId,
  driverId
) {
  const [booking, driver] = await Promise.all([
    Booking.findById(bookingId),
    Driver.findById(driverId),
  ]);

  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }
  if (booking.rentalMode !== "with_driver") {
    throw new AppError(
      "Driver assignment is only allowed for With Driver bookings",
      400,
      "NOT_WITH_DRIVER_BOOKING"
    );
  }
  if (!["confirmed", "ongoing"].includes(booking.status)) {
    throw new AppError(
      `Booking must be confirmed before assigning a driver (current: ${booking.status})`,
      400,
      "BOOKING_NOT_CONFIRMED"
    );
  }

  if (!driver || !driver.isActive) {
    throw new AppError("Driver not found or inactive", 404, "DRIVER_NOT_FOUND");
  }
  if (
    vendorUser.role === "vendor" &&
    driver.vendorUserId.toString() !== vendorUser._id.toString()
  ) {
    throw new AppError(
      "You can only assign drivers registered under your vendor account",
      403,
      "DRIVER_OWNERSHIP_MISMATCH"
    );
  }
  if (driver.verificationStatus !== "approved") {
    throw new AppError(
      `Driver verification status is "${driver.verificationStatus}". Only admin-verified drivers can be assigned.`,
      400,
      "DRIVER_NOT_VERIFIED"
    );
  }

  const safeDriver = driver.toSafeObject();
  if (!safeDriver.licenseExpiryDate || safeDriver.licenseExpiryDate < booking.returnDate) {
    throw new AppError(
      "Driver's licence expires before the booking return date",
      400,
      "DRIVER_DL_EXPIRED"
    );
  }

  booking.driverId = driver._id;
  booking.driverAssignmentStatus = "assigned";
  booking.driverDetails = {
    name: safeDriver.fullName,
    phone: safeDriver.phone,
    licenseNumber: safeDriver.licenseNumber,
    photo: safeDriver.photo || "",
    experienceYears: safeDriver.experienceYears,
    verificationStatus: "approved",
    verifiedAt: safeDriver.verifiedAt,
    assignedAt: new Date(),
  };

  await booking.save();

  await createNotification({
    userId: booking.userId,
    category: "booking",
    title: `Verified Driver Assigned (${booking.bookingCode})`,
    message: `${safeDriver.fullName} (Verified DL · ${safeDriver.experienceYears} yrs exp.) has been assigned to your With Driver trip.`,
    relatedBookingId: booking._id,
    actionUrl: `/bookings/${booking._id.toString()}`,
  }).catch(() => {});

  return booking.toSafeObject();
}

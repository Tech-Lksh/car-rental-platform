import { AppError } from "../../utils/AppError.js";
import { generateNumericOtp } from "../../utils/crypto.js";
import Booking from "../bookings/booking.model.js";
import { checkSelfDriveKyc } from "../bookings/booking.service.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import { createNotification } from "../notifications/notification.service.js";
import Vehicle from "../vehicles/vehicle.model.js";
import VehicleAvailability from "../vehicles/vehicleAvailability.model.js";
import Vendor from "./vendor.model.js";
import VendorBranch from "./vendorBranch.model.js";

async function getVendorOwnership(userId) {
  const vendor = await Vendor.findOne({ userId }).lean();
  if (!vendor) {
    throw new AppError(
      "Vendor registration profile not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  const vehicles = await Vehicle.find({
    $or: [
      { vendorUserId: userId },
      { vendorId: vendor._id },
      { vendorName: vendor.businessName },
    ],
  })
    .select("_id")
    .lean();

  const vehicleIds = vehicles.map((v) => v._id);
  const ownershipOr = [
    { vendorUserId: userId },
    { vendorId: vendor._id },
    { "vehicleSnapshot.vendorName": vendor.businessName },
  ];
  if (vehicleIds.length > 0) {
    ownershipOr.push({ vehicleId: { $in: vehicleIds } });
  }

  return { vendor, ownershipOr };
}

async function findOwnedBooking(userId, bookingId) {
  const { ownershipOr } = await getVendorOwnership(userId);
  const booking = await Booking.findOne({
    _id: bookingId,
    $or: ownershipOr,
  });

  if (!booking) {
    throw new AppError(
      "Booking not found for your fleet",
      404,
      "BOOKING_NOT_FOUND"
    );
  }
  return booking;
}

export async function getVendorPickupConfig() {
  const config = await PlatformConfig.findOne({ key: "customer_site" }).lean();
  return {
    fuelLevelOptions: config?.fuelLevelOptions || [],
  };
}

export async function listVendorPickups(userId, query = {}) {
  const { ownershipOr } = await getVendorOwnership(userId);

  const baseFilter = {
    $or: ownershipOr,
    status: { $in: ["confirmed", "ongoing", "completed"] },
  };

  const filter = { ...baseFilter };
  if (query.focus === "pickups") {
    filter.status = "confirmed";
  } else if (query.focus === "returns") {
    filter.status = "ongoing";
  } else if (query.focus === "completed") {
    filter.status = "completed";
  }

  const [bookings, allRelevant, branches, config] = await Promise.all([
    Booking.find(filter)
      .populate("userId", "fullName phone email")
      .sort({ pickupDate: 1, pickupTime: 1, createdAt: -1 }),
    Booking.find(baseFilter)
      .select("status coordination.pickupStage")
      .lean(),
    VendorBranch.find({ userId, isActive: true }).sort({ isPrimary: -1 }),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  const items = bookings.map((booking) => {
    const safe = booking.toSafeObject();
    const customerDoc =
      booking.userId &&
      typeof booking.userId === "object" &&
      typeof booking.userId.toSafeObject === "function"
        ? booking.userId.toSafeObject()
        : null;

    return {
      ...safe,
      userId: customerDoc?.id || safe.userId,
      customer: customerDoc
        ? {
            id: customerDoc.id,
            fullName: customerDoc.fullName,
            phone: customerDoc.phone,
            email: customerDoc.email,
          }
        : null,
    };
  });

  const branchCoordinators = branches.map((b) => {
    const safeB = b.toSafeObject();
    return {
      id: safeB.id,
      branchName: safeB.branchName,
      city: safeB.city,
      contactPerson: safeB.contactPerson,
      contactPhone: safeB.contactPhone,
      address: safeB.address,
    };
  });

  const summary = {
    awaitingPickup: allRelevant.filter((b) => b.status === "confirmed").length,
    readyForPickup: allRelevant.filter(
      (b) =>
        b.status === "confirmed" &&
        b.coordination?.pickupStage === "ready_for_pickup"
    ).length,
    activeOnRoad: allRelevant.filter((b) => b.status === "ongoing").length,
    completedReturns: allRelevant.filter((b) => b.status === "completed")
      .length,
  };

  return {
    items,
    branches: branchCoordinators,
    fuelLevelOptions: config?.fuelLevelOptions || [],
    summary,
  };
}

export async function updatePickupCoordination(userId, bookingId, payload) {
  const booking = await findOwnedBooking(userId, bookingId);

  if (!["confirmed", "ongoing"].includes(booking.status)) {
    throw new AppError(
      `Coordination can only be updated for confirmed or ongoing bookings (current: ${booking.status})`,
      400,
      "INVALID_BOOKING_STATE"
    );
  }

  const existingCoord = booking.coordination?.toObject
    ? booking.coordination.toObject()
    : booking.coordination || {};
  const safeBefore = booking.toSafeObject().coordination;

  const otp = payload.generateHandoverOtp
    ? generateNumericOtp()
    : safeBefore?.handoverOtp || "";

  const nextStage =
    payload.pickupStage ||
    (payload.pickupCoordinatorName
      ? booking.status === "ongoing"
        ? "return_scheduled"
        : "coordinator_assigned"
      : existingCoord.pickupStage || "pending_coordination");

  booking.coordination = {
    ...safeBefore,
    pickupStage: nextStage,
    pickupCoordinatorName: payload.pickupCoordinatorName,
    pickupCoordinatorPhone: payload.pickupCoordinatorPhone,
    pickupInstructions: payload.pickupInstructions,
    returnCoordinatorName: payload.returnCoordinatorName,
    returnCoordinatorPhone: payload.returnCoordinatorPhone,
    returnInstructions: payload.returnInstructions,
    handoverOtp: otp,
    updatedAt: new Date(),
  };

  await booking.save();

  const pickupContactText = payload.pickupCoordinatorName
    ? ` Coordinator: ${payload.pickupCoordinatorName} (${payload.pickupCoordinatorPhone || "N/A"}).`
    : "";
  const otpText = otp ? ` Handover Code: ${otp}.` : "";

  await createNotification({
    userId: booking.userId,
    category: "pickup_reminder",
    title: `Pickup & Return Coordination (${booking.bookingCode})`,
    message: `Coordination updated for ${booking.vehicleSnapshot?.brand} ${booking.vehicleSnapshot?.name}.${pickupContactText}${otpText}`,
    relatedBookingId: booking._id,
    actionUrl: `/bookings/${booking._id.toString()}`,
  }).catch(() => {});

  return booking.toSafeObject();
}

export async function recordPickupHandover(userId, bookingId, payload) {
  const booking = await findOwnedBooking(userId, bookingId);

  if (booking.status !== "confirmed") {
    throw new AppError(
      `Only confirmed bookings can be handed over (current: ${booking.status})`,
      400,
      "BOOKING_NOT_CONFIRMED"
    );
  }

  if (booking.rentalMode === "self_drive") {
    const kyc = await checkSelfDriveKyc(booking.userId, booking.returnDate);
    if (!kyc.eligible) {
      throw new AppError(
        kyc.reason || "Customer Driving Licence KYC is invalid or expired",
        403,
        "KYC_REQUIRED"
      );
    }
  } else if (
    booking.rentalMode === "with_driver" &&
    booking.driverAssignmentStatus !== "assigned"
  ) {
    throw new AppError(
      "Assign an admin-verified driver before handing over a With Driver car",
      400,
      "DRIVER_REQUIRED"
    );
  }

  const safeCoord = booking.toSafeObject().coordination;
  if (
    safeCoord?.handoverOtp &&
    payload.handoverOtp &&
    payload.handoverOtp.trim() !== safeCoord.handoverOtp
  ) {
    throw new AppError(
      "Invalid handover verification OTP code",
      400,
      "INVALID_HANDOVER_OTP"
    );
  }

  booking.status = "ongoing";
  if (!booking.vendorDecision || booking.vendorDecision.status === "pending") {
    booking.vendorDecision = {
      status: "accepted",
      decidedAt: new Date(),
      decidedBy: userId,
      rejectionReason: "",
    };
  }
  booking.tripTimeline = {
    ...(booking.tripTimeline?.toObject
      ? booking.tripTimeline.toObject()
      : booking.tripTimeline),
    handoverAt: new Date(),
  };
  booking.coordination = {
    ...safeCoord,
    pickupStage: "handed_over",
    odometerStartKm: Number(payload.odometerStartKm),
    fuelLevelStart: payload.fuelLevelStart,
    pickupInspectionNotes: payload.pickupInspectionNotes || "",
    updatedAt: new Date(),
  };

  await booking.save();

  await createNotification({
    userId: booking.userId,
    category: "booking",
    title: `Car Handed Over (${booking.bookingCode})`,
    message: `Key handover recorded at ${payload.odometerStartKm} km (${payload.fuelLevelStart}). Drive safely!`,
    relatedBookingId: booking._id,
    actionUrl: `/bookings/${booking._id.toString()}`,
  }).catch(() => {});

  return booking.toSafeObject();
}

export async function recordReturnInspection(userId, bookingId, payload) {
  const booking = await findOwnedBooking(userId, bookingId);

  if (booking.status !== "ongoing") {
    throw new AppError(
      `Only ongoing bookings can be marked returned (current: ${booking.status})`,
      400,
      "TRIP_NOT_ONGOING"
    );
  }

  const safeCoord = booking.toSafeObject().coordination;
  const startKm = Number(safeCoord?.odometerStartKm || 0);
  const endKm = Number(payload.odometerEndKm);

  if (endKm < startKm) {
    throw new AppError(
      `Return odometer (${endKm} km) cannot be less than handover odometer (${startKm} km)`,
      400,
      "INVALID_ODOMETER_READING"
    );
  }

  const deposit = Number(booking.pricing?.securityDeposit || 0);
  const deducted = Math.min(
    deposit,
    Math.max(0, Number(payload.extraChargesDeducted || 0))
  );
  const depositRefunded = Math.max(0, deposit - deducted);

  booking.status = "completed";
  booking.tripTimeline = {
    ...(booking.tripTimeline?.toObject
      ? booking.tripTimeline.toObject()
      : booking.tripTimeline),
    returnedAt: new Date(),
    extraChargesDeducted: deducted,
    depositRefundedAmount: depositRefunded,
  };
  booking.coordination = {
    ...safeCoord,
    pickupStage: "returned",
    odometerEndKm: endKm,
    fuelLevelEnd: payload.fuelLevelEnd,
    returnInspectionNotes: payload.returnInspectionNotes || "",
    damageReported: Boolean(payload.damageReported),
    lateHours: Number(payload.lateHours || 0),
    updatedAt: new Date(),
  };

  await booking.save();

  await VehicleAvailability.updateMany(
    { bookingId: booking._id, isActive: true },
    { $set: { isActive: false } }
  );

  await createNotification({
    userId: booking.userId,
    category: "booking",
    title: `Return Inspection Completed (${booking.bookingCode})`,
    message: `Vehicle returned at ${endKm} km (${payload.fuelLevelEnd}). Refundable deposit: INR ${depositRefunded}.`,
    relatedBookingId: booking._id,
    actionUrl: `/bookings/${booking._id.toString()}`,
  }).catch(() => {});

  return booking.toSafeObject();
}

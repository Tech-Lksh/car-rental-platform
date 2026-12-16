import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import { checkSelfDriveKyc } from "../bookings/booking.service.js";
import KycRecord from "../kyc/kyc.model.js";
import { createNotification } from "../notifications/notification.service.js";
import { createRefundForCancelledBooking } from "../payments/refund.service.js";
import Vehicle from "../vehicles/vehicle.model.js";
import VehicleAvailability from "../vehicles/vehicleAvailability.model.js";
import Vendor from "./vendor.model.js";

async function getVendorBookingOwnership(userId) {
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
  const { vendor, ownershipOr } = await getVendorBookingOwnership(userId);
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

  return { vendor, booking };
}

export async function listVendorBookings(userId, query = {}) {
  const { ownershipOr } = await getVendorBookingOwnership(userId);

  const baseFilter = { $or: ownershipOr };
  const filter = { ...baseFilter };

  if (query.status && query.status !== "all") {
    filter.status = query.status;
  }
  if (query.rentalMode && query.rentalMode !== "all") {
    filter.rentalMode = query.rentalMode;
  }
  if (query.vendorDecision && query.vendorDecision !== "all") {
    if (query.vendorDecision === "pending") {
      filter.$and = [
        {
          $or: [
            { "vendorDecision.status": "pending" },
            { "vendorDecision.status": { $exists: false } },
          ],
        },
      ];
    } else {
      filter["vendorDecision.status"] = query.vendorDecision;
    }
  }

  const [bookings, allOwned] = await Promise.all([
    Booking.find(filter)
      .populate("userId", "fullName email phone verified")
      .sort({ createdAt: -1 }),
    Booking.find(baseFilter)
      .select(
        "status rentalMode driverAssignmentStatus vendorDecision.status"
      )
      .lean(),
  ]);

  const customerIds = Array.from(
    new Set(
      bookings
        .map((b) =>
          b.userId && typeof b.userId === "object"
            ? b.userId._id.toString()
            : b.userId?.toString()
        )
        .filter(Boolean)
    )
  );

  const kycDocs =
    customerIds.length > 0
      ? await KycRecord.find({ userId: { $in: customerIds } })
      : [];
  const kycMap = new Map(
    kycDocs.map((doc) => {
      const safe = doc.toSafeObject();
      return [safe.userId, safe];
    })
  );

  const serialized = bookings.map((booking) => {
    const safe = booking.toSafeObject();
    const userDoc =
      booking.userId &&
      typeof booking.userId === "object" &&
      typeof booking.userId.toSafeObject === "function"
        ? booking.userId.toSafeObject()
        : null;
    const customerId = userDoc?.id || safe.userId;
    const customerKyc = kycMap.get(customerId);

    return {
      ...safe,
      userId: customerId,
      customer: userDoc
        ? {
            id: userDoc.id,
            fullName: userDoc.fullName,
            phone: userDoc.phone,
            email: userDoc.email,
            verified: Boolean(userDoc.verified),
            selfDriveKycStatus: customerKyc?.status || "not_submitted",
            selfDriveEligible: Boolean(customerKyc?.selfDriveEligible),
          }
        : null,
    };
  });

  const summary = {
    total: allOwned.length,
    pendingAccept: allOwned.filter(
      (b) =>
        b.status === "confirmed" &&
        (!b.vendorDecision?.status || b.vendorDecision.status === "pending")
    ).length,
    accepted: allOwned.filter((b) => b.vendorDecision?.status === "accepted")
      .length,
    confirmed: allOwned.filter((b) => b.status === "confirmed").length,
    ongoing: allOwned.filter((b) => b.status === "ongoing").length,
    completed: allOwned.filter((b) => b.status === "completed").length,
    cancelled: allOwned.filter((b) => b.status === "cancelled").length,
    awaitingDriverAssignment: allOwned.filter(
      (b) =>
        ["confirmed", "ongoing"].includes(b.status) &&
        b.rentalMode === "with_driver" &&
        b.driverAssignmentStatus !== "assigned"
    ).length,
  };

  return { bookings: serialized, summary };
}

export async function acceptVendorBooking(userId, bookingId) {
  const { booking } = await findOwnedBooking(userId, bookingId);

  if (booking.status !== "confirmed" || booking.paymentStatus !== "paid") {
    throw new AppError(
      `Only paid confirmed bookings can be accepted (current: ${booking.status}, payment: ${booking.paymentStatus})`,
      400,
      "BOOKING_NOT_ACCEPTABLE"
    );
  }

  booking.vendorDecision = {
    status: "accepted",
    decidedAt: new Date(),
    decidedBy: userId,
    rejectionReason: "",
  };
  await booking.save();

  await createNotification({
    userId: booking.userId,
    category: "booking",
    title: `Booking Accepted (${booking.bookingCode})`,
    message: `Vendor accepted your ${booking.vehicleSnapshot?.brand} ${booking.vehicleSnapshot?.name} booking for ${booking.pickupDate}.`,
    relatedBookingId: booking._id,
    actionUrl: `/bookings/${booking._id.toString()}`,
  }).catch(() => {});

  return booking.toSafeObject();
}

export async function rejectVendorBooking(userId, bookingId, reason) {
  const { booking } = await findOwnedBooking(userId, bookingId);

  if (!["pending_payment", "confirmed"].includes(booking.status)) {
    throw new AppError(
      `Cannot reject a booking with status "${booking.status}"`,
      400,
      "CANNOT_REJECT_BOOKING"
    );
  }

  const fullRefundAmount =
    booking.paymentStatus === "paid"
      ? Number(booking.pricing?.totalPayable || 0)
      : 0;

  booking.vendorDecision = {
    status: "rejected",
    decidedAt: new Date(),
    decidedBy: userId,
    rejectionReason: reason,
  };
  booking.status = "cancelled";
  booking.cancellationReason = `Rejected by vendor: ${reason}`;
  booking.refundAmount = fullRefundAmount;
  booking.cancelledAt = new Date();
  if (booking.paymentStatus === "paid") {
    booking.paymentStatus = "refunded";
  }

  await booking.save();

  await VehicleAvailability.updateMany(
    { bookingId: booking._id, isActive: true },
    { $set: { isActive: false } }
  );

  let refund = null;
  if (fullRefundAmount > 0) {
    refund = await createRefundForCancelledBooking({
      booking,
      userId: booking.userId,
      refundBreakdown: {
        rentalRefundAmount: Number(booking.pricing?.rentalSubtotal || 0),
        depositRefundAmount: Number(booking.pricing?.securityDeposit || 0),
        deductionAmount: 0,
        totalRefundAmount: fullRefundAmount,
        policySnapshot: {
          ...(booking.cancellationPolicySnapshot?.toObject
            ? booking.cancellationPolicySnapshot.toObject()
            : booking.cancellationPolicySnapshot),
          summary: "100% refund issued due to vendor rejection.",
        },
      },
      reason: booking.cancellationReason,
    });
  }

  await createNotification({
    userId: booking.userId,
    category: "booking",
    title: `Booking Rejected by Vendor (${booking.bookingCode})`,
    message: `Your booking ${booking.bookingCode} could not be fulfilled: ${reason}. ${
      fullRefundAmount > 0 ? "A 100% refund has been initiated." : ""
    }`,
    relatedBookingId: booking._id,
    actionUrl: `/bookings/${booking._id.toString()}`,
  }).catch(() => {});

  if (refund) {
    await createNotification({
      userId: booking.userId,
      category: "refund",
      title: `Full Refund ${refund.status} (${refund.refundCode})`,
      message: `Full refund of INR ${refund.amount} for booking ${booking.bookingCode} is ${refund.status}.`,
      relatedBookingId: booking._id,
      actionUrl: "/refunds",
    }).catch(() => {});
  }

  return {
    booking: booking.toSafeObject(),
    refund,
  };
}

export async function startVendorTrip(userId, bookingId) {
  const { booking } = await findOwnedBooking(userId, bookingId);

  if (booking.status !== "confirmed") {
    throw new AppError(
      `Only confirmed bookings can be started (current: ${booking.status})`,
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
      "Assign an admin-verified driver before starting a With Driver trip",
      400,
      "DRIVER_REQUIRED"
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

  await booking.save();

  await createNotification({
    userId: booking.userId,
    category: "booking",
    title: `Trip Started (${booking.bookingCode})`,
    message: `Handover completed for ${booking.vehicleSnapshot?.brand} ${booking.vehicleSnapshot?.name}. Have a safe journey!`,
    relatedBookingId: booking._id,
    actionUrl: `/bookings/${booking._id.toString()}`,
  }).catch(() => {});

  return booking.toSafeObject();
}

export async function completeVendorTrip(
  userId,
  bookingId,
  { extraChargesDeducted = 0 }
) {
  const { booking } = await findOwnedBooking(userId, bookingId);

  if (booking.status !== "ongoing") {
    throw new AppError(
      `Only ongoing trips can be marked completed (current: ${booking.status})`,
      400,
      "TRIP_NOT_ONGOING"
    );
  }

  const deposit = Number(booking.pricing?.securityDeposit || 0);
  const deducted = Math.min(deposit, Math.max(0, Number(extraChargesDeducted || 0)));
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

  await booking.save();

  await VehicleAvailability.updateMany(
    { bookingId: booking._id, isActive: true },
    { $set: { isActive: false } }
  );

  await createNotification({
    userId: booking.userId,
    category: "booking",
    title: `Trip Completed (${booking.bookingCode})`,
    message: `Thank you for returning ${booking.vehicleSnapshot?.brand} ${booking.vehicleSnapshot?.name}. Security deposit refundable: INR ${depositRefunded}.`,
    relatedBookingId: booking._id,
    actionUrl: `/bookings/${booking._id.toString()}`,
  }).catch(() => {});

  return booking.toSafeObject();
}

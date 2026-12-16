import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import { computeCancellationRefund } from "../bookings/booking.service.js";
import KycRecord from "../kyc/kyc.model.js";
import { createNotification } from "../notifications/notification.service.js";
import Payment from "../payments/payment.model.js";
import Refund from "../payments/refund.model.js";
import { createRefundForCancelledBooking } from "../payments/refund.service.js";
import Vehicle from "../vehicles/vehicle.model.js";
import VehicleAvailability from "../vehicles/vehicleAvailability.model.js";

export async function listBookingsForAdmin(query = {}) {
  const filter = {};
  if (query.status && query.status !== "all") {
    filter.status = query.status;
  }
  if (query.paymentStatus && query.paymentStatus !== "all") {
    filter.paymentStatus = query.paymentStatus;
  }
  if (query.rentalMode && query.rentalMode !== "all") {
    filter.rentalMode = query.rentalMode;
  }
  if (query.city && query.city.toLowerCase() !== "all") {
    filter["vehicleSnapshot.city"] = query.city.trim();
  }

  const [bookings, allSummaryRows] = await Promise.all([
    Booking.find(filter)
      .populate("userId", "fullName email phone verified")
      .sort({ createdAt: -1 }),
    Booking.find()
      .select("status paymentStatus pricing.totalPayable vehicleSnapshot.city")
      .lean(),
  ]);

  const summary = {
    total: allSummaryRows.length,
    pendingPayment: 0,
    confirmed: 0,
    ongoing: 0,
    completed: 0,
    cancelled: 0,
    totalPaidVolume: 0,
  };
  const citiesSet = new Set();

  for (const row of allSummaryRows) {
    if (row.status === "pending_payment") summary.pendingPayment += 1;
    else if (row.status === "confirmed") summary.confirmed += 1;
    else if (row.status === "ongoing") summary.ongoing += 1;
    else if (row.status === "completed") summary.completed += 1;
    else if (row.status === "cancelled") summary.cancelled += 1;

    if (row.paymentStatus === "paid") {
      summary.totalPaidVolume += Number(row.pricing?.totalPayable || 0);
    }
    if (row.vehicleSnapshot?.city) {
      citiesSet.add(row.vehicleSnapshot.city);
    }
  }

  const serialized = bookings.map((b) => {
    const safe = b.toSafeObject();
    const customerDoc =
      b.userId &&
      typeof b.userId === "object" &&
      typeof b.userId.toSafeObject === "function"
        ? b.userId.toSafeObject()
        : null;

    return {
      ...safe,
      userId: customerDoc?.id || safe.userId,
      customer: customerDoc
        ? {
            id: customerDoc.id,
            fullName: customerDoc.fullName,
            email: customerDoc.email,
            phone: customerDoc.phone,
            verified: Boolean(customerDoc.verified),
          }
        : null,
    };
  });

  const searchLower = String(query.search || "").trim().toLowerCase();
  const filtered = searchLower
    ? serialized.filter((item) => {
        const haystack = [
          item.bookingCode,
          item.customer?.fullName,
          item.customer?.email,
          item.customer?.phone,
          item.vehicleSnapshot?.brand,
          item.vehicleSnapshot?.name,
          item.vehicleSnapshot?.registrationNumber,
          item.vehicleSnapshot?.vendorName,
          item.vehicleSnapshot?.city,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(searchLower);
      })
    : serialized;

  return {
    bookings: filtered,
    summary,
    cities: Array.from(citiesSet).sort(),
  };
}

export async function getBookingDetailsForAdmin(bookingId) {
  const booking = await Booking.findById(bookingId).populate(
    "userId",
    "fullName email phone city verified isBlocked"
  );
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  const safeBooking = booking.toSafeObject();
  const customerDoc =
    booking.userId &&
    typeof booking.userId === "object" &&
    typeof booking.userId.toSafeObject === "function"
      ? booking.userId.toSafeObject()
      : null;

  const customerId = customerDoc?.id || safeBooking.userId;

  const [kycDoc, paymentDoc, refundDoc, vehicleDoc] = await Promise.all([
    customerId ? KycRecord.findOne({ userId: customerId }) : null,
    Payment.findOne({ bookingId: booking._id }).sort({ createdAt: -1 }),
    Refund.findOne({ bookingId: booking._id }),
    booking.vehicleId
      ? Vehicle.findById(booking.vehicleId)
          .select("brand name year category city registrationNumber approvalStatus isActive")
          .lean()
      : null,
  ]);

  return {
    booking: safeBooking,
    customer: customerDoc,
    customerKycStatus: kycDoc ? kycDoc.status : "not_submitted",
    payment: paymentDoc ? paymentDoc.toSafeObject() : null,
    refund: refundDoc ? refundDoc.toSafeObject() : null,
    vehicle: vehicleDoc
      ? {
          id: vehicleDoc._id.toString(),
          brand: vehicleDoc.brand,
          name: vehicleDoc.name,
          year: vehicleDoc.year,
          category: vehicleDoc.category,
          city: vehicleDoc.city,
          registrationNumber: vehicleDoc.registrationNumber || "",
          approvalStatus: vehicleDoc.approvalStatus,
          isActive: Boolean(vehicleDoc.isActive),
        }
      : null,
  };
}

export async function cancelBookingByAdmin(
  adminUserId,
  bookingId,
  { reason, refundType = "full" }
) {
  void adminUserId;
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  if (["cancelled", "completed"].includes(booking.status)) {
    throw new AppError(
      `Booking ${booking.bookingCode} is already "${booking.status}"`,
      400,
      "CANNOT_CANCEL_BOOKING"
    );
  }

  let refundBreakdown;
  if (refundType === "policy") {
    refundBreakdown = computeCancellationRefund(booking);
  } else {
    const isPaid = booking.paymentStatus === "paid";
    const totalPaid = isPaid ? Number(booking.pricing?.totalPayable || 0) : 0;
    refundBreakdown = {
      isPaid,
      rentalRefundAmount: isPaid ? Number(booking.pricing?.rentalSubtotal || 0) : 0,
      depositRefundAmount: isPaid ? Number(booking.pricing?.securityDeposit || 0) : 0,
      deductionAmount: 0,
      totalRefundAmount: totalPaid,
      policySnapshot: {
        ...(booking.cancellationPolicySnapshot?.toObject
          ? booking.cancellationPolicySnapshot.toObject()
          : booking.cancellationPolicySnapshot),
        summary: "100% full refund authorized by Admin override.",
      },
    };
  }

  booking.status = "cancelled";
  booking.cancellationReason = `Admin: ${reason}`;
  booking.refundAmount = refundBreakdown.totalRefundAmount;
  booking.cancelledAt = new Date();
  if (booking.paymentStatus === "paid") {
    booking.paymentStatus =
      refundBreakdown.totalRefundAmount >= Number(booking.pricing?.totalPayable || 0)
        ? "refunded"
        : "partial_refund";
  }

  await booking.save();

  await VehicleAvailability.updateMany(
    { bookingId: booking._id, isActive: true },
    { $set: { isActive: false } }
  );

  let refund = null;
  if (refundBreakdown.totalRefundAmount > 0) {
    refund = await createRefundForCancelledBooking({
      booking,
      userId: booking.userId,
      refundBreakdown,
      reason: booking.cancellationReason,
    });
  }

  await Promise.all([
    createNotification({
      userId: booking.userId,
      category: "booking",
      title: `Booking Cancelled by Admin (${booking.bookingCode})`,
      message: `Booking ${booking.bookingCode} was cancelled by Admin (${reason}).${
        refundBreakdown.totalRefundAmount > 0
          ? ` Refund of INR ${refundBreakdown.totalRefundAmount} initiated.`
          : ""
      }`,
      relatedBookingId: booking._id,
      actionUrl: `/bookings/${booking._id.toString()}`,
    }).catch(() => {}),
    booking.vendorUserId
      ? createNotification({
          userId: booking.vendorUserId,
          category: "booking",
          title: `Booking Cancelled by Admin (${booking.bookingCode})`,
          message: `Booking ${booking.bookingCode} was cancelled by Admin: ${reason}. Availability dates released.`,
          relatedBookingId: booking._id,
          actionUrl: "/bookings",
        }).catch(() => {})
      : Promise.resolve(),
  ]);

  return {
    booking: booking.toSafeObject(),
    refund,
    refundBreakdown,
  };
}

export async function completeBookingByAdmin(
  adminUserId,
  bookingId,
  { extraChargesDeducted = 0, notes = "" }
) {
  void adminUserId;
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  if (!["confirmed", "ongoing"].includes(booking.status)) {
    throw new AppError(
      `Only confirmed or ongoing bookings can be completed (current: "${booking.status}")`,
      400,
      "CANNOT_COMPLETE_BOOKING"
    );
  }

  const deposit = Number(booking.pricing?.securityDeposit || 0);
  const deducted = Math.min(
    deposit,
    Math.max(0, Number(extraChargesDeducted || 0))
  );
  const depositRefunded = Math.max(0, deposit - deducted);

  booking.status = "completed";
  booking.tripTimeline = {
    ...(booking.tripTimeline?.toObject
      ? booking.tripTimeline.toObject()
      : booking.tripTimeline),
    handoverAt: booking.tripTimeline?.handoverAt || new Date(),
    returnedAt: new Date(),
    extraChargesDeducted: deducted,
    depositRefundedAmount: depositRefunded,
  };

  if (booking.coordination) {
    booking.coordination.pickupStage = "returned";
    if (notes) {
      booking.coordination.returnInspectionNotes = `Admin Override: ${notes}`;
    }
    booking.coordination.updatedAt = new Date();
  }

  await booking.save();

  await VehicleAvailability.updateMany(
    { bookingId: booking._id, isActive: true },
    { $set: { isActive: false } }
  );

  await Promise.all([
    createNotification({
      userId: booking.userId,
      category: "booking",
      title: `Trip Completed (${booking.bookingCode})`,
      message: `Booking ${booking.bookingCode} was closed by Admin. Security deposit refundable: INR ${depositRefunded}.`,
      relatedBookingId: booking._id,
      actionUrl: `/bookings/${booking._id.toString()}`,
    }).catch(() => {}),
    booking.vendorUserId
      ? createNotification({
          userId: booking.vendorUserId,
          category: "booking",
          title: `Booking Marked Completed (${booking.bookingCode})`,
          message: `Admin marked booking ${booking.bookingCode} completed and released vehicle calendar dates.`,
          relatedBookingId: booking._id,
          actionUrl: "/bookings",
        }).catch(() => {})
      : Promise.resolve(),
  ]);

  return booking.toSafeObject();
}

export async function startBookingByAdmin(adminUserId, bookingId) {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  if (booking.status !== "confirmed") {
    throw new AppError(
      `Only confirmed bookings can be started (current: "${booking.status}")`,
      400,
      "CANNOT_START_BOOKING"
    );
  }

  booking.status = "ongoing";
  if (!booking.vendorDecision || booking.vendorDecision.status === "pending") {
    booking.vendorDecision = {
      status: "accepted",
      decidedAt: new Date(),
      decidedBy: adminUserId,
      rejectionReason: "",
    };
  }
  booking.tripTimeline = {
    ...(booking.tripTimeline?.toObject
      ? booking.tripTimeline.toObject()
      : booking.tripTimeline),
    handoverAt: booking.tripTimeline?.handoverAt || new Date(),
  };

  if (booking.coordination) {
    booking.coordination.pickupStage = "handed_over";
    booking.coordination.updatedAt = new Date();
  }

  await booking.save();

  await Promise.all([
    createNotification({
      userId: booking.userId,
      category: "booking",
      title: `Trip Started (${booking.bookingCode})`,
      message: `Your trip ${booking.bookingCode} is now marked ongoing by Admin.`,
      relatedBookingId: booking._id,
      actionUrl: `/bookings/${booking._id.toString()}`,
    }).catch(() => {}),
    booking.vendorUserId
      ? createNotification({
          userId: booking.vendorUserId,
          category: "booking",
          title: `Booking Marked Ongoing (${booking.bookingCode})`,
          message: `Admin marked booking ${booking.bookingCode} as ongoing.`,
          relatedBookingId: booking._id,
          actionUrl: "/bookings",
        }).catch(() => {})
      : Promise.resolve(),
  ]);

  return booking.toSafeObject();
}

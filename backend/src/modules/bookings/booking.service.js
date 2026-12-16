import crypto from "node:crypto";
import { AppError } from "../../utils/AppError.js";
import Coupon from "../catalog/coupon.model.js";
import PlatformConfig from "../catalog/platformConfig.model.js";
import KycRecord from "../kyc/kyc.model.js";
import { createNotification } from "../notifications/notification.service.js";
import { createRefundForCancelledBooking } from "../payments/refund.service.js";
import Vehicle from "../vehicles/vehicle.model.js";
import VehicleAvailability from "../vehicles/vehicleAvailability.model.js";
import Booking from "./booking.model.js";

function parseDateTime(dateStr, timeStr) {
  const iso = `${dateStr}T${timeStr}:00`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError("Invalid date or time value", 400, "INVALID_DATETIME");
  }
  return parsed;
}

function countWeekendDays(pickupDt, billableDays) {
  let weekendDays = 0;
  for (let i = 0; i < billableDays; i += 1) {
    const dayDate = new Date(pickupDt.getTime() + i * 86400000);
    const dayOfWeek = dayDate.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 5 || dayOfWeek === 6) {
      weekendDays += 1;
    }
  }
  return weekendDays;
}

function validateSchedule(pickupDate, pickupTime, returnDate, returnTime) {
  const pickupDt = parseDateTime(pickupDate, pickupTime);
  const returnDt = parseDateTime(returnDate, returnTime);
  const now = new Date();

  if (pickupDt.getTime() < now.getTime() - 5 * 60 * 1000) {
    throw new AppError(
      "Pickup date and time cannot be in the past",
      400,
      "PAST_PICKUP_TIME"
    );
  }

  if (returnDt <= pickupDt) {
    throw new AppError(
      "Return date and time must be after pickup date and time",
      400,
      "INVALID_RETURN_TIME"
    );
  }

  const diffMs = returnDt.getTime() - pickupDt.getTime();
  const billableDays = Math.max(1, Math.ceil(diffMs / 86400000));
  const weekendDays = countWeekendDays(pickupDt, billableDays);
  return { pickupDt, returnDt, billableDays, weekendDays };
}

function computeBaseRentalAmount(vehicle, billableDays, weekendDays) {
  if (billableDays >= 7 && vehicle.weeklyDailyPrice > 0) {
    return {
      effectiveDailyRate: vehicle.weeklyDailyPrice,
      baseAmount: vehicle.weeklyDailyPrice * billableDays,
      appliedWeekendDays: 0,
    };
  }

  if (vehicle.weekendDailyPrice > 0 && weekendDays > 0) {
    const weekdayDays = Math.max(0, billableDays - weekendDays);
    const baseAmount =
      weekdayDays * vehicle.dailyPrice +
      weekendDays * vehicle.weekendDailyPrice;
    return {
      effectiveDailyRate: Math.round(baseAmount / billableDays),
      baseAmount,
      appliedWeekendDays: weekendDays,
    };
  }

  return {
    effectiveDailyRate: vehicle.dailyPrice,
    baseAmount: vehicle.dailyPrice * billableDays,
    appliedWeekendDays: 0,
  };
}

async function evaluateCouponDiscount(couponCode, subtotal) {
  if (!couponCode) {
    return { discountAmount: 0, appliedCode: "" };
  }

  const now = new Date();
  const normalized = couponCode.trim().toUpperCase();
  const coupon = await Coupon.findOne({
    code: normalized,
    isActive: true,
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $exists: false } }, { startsAt: { $lte: now } }] },
      { $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gt: now } }] },
    ],
  }).lean();

  if (!coupon) {
    throw new AppError(
      "Invalid, inactive, or expired coupon code",
      400,
      "INVALID_COUPON"
    );
  }

  if (Number(coupon.usageLimit || 0) > 0 && Number(coupon.usedCount || 0) >= Number(coupon.usageLimit)) {
    throw new AppError(
      `Coupon ${coupon.code} has reached its maximum redemption limit`,
      400,
      "COUPON_LIMIT_REACHED"
    );
  }

  if (Number(coupon.minOrderAmount || 0) > 0 && subtotal < Number(coupon.minOrderAmount)) {
    throw new AppError(
      `Coupon ${coupon.code} requires a minimum rental amount of INR ${coupon.minOrderAmount}`,
      400,
      "COUPON_MIN_ORDER_NOT_MET"
    );
  }

  let discountAmount = 0;
  if (coupon.discountType === "percentage") {
    discountAmount = Math.round((subtotal * coupon.discountValue) / 100);
    if (Number(coupon.maxDiscountAmount || 0) > 0) {
      discountAmount = Math.min(discountAmount, Number(coupon.maxDiscountAmount));
    }
  } else {
    discountAmount = Math.min(subtotal, Math.round(coupon.discountValue));
  }

  return { discountAmount, appliedCode: coupon.code };
}

export async function checkSelfDriveKyc(userId, returnDate) {
  const record = await KycRecord.findOne({ userId });
  if (!record) {
    return { eligible: false, reason: "KYC not submitted yet." };
  }
  const safe = record.toSafeObject();
  if (safe.status !== "approved") {
    return {
      eligible: false,
      reason: `Your KYC status is "${safe.status}". Approved driving licence KYC is required for Self Drive.`,
    };
  }
  if (!safe.dlExpiryDate || safe.dlExpiryDate < returnDate) {
    return {
      eligible: false,
      reason: "Your driving licence expires before the return date. Please update KYC.",
    };
  }
  return { eligible: true, reason: "" };
}

async function ensureVehicleAvailable(vehicleId, pickupDate, returnDate) {
  const conflict = await VehicleAvailability.findOne({
    vehicleId,
    isActive: true,
    startDate: { $lte: returnDate },
    endDate: { $gte: pickupDate },
  }).lean();

  if (conflict) {
    throw new AppError(
      "This vehicle is already booked or blocked for the selected dates",
      409,
      "VEHICLE_UNAVAILABLE"
    );
  }
}

export async function calculateBookingQuote(userId, payload) {
  const {
    vehicleId,
    rentalMode,
    pickupDate,
    pickupTime,
    returnDate,
    returnTime,
    pickupLocation,
    returnLocation,
    couponCode,
    selectedAddOns = [],
  } = payload;

  const { billableDays, weekendDays } = validateSchedule(
    pickupDate,
    pickupTime,
    returnDate,
    returnTime
  );

  const [vehicle, config] = await Promise.all([
    Vehicle.findOne({
      _id: vehicleId,
      approvalStatus: "approved",
      isActive: true,
    }).lean(),
    PlatformConfig.findOne({ key: "customer_site" }).lean(),
  ]);

  if (!vehicle) {
    throw new AppError("Vehicle not found or unavailable", 404, "VEHICLE_NOT_FOUND");
  }

  if (!(vehicle.rentalModes || []).includes(rentalMode)) {
    throw new AppError(
      `This vehicle does not support ${rentalMode === "self_drive" ? "Self Drive" : "With Driver"}`,
      400,
      "UNSUPPORTED_RENTAL_MODE"
    );
  }

  await ensureVehicleAvailable(vehicle._id, pickupDate, returnDate);

  const kycStatus =
    rentalMode === "self_drive"
      ? await checkSelfDriveKyc(userId, returnDate)
      : { eligible: true, reason: "" };

  const { effectiveDailyRate, baseAmount, appliedWeekendDays } =
    computeBaseRentalAmount(vehicle, billableDays, weekendDays);

  const driverAllowance =
    rentalMode === "with_driver"
      ? (vehicle.withDriverDailyAddon || 0) * billableDays
      : 0;

  const rentalAmount = baseAmount + driverAllowance;

  const isDifferentDropoff =
    pickupLocation.trim().toLowerCase() !== returnLocation.trim().toLowerCase();
  const differentDropoffFee = isDifferentDropoff
    ? Number(vehicle.differentDropoffFee ?? config?.differentDropoffFee ?? 0)
    : 0;

  const platformFee = Number(config?.platformFee ?? 0);

  const configuredAddOns = config?.addOns || [];
  const selectedAddOnCodes = new Set(
    (selectedAddOns || []).map((c) => c.trim().toUpperCase())
  );

  const resolvedAddOns = configuredAddOns
    .filter((item) => selectedAddOnCodes.has(item.code.toUpperCase()))
    .map((item) => ({
      code: item.code,
      name: item.name,
      amount:
        item.flatPrice > 0
          ? item.flatPrice
          : Number(item.pricePerDay || 0) * billableDays,
    }));

  const addOnsTotal = resolvedAddOns.reduce((sum, item) => sum + item.amount, 0);
  const totalExtraCharges = differentDropoffFee + platformFee + addOnsTotal;

  const { discountAmount, appliedCode } = await evaluateCouponDiscount(
    couponCode,
    rentalAmount
  );

  const taxableAmount = Math.max(0, rentalAmount - discountAmount) + totalExtraCharges;
  const taxLabel = config?.taxLabel || "GST";
  const taxPercent = Number(config?.taxPercent ?? 0);
  const taxAmount = Math.round((taxableAmount * taxPercent) / 100);
  const rentalSubtotal = taxableAmount + taxAmount;
  const securityDeposit = Number(vehicle.securityDeposit || 0);
  const totalPayable = rentalSubtotal + securityDeposit;

  const cancellationPolicySnapshot = {
    freeCancellationHours: config?.cancellationPolicy?.freeCancellationHours ?? 24,
    partialRefundPercent: config?.cancellationPolicy?.partialRefundPercent ?? 50,
    summary:
      vehicle.policies?.cancellationPolicySummary ||
      config?.cancellationPolicy?.summary ||
      "Cancellation terms locked at booking creation.",
  };

  const extraChargesPolicySnapshot = {
    extraKmCharge: Number(vehicle.policies?.extraKmCharge ?? 0),
    lateReturnPenaltyPerHour: Number(vehicle.policies?.lateReturnPenaltyPerHour ?? 0),
    fuelPolicy: vehicle.policies?.fuelPolicy || "",
    securityDepositPolicy: vehicle.policies?.securityDepositPolicy || "",
  };

  return {
    vehicle: {
      id: vehicle._id.toString(),
      brand: vehicle.brand,
      name: vehicle.name,
      year: vehicle.year,
      category: vehicle.category,
      city: vehicle.city,
      vendorName: vehicle.vendorName,
      vendorId: vehicle.vendorId ? vehicle.vendorId.toString() : null,
      vendorUserId: vehicle.vendorUserId ? vehicle.vendorUserId.toString() : null,
      image: vehicle.images?.[0] || "",
    },
    billableDays,
    kycEligible: kycStatus.eligible,
    kycMessage: kycStatus.reason,
    availableAddOns: configuredAddOns.map((item) => ({
      code: item.code,
      name: item.name,
      description: item.description || "",
      pricePerDay: item.pricePerDay || 0,
      flatPrice: item.flatPrice || 0,
      computedAmount:
        item.flatPrice > 0
          ? item.flatPrice
          : Number(item.pricePerDay || 0) * billableDays,
    })),
    pricing: {
      dailyRate: effectiveDailyRate,
      weekendDays: appliedWeekendDays,
      baseAmount,
      driverAllowance,
      rentalAmount,
      extraCharges: {
        differentDropoffFee,
        platformFee,
        addOnsTotal,
        selectedAddOns: resolvedAddOns,
        totalExtraCharges,
      },
      discountAmount,
      couponCode: appliedCode,
      taxableAmount,
      taxLabel,
      taxPercent,
      taxAmount,
      securityDeposit,
      rentalSubtotal,
      totalPayable,
    },
    extraChargesPolicySnapshot,
    cancellationPolicySnapshot,
  };
}

export async function createCustomerBooking(userId, payload) {
  const quote = await calculateBookingQuote(userId, payload);

  if (payload.rentalMode === "self_drive" && !quote.kycEligible) {
    throw new AppError(
      quote.kycMessage || "Approved Driving Licence KYC is compulsory for Self Drive",
      403,
      "KYC_REQUIRED"
    );
  }

  const bookingCode = `BK-${Date.now().toString().slice(-6)}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;

  const booking = await Booking.create({
    bookingCode,
    userId,
    vehicleId: quote.vehicle.id,
    ...(quote.vehicle.vendorId ? { vendorId: quote.vehicle.vendorId } : {}),
    ...(quote.vehicle.vendorUserId
      ? { vendorUserId: quote.vehicle.vendorUserId }
      : {}),
    vehicleSnapshot: quote.vehicle,
    rentalMode: payload.rentalMode,
    pickupDate: payload.pickupDate,
    pickupTime: payload.pickupTime,
    returnDate: payload.returnDate,
    returnTime: payload.returnTime,
    pickupLocation: payload.pickupLocation,
    returnLocation: payload.returnLocation,
    tripNotes: payload.tripNotes || "",
    billableDays: quote.billableDays,
    pricing: quote.pricing,
    extraChargesPolicySnapshot: quote.extraChargesPolicySnapshot,
    cancellationPolicySnapshot: quote.cancellationPolicySnapshot,
    status: "pending_payment",
    paymentStatus: "pending",
    driverAssignmentStatus:
      payload.rentalMode === "with_driver"
        ? "pending_vendor_assignment"
        : "not_applicable",
  });

  await VehicleAvailability.create({
    vehicleId: quote.vehicle.id,
    startDate: payload.pickupDate,
    endDate: payload.returnDate,
    status: "booked",
    reason: `Booking ${bookingCode}`,
    bookingId: booking._id,
    isActive: true,
  });

  if (quote.pricing?.couponCode) {
    await Coupon.updateOne(
      { code: quote.pricing.couponCode },
      { $inc: { usedCount: 1 } }
    ).catch(() => {});
  }

  await createNotification({
    userId,
    category: "booking",
    title: `Booking Created (${bookingCode})`,
    message: `Your booking for ${quote.vehicle.brand} ${quote.vehicle.name} (${payload.pickupDate} to ${payload.returnDate}) is awaiting payment.`,
    relatedBookingId: booking._id,
    actionUrl: `/checkout/${booking._id.toString()}`,
  }).catch(() => {});

  return booking.toSafeObject();
}

export async function listCustomerBookings(userId, bucket = "all") {
  const bookings = await Booking.find({ userId }).sort({ createdAt: -1 });
  const safeList = bookings.map((item) => item.toSafeObject());

  const counts = {
    all: safeList.length,
    upcoming: 0,
    ongoing: 0,
    completed: 0,
    cancelled: 0,
  };

  for (const item of safeList) {
    if (counts[item.lifecycleBucket] !== undefined) {
      counts[item.lifecycleBucket] += 1;
    }
  }

  const filtered =
    bucket && bucket !== "all"
      ? safeList.filter((item) => item.lifecycleBucket === bucket)
      : safeList;

  return { bookings: filtered, counts };
}

export async function getCustomerBookingById(userId, bookingId) {
  const booking = await Booking.findOne({ _id: bookingId, userId });
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }
  return booking.toSafeObject();
}

export function computeCancellationRefund(booking) {
  const pickupDt = parseDateTime(booking.pickupDate, booking.pickupTime);
  const hoursUntilPickup = Math.max(
    0,
    Math.round(((pickupDt.getTime() - Date.now()) / 3600000) * 10) / 10
  );
  const snapshot = booking.cancellationPolicySnapshot || {};
  const freeHours = snapshot.freeCancellationHours ?? 24;
  const partialPercent = snapshot.partialRefundPercent ?? 50;
  const isFreeCancellation = hoursUntilPickup >= freeHours;

  if (booking.paymentStatus !== "paid") {
    return {
      isPaid: false,
      hoursUntilPickup,
      isFreeCancellation,
      paidAmount: 0,
      rentalRefundAmount: 0,
      depositRefundAmount: 0,
      deductionAmount: 0,
      totalRefundAmount: 0,
      policySnapshot: snapshot,
    };
  }

  const paidAmount = booking.pricing.totalPayable;
  const depositRefundAmount = booking.pricing.securityDeposit || 0;
  const nonDepositPaid = Math.max(0, paidAmount - depositRefundAmount);

  let rentalRefundAmount = nonDepositPaid;
  if (!isFreeCancellation) {
    rentalRefundAmount = Math.round((nonDepositPaid * partialPercent) / 100);
  }

  const totalRefundAmount = rentalRefundAmount + depositRefundAmount;
  const deductionAmount = Math.max(0, paidAmount - totalRefundAmount);

  return {
    isPaid: true,
    hoursUntilPickup,
    isFreeCancellation,
    paidAmount,
    rentalRefundAmount,
    depositRefundAmount,
    deductionAmount,
    totalRefundAmount,
    policySnapshot: snapshot,
  };
}

export async function getCancellationPreview(userId, bookingId) {
  const booking = await Booking.findOne({ _id: bookingId, userId });
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  const eligibleForCancel = !["cancelled", "completed", "ongoing"].includes(
    booking.status
  );
  const breakdown = computeCancellationRefund(booking);

  return {
    bookingId: booking._id.toString(),
    bookingCode: booking.bookingCode,
    status: booking.status,
    eligibleForCancel,
    ...breakdown,
  };
}

export async function cancelCustomerBooking(userId, bookingId, reason) {
  const booking = await Booking.findOne({ _id: bookingId, userId });
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }
  if (["cancelled", "completed", "ongoing"].includes(booking.status)) {
    throw new AppError(
      `Cannot cancel a booking with status "${booking.status}"`,
      400,
      "CANNOT_CANCEL_BOOKING"
    );
  }

  const refundBreakdown = computeCancellationRefund(booking);

  booking.status = "cancelled";
  booking.cancellationReason = reason || "Cancelled by customer";
  booking.refundAmount = refundBreakdown.totalRefundAmount;
  booking.cancelledAt = new Date();
  if (booking.paymentStatus === "paid") {
    booking.paymentStatus =
      refundBreakdown.totalRefundAmount >= booking.pricing.totalPayable
        ? "refunded"
        : "partial_refund";
  }

  await booking.save();

  await VehicleAvailability.updateMany(
    { bookingId: booking._id, isActive: true },
    { $set: { isActive: false } }
  );

  const refund = await createRefundForCancelledBooking({
    booking,
    userId,
    refundBreakdown,
    reason: booking.cancellationReason,
  });

  await createNotification({
    userId,
    category: "booking",
    title: `Booking Cancelled (${booking.bookingCode})`,
    message: `Your booking ${booking.bookingCode} has been cancelled and dates have been released.`,
    relatedBookingId: booking._id,
    actionUrl: `/bookings/${booking._id.toString()}`,
  }).catch(() => {});

  if (refund) {
    await createNotification({
      userId,
      category: "refund",
      title: `Refund ${refund.status} (${refund.refundCode})`,
      message: `Refund of INR ${refund.amount} for booking ${booking.bookingCode} is ${refund.status}.`,
      relatedBookingId: booking._id,
      actionUrl: "/refunds",
    }).catch(() => {});
  }

  return {
    booking: booking.toSafeObject(),
    refund,
    refundBreakdown,
  };
}

import crypto from "node:crypto";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import { computeCancellationRefund } from "../bookings/booking.service.js";
import { createNotification } from "../notifications/notification.service.js";
import Payment from "../payments/payment.model.js";
import Refund from "../payments/refund.model.js";
import { initiateRazorpayRefund } from "../payments/refund.service.js";

function generateRefundCode() {
  return `RF-${Date.now().toString().slice(-6)}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;
}

function generateGatewayRef(prefix = "rfnd_sbx") {
  return `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
}

function resolveRefundBreakdown(booking, payment, payload = {}, fallback = null) {
  const maxPayable = Math.max(
    Number(payment?.amount || 0),
    Number(booking?.pricing?.totalPayable || 0)
  );

  let rentalRefundAmount =
    payload.rentalRefundAmount !== undefined
      ? Number(payload.rentalRefundAmount)
      : fallback?.rentalRefundAmount ?? Number(booking?.pricing?.rentalSubtotal || 0);

  let depositRefundAmount =
    payload.depositRefundAmount !== undefined
      ? Number(payload.depositRefundAmount)
      : fallback?.depositRefundAmount ?? Number(booking?.pricing?.securityDeposit || 0);

  const deductionAmount =
    payload.deductionAmount !== undefined
      ? Number(payload.deductionAmount)
      : fallback?.deductionAmount ?? 0;

  let amount =
    payload.amount !== undefined
      ? Number(payload.amount)
      : fallback &&
        payload.rentalRefundAmount === undefined &&
        payload.depositRefundAmount === undefined &&
        payload.deductionAmount === undefined
      ? Number(fallback.amount || 0)
      : Math.max(0, rentalRefundAmount + depositRefundAmount - deductionAmount);

  if (payload.amount !== undefined && payload.rentalRefundAmount === undefined && payload.depositRefundAmount === undefined) {
    const clampedTotal = Math.max(0, amount);
    const depositCap = Math.min(Number(booking?.pricing?.securityDeposit || 0), clampedTotal);
    depositRefundAmount = depositCap;
    rentalRefundAmount = Math.max(0, clampedTotal - depositCap);
    amount = clampedTotal;
  }

  if (amount <= 0) {
    throw new AppError("Refund amount must be greater than zero", 400, "INVALID_REFUND_AMOUNT");
  }

  if (maxPayable > 0 && amount > maxPayable) {
    throw new AppError(
      `Refund amount (INR ${amount}) cannot exceed paid booking total (INR ${maxPayable})`,
      400,
      "REFUND_EXCEEDS_PAYMENT"
    );
  }

  return {
    amount: Math.round(amount),
    rentalRefundAmount: Math.round(Math.max(0, rentalRefundAmount)),
    depositRefundAmount: Math.round(Math.max(0, depositRefundAmount)),
    deductionAmount: Math.round(Math.max(0, deductionAmount)),
  };
}

async function syncBookingRefundState(booking, refundAmount, resetToPaid = false) {
  if (!booking) return;

  if (resetToPaid) {
    booking.refundAmount = 0;
    if (["refunded", "partial_refund"].includes(booking.paymentStatus)) {
      booking.paymentStatus = "paid";
    }
    await booking.save();
    return;
  }

  const totalPayable = Number(booking.pricing?.totalPayable || 0);
  booking.refundAmount = refundAmount;
  if (["paid", "refunded", "partial_refund"].includes(booking.paymentStatus) && refundAmount > 0) {
    booking.paymentStatus =
      totalPayable > 0 && refundAmount >= totalPayable ? "refunded" : "partial_refund";
  }
  await booking.save();
}

async function notifyCustomerRefund(booking, refund, title, message) {
  if (!refund?.userId) return;
  await createNotification({
    userId: refund.userId,
    category: "refund",
    title,
    message,
    relatedBookingId: booking?._id || refund.bookingId,
    actionUrl: "/refunds",
  }).catch(() => {});
}

async function settleRefundViaGateway({
  refund,
  payment,
  mode = "auto",
  gatewayRefundIdInput = "",
  markProcessed = true,
  adminUserId,
}) {
  const safePayment = payment ? payment.toSafeObject() : null;
  const trimmedRef = String(gatewayRefundIdInput || "").trim();

  let gatewayRefundId = trimmedRef || refund.toSafeObject().gatewayRefundId || "";
  let nextStatus = "processed";

  if (
    mode === "auto" &&
    refund.gateway === "razorpay" &&
    !trimmedRef &&
    env.RAZORPAY_KEY_ID &&
    env.RAZORPAY_KEY_SECRET
  ) {
    if (!safePayment?.gatewayPaymentId) {
      throw new AppError(
        "Captured Razorpay payment reference is missing; use Manual mode with a UTR/gateway reference.",
        400,
        "MISSING_GATEWAY_PAYMENT_ID"
      );
    }

    try {
      gatewayRefundId = await initiateRazorpayRefund(
        safePayment.gatewayPaymentId,
        Math.round(Number(refund.amount || 0) * 100)
      );
      nextStatus = markProcessed ? "processed" : "processing";
    } catch (err) {
      refund.status = "failed";
      refund.failureReason = err.message || "Failed to initiate Razorpay refund";
      await refund.save();
      throw err;
    }
  } else {
    if (!gatewayRefundId) {
      gatewayRefundId = generateGatewayRef(
        mode === "manual" ? "rfnd_man" : "rfnd_sbx"
      );
    }
    nextStatus = "processed";
  }

  refund.gatewayRefundId = gatewayRefundId;
  refund.status = nextStatus;
  refund.failureReason = "";

  if (!refund.approvedBy) {
    refund.approvedBy = adminUserId;
    refund.approvedAt = new Date();
  }

  if (nextStatus === "processed") {
    refund.processedBy = adminUserId;
    refund.processedAt = new Date();
  }

  await refund.save();

  if (nextStatus === "processed" && payment) {
    payment.status = "refunded";
    await payment.save();
  }

  return refund;
}

export async function listRefundsForAdmin(query = {}) {
  const filter = {};
  if (query.status && query.status !== "all") {
    filter.status = query.status;
  }
  if (query.gateway && query.gateway !== "all") {
    filter.gateway = query.gateway;
  }

  const [refunds, allSummaryRows, existingRefundBookingIds, candidateBookings] =
    await Promise.all([
      Refund.find(filter)
        .populate("userId", "fullName email phone verified")
        .populate(
          "bookingId",
          "bookingCode status paymentStatus rentalMode pickupDate returnDate pricing vehicleSnapshot cancellationReason cancelledAt refundAmount tripTimeline"
        )
        .sort({ createdAt: -1 }),
      Refund.find().select("status amount").lean(),
      Refund.distinct("bookingId"),
      Booking.find({
        paymentStatus: { $in: ["paid", "partial_refund", "refunded"] },
        status: { $in: ["cancelled", "completed", "confirmed"] },
      })
        .populate("userId", "fullName email")
        .sort({ createdAt: -1 })
        .limit(80),
    ]);

  const summary = {
    total: allSummaryRows.length,
    requested: 0,
    approved: 0,
    processing: 0,
    processed: 0,
    rejected: 0,
    failed: 0,
    pendingCount: 0,
    totalProcessedAmount: 0,
    totalPendingAmount: 0,
  };

  for (const row of allSummaryRows) {
    const amt = Number(row.amount || 0);
    if (row.status === "requested") summary.requested += 1;
    else if (row.status === "approved") summary.approved += 1;
    else if (row.status === "processing") summary.processing += 1;
    else if (row.status === "processed") {
      summary.processed += 1;
      summary.totalProcessedAmount += amt;
    } else if (row.status === "rejected") summary.rejected += 1;
    else if (row.status === "failed") summary.failed += 1;

    if (["requested", "approved", "processing", "failed"].includes(row.status)) {
      summary.pendingCount += 1;
      summary.totalPendingAmount += amt;
    }
  }

  const paymentIds = refunds
    .map((r) => r.paymentId)
    .filter(Boolean);
  const payments = await Payment.find({ _id: { $in: paymentIds } });
  const paymentMap = new Map(payments.map((p) => [p._id.toString(), p.toSafeObject()]));

  const serialized = refunds.map((r) => {
    const safe = r.toSafeObject();
    const customerDoc =
      r.userId && typeof r.userId === "object" && typeof r.userId.toSafeObject === "function"
        ? r.userId.toSafeObject()
        : null;
    const bookingDoc =
      r.bookingId && typeof r.bookingId === "object" && typeof r.bookingId.toSafeObject === "function"
        ? r.bookingId.toSafeObject()
        : null;

    return {
      ...safe,
      customer: customerDoc
        ? {
            id: customerDoc.id,
            fullName: customerDoc.fullName,
            email: customerDoc.email,
            phone: customerDoc.phone,
            verified: Boolean(customerDoc.verified),
          }
        : null,
      booking: bookingDoc
        ? {
            id: bookingDoc.id,
            bookingCode: bookingDoc.bookingCode,
            status: bookingDoc.status,
            paymentStatus: bookingDoc.paymentStatus,
            rentalMode: bookingDoc.rentalMode,
            pickupDate: bookingDoc.pickupDate,
            returnDate: bookingDoc.returnDate,
            totalPayable: Number(bookingDoc.pricing?.totalPayable || 0),
            securityDeposit: Number(bookingDoc.pricing?.securityDeposit || 0),
            rentalSubtotal: Number(bookingDoc.pricing?.rentalSubtotal || 0),
            vehicleSnapshot: bookingDoc.vehicleSnapshot,
            cancellationReason: bookingDoc.cancellationReason || "",
            cancelledAt: bookingDoc.cancelledAt || null,
          }
        : null,
      payment: safe.paymentId ? paymentMap.get(safe.paymentId) || null : null,
    };
  });

  const searchLower = String(query.search || "").trim().toLowerCase();
  const filtered = searchLower
    ? serialized.filter((item) => {
        const haystack = [
          item.refundCode,
          item.gatewayRefundId,
          item.reason,
          item.adminNotes,
          item.customer?.fullName,
          item.customer?.email,
          item.customer?.phone,
          item.booking?.bookingCode,
          item.booking?.vehicleSnapshot?.brand,
          item.booking?.vehicleSnapshot?.name,
          item.booking?.vehicleSnapshot?.vendorName,
          item.booking?.vehicleSnapshot?.city,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(searchLower);
      })
    : serialized;

  const refundBookingSet = new Set(existingRefundBookingIds.map((id) => id.toString()));
  const eligibleBookings = candidateBookings
    .filter((b) => !refundBookingSet.has(b._id.toString()))
    .slice(0, 30)
    .map((b) => {
      const safe = b.toSafeObject();
      const customerDoc =
        b.userId && typeof b.userId === "object" && typeof b.userId.toSafeObject === "function"
          ? b.userId.toSafeObject()
          : null;
      return {
        id: safe.id,
        bookingCode: safe.bookingCode,
        status: safe.status,
        paymentStatus: safe.paymentStatus,
        totalPayable: Number(safe.pricing?.totalPayable || 0),
        rentalSubtotal: Number(safe.pricing?.rentalSubtotal || 0),
        securityDeposit: Number(safe.pricing?.securityDeposit || 0),
        customerName: customerDoc?.fullName || "Customer",
        customerEmail: customerDoc?.email || "",
        vehicleTitle: `${safe.vehicleSnapshot?.brand || ""} ${safe.vehicleSnapshot?.name || ""}`.trim(),
        city: safe.vehicleSnapshot?.city || "",
      };
    });

  return {
    refunds: filtered,
    summary,
    eligibleBookings,
  };
}

export async function getRefundDetailsForAdmin(refundId) {
  const refund = await Refund.findById(refundId)
    .populate("userId", "fullName email phone city verified isBlocked")
    .populate("bookingId");
  if (!refund) {
    throw new AppError("Refund record not found", 404, "REFUND_NOT_FOUND");
  }

  const safeRefund = refund.toSafeObject();
  const customerDoc =
    refund.userId && typeof refund.userId === "object" && typeof refund.userId.toSafeObject === "function"
      ? refund.userId.toSafeObject()
      : null;
  const bookingDoc =
    refund.bookingId && typeof refund.bookingId === "object" && typeof refund.bookingId.toSafeObject === "function"
      ? refund.bookingId.toSafeObject()
      : null;

  const payment = refund.paymentId
    ? await Payment.findById(refund.paymentId)
    : await Payment.findOne({ bookingId: safeRefund.bookingId }).sort({ createdAt: -1 });

  let computedPolicyBreakdown = null;
  if (refund.bookingId && typeof refund.bookingId === "object") {
    try {
      computedPolicyBreakdown = computeCancellationRefund(refund.bookingId);
    } catch {
      computedPolicyBreakdown = null;
    }
  }

  return {
    refund: safeRefund,
    customer: customerDoc,
    booking: bookingDoc,
    payment: payment ? payment.toSafeObject() : null,
    computedPolicyBreakdown,
  };
}

export async function createRefundByAdmin(adminUserId, payload) {
  const booking = await Booking.findById(payload.bookingId);
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  const existing = await Refund.findOne({ bookingId: booking._id });
  if (existing) {
    throw new AppError(
      `Booking ${booking.bookingCode} already has refund record ${existing.refundCode}`,
      409,
      "REFUND_ALREADY_EXISTS"
    );
  }

  const payment = await Payment.findOne({
    bookingId: booking._id,
    status: { $in: ["captured", "refunded"] },
  }).sort({ createdAt: -1 });

  if (!payment && booking.paymentStatus === "pending") {
    throw new AppError(
      `Booking ${booking.bookingCode} has no captured online payment to refund`,
      400,
      "NO_CAPTURED_PAYMENT"
    );
  }

  const breakdown = resolveRefundBreakdown(booking, payment, payload);
  const initialStatus = payload.initialStatus || "approved";

  const refund = await Refund.create({
    refundCode: generateRefundCode(),
    bookingId: booking._id,
    paymentId: payment?._id || null,
    userId: booking.userId,
    gateway: payment?.gateway || "sandbox",
    gatewayRefundId: payload.gatewayRefundId || "",
    amount: breakdown.amount,
    rentalRefundAmount: breakdown.rentalRefundAmount,
    depositRefundAmount: breakdown.depositRefundAmount,
    deductionAmount: breakdown.deductionAmount,
    currency: payment?.currency || "INR",
    policySnapshotUsed: booking.cancellationPolicySnapshot?.toObject
      ? booking.cancellationPolicySnapshot.toObject()
      : booking.cancellationPolicySnapshot || {
          freeCancellationHours: 24,
          partialRefundPercent: 50,
          summary: "Admin-initiated refund record",
        },
    reason: payload.reason,
    adminNotes: payload.adminNotes || "",
    status: initialStatus === "processed" ? "approved" : initialStatus,
    approvedBy: ["approved", "processed"].includes(initialStatus) ? adminUserId : null,
    approvedAt: ["approved", "processed"].includes(initialStatus) ? new Date() : null,
  });

  if (initialStatus === "processed") {
    await settleRefundViaGateway({
      refund,
      payment,
      mode: payload.gatewayRefundId ? "manual" : "auto",
      gatewayRefundIdInput: payload.gatewayRefundId,
      markProcessed: true,
      adminUserId,
    });
  }

  await syncBookingRefundState(booking, breakdown.amount);

  await notifyCustomerRefund(
    booking,
    refund,
    `Refund ${refund.status} (${refund.refundCode})`,
    `A refund of INR ${refund.amount} for booking ${booking.bookingCode} is ${refund.status}.`
  );

  return refund.toSafeObject();
}

export async function approveRefundByAdmin(adminUserId, refundId, payload = {}) {
  const refund = await Refund.findById(refundId);
  if (!refund) {
    throw new AppError("Refund record not found", 404, "REFUND_NOT_FOUND");
  }

  if (refund.status === "processed") {
    throw new AppError(
      `Refund ${refund.refundCode} is already processed`,
      400,
      "REFUND_ALREADY_PROCESSED"
    );
  }

  const [booking, payment] = await Promise.all([
    Booking.findById(refund.bookingId),
    refund.paymentId ? Payment.findById(refund.paymentId) : null,
  ]);

  const breakdown = resolveRefundBreakdown(booking, payment, payload, refund);
  refund.amount = breakdown.amount;
  refund.rentalRefundAmount = breakdown.rentalRefundAmount;
  refund.depositRefundAmount = breakdown.depositRefundAmount;
  refund.deductionAmount = breakdown.deductionAmount;
  if (payload.adminNotes !== undefined) {
    refund.adminNotes = payload.adminNotes;
  }
  refund.status = "approved";
  refund.failureReason = "";
  refund.approvedBy = adminUserId;
  refund.approvedAt = new Date();
  refund.rejectedBy = null;
  refund.rejectedAt = null;
  await refund.save();

  await syncBookingRefundState(booking, refund.amount);

  await notifyCustomerRefund(
    booking,
    refund,
    `Refund Approved (${refund.refundCode})`,
    `Your refund of INR ${refund.amount}${
      booking ? ` for booking ${booking.bookingCode}` : ""
    } has been approved by Admin and queued for payout.`
  );

  return refund.toSafeObject();
}

export async function processRefundByAdmin(adminUserId, refundId, payload = {}) {
  const refund = await Refund.findById(refundId);
  if (!refund) {
    throw new AppError("Refund record not found", 404, "REFUND_NOT_FOUND");
  }

  if (refund.status === "processed") {
    throw new AppError(
      `Refund ${refund.refundCode} is already processed`,
      400,
      "REFUND_ALREADY_PROCESSED"
    );
  }
  if (refund.status === "rejected") {
    throw new AppError(
      `Rejected refund ${refund.refundCode} must be approved first before processing`,
      400,
      "REFUND_REJECTED"
    );
  }

  if (payload.adminNotes !== undefined && payload.adminNotes !== "") {
    refund.adminNotes = payload.adminNotes;
  }

  const [booking, payment] = await Promise.all([
    Booking.findById(refund.bookingId),
    refund.paymentId
      ? Payment.findById(refund.paymentId)
      : Payment.findOne({ bookingId: refund.bookingId }).sort({ createdAt: -1 }),
  ]);

  await settleRefundViaGateway({
    refund,
    payment,
    mode: payload.mode || "auto",
    gatewayRefundIdInput: payload.gatewayRefundId || "",
    markProcessed: payload.markProcessed !== false,
    adminUserId,
  });

  await syncBookingRefundState(booking, refund.amount);

  await notifyCustomerRefund(
    booking,
    refund,
    `Refund ${refund.status === "processed" ? "Processed" : "Processing"} (${refund.refundCode})`,
    refund.status === "processed"
      ? `Your refund of INR ${refund.amount}${
          booking ? ` for booking ${booking.bookingCode}` : ""
        } has been processed${
          refund.toSafeObject().gatewayRefundId
            ? ` (Ref: ${refund.toSafeObject().gatewayRefundId})`
            : ""
        }.`
      : `Your refund of INR ${refund.amount} has been submitted to the payment gateway and is processing.`
  );

  return refund.toSafeObject();
}

export async function rejectRefundByAdmin(adminUserId, refundId, payload) {
  const refund = await Refund.findById(refundId);
  if (!refund) {
    throw new AppError("Refund record not found", 404, "REFUND_NOT_FOUND");
  }

  if (refund.status === "processed") {
    throw new AppError(
      `Cannot reject/fail an already processed refund (${refund.refundCode})`,
      400,
      "REFUND_ALREADY_PROCESSED"
    );
  }

  const booking = await Booking.findById(refund.bookingId);
  const nextStatus = payload.markAsFailed ? "failed" : "rejected";

  refund.status = nextStatus;
  refund.failureReason = payload.reason;
  if (payload.adminNotes) {
    refund.adminNotes = payload.adminNotes;
  }
  refund.rejectedBy = adminUserId;
  refund.rejectedAt = new Date();
  await refund.save();

  if (!payload.markAsFailed) {
    await syncBookingRefundState(booking, 0, true);
  }

  await notifyCustomerRefund(
    booking,
    refund,
    `Refund ${nextStatus === "failed" ? "Failed" : "Rejected"} (${refund.refundCode})`,
    `Your refund ${refund.refundCode}${
      booking ? ` for booking ${booking.bookingCode}` : ""
    } was marked ${nextStatus}: ${payload.reason}`
  );

  return refund.toSafeObject();
}

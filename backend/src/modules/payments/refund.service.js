import crypto from "node:crypto";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import Booking from "../bookings/booking.model.js";
import Payment from "./payment.model.js";
import Refund from "./refund.model.js";

export async function initiateRazorpayRefund(gatewayPaymentId, amountInPaise) {
  const auth = Buffer.from(
    `${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`
  ).toString("base64");

  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(gatewayPaymentId)}/refund`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount: amountInPaise }),
    }
  );

  const data = await response.json();
  if (!response.ok || !data?.id) {
    throw new AppError(
      data?.error?.description || "Failed to initiate Razorpay refund",
      502,
      "RAZORPAY_REFUND_FAILED"
    );
  }
  return data.id;
}

export async function createRefundForCancelledBooking({
  booking,
  userId,
  refundBreakdown,
  reason,
}) {
  if (booking.paymentStatus !== "paid" && refundBreakdown.totalRefundAmount <= 0) {
    return null;
  }

  const existing = await Refund.findOne({ bookingId: booking._id });
  if (existing) {
    return existing.toSafeObject();
  }

  const capturedPayment = await Payment.findOne({
    bookingId: booking._id,
    userId,
    status: "captured",
  });

  if (!capturedPayment || refundBreakdown.totalRefundAmount <= 0) {
    return null;
  }

  const safePayment = capturedPayment.toSafeObject();
  const refundCode = `RF-${Date.now().toString().slice(-6)}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;

  let gatewayRefundId = "";
  let refundStatus = "requested";
  let processedAt;
  let failureReason = "";

  if (
    capturedPayment.gateway === "razorpay" &&
    env.RAZORPAY_KEY_ID &&
    env.RAZORPAY_KEY_SECRET
  ) {
    try {
      gatewayRefundId = await initiateRazorpayRefund(
        safePayment.gatewayPaymentId,
        Math.round(refundBreakdown.totalRefundAmount * 100)
      );
      refundStatus = "processing";
    } catch (err) {
      refundStatus = "requested";
      failureReason = err.message;
    }
  } else {
    gatewayRefundId = `rfnd_sbx_${crypto.randomBytes(8).toString("hex")}`;
    refundStatus = "processed";
    processedAt = new Date();
  }

  const refund = await Refund.create({
    refundCode,
    bookingId: booking._id,
    paymentId: capturedPayment._id,
    userId,
    gateway: capturedPayment.gateway,
    gatewayRefundId,
    amount: refundBreakdown.totalRefundAmount,
    rentalRefundAmount: refundBreakdown.rentalRefundAmount,
    depositRefundAmount: refundBreakdown.depositRefundAmount,
    deductionAmount: refundBreakdown.deductionAmount,
    currency: "INR",
    policySnapshotUsed: refundBreakdown.policySnapshot,
    reason: reason || "Booking cancelled by customer",
    status: refundStatus,
    failureReason,
    processedAt,
  });

  if (refundStatus === "processed") {
    capturedPayment.status = "refunded";
    await capturedPayment.save();
  }

  return refund.toSafeObject();
}

export async function listMyRefunds(userId) {
  const refunds = await Refund.find({ userId }).sort({ createdAt: -1 });
  const bookingIds = refunds.map((r) => r.bookingId);
  const bookings = await Booking.find({ _id: { $in: bookingIds } })
    .select("bookingCode vehicleSnapshot pickupDate returnDate")
    .lean();

  const bookingMap = new Map(
    bookings.map((b) => [b._id.toString(), b])
  );

  return refunds.map((item) => {
    const safe = item.toSafeObject();
    const b = bookingMap.get(safe.bookingId);
    return {
      ...safe,
      bookingCode: b?.bookingCode || "",
      vehicleSnapshot: b?.vehicleSnapshot || null,
    };
  });
}

export async function getRefundForBooking(userId, bookingId) {
  const booking = await Booking.findOne({ _id: bookingId, userId }).lean();
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  const refund = await Refund.findOne({ bookingId, userId });
  return refund ? refund.toSafeObject() : null;
}

export async function updateRefundStatusByAdmin(
  refundId,
  { status, failureReason }
) {
  const refund = await Refund.findById(refundId);
  if (!refund) {
    throw new AppError("Refund record not found", 404, "REFUND_NOT_FOUND");
  }

  refund.status = status;
  refund.failureReason = ["failed", "rejected"].includes(status)
    ? failureReason || (status === "rejected" ? "Rejected by Admin" : "Gateway error")
    : "";
  if (status === "approved" && !refund.approvedAt) {
    refund.approvedAt = new Date();
  }
  if (status === "rejected") {
    refund.rejectedAt = new Date();
  }
  if (status === "processed") {
    refund.processedAt = new Date();
  }
  await refund.save();

  if (status === "processed" && refund.paymentId) {
    await Payment.findByIdAndUpdate(refund.paymentId, { status: "refunded" });
  }

  return refund.toSafeObject();
}

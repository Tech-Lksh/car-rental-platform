import crypto from "node:crypto";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import { blindIndex } from "../../utils/crypto.js";
import Booking from "../bookings/booking.model.js";
import { checkSelfDriveKyc } from "../bookings/booking.service.js";
import {
  createNotification,
  syncUpcomingPickupReminders,
} from "../notifications/notification.service.js";
import Payment from "./payment.model.js";

function hasRazorpayCredentials() {
  return Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
}

function signHmac(secret, data) {
  return crypto.createHmac("sha256", secret).update(data).digest("hex");
}

function constantTimeMatch(a, b) {
  const bufA = Buffer.from(String(a), "utf8");
  const bufB = Buffer.from(String(b), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function createRazorpayOrder(amountInPaise, receipt) {
  const auth = Buffer.from(
    `${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`
  ).toString("base64");

  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountInPaise,
      currency: "INR",
      receipt,
    }),
  });

  const data = await response.json();
  if (!response.ok || !data?.id) {
    throw new AppError(
      data?.error?.description || "Failed to initialize Razorpay order",
      502,
      "RAZORPAY_ORDER_FAILED"
    );
  }
  return data.id;
}

export async function createPaymentOrder(userId, bookingId) {
  const booking = await Booking.findOne({ _id: bookingId, userId });
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }
  if (booking.paymentStatus === "paid") {
    throw new AppError("Booking is already paid", 400, "ALREADY_PAID");
  }
  if (booking.status === "cancelled") {
    throw new AppError("Cannot pay for a cancelled booking", 400, "BOOKING_CANCELLED");
  }
  if (booking.rentalMode === "self_drive") {
    const kyc = await checkSelfDriveKyc(userId, booking.returnDate);
    if (!kyc.eligible) {
      throw new AppError(
        kyc.reason || "Approved Driving Licence KYC is compulsory for Self Drive",
        403,
        "KYC_REQUIRED"
      );
    }
  }

  const amount = booking.pricing.totalPayable;
  const amountInPaise = Math.round(amount * 100);

  let gateway;
  let orderId;
  let sandboxToken = "";

  if (hasRazorpayCredentials()) {
    gateway = "razorpay";
    orderId = await createRazorpayOrder(amountInPaise, booking.bookingCode);
  } else if (env.NODE_ENV !== "production") {
    gateway = "sandbox";
    orderId = `order_sbx_${crypto.randomBytes(8).toString("hex")}`;
    const samplePaymentId = `pay_sbx_${crypto.randomBytes(8).toString("hex")}`;
    sandboxToken = samplePaymentId;
  } else {
    throw new AppError(
      "Payment gateway is not configured",
      503,
      "PAYMENT_GATEWAY_UNCONFIGURED"
    );
  }

  await Payment.create({
    bookingId: booking._id,
    userId,
    gateway,
    gatewayOrderId: orderId,
    gatewayOrderIdHash: blindIndex(orderId),
    amount,
    currency: "INR",
    status: "created",
  });

  return {
    gateway,
    keyId: gateway === "razorpay" ? env.RAZORPAY_KEY_ID : "",
    orderId,
    amount,
    amountInPaise,
    currency: "INR",
    sandboxPayload:
      gateway === "sandbox"
        ? {
            razorpay_order_id: orderId,
            razorpay_payment_id: sandboxToken,
            razorpay_signature: signHmac(
              env.BLIND_INDEX_SECRET,
              `${orderId}|${sandboxToken}`
            ),
          }
        : null,
  };
}

export async function verifyAndCapturePayment(userId, payload) {
  const {
    bookingId,
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  } = payload;

  const [booking, payment] = await Promise.all([
    Booking.findOne({ _id: bookingId, userId }),
    Payment.findOne({
      bookingId,
      userId,
      gatewayOrderIdHash: blindIndex(orderId),
    }),
  ]);

  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }
  if (!payment) {
    throw new AppError("Payment order not found", 404, "PAYMENT_ORDER_NOT_FOUND");
  }
  if (booking.rentalMode === "self_drive") {
    const kyc = await checkSelfDriveKyc(userId, booking.returnDate);
    if (!kyc.eligible) {
      throw new AppError(
        kyc.reason || "Approved Driving Licence KYC is compulsory for Self Drive",
        403,
        "KYC_REQUIRED"
      );
    }
  }
  if (payment.status === "captured" && booking.paymentStatus === "paid") {
    return {
      booking: booking.toSafeObject(),
      payment: payment.toSafeObject(),
    };
  }

  const secret =
    payment.gateway === "razorpay"
      ? env.RAZORPAY_KEY_SECRET
      : env.BLIND_INDEX_SECRET;

  const expectedSignature = signHmac(secret, `${orderId}|${paymentId}`);
  if (!constantTimeMatch(expectedSignature, signature)) {
    payment.status = "failed";
    payment.failureReason = "Invalid payment signature";
    await payment.save();
    throw new AppError(
      "Payment signature verification failed",
      400,
      "INVALID_PAYMENT_SIGNATURE"
    );
  }

  payment.gatewayPaymentId = paymentId;
  payment.gatewaySignature = signature;
  payment.status = "captured";
  payment.paidAt = new Date();
  await payment.save();

  booking.paymentStatus = "paid";
  booking.status = "confirmed";
  await booking.save();

  await createNotification({
    userId,
    category: "payment",
    title: `Payment Confirmed (${booking.bookingCode})`,
    message: `Payment of INR ${booking.pricing.totalPayable} received. Pickup scheduled on ${booking.pickupDate} at ${booking.pickupTime}.`,
    relatedBookingId: booking._id,
    actionUrl: `/bookings/${booking._id.toString()}`,
  }).catch(() => {});

  await syncUpcomingPickupReminders(userId).catch(() => {});

  return {
    booking: booking.toSafeObject(),
    payment: payment.toSafeObject(),
  };
}

export async function recordPaymentFailure(userId, { bookingId, gatewayOrderId, reason }) {
  const payment = await Payment.findOne({
    bookingId,
    userId,
    gatewayOrderIdHash: blindIndex(gatewayOrderId),
  });

  if (!payment) {
    throw new AppError("Payment order not found", 404, "PAYMENT_ORDER_NOT_FOUND");
  }
  if (booking.rentalMode === "self_drive") {
    const kyc = await checkSelfDriveKyc(userId, booking.returnDate);
    if (!kyc.eligible) {
      throw new AppError(
        kyc.reason || "Approved Driving Licence KYC is compulsory for Self Drive",
        403,
        "KYC_REQUIRED"
      );
    }
  }

  if (payment.status !== "captured") {
    payment.status = "failed";
    payment.failureReason = reason;
    await payment.save();

    await createNotification({
      userId,
      category: "payment",
      title: "Payment Incomplete",
      message: `Payment attempt failed or was cancelled (${reason}). You can retry checkout anytime.`,
      relatedBookingId: payment.bookingId,
      actionUrl: `/checkout/${bookingId}`,
    }).catch(() => {});
  }

  return payment.toSafeObject();
}

export async function getPaymentsForBooking(userId, bookingId) {
  const booking = await Booking.findOne({ _id: bookingId, userId }).lean();
  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  const payments = await Payment.find({ bookingId, userId }).sort({
    createdAt: -1,
  });
  return payments.map((p) => p.toSafeObject());
}

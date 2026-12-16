import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createOrderSchema = z.object({
  bookingId: z.string().regex(objectIdRegex, "Invalid booking ID"),
});

export const verifyPaymentSchema = z.object({
  bookingId: z.string().regex(objectIdRegex, "Invalid booking ID"),
  razorpay_order_id: z.string().trim().min(4, "Order ID is required"),
  razorpay_payment_id: z.string().trim().min(4, "Payment ID is required"),
  razorpay_signature: z.string().trim().min(10, "Signature is required"),
});

export const recordFailureSchema = z.object({
  bookingId: z.string().regex(objectIdRegex, "Invalid booking ID"),
  gatewayOrderId: z.string().trim().min(4, "Order ID is required"),
  reason: z.string().trim().max(250).optional().default("Payment cancelled or failed"),
});

export const bookingParamSchema = z.object({
  bookingId: z.string().regex(objectIdRegex, "Invalid booking ID"),
});

export const refundParamSchema = z.object({
  refundId: z.string().regex(objectIdRegex, "Invalid refund ID"),
});

export const updateRefundStatusSchema = z.object({
  status: z.enum(["requested", "approved", "processing", "processed", "rejected", "failed"]),
  failureReason: z.string().trim().max(250).optional().default(""),
});

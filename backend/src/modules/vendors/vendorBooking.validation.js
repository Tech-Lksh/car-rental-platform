import { z } from "zod";

export const vendorBookingIdParamSchema = z.object({
  bookingId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid booking ID"),
});

export const vendorBookingListQuerySchema = z.object({
  status: z
    .enum(["all", "pending_payment", "confirmed", "ongoing", "completed", "cancelled"])
    .optional()
    .default("all"),
  vendorDecision: z
    .enum(["all", "pending", "accepted", "rejected"])
    .optional()
    .default("all"),
  rentalMode: z
    .enum(["all", "self_drive", "with_driver"])
    .optional()
    .default("all"),
});

export const rejectVendorBookingSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Please provide a rejection reason (minimum 5 characters)")
    .max(300),
});

export const completeTripSchema = z.object({
  extraChargesDeducted: z.coerce.number().min(0).optional().default(0),
});

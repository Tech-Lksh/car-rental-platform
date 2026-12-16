import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const bookingPayloadSchema = z.object({
  vehicleId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid vehicle ID"),
  rentalMode: z.enum(["self_drive", "with_driver"]),
  pickupDate: z.string().trim().regex(dateRegex, "Pickup date must be YYYY-MM-DD"),
  pickupTime: z.string().trim().regex(timeRegex, "Pickup time must be HH:MM"),
  returnDate: z.string().trim().regex(dateRegex, "Return date must be YYYY-MM-DD"),
  returnTime: z.string().trim().regex(timeRegex, "Return time must be HH:MM"),
  pickupLocation: z
    .string()
    .trim()
    .min(2, "Pickup location is required")
    .max(180),
  returnLocation: z
    .string()
    .trim()
    .min(2, "Return location is required")
    .max(180),
  tripNotes: z.string().trim().max(400).optional().default(""),
  couponCode: z.string().trim().max(40).optional().default(""),
  selectedAddOns: z.array(z.string().trim().max(40)).max(20).optional().default([]),
});

export const bookingIdParamSchema = z.object({
  bookingId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid booking ID"),
});

export const cancelBookingSchema = z.object({
  reason: z.string().trim().max(250).optional().default(""),
});

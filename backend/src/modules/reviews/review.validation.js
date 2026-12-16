import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createReviewSchema = z.object({
  bookingId: z.string().regex(objectIdRegex, "Invalid booking ID"),
  rating: z.coerce.number().int().min(1).max(5),
  cleanlinessRating: z.coerce.number().int().min(1).max(5).optional(),
  driverOrHandoverRating: z.coerce.number().int().min(1).max(5).optional(),
  title: z.string().trim().max(120).optional().default(""),
  comment: z
    .string()
    .trim()
    .min(5, "Feedback must be at least 5 characters")
    .max(800, "Feedback cannot exceed 800 characters"),
});

export const vehicleParamSchema = z.object({
  vehicleId: z.string().regex(objectIdRegex, "Invalid vehicle ID"),
});

export const reviewParamSchema = z.object({
  reviewId: z.string().regex(objectIdRegex, "Invalid review ID"),
});

export const reportReviewSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Please provide a reason for reporting")
    .max(250),
});

export const moderateReviewSchema = z.object({
  status: z.enum(["published", "hidden"]),
});

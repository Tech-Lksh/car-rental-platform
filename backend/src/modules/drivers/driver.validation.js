import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const imagePayloadSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  dataBase64: z.string().min(10, "Document image is required"),
});

const optionalImageSchema = z
  .union([imagePayloadSchema, z.literal("")])
  .optional()
  .default("");

export const createDriverSchema = z.object({
  fullName: z.string().trim().min(2, "Driver full name is required").max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Valid 10-digit Indian mobile number is required"),
  licenseNumber: z
    .string()
    .trim()
    .min(6, "Valid driving licence number is required")
    .max(30),
  licenseExpiryDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Valid licence expiry date is required"),
  issuingState: z.string().trim().min(2, "Issuing state is required").max(60),
  address: z.string().trim().max(250).optional().default(""),
  experienceYears: z.coerce.number().int().min(0).max(60).default(1),
  languages: z.array(z.string().trim().max(40)).max(10).optional().default([]),
  photo: optionalImageSchema,
  licenseFrontImage: imagePayloadSchema,
  licenseBackImage: optionalImageSchema,
  aadhaarOrIdImage: imagePayloadSchema,
});

export const driverIdParamSchema = z.object({
  driverId: z.string().regex(objectIdRegex, "Invalid driver ID"),
});

export const assignBookingParamSchema = z.object({
  bookingId: z.string().regex(objectIdRegex, "Invalid booking ID"),
});

export const assignDriverBodySchema = z.object({
  driverId: z.string().regex(objectIdRegex, "Invalid driver ID"),
});

export const verifyDriverSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  rejectionReason: z.string().trim().max(250).optional().default(""),
});

export const updateDriverSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    phone: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, "Valid 10-digit Indian mobile number is required")
      .optional(),
    licenseNumber: z.string().trim().min(6).max(30).optional(),
    licenseExpiryDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Valid licence expiry date is required")
      .optional(),
    issuingState: z.string().trim().min(2).max(60).optional(),
    address: z.string().trim().max(250).optional(),
    experienceYears: z.coerce.number().int().min(0).max(60).optional(),
    languages: z.array(z.string().trim().max(40)).max(10).optional(),
    photo: optionalImageSchema.optional(),
    licenseFrontImage: imagePayloadSchema.optional(),
    licenseBackImage: optionalImageSchema.optional(),
    aadhaarOrIdImage: imagePayloadSchema.optional(),
    isAvailable: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update driver",
  });

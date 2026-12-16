import { z } from "zod";

const imagePayloadSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  dataBase64: z.string().min(10, "Document image is required"),
});

const optionalImagePayloadSchema = z
  .union([imagePayloadSchema, z.string().url(), z.literal("")])
  .optional()
  .default("");

export const submitKycSchema = z.object({
  identityType: z
    .string()
    .trim()
    .min(2, "Identity document type is required")
    .max(60),
  identityNumber: z
    .string()
    .trim()
    .min(4, "Identity document number is required")
    .max(40),
  identityFrontImage: z.union([imagePayloadSchema, z.string().min(10)]),
  identityBackImage: optionalImagePayloadSchema,

  drivingLicenseNumber: z
    .string()
    .trim()
    .min(6, "Valid driving licence number is required")
    .max(30),
  dlFullName: z
    .string()
    .trim()
    .min(2, "Full name on driving licence is required")
    .max(100),
  dlIssueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Valid DL issue date is required"),
  dlExpiryDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Valid DL expiry date is required"),
  dlIssuingState: z
    .string()
    .trim()
    .min(2, "Issuing state is required")
    .max(60),
  dlFrontImage: z.union([imagePayloadSchema, z.string().min(10)]),
  dlBackImage: optionalImagePayloadSchema,
});

export const reviewKycSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  rejectionReason: z.string().trim().max(300).optional().default(""),
});

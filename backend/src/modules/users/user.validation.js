import { z } from "zod";

const optionalPhone = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^[6-9]\d{9}$/.test(val),
    "Must be a valid 10-digit Indian mobile number"
  );

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name is too long"),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Please enter a valid 10-digit Indian mobile number"),
  dateOfBirth: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || /^\d{4}-\d{2}-\d{2}$/.test(val),
      "Invalid date of birth format"
    )
    .optional()
    .default(""),
  gender: z.string().trim().max(32).optional().default(""),
  city: z.string().trim().max(80).optional().default(""),
  address: z.string().trim().max(250).optional().default(""),
  pincode: z
    .string()
    .trim()
    .refine((val) => val === "" || /^\d{6}$/.test(val), "Pincode must be 6 digits")
    .optional()
    .default(""),
  emergencyContactName: z.string().trim().max(100).optional().default(""),
  emergencyContactPhone: optionalPhone.optional().default(""),
});

export const uploadPhotoSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  dataBase64: z.string().min(10, "Image payload is required"),
});

import { z } from "zod";

const phoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Please provide a valid 10-digit Indian mobile number");

const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, "Please provide a valid 6-digit pincode");

const timeSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must use HH:mm format");

const operatingHoursSchema = z
  .object({
    openTime: timeSchema.default("06:00"),
    closeTime: timeSchema.default("23:00"),
    is24Hours: z.boolean().optional().default(false),
  })
  .optional();

export const branchIdParamSchema = z.object({
  branchId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid branch ID"),
});

export const branchListQuerySchema = z.object({
  city: z.string().trim().max(80).optional(),
  isActive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
});

export const createBranchSchema = z.object({
  branchName: z.string().trim().min(2, "Branch name is required").max(100),
  branchCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,24}$/, "Branch code must be 3-24 alphanumeric/hyphen chars")
    .optional(),
  city: z.string().trim().min(2, "City is required").max(80),
  state: z.string().trim().min(2, "State is required").max(80),
  address: z.string().trim().min(5, "Branch address is required").max(300),
  pincode: pincodeSchema,
  landmark: z.string().trim().max(120).optional().default(""),
  contactPerson: z
    .string()
    .trim()
    .min(2, "Branch contact person is required")
    .max(100),
  contactPhone: phoneSchema,
  contactEmail: z
    .union([z.string().trim().email("Invalid contact email"), z.literal("")])
    .optional()
    .default(""),
  operatingHours: operatingHoursSchema,
  pickupPoints: z
    .array(z.string().trim().min(2).max(120))
    .max(20)
    .optional()
    .default([]),
  supportsSelfDrive: z.boolean().optional().default(true),
  supportsWithDriver: z.boolean().optional().default(true),
  isPrimary: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

export const updateBranchSchema = z
  .object({
    branchName: z.string().trim().min(2).max(100).optional(),
    branchCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{3,24}$/, "Branch code must be 3-24 alphanumeric/hyphen chars")
      .optional(),
    city: z.string().trim().min(2).max(80).optional(),
    state: z.string().trim().min(2).max(80).optional(),
    address: z.string().trim().min(5).max(300).optional(),
    pincode: pincodeSchema.optional(),
    landmark: z.string().trim().max(120).optional(),
    contactPerson: z.string().trim().min(2).max(100).optional(),
    contactPhone: phoneSchema.optional(),
    contactEmail: z
      .union([z.string().trim().email("Invalid contact email"), z.literal("")])
      .optional(),
    operatingHours: operatingHoursSchema,
    pickupPoints: z.array(z.string().trim().min(2).max(120)).max(20).optional(),
    supportsSelfDrive: z.boolean().optional(),
    supportsWithDriver: z.boolean().optional(),
    isPrimary: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update a branch",
  });

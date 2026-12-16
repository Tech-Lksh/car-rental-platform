import { z } from "zod";

const currentYear = new Date().getFullYear();

const imageInputSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  dataBase64: z.string().min(20, "Uploaded car image is invalid"),
});

const specificationsSchema = z
  .object({
    engine: z.string().trim().max(80).optional().default(""),
    mileage: z.string().trim().max(60).optional().default(""),
    bootSpace: z.string().trim().max(60).optional().default(""),
    fuelTankCapacity: z.string().trim().max(60).optional().default(""),
    airbags: z.coerce.number().int().min(0).max(16).optional().default(2),
    abs: z.boolean().optional().default(true),
  })
  .optional();

const policiesSchema = z
  .object({
    fuelPolicy: z.string().trim().max(120).optional().default(""),
    extraKmCharge: z.coerce.number().min(0).optional().default(0),
    lateReturnPenaltyPerHour: z.coerce.number().min(0).optional().default(0),
    minDriverAge: z.coerce.number().int().min(18).max(75).optional().default(21),
    cancellationPolicySummary: z.string().trim().max(300).optional().default(""),
    securityDepositPolicy: z.string().trim().max(300).optional().default(""),
    smokingAllowed: z.boolean().optional().default(false),
    petsAllowed: z.boolean().optional().default(false),
  })
  .optional();

export const vehicleIdParamSchema = z.object({
  vehicleId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid vehicle ID"),
});

export const vendorVehicleListQuerySchema = z.object({
  approvalStatus: z.enum(["pending", "approved", "rejected"]).optional(),
  isActive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  city: z.string().trim().max(80).optional(),
  category: z.string().trim().max(80).optional(),
  search: z.string().trim().max(80).optional(),
});

export const createVehicleSchema = z.object({
  name: z.string().trim().min(1, "Model name is required").max(80),
  brand: z.string().trim().min(1, "Brand is required").max(60),
  year: z.coerce
    .number()
    .int()
    .min(1995, "Year must be 1995 or later")
    .max(currentYear + 1, "Year is invalid"),
  category: z.string().trim().min(2, "Category is required").max(60),
  fuel: z.string().trim().min(2, "Fuel type is required").max(40),
  transmission: z.string().trim().min(2, "Transmission is required").max(40),
  seats: z.coerce.number().int().min(2).max(12),
  ac: z.boolean().optional().default(true),
  registrationNumber: z
    .string()
    .trim()
    .toUpperCase()
    .max(24)
    .optional()
    .default(""),
  branchId: z
    .union([
      z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid branch ID"),
      z.literal(""),
    ])
    .optional()
    .default(""),
  city: z.string().trim().min(2, "City is required").max(80),
  pickupPoints: z
    .array(z.string().trim().min(2).max(120))
    .max(20)
    .optional()
    .default([]),
  rentalModes: z
    .array(z.enum(["self_drive", "with_driver"]))
    .min(1, "Select at least one rental mode"),
  dailyPrice: z.coerce.number().min(100, "Daily price must be at least 100"),
  weekendDailyPrice: z.coerce.number().min(0).optional(),
  weeklyDailyPrice: z.coerce.number().min(0).optional(),
  differentDropoffFee: z.coerce.number().min(0).optional(),
  withDriverDailyAddon: z.coerce.number().min(0).optional().default(0),
  securityDeposit: z.coerce.number().min(0).default(0),
  images: z.array(z.string().trim().min(1)).max(8).optional().default([]),
  imageFiles: z.array(imageInputSchema).max(6).optional().default([]),
  specifications: specificationsSchema,
  features: z.array(z.string().trim().min(1).max(80)).max(25).optional().default([]),
  policies: policiesSchema,
  isActive: z.boolean().optional().default(true),
});

export const updateVehicleSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    brand: z.string().trim().min(1).max(60).optional(),
    year: z.coerce
      .number()
      .int()
      .min(1995)
      .max(currentYear + 1)
      .optional(),
    category: z.string().trim().min(2).max(60).optional(),
    fuel: z.string().trim().min(2).max(40).optional(),
    transmission: z.string().trim().min(2).max(40).optional(),
    seats: z.coerce.number().int().min(2).max(12).optional(),
    ac: z.boolean().optional(),
    registrationNumber: z.string().trim().toUpperCase().max(24).optional(),
    branchId: z
      .union([
        z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid branch ID"),
        z.literal(""),
      ])
      .optional(),
    city: z.string().trim().min(2).max(80).optional(),
    pickupPoints: z.array(z.string().trim().min(2).max(120)).max(20).optional(),
    rentalModes: z.array(z.enum(["self_drive", "with_driver"])).min(1).optional(),
    dailyPrice: z.coerce.number().min(100).optional(),
    weekendDailyPrice: z.coerce.number().min(0).optional(),
    weeklyDailyPrice: z.coerce.number().min(0).optional(),
    differentDropoffFee: z.coerce.number().min(0).optional(),
    withDriverDailyAddon: z.coerce.number().min(0).optional(),
    securityDeposit: z.coerce.number().min(0).optional(),
    images: z.array(z.string().trim().min(1)).max(8).optional(),
    imageFiles: z.array(imageInputSchema).max(6).optional(),
    specifications: specificationsSchema,
    features: z.array(z.string().trim().min(1).max(80)).max(25).optional(),
    policies: policiesSchema,
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update vehicle",
  });

export const verifyVehicleSchema = z
  .object({
    approvalStatus: z.enum(["approved", "rejected"]),
    rejectionReason: z.string().trim().max(300).optional().default(""),
  })
  .refine(
    (data) =>
      data.approvalStatus === "approved" ||
      (data.rejectionReason && data.rejectionReason.length >= 5),
    {
      message: "Rejection reason must be at least 5 characters",
      path: ["rejectionReason"],
    }
  );

export const adminToggleVehicleStatusSchema = z
  .object({
    isActive: z.boolean(),
    reason: z.string().trim().max(300).optional().default(""),
  })
  .refine(
    (data) => data.isActive || (data.reason && data.reason.trim().length >= 5),
    {
      message: "Deactivation reason must be at least 5 characters",
      path: ["reason"],
    }
  );

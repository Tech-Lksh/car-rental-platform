import { z } from "zod";

const dateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format");

const optionalDateSchema = z
  .union([dateSchema, z.literal("")])
  .optional()
  .default("");

const imageInputSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  dataBase64: z.string().min(20, "Uploaded document image is invalid"),
});

export const submitVehicleDocsSchema = z
  .object({
    rcNumber: z
      .string()
      .trim()
      .toUpperCase()
      .min(5, "RC registration number is required")
      .max(24),
    rcOwnerName: z.string().trim().min(2, "RC owner name is required").max(120),
    rcIssueDate: dateSchema,
    rcExpiryDate: dateSchema,
    rcFrontImage: imageInputSchema.optional(),
    rcBackImage: imageInputSchema.optional(),

    insuranceProvider: z
      .string()
      .trim()
      .min(2, "Insurance provider is required")
      .max(120),
    insurancePolicyNumber: z
      .string()
      .trim()
      .toUpperCase()
      .min(4, "Policy number is required")
      .max(60),
    insuranceType: z.string().trim().min(2, "Insurance type is required").max(80),
    insuranceStartDate: dateSchema,
    insuranceExpiryDate: dateSchema,
    insuranceDocImage: imageInputSchema.optional(),

    permitType: z.string().trim().max(100).optional().default(""),
    permitNumber: z.string().trim().toUpperCase().max(60).optional().default(""),
    permitExpiryDate: optionalDateSchema,
    permitDocImage: imageInputSchema.optional(),
    pucNumber: z.string().trim().toUpperCase().max(60).optional().default(""),
    pucExpiryDate: optionalDateSchema,
    pucDocImage: imageInputSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.rcExpiryDate < data.rcIssueDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["rcExpiryDate"],
        message: "RC expiry date must be on or after RC issue date",
      });
    }
    if (data.insuranceExpiryDate <= data.insuranceStartDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["insuranceExpiryDate"],
        message: "Insurance expiry date must be after start date",
      });
    }
  });

export const reviewVehicleDocsSchema = z
  .object({
    rcStatus: z.enum(["pending", "approved", "rejected"]),
    insuranceStatus: z.enum(["pending", "approved", "rejected"]),
    permitStatus: z.enum(["pending", "approved", "rejected", "not_applicable"]),
    overallStatus: z.enum(["under_review", "approved", "rejected"]),
    rcRemarks: z.string().trim().max(300).optional().default(""),
    insuranceRemarks: z.string().trim().max(300).optional().default(""),
    permitRemarks: z.string().trim().max(300).optional().default(""),
    rejectionReason: z.string().trim().max(300).optional().default(""),
  })
  .refine(
    (data) =>
      data.overallStatus !== "rejected" ||
      (data.rejectionReason && data.rejectionReason.length >= 5),
    {
      message: "Rejection reason must be at least 5 characters",
      path: ["rejectionReason"],
    }
  );

export const vehicleDocsAdminQuerySchema = z.object({
  overallStatus: z
    .enum(["pending", "under_review", "approved", "rejected"])
    .optional(),
});

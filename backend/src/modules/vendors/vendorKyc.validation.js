import { z } from "zod";

const panSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "Invalid PAN format (e.g., ABCDE1234F)");

const gstSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
    "Invalid 15-character GSTIN format"
  );

const imageInputSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  dataBase64: z.string().min(20, "Uploaded document image is invalid"),
});

export const submitVendorKycSchema = z.object({
  identityDocType: z.string().trim().min(2, "Identity document type is required").max(80),
  identityDocNumber: z
    .string()
    .trim()
    .min(5, "Identity document number is required")
    .max(40),
  identityFrontImage: imageInputSchema.optional(),
  identityBackImage: imageInputSchema.optional(),
  panNumber: panSchema,
  panCardImage: imageInputSchema.optional(),
  selfieOrLivePhoto: imageInputSchema.optional(),

  businessDocType: z.string().trim().max(100).optional().default(""),
  businessDocNumber: z.string().trim().max(60).optional().default(""),
  businessDocImage: imageInputSchema.optional(),
  gstNumber: z.union([gstSchema, z.literal("")]).optional().default(""),
  gstCertificateImage: imageInputSchema.optional(),
  addressProofType: z.string().trim().max(80).optional().default(""),
  addressProofImage: imageInputSchema.optional(),
});

export const reviewVendorKycSchema = z
  .object({
    identityStatus: z.enum(["pending", "approved", "rejected"]),
    businessDocStatus: z.enum(["pending", "approved", "rejected", "not_applicable"]),
    overallStatus: z.enum(["under_review", "approved", "rejected"]),
    identityRemarks: z.string().trim().max(300).optional().default(""),
    businessRemarks: z.string().trim().max(300).optional().default(""),
    rejectionReason: z.string().trim().max(300).optional().default(""),
    approveVendor: z.boolean().optional().default(false),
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

export const vendorKycListQuerySchema = z.object({
  overallStatus: z
    .enum(["pending", "under_review", "approved", "rejected"])
    .optional(),
  registrationType: z.enum(["individual", "company"]).optional(),
});

import { z } from "zod";

const phoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Please provide a valid 10-digit Indian mobile number");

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

const ifscSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid 11-character IFSC code");

const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, "Please provide a valid 6-digit pincode");

const imageInputSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  dataBase64: z.string().min(20, "Uploaded document image is invalid"),
});

function validateRegistrationTypeFields(data, ctx, isPartial = false) {
  if (data.registrationType === "individual") {
    if (!isPartial && (!data.aadhaarOrIdNumber || data.aadhaarOrIdNumber.trim().length < 6)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["aadhaarOrIdNumber"],
        message: "Aadhaar or Government ID number is required for Individual registration",
      });
    }
  } else if (data.registrationType === "company") {
    if (!isPartial && (!data.companyType || data.companyType.trim().length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["companyType"],
        message: "Company entity type is required for Company registration",
      });
    }
    if (
      !isPartial &&
      (!data.companyRegistrationNumber ||
        data.companyRegistrationNumber.trim().length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["companyRegistrationNumber"],
        message:
          "CIN / LLPIN / MSME / Shop Act registration number is required for Company registration",
      });
    }
  }

  if (data.gstCertificateImage && !data.gstNumber) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["gstNumber"],
      message: "GSTIN is required when uploading a GST certificate",
    });
  }
}

export const registerVendorSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required").max(100),
    email: z.string().trim().email("Valid email address is required"),
    phone: phoneSchema,
    password: z
      .string()
      .min(6, "Password must be at least 6 characters")
      .max(128),

    registrationType: z.enum(["individual", "company"]),
    businessName: z
      .string()
      .trim()
      .min(2, "Business or display name is required")
      .max(120),
    legalName: z
      .string()
      .trim()
      .min(2, "Legal / owner name is required")
      .max(120),
    contactPersonName: z
      .string()
      .trim()
      .min(2, "Contact person name is required")
      .max(100),
    businessEmail: z.string().trim().email("Valid business email is required"),
    businessPhone: phoneSchema,
    alternatePhone: z
      .union([phoneSchema, z.literal("")])
      .optional()
      .default(""),
    city: z.string().trim().min(2, "Operating city is required").max(80),
    state: z.string().trim().min(2, "State is required").max(80),
    address: z.string().trim().min(5, "Full address is required").max(300),
    pincode: pincodeSchema,

    panNumber: panSchema,
    gstNumber: z.union([gstSchema, z.literal("")]).optional().default(""),
    companyType: z.string().trim().max(80).optional().default(""),
    companyRegistrationNumber: z.string().trim().max(60).optional().default(""),
    aadhaarOrIdNumber: z.string().trim().max(40).optional().default(""),
    fleetSizeEstimate: z.coerce.number().int().min(1).max(5000).default(1),

    panCardImage: imageInputSchema,
    identityOrBusinessDocImage: imageInputSchema,
    gstCertificateImage: imageInputSchema.optional(),

    bankAccountHolderName: z.string().trim().max(120).optional().default(""),
    bankAccountNumber: z
      .string()
      .trim()
      .regex(/^(\d{9,18})?$/, "Account number must be 9 to 18 digits")
      .optional()
      .default(""),
    bankIfscCode: z.union([ifscSchema, z.literal("")]).optional().default(""),
    bankName: z.string().trim().max(100).optional().default(""),
  })
  .superRefine((data, ctx) => validateRegistrationTypeFields(data, ctx, false));

export const updateVendorProfileSchema = z
  .object({
    registrationType: z.enum(["individual", "company"]).optional(),
    businessName: z.string().trim().min(2).max(120).optional(),
    legalName: z.string().trim().min(2).max(120).optional(),
    contactPersonName: z.string().trim().min(2).max(100).optional(),
    businessEmail: z.string().trim().email().optional(),
    businessPhone: phoneSchema.optional(),
    alternatePhone: z.union([phoneSchema, z.literal("")]).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    state: z.string().trim().min(2).max(80).optional(),
    address: z.string().trim().min(5).max(300).optional(),
    pincode: pincodeSchema.optional(),
    panNumber: panSchema.optional(),
    gstNumber: z.union([gstSchema, z.literal("")]).optional(),
    companyType: z.string().trim().max(80).optional(),
    companyRegistrationNumber: z.string().trim().max(60).optional(),
    aadhaarOrIdNumber: z.string().trim().max(40).optional(),
    fleetSizeEstimate: z.coerce.number().int().min(1).max(5000).optional(),
    panCardImage: imageInputSchema.optional(),
    identityOrBusinessDocImage: imageInputSchema.optional(),
    gstCertificateImage: imageInputSchema.optional(),
    bankAccountHolderName: z.string().trim().max(120).optional(),
    bankAccountNumber: z
      .string()
      .trim()
      .regex(/^(\d{9,18})?$/, "Account number must be 9 to 18 digits")
      .optional(),
    bankIfscCode: z.union([ifscSchema, z.literal("")]).optional(),
    bankName: z.string().trim().max(100).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update vendor registration",
  })
  .superRefine((data, ctx) => validateRegistrationTypeFields(data, ctx, true));

export const vendorIdParamSchema = z.object({
  vendorId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid vendor ID"),
});

export const vendorListQuerySchema = z.object({
  approvalStatus: z
    .enum(["pending", "approved", "rejected", "suspended"])
    .optional(),
  registrationType: z.enum(["individual", "company"]).optional(),
  city: z.string().trim().max(80).optional(),
  search: z.string().trim().max(80).optional(),
});

export const verifyVendorSchema = z
  .object({
    approvalStatus: z.enum(["approved", "rejected", "suspended"]),
    rejectionReason: z.string().trim().max(300).optional().default(""),
  })
  .refine(
    (data) =>
      data.approvalStatus === "approved" ||
      (data.rejectionReason && data.rejectionReason.length >= 5),
    {
      message: "Rejection or suspension reason must be at least 5 characters",
      path: ["rejectionReason"],
    }
  );

import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const adminDashboardQuerySchema = z.object({
  months: z.coerce.number().int().min(3).max(24).optional().default(6),
});

export const adminUserIdParamSchema = z.object({
  userId: z.string().regex(objectIdRegex, "Invalid user ID"),
});

export const adminUserListQuerySchema = z.object({
  role: z
    .enum(["all", "customer", "vendor", "admin"])
    .optional()
    .default("all"),
  status: z
    .enum(["all", "active", "blocked", "verified", "unverified"])
    .optional()
    .default("all"),
  search: z.string().trim().max(80).optional().default(""),
});

export const adminBlockUserSchema = z
  .object({
    isBlocked: z.boolean(),
    reason: z.string().trim().max(300).optional().default(""),
  })
  .refine(
    (data) => !data.isBlocked || (data.reason && data.reason.trim().length >= 5),
    {
      message: "Blocking reason must be at least 5 characters",
      path: ["reason"],
    }
  );

export const adminBookingIdParamSchema = z.object({
  bookingId: z.string().regex(objectIdRegex, "Invalid booking ID"),
});

export const adminBookingListQuerySchema = z.object({
  status: z
    .enum([
      "all",
      "pending_payment",
      "confirmed",
      "ongoing",
      "completed",
      "cancelled",
    ])
    .optional()
    .default("all"),
  paymentStatus: z
    .enum(["all", "pending", "paid", "refunded", "partial_refund"])
    .optional()
    .default("all"),
  rentalMode: z
    .enum(["all", "self_drive", "with_driver"])
    .optional()
    .default("all"),
  city: z.string().trim().max(80).optional().default("all"),
  search: z.string().trim().max(80).optional().default(""),
});

export const adminCancelBookingSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Cancellation reason must be at least 5 characters")
    .max(300),
  refundType: z.enum(["full", "policy"]).optional().default("full"),
});

export const adminCompleteBookingSchema = z.object({
  extraChargesDeducted: z.coerce.number().min(0).optional().default(0),
  notes: z.string().trim().max(300).optional().default(""),
});

export const adminRefundIdParamSchema = z.object({
  refundId: z.string().regex(objectIdRegex, "Invalid refund ID"),
});

export const adminRefundListQuerySchema = z.object({
  status: z
    .enum(["all", "requested", "approved", "processing", "processed", "rejected", "failed"])
    .optional()
    .default("all"),
  gateway: z.enum(["all", "razorpay", "sandbox"]).optional().default("all"),
  search: z.string().trim().max(80).optional().default(""),
});

export const adminCreateRefundSchema = z.object({
  bookingId: z.string().regex(objectIdRegex, "Invalid booking ID"),
  amount: z.coerce.number().min(0).optional(),
  rentalRefundAmount: z.coerce.number().min(0).optional(),
  depositRefundAmount: z.coerce.number().min(0).optional(),
  deductionAmount: z.coerce.number().min(0).optional(),
  reason: z
    .string()
    .trim()
    .min(5, "Refund reason must be at least 5 characters")
    .max(300),
  adminNotes: z.string().trim().max(300).optional().default(""),
  initialStatus: z
    .enum(["requested", "approved", "processed"])
    .optional()
    .default("approved"),
  gatewayRefundId: z.string().trim().max(120).optional().default(""),
});

export const adminApproveRefundSchema = z.object({
  amount: z.coerce.number().min(0).optional(),
  rentalRefundAmount: z.coerce.number().min(0).optional(),
  depositRefundAmount: z.coerce.number().min(0).optional(),
  deductionAmount: z.coerce.number().min(0).optional(),
  adminNotes: z.string().trim().max(300).optional().default(""),
});

export const adminProcessRefundSchema = z.object({
  mode: z.enum(["auto", "manual"]).optional().default("auto"),
  gatewayRefundId: z.string().trim().max(120).optional().default(""),
  adminNotes: z.string().trim().max(300).optional().default(""),
  markProcessed: z.boolean().optional().default(true),
});

export const adminRejectRefundSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Rejection or failure reason must be at least 5 characters")
    .max(300),
  markAsFailed: z.boolean().optional().default(false),
  adminNotes: z.string().trim().max(300).optional().default(""),
});

export const adminUpdateCommissionSchema = z.object({
  vendorCommissionPercent: z.coerce.number().min(0).max(50),
  platformFee: z.coerce.number().min(0).max(10000),
  taxLabel: z.string().trim().min(1).max(20).optional().default("GST"),
  taxPercent: z.coerce.number().min(0).max(50),
  differentDropoffFee: z.coerce.number().min(0).max(50000),
  minimumPayoutAmount: z.coerce.number().min(0).max(100000),
  payoutSettlementDays: z.coerce.number().int().min(1).max(60),
  note: z.string().trim().max(250).optional().default(""),
});

export const adminCategoryCommissionSchema = z.object({
  category: z.string().trim().min(2).max(60),
  commissionPercent: z.coerce.number().min(0).max(50),
});

export const adminVendorCommissionSchema = z.object({
  vendorId: z.string().regex(objectIdRegex, "Invalid vendor ID"),
  commissionPercent: z.coerce.number().min(0).max(50),
  note: z.string().trim().max(200).optional().default(""),
});

export const adminCategoryParamSchema = z.object({
  category: z.string().trim().min(1).max(60),
});

export const adminVendorParamSchema = z.object({
  vendorId: z.string().regex(objectIdRegex, "Invalid vendor ID"),
});

export const adminPayoutIdParamSchema = z.object({
  payoutId: z.string().regex(objectIdRegex, "Invalid payout ID"),
});

export const adminPayoutListQuerySchema = z.object({
  status: z
    .enum(["all", "requested", "processing", "settled", "failed", "cancelled"])
    .optional()
    .default("all"),
  method: z.string().trim().max(20).optional().default("all"),
  search: z.string().trim().max(80).optional().default(""),
});

export const adminCreatePayoutSchema = z.object({
  vendorId: z.string().regex(objectIdRegex, "Invalid vendor ID"),
  amount: z.coerce.number().positive("Payout amount must be greater than zero"),
  transferMethod: z.string().trim().min(2).max(20).optional().default("IMPS"),
  initialStatus: z
    .enum(["requested", "processing", "settled"])
    .optional()
    .default("processing"),
  utrReference: z.string().trim().max(80).optional().default(""),
  notes: z.string().trim().max(300).optional().default(""),
});

export const adminProcessPayoutSchema = z
  .object({
    status: z.enum(["processing", "settled", "failed"]),
    utrReference: z.string().trim().max(80).optional().default(""),
    failureReason: z.string().trim().max(300).optional().default(""),
    notes: z.string().trim().max(300).optional().default(""),
  })
  .refine(
    (data) =>
      data.status !== "failed" ||
      (data.failureReason && data.failureReason.trim().length >= 5),
    {
      message: "Failure reason must be at least 5 characters when marking failed",
      path: ["failureReason"],
    }
  );

export const adminCouponIdParamSchema = z.object({
  couponId: z.string().regex(objectIdRegex, "Invalid coupon ID"),
});

export const adminCouponListQuerySchema = z.object({
  status: z
    .enum(["all", "active", "inactive", "expired", "scheduled"])
    .optional()
    .default("all"),
  discountType: z.enum(["all", "percentage", "flat"]).optional().default("all"),
  search: z.string().trim().max(80).optional().default(""),
});

const baseCouponBodySchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, "Coupon code must be at least 3 characters")
    .max(30)
    .regex(/^[A-Z0-9_-]+$/, "Code may only contain letters, numbers, - and _"),
  campaignName: z.string().trim().max(100).optional().default(""),
  badge: z.string().trim().min(2, "Offer badge is required").max(40),
  title: z.string().trim().min(3, "Offer title is required").max(120),
  description: z.string().trim().min(5, "Offer description is required").max(400),
  validTill: z.string().trim().max(60).optional().default(""),
  theme: z.enum(["blue", "emerald", "amber"]).optional().default("blue"),
  discountType: z.enum(["percentage", "flat"]),
  discountValue: z.coerce.number().positive("Discount value must be greater than zero"),
  minOrderAmount: z.coerce.number().min(0).optional().default(0),
  maxDiscountAmount: z.coerce.number().min(0).optional().default(0),
  usageLimit: z.coerce.number().int().min(0).optional().default(0),
  showOnHome: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
  startsAt: z.string().trim().optional().nullable().default(null),
  expiresAt: z.string().trim().optional().nullable().default(null),
});

export const adminCreateCouponSchema = baseCouponBodySchema.refine(
  (data) => data.discountType !== "percentage" || data.discountValue <= 90,
  {
    message: "Percentage discount cannot exceed 90%",
    path: ["discountValue"],
  }
);

export const adminUpdateCouponSchema = baseCouponBodySchema.partial().refine(
  (data) =>
    data.discountType !== "percentage" ||
    data.discountValue === undefined ||
    data.discountValue <= 90,
  {
    message: "Percentage discount cannot exceed 90%",
    path: ["discountValue"],
  }
);

export const adminToggleCouponStatusSchema = z.object({
  isActive: z.boolean(),
});

export const adminReviewIdParamSchema = z.object({
  reviewId: z.string().regex(objectIdRegex, "Invalid review ID"),
});

export const adminReviewListQuerySchema = z.object({
  status: z.enum(["all", "published", "hidden"]).optional().default("all"),
  reported: z.enum(["all", "reported", "clean"]).optional().default("all"),
  rating: z
    .enum(["all", "5", "4", "3", "2", "1", "low"])
    .optional()
    .default("all"),
  search: z.string().trim().max(80).optional().default(""),
});

export const adminModerateReviewSchema = z.object({
  action: z.enum(["hide", "dismiss_report", "restore"]),
  moderationNotes: z.string().trim().max(300).optional().default(""),
});

export const adminCityIdParamSchema = z.object({
  cityId: z.string().regex(objectIdRegex, "Invalid city ID"),
});

export const adminLocationListQuerySchema = z.object({
  status: z.enum(["all", "active", "inactive", "popular"]).optional().default("all"),
  search: z.string().trim().max(80).optional().default(""),
});

export const adminCreateCitySchema = z.object({
  name: z.string().trim().min(2, "City name is required").max(80),
  state: z.string().trim().max(80).optional().default(""),
  country: z.string().trim().max(80).optional().default("India"),
  isPopular: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
  pickupPoints: z.array(z.string().trim().min(2).max(120)).optional().default([]),
});

export const adminUpdateCitySchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  state: z.string().trim().max(80).optional(),
  country: z.string().trim().max(80).optional(),
  isPopular: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  pickupPoints: z.array(z.string().trim().min(2).max(120)).optional(),
});

export const adminUpdatePickupPointsSchema = z.object({
  pickupPoints: z.array(z.string().trim().min(2).max(120)),
});

export const adminDriverIdParamSchema = z.object({
  driverId: z.string().regex(objectIdRegex, "Invalid driver ID"),
});

export const adminDriverListQuerySchema = z.object({
  verificationStatus: z
    .enum(["all", "pending", "approved", "rejected"])
    .optional()
    .default("all"),
  activeState: z.enum(["all", "active", "inactive"]).optional().default("all"),
  licenseState: z.enum(["all", "valid", "expired"]).optional().default("all"),
  search: z.string().trim().max(80).optional().default(""),
});

export const adminVerifyDriverSchema = z
  .object({
    status: z.enum(["approved", "rejected"]),
    rejectionReason: z.string().trim().max(300).optional().default(""),
  })
  .refine(
    (data) =>
      data.status !== "rejected" ||
      (data.rejectionReason && data.rejectionReason.trim().length >= 5),
    {
      message: "Rejection reason must be at least 5 characters",
      path: ["rejectionReason"],
    }
  );

export const adminToggleDriverStatusSchema = z.object({
  isActive: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  reason: z.string().trim().max(300).optional().default(""),
});

const optionalDateSchema = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v),
    "Date must use YYYY-MM-DD format"
  )
  .optional()
  .default("");

export const adminReportsQuerySchema = z.object({
  months: z.coerce.number().int().min(3).max(24).optional().default(12),
  dateFrom: optionalDateSchema,
  dateTo: optionalDateSchema,
  city: z.string().trim().max(80).optional().default("all"),
  category: z.string().trim().max(60).optional().default("all"),
  vendorId: z.string().trim().max(40).optional().default("all"),
  rentalMode: z
    .enum(["all", "self_drive", "with_driver"])
    .optional()
    .default("all"),
  status: z
    .enum([
      "all",
      "pending_payment",
      "confirmed",
      "ongoing",
      "completed",
      "cancelled",
    ])
    .optional()
    .default("all"),
});

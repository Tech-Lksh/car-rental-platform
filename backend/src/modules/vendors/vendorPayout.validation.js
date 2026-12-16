import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const ifscSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid 11-character IFSC code");

export const payoutIdParamSchema = z.object({
  payoutId: z.string().regex(objectIdRegex, "Invalid payout ID"),
});

export const payoutListQuerySchema = z.object({
  status: z
    .enum(["all", "requested", "processing", "settled", "failed", "cancelled"])
    .optional()
    .default("all"),
});

export const updateBankAccountSchema = z
  .object({
    bankAccountHolderName: z
      .string()
      .trim()
      .min(2, "Account holder name is required")
      .max(120),
    bankName: z.string().trim().min(2, "Bank name is required").max(100),
    bankAccountNumber: z
      .string()
      .trim()
      .regex(/^(\d{9,18})?$/, "Account number must be 9 to 18 digits")
      .optional()
      .default(""),
    confirmBankAccountNumber: z
      .string()
      .trim()
      .regex(/^(\d{9,18})?$/, "Confirm account number must be 9 to 18 digits")
      .optional()
      .default(""),
    bankIfscCode: ifscSchema,
  })
  .refine(
    (data) =>
      !data.confirmBankAccountNumber ||
      data.bankAccountNumber === data.confirmBankAccountNumber,
    {
      message: "Bank account numbers do not match",
      path: ["confirmBankAccountNumber"],
    }
  );

export const requestPayoutSchema = z.object({
  amount: z.coerce.number().positive("Payout amount must be greater than zero"),
  transferMethod: z.string().trim().min(2, "Transfer method is required").max(20),
  notes: z.string().trim().max(300).optional().default(""),
});

export const processPayoutAdminSchema = z.object({
  status: z.enum(["processing", "settled", "failed"]),
  utrReference: z.string().trim().max(80).optional().default(""),
  failureReason: z.string().trim().max(300).optional().default(""),
});

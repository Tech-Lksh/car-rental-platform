import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const earningsQuerySchema = z.object({
  period: z
    .enum(["all", "this_month", "last_30_days", "last_90_days", "this_year"])
    .optional()
    .default("all"),
  settlement: z
    .enum(["all", "settled", "escrow", "cancelled_retained"])
    .optional()
    .default("all"),
  vehicleId: z
    .union([z.string().regex(objectIdRegex, "Invalid vehicle ID"), z.literal(""), z.literal("all")])
    .optional()
    .default("all"),
});

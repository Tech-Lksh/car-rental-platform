import { z } from "zod";

export const updateVehiclePricingSchema = z.object({
  dailyPrice: z.coerce
    .number()
    .min(100, "Daily price must be at least 100"),
  weekendDailyPrice: z.coerce
    .number()
    .min(0, "Weekend daily price cannot be negative")
    .default(0),
  weeklyDailyPrice: z.coerce
    .number()
    .min(0, "Weekly daily price cannot be negative")
    .default(0),
  withDriverDailyAddon: z.coerce.number().min(0).default(0),
  differentDropoffFee: z.coerce.number().min(0).default(0),
  securityDeposit: z.coerce.number().min(0).default(0),
  extraKmCharge: z.coerce.number().min(0).default(0),
  lateReturnPenaltyPerHour: z.coerce.number().min(0).default(0),
});

export const bulkPricingUpdateSchema = z.object({
  vehicleIds: z
    .array(z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid vehicle ID"))
    .min(1, "Select at least one car"),
  targetField: z.enum(["dailyPrice", "weekendDailyPrice", "weeklyDailyPrice"]),
  percentChange: z.coerce
    .number()
    .min(-50, "Discount cannot exceed 50%")
    .max(200, "Increase cannot exceed 200%")
    .refine((val) => val !== 0, "Percentage change cannot be zero"),
});

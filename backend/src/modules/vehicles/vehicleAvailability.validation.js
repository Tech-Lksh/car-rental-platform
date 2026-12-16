import { z } from "zod";

const dateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format");

export const availabilityQuerySchema = z.object({
  month: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, "Month must use YYYY-MM format")
    .optional(),
});

export const blockDatesSchema = z
  .object({
    startDate: dateSchema,
    endDate: dateSchema,
    status: z.enum(["blocked", "maintenance"]).default("blocked"),
    reason: z.string().trim().max(200).optional().default(""),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export const availabilityBlockParamSchema = z.object({
  vehicleId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid vehicle ID"),
  blockId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid availability block ID"),
});

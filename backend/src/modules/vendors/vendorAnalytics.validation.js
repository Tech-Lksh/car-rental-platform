import { z } from "zod";

export const analyticsQuerySchema = z.object({
  months: z.coerce.number().int().min(3).max(24).optional().default(12),
  city: z.string().trim().max(80).optional().default("all"),
  category: z.string().trim().max(80).optional().default("all"),
  rentalMode: z
    .enum(["all", "self_drive", "with_driver"])
    .optional()
    .default("all"),
});

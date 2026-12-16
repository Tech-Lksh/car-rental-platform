import { z } from "zod";

const phoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Please provide a valid 10-digit Indian mobile number");

const optionalPhoneSchema = z
  .union([phoneSchema, z.literal("")])
  .optional()
  .default("");

export const pickupQuerySchema = z.object({
  focus: z
    .enum(["all", "pickups", "returns", "completed"])
    .optional()
    .default("all"),
});

export const updatePickupCoordinationSchema = z.object({
  pickupStage: z
    .enum([
      "pending_coordination",
      "coordinator_assigned",
      "ready_for_pickup",
      "return_scheduled",
    ])
    .optional(),
  pickupCoordinatorName: z.string().trim().max(100).optional().default(""),
  pickupCoordinatorPhone: optionalPhoneSchema,
  pickupInstructions: z.string().trim().max(400).optional().default(""),
  returnCoordinatorName: z.string().trim().max(100).optional().default(""),
  returnCoordinatorPhone: optionalPhoneSchema,
  returnInstructions: z.string().trim().max(400).optional().default(""),
  generateHandoverOtp: z.boolean().optional().default(false),
});

export const recordHandoverSchema = z.object({
  handoverOtp: z.string().trim().max(10).optional().default(""),
  odometerStartKm: z.coerce.number().min(0, "Odometer cannot be negative"),
  fuelLevelStart: z
    .string()
    .trim()
    .min(2, "Starting fuel level is required")
    .max(40),
  pickupInspectionNotes: z.string().trim().max(400).optional().default(""),
});

export const recordReturnSchema = z.object({
  odometerEndKm: z.coerce.number().min(0, "Odometer cannot be negative"),
  fuelLevelEnd: z
    .string()
    .trim()
    .min(2, "Return fuel level is required")
    .max(40),
  returnInspectionNotes: z.string().trim().max(400).optional().default(""),
  damageReported: z.boolean().optional().default(false),
  lateHours: z.coerce.number().min(0).max(500).optional().default(0),
  extraChargesDeducted: z.coerce.number().min(0).optional().default(0),
});

import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const dateSchema = z
  .string()
  .trim()
  .regex(dateRegex, "Date must use YYYY-MM-DD format");

const optionalDateSchema = z
  .union([dateSchema, z.literal("")])
  .optional()
  .default("");

const optionalPhoneSchema = z
  .union([
    z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, "Workshop phone must be a valid 10-digit Indian mobile number"),
    z.literal(""),
  ])
  .optional()
  .default("");

export const maintenanceIdParamSchema = z.object({
  maintenanceId: z.string().regex(objectIdRegex, "Invalid maintenance record ID"),
});

export const maintenanceListQuerySchema = z.object({
  status: z
    .enum(["all", "scheduled", "in_progress", "completed", "cancelled"])
    .optional()
    .default("all"),
  priority: z
    .enum(["all", "low", "medium", "high", "critical"])
    .optional()
    .default("all"),
  vehicleId: z
    .union([z.string().regex(objectIdRegex, "Invalid vehicle ID"), z.literal(""), z.literal("all")])
    .optional()
    .default("all"),
});

export const createMaintenanceSchema = z
  .object({
    vehicleId: z.string().regex(objectIdRegex, "Please select a valid vehicle"),
    serviceTitle: z
      .string()
      .trim()
      .min(2, "Service title must be at least 2 characters")
      .max(140),
    maintenanceType: z.string().trim().min(2, "Maintenance type is required").max(100),
    priority: z.enum(["low", "medium", "high", "critical"]).optional().default("medium"),
    status: z.enum(["scheduled", "in_progress"]).optional().default("scheduled"),
    scheduledDate: dateSchema,
    expectedEndDate: dateSchema,
    odometerKm: z.coerce.number().min(0, "Odometer cannot be negative").optional().default(0),
    nextServiceDueKm: z.coerce.number().min(0).optional().default(0),
    nextServiceDueDate: optionalDateSchema,
    estimatedCost: z.coerce.number().min(0).optional().default(0),
    actualCost: z.coerce.number().min(0).optional().default(0),
    blockVehicleDates: z.boolean().optional().default(true),
    workshopName: z.string().trim().max(120).optional().default(""),
    workshopContactPhone: optionalPhoneSchema,
    invoiceReference: z.string().trim().max(80).optional().default(""),
    notes: z.string().trim().max(600).optional().default(""),
    partsReplaced: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
  })
  .refine((data) => data.expectedEndDate >= data.scheduledDate, {
    message: "Expected end date must be on or after scheduled start date",
    path: ["expectedEndDate"],
  });

export const updateMaintenanceSchema = z
  .object({
    serviceTitle: z.string().trim().min(2).max(140).optional(),
    maintenanceType: z.string().trim().min(2).max(100).optional(),
    priority: z.enum(["low", "medium", "high", "critical"]).optional(),
    scheduledDate: dateSchema.optional(),
    expectedEndDate: dateSchema.optional(),
    odometerKm: z.coerce.number().min(0).optional(),
    nextServiceDueKm: z.coerce.number().min(0).optional(),
    nextServiceDueDate: optionalDateSchema,
    estimatedCost: z.coerce.number().min(0).optional(),
    actualCost: z.coerce.number().min(0).optional(),
    blockVehicleDates: z.boolean().optional(),
    workshopName: z.string().trim().max(120).optional(),
    workshopContactPhone: optionalPhoneSchema,
    invoiceReference: z.string().trim().max(80).optional(),
    notes: z.string().trim().max(600).optional(),
    partsReplaced: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  })
  .refine(
    (data) =>
      !data.scheduledDate ||
      !data.expectedEndDate ||
      data.expectedEndDate >= data.scheduledDate,
    {
      message: "Expected end date must be on or after scheduled start date",
      path: ["expectedEndDate"],
    }
  );

export const updateMaintenanceStatusSchema = z.object({
  status: z.enum(["scheduled", "in_progress", "completed", "cancelled"]),
  completedDate: optionalDateSchema,
  actualCost: z.coerce.number().min(0).optional(),
  odometerKm: z.coerce.number().min(0).optional(),
  nextServiceDueKm: z.coerce.number().min(0).optional(),
  nextServiceDueDate: optionalDateSchema,
  invoiceReference: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(600).optional(),
  partsReplaced: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
});

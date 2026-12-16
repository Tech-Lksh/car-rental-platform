import express from "express";
import { z } from "zod";
import { authorizeRoles, protect } from "../../middleware/auth.js";
import { validateRequest } from "../../middleware/validate.js";
import * as catalogController from "./catalog.controller.js";

const router = express.Router();

const cityQuerySchema = z.object({
  includeInactive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  popularOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

const createCitySchema = z.object({
  name: z.string().trim().min(2, "City name is required").max(80),
  state: z.string().trim().max(80).optional().default(""),
  country: z.string().trim().max(80).optional().default("India"),
  isPopular: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
});

const updateCitySchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    state: z.string().trim().max(80).optional(),
    country: z.string().trim().max(80).optional(),
    isPopular: z.boolean().optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.coerce.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

const cityIdParamSchema = z.object({
  cityId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid city ID"),
});

const categoryQuerySchema = z.object({
  includeInactive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

const createCategorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required").max(60),
  description: z.string().trim().max(240).optional().default(""),
  iconKey: z.string().trim().max(40).optional().default("car"),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
});

const updateCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(60).optional(),
    description: z.string().trim().max(240).optional(),
    iconKey: z.string().trim().max(40).optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.coerce.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

const categoryIdParamSchema = z.object({
  categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid category ID"),
});

const dateString = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^\d{4}-\d{2}-\d{2}$/.test(val),
    "Date must use YYYY-MM-DD format"
  )
  .optional();

const optionalNumber = z
  .union([z.coerce.number().min(0), z.literal("")])
  .optional()
  .transform((val) => (val === "" || val === undefined ? undefined : val));

const searchQuerySchema = z.object({
  city: z.string().trim().max(80).optional(),
  category: z.string().trim().max(200).optional(),
  brand: z.string().trim().max(200).optional(),
  fuel: z.string().trim().max(120).optional(),
  transmission: z.string().trim().max(120).optional(),
  minPrice: optionalNumber,
  maxPrice: optionalNumber,
  sortBy: z
    .enum(["rating", "price_asc", "price_desc", "newest", ""])
    .optional()
    .transform((val) => (val === "" || !val ? "rating" : val)),
  rentalMode: z
    .enum(["self_drive", "with_driver", ""])
    .optional()
    .transform((val) => (val === "" ? undefined : val)),
  pickupLocation: z.string().trim().max(120).optional(),
  dropoffLocation: z.string().trim().max(120).optional(),
  pickupDate: dateString,
  returnDate: dateString,
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(9),
});

router.get("/home", catalogController.getHomeCatalog);
router.get(
  "/cities",
  validateRequest({ query: cityQuerySchema }),
  catalogController.getCities
);
router.post(
  "/cities",
  protect,
  authorizeRoles("admin"),
  validateRequest({ body: createCitySchema }),
  catalogController.createCity
);
router.patch(
  "/cities/:cityId",
  protect,
  authorizeRoles("admin"),
  validateRequest({ params: cityIdParamSchema, body: updateCitySchema }),
  catalogController.updateCity
);
router.get(
  "/categories",
  validateRequest({ query: categoryQuerySchema }),
  catalogController.getCategories
);
router.post(
  "/categories",
  protect,
  authorizeRoles("admin"),
  validateRequest({ body: createCategorySchema }),
  catalogController.createCategory
);
router.patch(
  "/categories/:categoryId",
  protect,
  authorizeRoles("admin"),
  validateRequest({ params: categoryIdParamSchema, body: updateCategorySchema }),
  catalogController.updateCategory
);
router.delete(
  "/categories/:categoryId",
  protect,
  authorizeRoles("admin"),
  validateRequest({ params: categoryIdParamSchema }),
  catalogController.deleteCategory
);
router.get("/locations", catalogController.getLocations);
router.get(
  "/vehicles",
  validateRequest({ query: searchQuerySchema }),
  catalogController.searchVehicles
);

router.get(
  "/vehicles/:vehicleId",
  validateRequest({
    params: z.object({
      vehicleId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid vehicle ID"),
    }),
    query: z.object({
      pickupDate: dateString,
      returnDate: dateString,
    }),
  }),
  catalogController.getVehicleDetails
);

export default router;

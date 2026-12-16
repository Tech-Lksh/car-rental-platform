import express from "express";
import { z } from "zod";
import { protect } from "../../middleware/auth.js";
import { validateRequest } from "../../middleware/validate.js";
import * as userController from "./user.controller.js";
import { updateProfileSchema, uploadPhotoSchema } from "./user.validation.js";

const router = express.Router();

const vehicleParamSchema = z.object({
  vehicleId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid vehicle ID"),
});

router.use(protect);

router.get("/profile", userController.getProfile);

router.put(
  "/profile",
  validateRequest({ body: updateProfileSchema }),
  userController.updateProfile
);

router.post(
  "/profile/photo",
  validateRequest({ body: uploadPhotoSchema }),
  userController.uploadProfilePhoto
);

router.delete("/profile/photo", userController.removeProfilePhoto);

router.get("/wishlist", userController.getWishlist);

router.post(
  "/wishlist/:vehicleId/toggle",
  validateRequest({ params: vehicleParamSchema }),
  userController.toggleWishlistItem
);

router.delete(
  "/wishlist/:vehicleId",
  validateRequest({ params: vehicleParamSchema }),
  userController.removeWishlistItem
);

export default router;

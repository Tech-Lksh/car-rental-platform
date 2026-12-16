import express from "express";
import { z } from "zod";
import { protect } from "../../middleware/auth.js";
import { validateRequest } from "../../middleware/validate.js";
import * as notificationController from "./notification.controller.js";

const router = express.Router();

router.use(protect);

router.get(
  "/my",
  validateRequest({
    query: z.object({
      category: z
        .enum(["all", "booking", "payment", "pickup_reminder", "refund", "kyc", "support"])
        .optional()
        .default("all"),
    }),
  }),
  notificationController.getMyNotifications
);

router.patch("/read-all", notificationController.markAllAsRead);

router.patch(
  "/:notificationId/read",
  validateRequest({
    params: z.object({
      notificationId: z
        .string()
        .regex(/^[0-9a-fA-F]{24}$/, "Invalid notification ID"),
    }),
  }),
  notificationController.markAsRead
);

export default router;

import express from "express";
import { z } from "zod";
import { protect } from "../../middleware/auth.js";
import { validateRequest } from "../../middleware/validate.js";
import * as bookingController from "./booking.controller.js";
import {
  bookingIdParamSchema,
  bookingPayloadSchema,
  cancelBookingSchema,
} from "./booking.validation.js";

const router = express.Router();

router.use(protect);

router.post(
  "/quote",
  validateRequest({ body: bookingPayloadSchema }),
  bookingController.getQuote
);

router.post(
  "/",
  validateRequest({ body: bookingPayloadSchema }),
  bookingController.createBooking
);

router.get(
  "/my",
  validateRequest({
    query: z.object({
      bucket: z
        .enum(["all", "upcoming", "ongoing", "completed", "cancelled"])
        .optional()
        .default("all"),
    }),
  }),
  bookingController.listMyBookings
);

router.get(
  "/:bookingId",
  validateRequest({ params: bookingIdParamSchema }),
  bookingController.getBooking
);

router.get(
  "/:bookingId/cancellation-preview",
  validateRequest({ params: bookingIdParamSchema }),
  bookingController.getCancellationPreview
);

router.post(
  "/:bookingId/cancel",
  validateRequest({
    params: bookingIdParamSchema,
    body: cancelBookingSchema,
  }),
  bookingController.cancelBooking
);

export default router;

import express from "express";
import { authorizeRoles, protect } from "../../middleware/auth.js";
import { validateRequest } from "../../middleware/validate.js";
import * as reviewController from "./review.controller.js";
import {
  createReviewSchema,
  moderateReviewSchema,
  reportReviewSchema,
  reviewParamSchema,
  vehicleParamSchema,
} from "./review.validation.js";

const router = express.Router();

router.get(
  "/vehicle/:vehicleId",
  validateRequest({ params: vehicleParamSchema }),
  reviewController.getVehicleReviews
);

router.use(protect);

router.get("/my", reviewController.getMyReviews);

router.post(
  "/",
  validateRequest({ body: createReviewSchema }),
  reviewController.createReview
);

router.post(
  "/:reviewId/report",
  validateRequest({
    params: reviewParamSchema,
    body: reportReviewSchema,
  }),
  reviewController.reportReview
);

router.patch(
  "/admin/:reviewId/moderate",
  authorizeRoles("admin"),
  validateRequest({
    params: reviewParamSchema,
    body: moderateReviewSchema,
  }),
  reviewController.moderateReview
);

export default router;

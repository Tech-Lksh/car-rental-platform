import express from "express";
import { z } from "zod";
import { authorizeRoles, protect } from "../../middleware/auth.js";
import { validateRequest } from "../../middleware/validate.js";
import * as kycController from "./kyc.controller.js";
import { reviewKycSchema, submitKycSchema } from "./kyc.validation.js";

const router = express.Router();

router.use(protect);

router.get("/me", kycController.getMyKyc);

router.put(
  "/submit",
  validateRequest({ body: submitKycSchema }),
  kycController.submitMyKyc
);

router.get(
  "/admin/submissions",
  authorizeRoles("admin"),
  validateRequest({
    query: z.object({
      status: z.enum(["pending", "approved", "rejected"]).optional(),
    }),
  }),
  kycController.listSubmissions
);

router.patch(
  "/admin/:kycId/review",
  authorizeRoles("admin"),
  validateRequest({
    params: z.object({
      kycId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid KYC ID"),
    }),
    body: reviewKycSchema,
  }),
  kycController.reviewSubmission
);

export default router;

import express from "express";
import { authorizeRoles, protect } from "../../middleware/auth.js";
import { validateRequest } from "../../middleware/validate.js";
import * as paymentController from "./payment.controller.js";
import {
  bookingParamSchema,
  createOrderSchema,
  recordFailureSchema,
  refundParamSchema,
  updateRefundStatusSchema,
  verifyPaymentSchema,
} from "./payment.validation.js";

const router = express.Router();

router.use(protect);

router.post(
  "/create-order",
  validateRequest({ body: createOrderSchema }),
  paymentController.createOrder
);

router.post(
  "/verify",
  validateRequest({ body: verifyPaymentSchema }),
  paymentController.verifyPayment
);

router.post(
  "/failure",
  validateRequest({ body: recordFailureSchema }),
  paymentController.recordFailure
);

router.get(
  "/booking/:bookingId",
  validateRequest({ params: bookingParamSchema }),
  paymentController.listBookingPayments
);

router.get("/refunds/my", paymentController.listMyRefunds);

router.get(
  "/refunds/booking/:bookingId",
  validateRequest({ params: bookingParamSchema }),
  paymentController.getBookingRefund
);

router.patch(
  "/refunds/admin/:refundId",
  authorizeRoles("admin"),
  validateRequest({
    params: refundParamSchema,
    body: updateRefundStatusSchema,
  }),
  paymentController.adminUpdateRefundStatus
);

export default router;

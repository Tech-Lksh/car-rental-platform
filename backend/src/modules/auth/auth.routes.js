import express from "express";
import { authRateLimiter } from "../../middleware/rateLimiter.js";
import { validateRequest } from "../../middleware/validate.js";
import * as authController from "./auth.controller.js";
import {
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  sendOtpSchema,
  verifyOtpSchema,
} from "./auth.validation.js";

const router = express.Router();

router.post(
  "/register",
  authRateLimiter,
  validateRequest({ body: registerSchema }),
  authController.register
);

router.post(
  "/login",
  authRateLimiter,
  validateRequest({ body: loginSchema }),
  authController.login
);

router.post(
  "/send-otp",
  authRateLimiter,
  validateRequest({ body: sendOtpSchema }),
  authController.sendOtp
);

router.post(
  "/verify-otp",
  authRateLimiter,
  validateRequest({ body: verifyOtpSchema }),
  authController.verifyOtp
);

router.post(
  "/reset-password",
  authRateLimiter,
  validateRequest({ body: resetPasswordSchema }),
  authController.resetPassword
);

router.post("/refresh", authController.refreshSession);
router.post("/logout", authController.logout);

export default router;

import { z } from "zod";

const phoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Please provide a valid 10-digit Indian mobile number");

const passwordSchema = z
  .string()
  .min(6, "Password must be at least 6 characters")
  .max(128, "Password is too long");

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name is too long"),
  email: z.string().trim().email("Please provide a valid email address"),
  phone: phoneSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Email or mobile number is required"),
  password: passwordSchema,
});

export const sendOtpSchema = z.object({
  identifier: z.string().trim().min(3, "Email or mobile number is required"),
  purpose: z.enum(["register", "login", "reset"]),
});

export const verifyOtpSchema = z.object({
  identifier: z.string().trim().min(3, "Email or mobile number is required"),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "OTP must be a 6-digit number"),
  purpose: z.enum(["register", "login", "reset"]),
});

export const resetPasswordSchema = z.object({
  identifier: z.string().trim().min(3, "Email or mobile number is required"),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "OTP must be a 6-digit number"),
  newPassword: passwordSchema,
});

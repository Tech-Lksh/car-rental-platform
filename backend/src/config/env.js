import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const hex64Regex = /^[0-9a-fA-F]{64}$/;

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_URL: z.string().url().optional(),
  VENDOR_URL: z.string().url().optional(),
  ADMIN_URL: z.string().url().optional(),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),
  ACCESS_TOKEN_EXPIRES: z.string().default("15m"),
  REFRESH_TOKEN_EXPIRES: z.string().default("7d"),
  DATA_ENCRYPTION_KEY: z
    .string()
    .regex(
      hex64Regex,
      "DATA_ENCRYPTION_KEY must be a 64-character hex string (32 bytes)"
    ),
  BLIND_INDEX_SECRET: z
    .string()
    .regex(
      hex64Regex,
      "BLIND_INDEX_SECRET must be a 64-character hex string (32 bytes)"
    ),
  REQUIRE_PAYLOAD_ENCRYPTION: z
    .enum(["true", "false"])
    .default("false")
    .transform((val) => val === "true"),
  RAZORPAY_KEY_ID: z.string().optional().default(""),
  RAZORPAY_KEY_SECRET: z.string().optional().default(""),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${details}`);
}

export const env = Object.freeze(parsed.data);
export const allowedOrigins = Object.freeze(
  [env.CLIENT_URL, env.VENDOR_URL, env.ADMIN_URL].filter(Boolean)
);

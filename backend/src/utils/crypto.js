import crypto from "node:crypto";
import { env } from "../config/env.js";

const ENCRYPTION_KEY = Buffer.from(env.DATA_ENCRYPTION_KEY, "hex");
const BLIND_INDEX_KEY = Buffer.from(env.BLIND_INDEX_SECRET, "hex");
const CIPHER_ALGO = "aes-256-gcm";
const PREFIX = "v1";

/**
 * Encrypts sensitive string data using AES-256-GCM with a random 96-bit IV.
 */
export function encryptField(plaintext) {
  if (plaintext === undefined || plaintext === null || plaintext === "") {
    return "";
  }
  const value = String(plaintext);
  if (value.startsWith(`${PREFIX}:`)) {
    return value;
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(CIPHER_ALGO, ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    PREFIX,
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

/**
 * Decrypts an AES-256-GCM encrypted field value produced by encryptField.
 */
export function decryptField(payload) {
  if (payload === undefined || payload === null || payload === "") {
    return "";
  }
  const value = String(payload);
  if (!value.startsWith(`${PREFIX}:`)) {
    return value;
  }

  const parts = value.split(":");
  if (parts.length !== 4) {
    throw new Error("Malformed encrypted field payload");
  }

  const [, ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const ciphertext = Buffer.from(dataB64, "base64");

  const decipher = crypto.createDecipheriv(CIPHER_ALGO, ENCRYPTION_KEY, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Deterministic HMAC-SHA256 blind index for querying encrypted fields safely.
 */
export function blindIndex(value) {
  if (!value) return "";
  const normalized = String(value).trim().toLowerCase();
  return crypto
    .createHmac("sha256", BLIND_INDEX_KEY)
    .update(normalized)
    .digest("hex");
}

export function generateNumericOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtp(otp, identifierHash, purpose) {
  return crypto
    .createHmac("sha256", BLIND_INDEX_KEY)
    .update(`${purpose}:${identifierHash}:${String(otp).trim()}`)
    .digest("hex");
}

export function verifyOtpHash(otp, identifierHash, purpose, expectedHash) {
  const candidate = Buffer.from(hashOtp(otp, identifierHash, purpose), "hex");
  const expected = Buffer.from(String(expectedHash), "hex");
  if (candidate.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(candidate, expected);
}

import crypto from "node:crypto";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

const SESSION_TTL_MS = 30 * 60 * 1000;
const MAX_SESSIONS = 10000;
const HKDF_INFO = Buffer.from("driveindia-e2e-v1", "utf8");
const sessionStore = new Map();

function pruneSessions() {
  const now = Date.now();
  for (const [id, entry] of sessionStore.entries()) {
    if (entry.expiresAt <= now) {
      sessionStore.delete(id);
    }
  }
  while (sessionStore.size >= MAX_SESSIONS) {
    const oldestKey = sessionStore.keys().next().value;
    if (!oldestKey) break;
    sessionStore.delete(oldestKey);
  }
}

function decryptWithSessionKey(key, ivB64, ciphertextB64) {
  const iv = Buffer.from(ivB64, "base64");
  const combined = Buffer.from(ciphertextB64, "base64");
  if (iv.length !== 12 || combined.length < 16) {
    throw new Error("Invalid encrypted transport frame");
  }

  const ciphertext = combined.subarray(0, combined.length - 16);
  const authTag = combined.subarray(combined.length - 16);

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(plain.toString("utf8"));
}

function encryptWithSessionKey(key, data) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encoded = Buffer.from(JSON.stringify(data), "utf8");
  const encrypted = Buffer.concat([cipher.update(encoded), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const combined = Buffer.concat([encrypted, authTag]);

  return {
    encrypted: true,
    iv: iv.toString("base64"),
    ciphertext: combined.toString("base64"),
  };
}

export function handleSecurityHandshake(req, res, next) {
  try {
    const { clientPublicKey } = req.body || {};
    if (typeof clientPublicKey !== "string" || !clientPublicKey) {
      return next(new AppError("clientPublicKey is required", 400, "INVALID_HANDSHAKE"));
    }

    const clientKeyBuf = Buffer.from(clientPublicKey, "base64");
    if (clientKeyBuf.length !== 65 || clientKeyBuf[0] !== 0x04) {
      return next(new AppError("Invalid ECDH P-256 public key", 400, "INVALID_HANDSHAKE"));
    }

    pruneSessions();

    const serverEcdh = crypto.createECDH("prime256v1");
    serverEcdh.generateKeys();

    const sharedSecret = serverEcdh.computeSecret(clientKeyBuf);
    const salt = crypto.randomBytes(16);
    const aesKey = Buffer.from(
      crypto.hkdfSync("sha256", sharedSecret, salt, HKDF_INFO, 32)
    );

    const sessionId = crypto.randomUUID();
    sessionStore.set(sessionId, {
      key: aesKey,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });

    return res.status(200).json({
      success: true,
      data: {
        sessionId,
        serverPublicKey: serverEcdh.getPublicKey().toString("base64"),
        salt: salt.toString("base64"),
        expiresInMs: SESSION_TTL_MS,
      },
    });
  } catch (error) {
    return next(new AppError("Key exchange failed", 400, "HANDSHAKE_FAILED"));
  }
}

export function transportEncryptionMiddleware(req, res, next) {
  const wantsEncrypted = req.headers["x-encrypted-payload"] === "1";

  if (!wantsEncrypted) {
    if (env.REQUIRE_PAYLOAD_ENCRYPTION) {
      return next(
        new AppError(
          "Encrypted transport session is required",
          400,
          "ENCRYPTION_REQUIRED"
        )
      );
    }
    return next();
  }

  const sessionId = req.headers["x-session-id"];
  const session = typeof sessionId === "string" ? sessionStore.get(sessionId) : null;

  if (!session || session.expiresAt <= Date.now()) {
    if (typeof sessionId === "string") {
      sessionStore.delete(sessionId);
    }
    return res.status(401).json({
      success: false,
      code: "SESSION_KEY_EXPIRED",
      message: "Transport encryption session expired. Please retry.",
    });
  }

  session.expiresAt = Date.now() + SESSION_TTL_MS;

  if (req.body && req.body.encrypted === true) {
    try {
      const { iv, ciphertext } = req.body;
      if (typeof iv !== "string" || typeof ciphertext !== "string") {
        return next(new AppError("Malformed encrypted payload", 400, "BAD_PAYLOAD"));
      }
      req.body = decryptWithSessionKey(session.key, iv, ciphertext);
    } catch {
      return next(
        new AppError("Failed to decrypt request payload", 400, "DECRYPT_FAILED")
      );
    }
  } else if (
    ["POST", "PUT", "PATCH"].includes(req.method) &&
    req.body &&
    Object.keys(req.body).length > 0
  ) {
    return next(
      new AppError("Unencrypted request body rejected", 400, "UNENCRYPTED_BODY")
    );
  }

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    const encryptedEnvelope = encryptWithSessionKey(session.key, body);
    return originalJson(encryptedEnvelope);
  };

  return next();
}

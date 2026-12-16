import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import {
  blindIndex,
  generateNumericOtp,
  hashOtp,
  verifyOtpHash,
} from "../../utils/crypto.js";
import User from "../users/user.model.js";
import OtpToken from "./otp.model.js";

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 12;

function signTokens(user) {
  const payload = {
    sub: user._id.toString(),
    role: user.role,
    tokenVersion: user.tokenVersion,
  };

  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    algorithm: "HS256",
    expiresIn: env.ACCESS_TOKEN_EXPIRES,
  });

  const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    algorithm: "HS256",
    expiresIn: env.REFRESH_TOKEN_EXPIRES,
  });

  return { accessToken, refreshToken };
}

async function findUserByIdentifier(identifier, includePassword = false) {
  const hash = blindIndex(identifier);
  const query = User.findOne({
    $or: [{ emailHash: hash }, { phoneHash: hash }],
  });
  if (includePassword) {
    query.select("+passwordHash");
  }
  return query;
}

export async function issueOtpForUser(user, purpose) {
  const safe = user.toSafeObject();
  const primaryHash = blindIndex(safe.email);
  const secondaryHash = blindIndex(safe.phone);

  await OtpToken.deleteMany({
    identifierHash: { $in: [primaryHash, secondaryHash] },
    purpose,
  });

  const otp = generateNumericOtp();
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await OtpToken.create({
    identifierHash: primaryHash,
    purpose,
    otpHash: hashOtp(otp, primaryHash, purpose),
    expiresAt,
  });

  if (env.NODE_ENV === "development") {
    console.info(
      `[DEV OTP] purpose=${purpose} user=${safe.email} otp=${otp}`
    );
  }
}

async function verifyStoredOtp(user, otp, purpose) {
  const safe = user.toSafeObject();
  const primaryHash = blindIndex(safe.email);

  const record = await OtpToken.findOne({
    identifierHash: primaryHash,
    purpose,
  });

  if (!record || record.expiresAt <= new Date()) {
    throw new AppError("OTP has expired or was not requested", 400, "OTP_EXPIRED");
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    await record.deleteOne();
    throw new AppError(
      "Too many invalid OTP attempts. Please request a new OTP.",
      429,
      "OTP_LOCKED"
    );
  }

  const matches = verifyOtpHash(otp, primaryHash, purpose, record.otpHash);
  if (!matches) {
    record.attempts += 1;
    await record.save();
    throw new AppError("Invalid OTP code", 400, "INVALID_OTP");
  }

  await record.deleteOne();
}

export async function registerCustomer(payload) {
  const emailHash = blindIndex(payload.email);
  const phoneHash = blindIndex(payload.phone);

  const existing = await User.findOne({
    $or: [{ emailHash }, { phoneHash }],
  });

  if (existing) {
    throw new AppError(
      "An account with this email or mobile number already exists",
      409,
      "DUPLICATE_ACCOUNT"
    );
  }

  const passwordHash = await bcrypt.hash(payload.password, BCRYPT_ROUNDS);
  const user = await User.create({
    fullName: payload.fullName,
    email: payload.email.toLowerCase(),
    emailHash,
    phone: payload.phone,
    phoneHash,
    passwordHash,
    role: "customer",
    verified: false,
  });

  await issueOtpForUser(user, "register");

  return {
    message: "Account created. Please verify the 6-digit OTP.",
    user: user.toSafeObject(),
  };
}

export async function loginCustomer({ identifier, password }) {
  const user = await findUserByIdentifier(identifier, true);
  if (!user) {
    throw new AppError("Invalid email/phone or password", 401, "INVALID_CREDENTIALS");
  }
  if (user.isBlocked) {
    throw new AppError("Your account has been suspended", 403, "ACCOUNT_BLOCKED");
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new AppError("Invalid email/phone or password", 401, "INVALID_CREDENTIALS");
  }

  const tokens = signTokens(user);
  return {
    ...tokens,
    user: user.toSafeObject(),
  };
}

export async function sendCustomerOtp({ identifier, purpose }) {
  const user = await findUserByIdentifier(identifier);
  if (!user) {
    throw new AppError("No account found with this email or mobile number", 404, "USER_NOT_FOUND");
  }
  if (user.isBlocked) {
    throw new AppError("Your account has been suspended", 403, "ACCOUNT_BLOCKED");
  }

  await issueOtpForUser(user, purpose);
  return {
    message: "6-digit OTP sent successfully.",
  };
}

export async function verifyCustomerOtp({ identifier, otp, purpose }) {
  const user = await findUserByIdentifier(identifier);
  if (!user) {
    throw new AppError("Account not found", 404, "USER_NOT_FOUND");
  }
  if (user.isBlocked) {
    throw new AppError("Your account has been suspended", 403, "ACCOUNT_BLOCKED");
  }

  await verifyStoredOtp(user, otp, purpose);

  if (!user.verified) {
    user.verified = true;
    await user.save();
  }

  const tokens = signTokens(user);
  return {
    ...tokens,
    user: user.toSafeObject(),
  };
}

export async function resetCustomerPassword({ identifier, otp, newPassword }) {
  const user = await findUserByIdentifier(identifier, true);
  if (!user) {
    throw new AppError("Account not found", 404, "USER_NOT_FOUND");
  }

  await verifyStoredOtp(user, otp, "reset");

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.tokenVersion += 1;
  user.verified = true;
  await user.save();

  return {
    message: "Password updated successfully. Please sign in with your new password.",
  };
}

export async function refreshCustomerSession(refreshToken) {
  if (!refreshToken) {
    throw new AppError("Refresh token missing", 401, "NO_REFRESH_TOKEN");
  }

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    throw new AppError("Invalid or expired refresh token", 401, "INVALID_REFRESH");
  }

  const user = await User.findById(decoded.sub);
  if (!user || user.isBlocked || user.tokenVersion !== decoded.tokenVersion) {
    throw new AppError("Session is no longer valid", 401, "SESSION_INVALID");
  }

  const tokens = signTokens(user);
  return {
    ...tokens,
    user: user.toSafeObject(),
  };
}

import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import User from "../modules/users/user.model.js";

function extractAccessToken(req) {
  const header = req.headers.authorization;
  if (typeof header === "string" && header.startsWith("Bearer ")) {
    const bearer = header.slice(7).trim();
    if (bearer) return bearer;
  }
  if (req.cookies?.accessToken) {
    return req.cookies.accessToken;
  }
  return "";
}

export const protect = asyncHandler(async (req, res, next) => {
  const token = extractAccessToken(req);
  if (!token) {
    throw new AppError("Authentication required", 401, "UNAUTHORIZED");
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    throw new AppError("Invalid or expired session token", 401, "INVALID_TOKEN");
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new AppError("User account not found", 401, "USER_NOT_FOUND");
  }
  if (user.isBlocked) {
    throw new AppError("Account has been suspended", 403, "ACCOUNT_BLOCKED");
  }
  if (user.tokenVersion !== decoded.tokenVersion) {
    throw new AppError("Session revoked. Please sign in again.", 401, "SESSION_REVOKED");
  }

  req.user = user;
  next();
});

export function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new AppError("You do not have permission for this action", 403, "FORBIDDEN")
      );
    }
    return next();
  };
}

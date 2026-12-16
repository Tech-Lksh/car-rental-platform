import { AppError } from "../utils/AppError.js";

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function sanitizeValue(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key) || key.startsWith("$") || key.includes(".")) {
        continue;
      }
      clean[key] = sanitizeValue(val);
    }
    return clean;
  }
  return value;
}

export function sanitizeRequestMiddleware(req, res, next) {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeValue(req.body);
  }
  next();
}

export function validateRequest(schemas) {
  return (req, res, next) => {
    if (schemas.body) {
      const result = schemas.body.safeParse(sanitizeValue(req.body));
      if (!result.success) {
        const message = result.error.issues
          .map((issue) => issue.message)
          .join(", ");
        return next(new AppError(message || "Invalid request body", 400, "VALIDATION_ERROR"));
      }
      req.body = result.data;
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(sanitizeValue(req.query));
      if (!result.success) {
        const message = result.error.issues
          .map((issue) => issue.message)
          .join(", ");
        return next(new AppError(message || "Invalid query parameters", 400, "VALIDATION_ERROR"));
      }
      req.validatedQuery = result.data;
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(sanitizeValue(req.params));
      if (!result.success) {
        const message = result.error.issues
          .map((issue) => issue.message)
          .join(", ");
        return next(new AppError(message || "Invalid URL parameters", 400, "VALIDATION_ERROR"));
      }
      req.params = result.data;
    }

    return next();
  };
}
